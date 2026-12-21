import prisma from '../config/db.js';
import { AppError } from '../utils/AppError.js';
import { burnPasswordCheck, hashPassword, verifyPassword } from '../utils/hash.js';
import { signAccessToken } from '../utils/jwt.js';
import { generateOtpCode, generateResetToken, hashOtp, verifyOtp } from '../utils/otp.js';
import { sendOtpEmail } from '../services/email.service.js';
import logger from '../utils/logger.js';
const OTP_EXPIRES_MINUTES = Number(process.env.OTP_EXPIRES_MINUTES ?? 10);
const RESET_TOKEN_EXPIRES_MINUTES = Number(process.env.RESET_TOKEN_EXPIRES_MINUTES ?? 15);
const OTP_MAX_ATTEMPTS = Number(process.env.OTP_MAX_ATTEMPTS ?? 5);
const OTP_RESEND_COOLDOWN_SECONDS = Number(process.env.OTP_RESEND_COOLDOWN_SECONDS ?? 60);

/** resetToken -> { email, exp }  (in-memory; đủ cho đồ án) */
const resetTokens = new Map();

function pruneResetTokens() {
  const now = Date.now();
  for (const [token, v] of resetTokens) {
    if (v.exp < now) resetTokens.delete(token);
  }
}

export const publicUser = ({ id, email, fullName, createdAt }) => ({
  id,
  email,
  fullName,
  createdAt,
});

export const register = async (req, res, next) => {
  try {
    const { email, password, fullName } = req.body;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) throw new AppError('Email đã được sử dụng', 409, 'EMAIL_ALREADY_EXISTS');

    const user = await prisma.user.create({
      data: { email, passwordHash: await hashPassword(password), fullName },
    });

    return res.status(201).json({ user: publicUser(user), accessToken: signAccessToken(user) });
  } catch (error) {
    return next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });

    const ok = user
      ? await verifyPassword(password, user.passwordHash)
      : await burnPasswordCheck(password);
    if (!ok) throw new AppError('Email hoặc mật khẩu không đúng', 401, 'INVALID_CREDENTIALS');

    return res.json({ user: publicUser(user), accessToken: signAccessToken(user) });
  } catch (error) {
    return next(error);
  }
};

export const me = (req, res) => res.json({ user: publicUser(req.user) });

export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) throw new AppError('Tài khoản không tồn tại', 401, 'USER_NOT_FOUND');

    if (!(await verifyPassword(currentPassword, user.passwordHash))) {
      throw new AppError('Mật khẩu hiện tại không đúng', 400, 'WRONG_CURRENT_PASSWORD');
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(newPassword), tokenVersion: { increment: 1 } },
    });
    return res.json({ accessToken: signAccessToken(updated) });
  } catch (error) {
    return next(error);
  }
};

export const logoutAll = async (req, res, next) => {
  try {
    await prisma.user.update({
      where: { id: req.user.id },
      data: { tokenVersion: { increment: 1 } },
    });
    return res.status(204).send();
  } catch (error) {
    return next(error);
  }
};

/** Bước 1: gửi OTP (không lộ email có tồn tại hay không) */
export const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    const generic = {
      message: 'Nếu email tồn tại, mã OTP đã được gửi. Vui lòng kiểm tra hộp thư (và cả spam).',
      resendAfterSeconds: OTP_RESEND_COOLDOWN_SECONDS,
    };

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      await burnPasswordCheck('dummy');
      return res.json(generic);
    }

    // Cooldown gửi lại
    const latest = await prisma.passwordResetOtp.findFirst({
      where: { email },
      orderBy: { createdAt: 'desc' },
    });
       if (latest) {
      const elapsed = (Date.now() - latest.createdAt.getTime()) / 1000;
      // Trả cùng một phản hồi chung, không lộ email có tồn tại hay không
      if (elapsed < OTP_RESEND_COOLDOWN_SECONDS) return res.json(generic);
    }

    // Vô hiệu OTP còn hiệu lực
    await prisma.passwordResetOtp.updateMany({
      where: { email, usedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    });

    const code = generateOtpCode();
    const codeHash = await hashOtp(code);
    const expiresAt = new Date(Date.now() + OTP_EXPIRES_MINUTES * 60_000);

    await prisma.passwordResetOtp.create({
      data: { email, codeHash, expiresAt },
    });

        // Gửi nền: thời gian phản hồi không phụ thuộc email có tồn tại hay không
    sendOtpEmail(email, code).catch((err) => logger.error({ err }, 'Gửi OTP thất bại'));
    return res.json(generic);
  } catch (error) {
    return next(error);
  }
};

