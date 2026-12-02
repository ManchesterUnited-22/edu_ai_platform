import { Prisma } from '@prisma/client';
import { AppError } from '../utils/AppError.js';
import logger from '../utils/logger.js';

export const errorHandler = (error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    return res.status(409).json({
      error: { code: 'CONFLICT', message: 'Dữ liệu đã tồn tại' },
    });
  }

  // Lỗi 4xx của thư viện (body-parser, v.v.) có sẵn status và expose=true
  const isClientLibError =
    !(error instanceof AppError) &&
    Number.isInteger(error.status) &&
    error.status >= 400 &&
    error.status < 500 &&
    error.expose;

  const statusCode = error instanceof AppError
    ? error.statusCode
    : isClientLibError ? error.status : 500;

  const code = error instanceof AppError
    ? error.code
    : isClientLibError
      ? (error.type === 'entity.too.large' ? 'PAYLOAD_TOO_LARGE' : 'BAD_REQUEST')
      : 'INTERNAL_ERROR';

  const message = error instanceof AppError
    ? error.message
    : isClientLibError
      ? (error.type === 'entity.too.large'
          ? 'Dữ liệu gửi lên quá lớn'
          : 'Dữ liệu gửi lên không hợp lệ (JSON sai cú pháp)')
      : 'Đã xảy ra lỗi máy chủ';

  if (statusCode >= 500) (req.log ?? logger).error({ err: error }, 'Lỗi máy chủ');

  return res.status(statusCode).json({ error: { code, message } });
};
