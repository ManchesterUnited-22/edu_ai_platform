import nodemailer from 'nodemailer';
import logger from '../utils/logger.js';

const {
  SMTP_HOST,
  SMTP_PORT = '587',
  SMTP_SECURE = 'false',
  SMTP_USER,
  SMTP_PASS,
  SMTP_FROM,
} = process.env;

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    logger.warn('SMTP chưa cấu hình — OTP chỉ log ra console (dev)');
    return null;
  }
  transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: SMTP_SECURE === 'true',
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
  return transporter;
}

export async function sendOtpEmail(to, code) {
  const subject = 'Mã OTP đặt lại mật khẩu – Edu AI';
  const text =
    `Mã OTP của bạn là: ${code}\n` +
    `Mã có hiệu lực trong 10 phút.\n` +
    `Nếu bạn không yêu cầu đặt lại mật khẩu, hãy bỏ qua email này.`;

  const html = `
    <div style="font-family:system-ui,sans-serif;line-height:1.5;color:#111">
      <p>Xin chào,</p>
      <p>Bạn (hoặc ai đó) vừa yêu cầu đặt lại mật khẩu trên <strong>Edu AI</strong>.</p>
      <p>Mã OTP của bạn:</p>
      <p style="font-size:28px;font-weight:700;letter-spacing:8px;margin:16px 0">${code}</p>
      <p>Mã có hiệu lực trong <strong>10 phút</strong>.</p>
      <p style="color:#666">Nếu bạn không yêu cầu, hãy bỏ qua email này. Tài khoản vẫn an toàn.</p>
    </div>
  `;

  const t = getTransporter();
  if (!t) {
    logger.info({ to, code }, '[DEV] OTP (SMTP chưa cấu hình)');
    return;
  }

  await t.sendMail({
    from: SMTP_FROM || SMTP_USER,
    to,
    subject,
    text,
    html,
  });
}