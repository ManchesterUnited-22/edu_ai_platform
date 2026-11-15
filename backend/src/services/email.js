import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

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
  });
}

export async function sendLoginApprovalEmail({ email, fullName, approvalToken, code, ipAddress, userAgent }) {
  const approvalUrl = `${env.API_PUBLIC_URL}/auth/login-approval?token=${encodeURIComponent(approvalToken)}&action=approve`;
  const details = `Thời gian: ${new Date().toLocaleString('vi-VN')}\nIP: ${ipAddress ?? 'không xác định'}\nThiết bị: ${userAgent ?? 'không xác định'}`;
  const text = `Có yêu cầu đăng nhập tài khoản giáo viên.\n\n${details}\n\nMã OTP: ${code}\n\nCho phép: ${approvalUrl}\nTừ chối: ${approvalUrl.replace('action=approve', 'action=reject')}\n\nLiên kết và mã hết hạn sau 10 phút.`;

  if (env.EMAIL_MODE === 'console') {
    console.info(`[EMAIL LOGIN APPROVAL] gửi tới ${email}\n${text}`);
    return;
  }
  await transporter.sendMail({
    from: env.EMAIL_FROM,
    to: email,
    subject: 'Xác nhận đăng nhập tài khoản giáo viên',
    text,
  });
}
