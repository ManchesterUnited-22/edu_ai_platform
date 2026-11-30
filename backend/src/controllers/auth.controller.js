import crypto from 'node:crypto';
import prisma from '../config/db.js';
import { AppError } from '../utils/AppError.js';
import { burnPasswordCheck, hashPassword, verifyPassword } from '../utils/hash.js';
import { signAccessToken } from '../utils/jwt.js';
import { reviewTeacherProfile } from '../services/teacherVerification.js';
import { consumeChallenge, createLoginChallenge, isTrustedDevice } from '../services/loginApproval.js';

// Vai trò phải nhập OTP email khi đăng nhập trên thiết bị chưa tin cậy
const OTP_ROLES = ['teacher', 'admin'];

export const publicUser = ({
  id, email, fullName, role, status, teacherType, verificationLevel,
  teacherBio, teacherSubjects, teacherExperienceYears, createdAt,
  mfaEnabled, institutionEmail,
}) => ({
  id,
  email,
  fullName,
  role,
  status,
  teacherType,
  verificationLevel,
  teacherBio,
  teacherSubjects,
  teacherExperienceYears,
  institutionEmail,
  mfaEnabled,
  createdAt,
});

const requestContext = (req) => ({
  ipAddress: req.ip,
  userAgent: req.get('user-agent')?.slice(0, 500),
});

const recordSecurityEvent = async (data) => {
  try {
    await prisma.securityEvent.create({ data });
  } catch (error) {
    console.error('Không thể ghi nhận sự kiện bảo mật', error);
  }
};
const sha256 = (value) => crypto.createHash('sha256').update(String(value)).digest();
const safeEqual = (a, b) => crypto.timingSafeEqual(sha256(a), sha256(b));

export const register = async (req, res, next) => {
  try {
    const {
      email, password, fullName, role = 'student', teacherType, inviteCode,
      teacherBio, teacherSubjects, teacherExperienceYears,
      institutionEmail,
    } = req.body;
    const isTeacher = role === 'teacher';

    // Mã mời là tùy chọn: đúng thì mức "verified", sai thì từ chối, bỏ trống thì mức "basic"
    const teacherCode = process.env.TEACHER_INVITE_CODE;
    let verifiedByInvite = false;
    if (isTeacher && inviteCode) {
      if (!teacherCode || !safeEqual(inviteCode, teacherCode)) {
        throw new AppError('Mã giáo viên không đúng', 403, 'INVALID_INVITE_CODE');
      }
      verifiedByInvite = true;
    }

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      throw new AppError('Email đã được sử dụng', 409, 'EMAIL_ALREADY_EXISTS');
    }

    const user = await prisma.user.create({
      data: {
        email,
        passwordHash: await hashPassword(password),
        fullName,
        role,
        // Giáo viên luôn phải chờ admin duyệt; học sinh/phụ huynh dùng được ngay
        status: isTeacher ? 'pending' : 'active',
        teacherType: isTeacher ? teacherType : null,
        verificationLevel: verifiedByInvite ? 'verified' : 'basic',
        teacherBio: isTeacher ? teacherBio : null,
        teacherSubjects: isTeacher ? teacherSubjects : null,
        teacherExperienceYears: isTeacher ? teacherExperienceYears : null,
        institutionEmail: isTeacher ? institutionEmail : null,
      },
    });

    if (isTeacher) {
      void reviewTeacherProfile(user).then((review) => prisma.securityEvent.create({
        data: {
          type: 'teacher_ai_review',
          targetUserId: user.id,
          riskScore: review.riskScore,
          riskReasons: review.reasons,
          metadata: {
            source: review.source,
            label: review.label,
            recommendedLevel: review.recommendedLevel,
            fallbackReason: review.fallbackReason ?? null,
          },
        },
      })).catch((error) => {
        console.error('Không thể lưu kết quả phân tích hồ sơ giáo viên:', error);
      });

      return res.status(201).json({ user: publicUser(user), pendingApproval: true });
    }

    return res.status(201).json({
      user: publicUser(user),
      accessToken: signAccessToken(user),
    });
  } catch (error) {
    return next(error);
  }
};
export const login = async (req, res, next) => {
  try {
    const { email, password, trustedDeviceToken } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });

    const passwordMatches = user
  ? await verifyPassword(password, user.passwordHash)
  : await burnPasswordCheck(password);
    if (!passwordMatches) {
      if (user?.role === 'teacher') {
        const since = new Date(Date.now() - 15 * 60 * 1000);
        const attempts = await prisma.securityEvent.count({
          where: { type: 'failed_teacher_login', targetUserId: user.id, createdAt: { gte: since } },
        });
        await recordSecurityEvent({
          type: 'failed_teacher_login',
          targetUserId: user.id,
          emailHint: email,
          ...requestContext(req),
          riskScore: attempts >= 4 ? Math.min(100, 50 + attempts * 10) : 0,
          riskReasons: attempts >= 4
            ? [`Có ${attempts + 1} lần đăng nhập sai trong 15 phút`]
            : ['Lần thử sai; chưa đủ ngưỡng cảnh báo'],
          metadata: { attempts: attempts + 1, windowMinutes: 15, alert: attempts >= 4 },
        });
      }
      throw new AppError(
        'Email hoặc mật khẩu không đúng',
        401,
        'INVALID_CREDENTIALS',
      );
    }

    if (user.status === 'pending') {
      if (user.role === 'teacher') {
        await recordSecurityEvent({
          type: 'pending_teacher_access',
          targetUserId: user.id,
          ...requestContext(req),
          riskScore: 45,
          riskReasons: ['Tài khoản giáo viên chưa được admin duyệt'],
        });
      }
      throw new AppError(
        'Tài khoản giáo viên đang chờ admin duyệt',
        403,
        'TEACHER_PENDING_APPROVAL',
      );
    }
    if (user.status === 'rejected') {
  throw new AppError(
    'Hồ sơ giáo viên chưa được duyệt. Vui lòng liên hệ quản trị viên.',
    403,
    'TEACHER_REJECTED',
  );
}
    if (user.status !== 'active') {
      throw new AppError('Tài khoản chưa được phép đăng nhập', 403, 'ACCOUNT_NOT_ACTIVE');
    }

    if (user.role === 'teacher') {
      if (OTP_ROLES.includes(user.role)) {
        return res.json({ user: publicUser(user), accessToken: signAccessToken(user), trustedDevice: true });
      }
      const challenge = await createLoginChallenge({ user, ...requestContext(req) });
      return res.json({
        user: publicUser(user),
        emailApprovalRequired: true,
        challengeToken: challenge.challengeToken,
      });
    }

    return res.json({
      user: publicUser(user),
      accessToken: signAccessToken(user),
    });
  } catch (error) {
    return next(error);
  }
};

export const me = (req, res) => res.json({ user: publicUser(req.user) });

export const verifyEmailLogin = async (req, res, next) => {
  try {
    const result = await consumeChallenge({
      token: req.body.challengeToken,
      code: req.body.code,
      rememberDevice: req.body.rememberDevice,
      ...requestContext(req),
    });
   if (!result) {
  throw new AppError(
    'Mã OTP không đúng hoặc đã hết hạn. Hãy bấm "Gửi lại mã" để nhận mã mới.',
    401,
    'INVALID_LOGIN_OTP',
  );
}
    return res.json({
      user: publicUser(result.user),
      accessToken: signAccessToken(result.user),
      trustedDeviceToken: result.trustedDeviceToken,
    });
  } catch (error) {
    return next(error);
  }
};

