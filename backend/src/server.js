import app from './app.js';
import prisma from './config/db.js';
import { env } from './config/env.js';
import { recoverPendingDocuments, stopQueue } from './jobs/documentQueue.js';
import { startAlertCron } from './jobs/alertCron.js';
import logger from './utils/logger.js';

let cronTask = null;

const server = app.listen(env.PORT, () => {
  logger.info(`API chạy tại http://localhost:${env.PORT}`);
  cronTask = startAlertCron();
  recoverPendingDocuments()
    .then((n) => n > 0 && logger.info(`Đưa ${n} tài liệu dở dang vào hàng đợi xử lý lại`))
    .catch((err) => logger.error({ err }, 'Không khôi phục được hàng đợi tài liệu'));
});

let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'Đang tắt máy chủ');

  // Quá hạn thì buộc thoát (nhỏ hơn stop_grace_period của compose)
  setTimeout(() => {
    logger.error('Tắt quá hạn, buộc thoát');
    process.exit(1);
  }, 25_000).unref();

  cronTask?.stop();
  server.close(async (error) => {
    if (error) logger.error({ err: error }, 'Lỗi khi đóng HTTP server');
    await stopQueue(20_000);
    await prisma.$disconnect().catch((err) => logger.error({ err }, 'Không thể ngắt kết nối Prisma'));
    process.exit(error ? 1 : 0);
  });
  server.closeIdleConnections?.();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));