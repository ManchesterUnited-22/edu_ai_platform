import 'dotenv/config';
import path from 'node:path';
import logger from '../utils/logger.js';

// Bắt buộc có JWT_SECRET, trừ khi đang chạy test (Jest tự đặt NODE_ENV=test)
const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret && process.env.NODE_ENV !== 'test') {
  throw new Error('Thiếu JWT_SECRET trong backend/.env');
}
// Secret yếu: chặn khi chạy production, cảnh báo khi chạy dev
if (jwtSecret && (jwtSecret.length < 32 || jwtSecret === 'change_me')) {
  const message = 'JWT_SECRET quá yếu: cần ít nhất 32 ký tự và khác "change_me". Tạo bằng: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"';
  if (process.env.NODE_ENV === 'production') throw new Error(message);
  if (process.env.NODE_ENV !== 'test') logger.warn({ secretLength: jwtSecret.length }, message);
}

export const env = {
  PORT: Number(process.env.PORT ?? 8000),

  GEMINI_API_KEY: process.env.GEMINI_API_KEY ?? '',
  GEMINI_MODEL: process.env.GEMINI_MODEL ?? 'gemini-2.5-flash',
  GEMINI_FALLBACK_MODEL: process.env.GEMINI_FALLBACK_MODEL ?? 'gemini-2.5-flash-lite',
  EMBEDDING_MODEL: process.env.EMBEDDING_MODEL ?? 'gemini-embedding-001',
  EMBEDDING_DIMENSIONS: Number(process.env.EMBEDDING_DIMENSIONS ?? 768),

  CHUNK_SIZE: Number(process.env.CHUNK_SIZE ?? 800),
  CHUNK_OVERLAP: Number(process.env.CHUNK_OVERLAP ?? 100),
  TOP_K: Number(process.env.TOP_K ?? 5),
    // Hỏi trong MỘT tài liệu: ngắn hơn ngưỡng này thì đưa cả tài liệu, dài hơn thì tìm theo nghĩa
  WHOLE_DOC_MAX_CHARS: Number(process.env.WHOLE_DOC_MAX_CHARS ?? 30_000),
  DOC_TOP_K: Number(process.env.DOC_TOP_K ?? 8),
  CONFIDENCE_THRESHOLD: Number(process.env.CONFIDENCE_THRESHOLD ?? 0.65),
    // Chọn đoạn đưa vào prompt: hạ ngưỡng thêm EVIDENCE_RELAX so với ngưỡng từ chối,
  // nhưng bỏ đoạn thấp hơn đoạn tốt nhất quá EVIDENCE_MARGIN, tối đa MAX_EVIDENCE đoạn
  EVIDENCE_RELAX: Number(process.env.EVIDENCE_RELAX ?? 0.08),
  EVIDENCE_MARGIN: Number(process.env.EVIDENCE_MARGIN ?? 0.2),
  MAX_EVIDENCE: Number(process.env.MAX_EVIDENCE ?? 4),
  // Câu hỏi nối tiếp: số lượt và khoảng thời gian (phút) được xem là "cùng cuộc trò chuyện"
  QA_HISTORY_TURNS: Number(process.env.QA_HISTORY_TURNS ?? 2),
  QA_HISTORY_WINDOW_MIN: Number(process.env.QA_HISTORY_WINDOW_MIN ?? 30),
  SOCRATIC_THRESHOLD: Number(process.env.SOCRATIC_THRESHOLD ?? 0.5),
    // Ngân sách "suy nghĩ" của Gemini 2.5 (token). 0 = tắt, nhanh nhất.
  // Hỏi đáp bám sát tài liệu nên không cần nghĩ; Socratic phải kiểm tra lời giải của học sinh nên cho một ít (tối thiểu 512 nếu bật)
  QA_THINKING_BUDGET: Number(process.env.QA_THINKING_BUDGET ?? 0),
  SOCRATIC_THINKING_BUDGET: Number(process.env.SOCRATIC_THINKING_BUDGET ?? 512),
  // Chờ tối đa bao lâu cho một lần gọi Gemini khi học sinh đang đợi (ms); quá hạn thì chuyển model dự phòng
  INTERACTIVE_TIMEOUT_MS: Number(process.env.INTERACTIVE_TIMEOUT_MS ?? 20_000),
  DATABASE_URL: process.env.DATABASE_URL ?? '',
  CHROMA_URL: process.env.CHROMA_URL ?? 'http://localhost:8001',

  JWT_SECRET: jwtSecret ?? 'test-only-secret',
  // Học sinh dùng token dài để không bị out giữa lúc học
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN ?? '30d',
  APP_PUBLIC_URL: process.env.APP_PUBLIC_URL ?? 'http://localhost:5173',

  PRACTICE_QUIZ_PER_DAY: Number(process.env.PRACTICE_QUIZ_PER_DAY ?? 5),
  QA_PER_MINUTE: Number(process.env.QA_PER_MINUTE ?? 10),
  QA_PER_DAY: Number(process.env.QA_PER_DAY ?? 100),
  SOCRATIC_PER_DAY: Number(process.env.SOCRATIC_PER_DAY ?? 30),
  UPLOADS_PER_DAY: Number(process.env.UPLOADS_PER_DAY ?? 10),
  MAX_UPLOAD_MB: Number(process.env.MAX_UPLOAD_MB ?? 20),
  // Chạy local: <repo>/data/uploads (lệnh chạy ở backend/). Docker đặt UPLOAD_DIR=/app/data/uploads
  UPLOAD_DIR: process.env.UPLOAD_DIR ?? path.resolve(process.cwd(), '..', 'data', 'uploads'),
};