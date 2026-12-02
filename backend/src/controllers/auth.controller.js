import prisma from '../config/db.js';
import { AppError } from '../utils/AppError.js';
import { burnPasswordCheck, hashPassword, verifyPassword } from '../utils/hash.js';
import { signAccessToken } from '../utils/jwt.js';
import { consumeChallenge, createLoginChallenge, isTrustedDevice } from '../services/loginApproval.js';
import logger from '../utils/logger.js';

// Vai trò phải nhập OTP email khi đăng nhập trên thiết bị chưa tin cậy
const OTP_ROLES = ['teacher', 'admin'];

export const publicUser = ({
  id, email, fullName, role, status, teacherType, verificationLevel,
  teacherBio, teacherSubjects, teacherExperienceYears, createdAt,
  institutionEmail,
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
    logger.error({ err: error }, 'Không thể ghi nhận sự kiện bảo mật');
  }
};

export const register = async (req, res, next) => {
  try {
    const {
      email, password, fullName, role = 'student', teacherType,
      teacherBio, teacherSubjects, teacherExperienceYears,
      institutionEmail,
    } = req.body;
    const isTeacher = role === 'teacher';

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
        // Giáo viên phải chờ admin duyệt; học sinh/phụ huynh dùng được ngay
        status: isTeacher ? 'pending' : 'active',
        teacherType: isTeacher ? teacherType : null,
        teacherBio: isTeacher ? teacherBio : null,
        teacherSubjects: isTeacher ? teacherSubjects : null,
        teacherExperienceYears: isTeacher ? teacherExperienceYears : null,
        institutionEmail: isTeacher ? institutionEmail : null,
      },
    });

    if (isTeacher) {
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
      throw new AppError('Email hoặc mật khẩu không đúng', 401, 'INVALID_CREDENTIALS');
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
      throw new AppError('Tài khoản giáo viên đang chờ admin duyệt', 403, 'TEACHER_PENDING_APPROVAL');
    }
    if (user.status === 'rejected') {
      throw new AppError('Hồ sơ giáo viên chưa được duyệt. Vui lòng liên hệ quản trị viên.', 403, 'TEACHER_REJECTED');
    }
    if (user.status !== 'active') {
      throw new AppError('Tài khoản chưa được phép đăng nhập', 403, 'ACCOUNT_NOT_ACTIVE');
    }

    // Giáo viên và admin: thiết bị chưa tin cậy thì phải nhập OTP
    if (OTP_ROLES.includes(user.role) && !(await isTrustedDevice(user.id, trustedDeviceToken))) {
      const challenge = await createLoginChallenge({ user, ...requestContext(req) });
      return res.json({
        user: publicUser(user),
        emailApprovalRequired: true,
        challengeToken: challenge.challengeToken,
      });
    }

    return res.json({ user: publicUser(user), accessToken: signAccessToken(user) });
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

export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) {
      throw new AppError('Tài khoản không tồn tại', 401, 'USER_NOT_FOUND');
    }

    if (!(await verifyPassword(currentPassword, user.passwordHash))) {
      throw new AppError('Mật khẩu hiện tại không đúng', 400, 'WRONG_CURRENT_PASSWORD');
    }
    if (currentPassword === newPassword) {
      throw new AppError('Mật khẩu mới phải khác mật khẩu hiện tại', 400, 'VALIDATION_ERROR');
    }

    const passwordHash = await hashPassword(newPassword);
    const updated = await prisma.$transaction(async (tx) => {
      const changed = await tx.user.update({
        where: { id: user.id },
        data: { passwordHash, tokenVersion: { increment: 1 } },
      });
      // Thu hồi cả thiết bị tin cậy để giáo viên/admin phải nhập lại OTP
      await tx.trustedDevice.deleteMany({ where: { userId: user.id } });
      return changed;
    });

    // Phiên hiện tại nhận token mới, mọi phiên khác bị vô hiệu
    return res.json({ accessToken: signAccessToken(updated) });
  } catch (error) {
    return next(error);
  }
};

export const logoutAll = async (req, res, next) => {
  try {
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: req.user.id },
        data: { tokenVersion: { increment: 1 } },
      });
      await tx.trustedDevice.deleteMany({ where: { userId: req.user.id } });
    });
    return res.status(204).send();
  } catch (error) {
    return next(error);
  }
};