/** Bước 2: xác thực OTP → resetToken */
export const verifyResetOtp = async (req, res, next) => {
  try {
    const { email, code } = req.body;

    const otpRow = await prisma.passwordResetOtp.findFirst({
      where: {
        email,
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!otpRow) {
      throw new AppError('Mã OTP không hợp lệ hoặc đã hết hạn', 400, 'INVALID_OTP');
    }

    if (otpRow.attempts >= OTP_MAX_ATTEMPTS) {
      await prisma.passwordResetOtp.update({
        where: { id: otpRow.id },
        data: { usedAt: new Date() },
      });
      throw new AppError(
        'Bạn nhập sai OTP quá nhiều lần. Hãy yêu cầu mã mới.',
        400,
        'OTP_LOCKED',
      );
    }

    const ok = await verifyOtp(code, otpRow.codeHash);
    if (!ok) {
      await prisma.passwordResetOtp.update({
        where: { id: otpRow.id },
        data: { attempts: { increment: 1 } },
      });
      const left = OTP_MAX_ATTEMPTS - (otpRow.attempts + 1);
      throw new AppError(
        left > 0
          ? `Mã OTP không đúng. Còn ${left} lần thử.`
          : 'Mã OTP không đúng. Hãy yêu cầu mã mới.',
        400,
        'INVALID_OTP',
      );
    }

    await prisma.passwordResetOtp.update({
      where: { id: otpRow.id },
      data: { usedAt: new Date() },
    });

    pruneResetTokens();
    const resetToken = generateResetToken();
    resetTokens.set(resetToken, {
      email,
      exp: Date.now() + RESET_TOKEN_EXPIRES_MINUTES * 60_000,
    });

    return res.json({
      resetToken,
      expiresInMinutes: RESET_TOKEN_EXPIRES_MINUTES,
      message: 'OTP hợp lệ. Hãy đặt mật khẩu mới.',
    });
  } catch (error) {
    return next(error);
  }
};

/** Bước 3: đặt mật khẩu mới */
export const resetPassword = async (req, res, next) => {
  try {
    const { resetToken, newPassword } = req.body;

    pruneResetTokens();
    const entry = resetTokens.get(resetToken);
    if (!entry || entry.exp < Date.now()) {
      resetTokens.delete(resetToken);
      throw new AppError(
        'Phiên đặt lại mật khẩu đã hết hạn. Hãy xác thực OTP lại.',
        400,
        'RESET_TOKEN_EXPIRED',
      );
    }

    const user = await prisma.user.findUnique({ where: { email: entry.email } });
    if (!user) {
      resetTokens.delete(resetToken);
      throw new AppError('Tài khoản không tồn tại', 404, 'USER_NOT_FOUND');
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: await hashPassword(newPassword),
        tokenVersion: { increment: 1 },
      },
    });

    resetTokens.delete(resetToken);

    // Hủy OTP còn lại của email (nếu có)
    await prisma.passwordResetOtp.updateMany({
      where: { email: entry.email, usedAt: null },
      data: { usedAt: new Date() },
    });

    return res.json({ message: 'Đặt lại mật khẩu thành công. Hãy đăng nhập lại.' });
  } catch (error) {
    return next(error);
  }
};