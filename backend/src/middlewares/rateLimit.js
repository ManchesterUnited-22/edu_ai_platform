// Giới hạn tần suất request
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const inTest = () => process.env.NODE_ENV === 'test';
const emailOf = (req) => String(req.body?.email ?? '').trim().toLowerCase();

/** Hỏi-đáp RAG: tối đa QA_PER_MINUTE câu/phút cho MỖI người dùng (không tính theo IP). */
export const qaRateLimiter = rateLimit({
  windowMs: 60_000,
  limit: env.QA_PER_MINUTE,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id ?? 'anonymous',
  handler: (req, res, next) =>
    next(
      new AppError(
        `Bạn hỏi quá nhanh, tối đa ${env.QA_PER_MINUTE} câu mỗi phút. Hãy thử lại sau ít giây.`,
        429,
        'RATE_LIMITED',
      ),
    ),
});

/** Đăng nhập: tối đa LOGIN_FAILS_PER_15MIN lần SAI / 15 phút cho mỗi cặp (IP, email). */
const LOGIN_FAILS_PER_15MIN = Number(process.env.LOGIN_FAILS_PER_15MIN ?? 8);
export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: LOGIN_FAILS_PER_15MIN,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  skip: inTest,
  keyGenerator: (req) => `${req.ip}|${emailOf(req)}`,
  handler: (req, res, next) =>
    next(new AppError('Bạn đăng nhập sai quá nhiều lần, hãy thử lại sau 15 phút.', 429, 'RATE_LIMITED')),
});

/** Đăng ký: tối đa REGISTER_PER_HOUR tài khoản / giờ cho mỗi IP. */
const REGISTER_PER_HOUR = Number(process.env.REGISTER_PER_HOUR ?? 30);
export const registerRateLimiter = rateLimit({
  windowMs: 60 * 60_000,
  limit: REGISTER_PER_HOUR,
  standardHeaders: true,
  legacyHeaders: false,
  skip: inTest,
  handler: (req, res, next) =>
    next(new AppError('Có quá nhiều lượt đăng ký từ địa chỉ này, hãy thử lại sau.', 429, 'RATE_LIMITED')),
});

/** Đổi mật khẩu: tối đa 5 lần SAI / 15 phút cho mỗi tài khoản. */
export const changePasswordRateLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 5,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  skip: inTest,
  keyGenerator: (req) => req.user?.id ?? 'anonymous',
  handler: (req, res, next) =>
    next(new AppError('Bạn nhập sai mật khẩu quá nhiều lần, hãy thử lại sau 15 phút.', 429, 'RATE_LIMITED')),
});
/** Quên mật khẩu: tối đa 5 lần / giờ / (IP + email) */
export const forgotPasswordRateLimiter = rateLimit({
  windowMs: 60 * 60_000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  skip: inTest,
  keyGenerator: (req) => `${req.ip}|${emailOf(req)}`,
  handler: (req, res, next) =>
    next(
      new AppError(
        'Bạn yêu cầu OTP quá nhiều lần, hãy thử lại sau 1 giờ.',
        429,
        'RATE_LIMITED',
      ),
    ),
});

/** Verify OTP / reset password: tối đa 10 lần / 15 phút / IP */
export const resetPasswordRateLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip: inTest,
  handler: (req, res, next) =>
    next(
      new AppError(
        'Bạn thao tác quá nhiều lần, hãy thử lại sau 15 phút.',
        429,
        'RATE_LIMITED',
      ),
    ),
});