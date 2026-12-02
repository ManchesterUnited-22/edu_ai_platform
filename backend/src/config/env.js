import 'dotenv/config';
import path from 'node:path';
import logger from '../utils/logger.js';
// Bắt buộc có JWT_SECRET, trừ khi đang chạy test (Jest tự đặt NODE_ENV=test)
const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret && process.env.NODE_ENV !== 'test') {
  throw new Error('Thiếu JWT_SECRET trong backend/.env');
}
// Secret yếu (ngắn hoặc còn là giá trị mẫu): chặn khi chạy production, cảnh báo khi chạy dev
if (jwtSecret && (jwtSecret.length < 32 || jwtSecret === 'change_me')) {
  const message = 'JWT_SECRET quá yếu: cần ít nhất 32 ký tự và khác "change_me". Tạo bằng: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"';
  if (process.env.NODE_ENV === 'production') throw new Error(message);
  if (process.env.NODE_ENV !== 'test') logger.warn({ secretLength: jwtSecret.length }, message);
}
// Production bắt buộc gửi OTP qua SMTP; chế độ console in nguyên mã OTP ra log của server.
// Muốn chạy demo bằng Docker thì đặt ALLOW_CONSOLE_EMAIL=true (chấp nhận rủi ro).
const emailMode = process.env.EMAIL_MODE ?? 'console';
if (process.env.NODE_ENV === 'production' && emailMode !== 'smtp') {
  if (process.env.ALLOW_CONSOLE_EMAIL !== 'true') {
    throw new Error(
      'Production cần EMAIL_MODE=smtp (kèm SMTP_HOST, SMTP_USER, SMTP_PASSWORD). ' +
      'Chế độ console in mã OTP ra log. Chỉ khi demo mới đặt ALLOW_CONSOLE_EMAIL=true.',
    );
  }
  logger.warn('EMAIL_MODE=console trên production: mã OTP sẽ xuất hiện trong log.');
}
export const env = {
  PORT: Number(process.env.PORT ?? 8000),

  GEMINI_API_KEY: process.env.GEMINI_API_KEY ?? '',
  GEMINI_MODEL: process.env.GEMINI_MODEL ?? 'gemini-2.5-flash',
  EMBEDDING_MODEL: process.env.EMBEDDING_MODEL ?? 'gemini-embedding-001',
  EMBEDDING_DIMENSIONS: Number(process.env.EMBEDDING_DIMENSIONS ?? 768),

  CHUNK_SIZE: Number(process.env.CHUNK_SIZE ?? 800),
  CHUNK_OVERLAP: Number(process.env.CHUNK_OVERLAP ?? 100),
  TOP_K: Number(process.env.TOP_K ?? 5),
  CONFIDENCE_THRESHOLD: Number(process.env.CONFIDENCE_THRESHOLD ?? 0.65),

  DATABASE_URL: process.env.DATABASE_URL ?? '',
  CHROMA_URL: process.env.CHROMA_URL ?? 'http://localhost:8001',

  JWT_SECRET: jwtSecret ?? 'test-only-secret',
    // Hạn token theo vai trò. JWT_EXPIRES_IN chỉ là giá trị dự phòng cho vai trò lạ
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN ?? '1h',
  JWT_EXPIRES_STUDENT: process.env.JWT_EXPIRES_STUDENT ?? '30d',
  JWT_EXPIRES_PARENT: process.env.JWT_EXPIRES_PARENT ?? '30d',
  JWT_EXPIRES_TEACHER: process.env.JWT_EXPIRES_TEACHER ?? '7d',
  JWT_EXPIRES_ADMIN: process.env.JWT_EXPIRES_ADMIN ?? '8h',
  EMAIL_MODE: emailMode,
  SMTP_HOST: process.env.SMTP_HOST ?? '',
  SMTP_PORT: Number(process.env.SMTP_PORT ?? 587),
  SMTP_USER: process.env.SMTP_USER ?? '',
  SMTP_PASSWORD: process.env.SMTP_PASSWORD ?? '',
  EMAIL_FROM: process.env.EMAIL_FROM ?? 'no-reply@edu-ai.local',
  APP_PUBLIC_URL: process.env.APP_PUBLIC_URL ?? 'http://localhost:5173',
  API_PUBLIC_URL: process.env.API_PUBLIC_URL ?? 'http://localhost:8000/api/v1',

  PRACTICE_QUIZ_PER_DAY: Number(process.env.PRACTICE_QUIZ_PER_DAY ?? 5),
  QA_PER_MINUTE: Number(process.env.QA_PER_MINUTE ?? 10),
  QA_PER_DAY: Number(process.env.QA_PER_DAY ?? 100),
  SOCRATIC_PER_DAY: Number(process.env.SOCRATIC_PER_DAY ?? 30),
  OFFICIAL_QUIZ_MAX_ATTEMPTS: Number(process.env.OFFICIAL_QUIZ_MAX_ATTEMPTS ?? 2),
  LINK_CODE_TTL_MINUTES: Number(process.env.LINK_CODE_TTL_MINUTES ?? 30),
    // Cảnh báo phụ huynh (thang điểm 10)
  ALERT_ENABLED: (process.env.ALERT_ENABLED ?? 'true') === 'true',
  ALERT_CRON: process.env.ALERT_CRON ?? '0 7 * * *', // 7h sáng mỗi ngày (giờ VN)
  ALERT_INACTIVE_DAYS: Number(process.env.ALERT_INACTIVE_DAYS ?? 7),
  ALERT_SCORE_DROP: Number(process.env.ALERT_SCORE_DROP ?? 1.5),
  ALERT_LOW_SCORE: Number(process.env.ALERT_LOW_SCORE ?? 5),
  MAX_UPLOAD_MB: Number(process.env.MAX_UPLOAD_MB ?? 20),
    // Chạy local: <repo>/data/uploads (lệnh chạy ở backend/). Docker đặt UPLOAD_DIR=/app/data/uploads
  UPLOAD_DIR: process.env.UPLOAD_DIR ?? path.resolve(process.cwd(), '..', 'data', 'uploads'),
};