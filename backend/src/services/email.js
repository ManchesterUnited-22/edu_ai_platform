import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import logger from '../utils/logger.js';

let transporter;
if (env.EMAIL_MODE === 'smtp') {
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASSWORD) {
    throw new Error('EMAIL_MODE=smtp yêu cầu SMTP_HOST, SMTP_USER và SMTP_PASSWORD');
  }
  transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD },
    // Tránh treo request đăng nhập quá lâu khi SMTP không phản hồi
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
}

async function deliver({ to, subject, text, label }) {
  if (env.EMAIL_MODE === 'console') {
    logger.info({ label, to, text }, 'Email được ghi ra log');
    return;
  }
  await transporter.sendMail({ from: env.EMAIL_FROM, to, subject, text });
}

/** Gửi mã OTP đăng nhập (giáo viên, admin) — mã hết hạn sau 10 phút. */
export async function sendLoginApprovalEmail({ email, fullName, code, ipAddress, userAgent }) {
  const details = `Thời gian: ${new Date().toLocaleString('vi-VN')}\nIP: ${ipAddress ?? 'không xác định'}\nThiết bị: ${userAgent ?? 'không xác định'}`;
  const text = `Xin chào ${fullName ?? ''},\n\nCó yêu cầu đăng nhập vào tài khoản của bạn.\n\n${details}\n\nMã OTP: ${code}\n\nMã có hiệu lực trong 10 phút. Nếu không phải bạn, hãy bỏ qua email này và đổi mật khẩu.`;
  await deliver({ to: email, subject: 'Mã OTP đăng nhập tài khoản', text, label: 'LOGIN OTP' });
}

/** Báo kết quả duyệt hồ sơ giáo viên (không chặn luồng admin nếu gửi lỗi). */
export async function sendTeacherReviewEmail({ email, fullName, approved }) {
  const text = approved
    ? `Xin chào ${fullName ?? ''},\n\nHồ sơ giáo viên của bạn đã được duyệt. Bạn có thể đăng nhập tại ${env.APP_PUBLIC_URL}/login. Lần đăng nhập đầu tiên trên mỗi thiết bị sẽ cần mã OTP gửi qua email này.`
    : `Xin chào ${fullName ?? ''},\n\nRất tiếc hồ sơ giáo viên của bạn chưa được duyệt. Vui lòng liên hệ quản trị viên để biết thêm chi tiết.`;
  await deliver({
    to: email,
    subject: approved ? 'Hồ sơ giáo viên đã được duyệt' : 'Hồ sơ giáo viên chưa được duyệt',
    text,
    label: 'TEACHER REVIEW',
  });
}