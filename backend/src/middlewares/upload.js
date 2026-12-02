// Nhận file upload bằng multer: lưu đĩa, kiểm tra loại/dung lượng
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import { open, unlink } from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { SUPPORTED_MIME_TYPES } from '../services/ingestion/pipeline.js';
import logger from '../utils/logger.js';

const startsWith = (buf, bytes, offset = 0) => bytes.every((b, i) => buf[offset + i] === b);

const SIGNATURES = {
  'application/pdf': (b) => startsWith(b, [0x25, 0x50, 0x44, 0x46]),
  'image/png': (b) => startsWith(b, [0x89, 0x50, 0x4e, 0x47]),
  'image/jpeg': (b) => startsWith(b, [0xff, 0xd8, 0xff]),
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': (b) =>
    startsWith(b, [0x50, 0x4b, 0x03, 0x04]),
  'video/mp4': (b) => startsWith(b, [0x66, 0x74, 0x79, 0x70], 4),
  'video/quicktime': (b) =>
    startsWith(b, [0x66, 0x74, 0x79, 0x70], 4) || startsWith(b, [0x6d, 0x6f, 0x6f, 0x76], 4),
  'video/webm': (b) => startsWith(b, [0x1a, 0x45, 0xdf, 0xa3]),
};

async function matchesDeclaredType(file) {
  const check = SIGNATURES[file.mimetype];
  if (!check) return false;
  const handle = await open(file.path, 'r');
  try {
    const buf = Buffer.alloc(16);
    await handle.read(buf, 0, 16, 0);
    return check(buf);
  } finally {
    await handle.close();
  }
}

async function removeUploadedFile(filePath) {
  try {
    await unlink(filePath);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    fs.mkdirSync(env.UPLOAD_DIR, { recursive: true });
    cb(null, env.UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    cb(null, `${randomUUID()}${path.extname(file.originalname).toLowerCase()}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: Math.floor(env.MAX_UPLOAD_MB * 1024 * 1024), files: 1 },
  fileFilter: (req, file, cb) => {
    if (!SUPPORTED_MIME_TYPES[file.mimetype] && !['video/mp4', 'video/webm', 'video/quicktime'].includes(file.mimetype)) {
      return cb(new AppError('Chỉ hỗ trợ PDF, DOCX, PNG, JPG hoặc video MP4/WEBM/MOV', 400, 'UNSUPPORTED_FILE_TYPE'));
    }
    return cb(null, true);
  },
});

export const uploadSingleFile = (req, res, next) => {
  upload.single('file')(req, res, async (error) => {
    if (!error) {
      if (!req.file) {
        return next(new AppError('Thiếu file (trường "file")', 400, 'FILE_REQUIRED'));
      }
      // Nội dung thật phải khớp loại file mà client khai báo
      let valid = false;
      try {
        valid = await matchesDeclaredType(req.file);
      } catch (validationError) {
        logger.error({ err: validationError }, 'Không thể kiểm tra chữ ký file');
      }
      if (!valid) {
        try {
          await removeUploadedFile(req.file.path);
        } catch (cleanupError) {
          return next(cleanupError);
        }
        return next(new AppError('Nội dung file không khớp định dạng đã chọn', 400, 'INVALID_FILE_CONTENT'));
      }
      // multer đọc tên file theo latin1 -> đổi lại UTF-8 để giữ dấu tiếng Việt
      req.file.originalname = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
      return next();
    }
    if (error instanceof multer.MulterError) {
      const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
      const message =
        error.code === 'LIMIT_FILE_SIZE'
          ? `File vượt quá ${env.MAX_UPLOAD_MB}MB`
          : 'Upload không hợp lệ';
      return next(new AppError(message, status, 'UPLOAD_ERROR'));
    }
    return next(error);
  });
};