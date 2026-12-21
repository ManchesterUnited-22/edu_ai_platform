// Hàng đợi xử lý tài liệu nền: chạy tuần tự từng tài liệu trong cùng tiến trình
import prisma from '../config/db.js';
import { processDocument } from '../services/ingestion/pipeline.js';
import logger from '../utils/logger.js';
import { indexDocument } from '../services/publishing/vectorSync.js';
const queue = [];
let running = false;
let stopping = false;
let current = null;

/** Tài liệu cá nhân: xử lý xong thì lập chỉ mục luôn (kho chuẩn chỉ lập khi xuất bản). */
async function indexIfPersonal(documentId) {
  const doc = await prisma.document.findUnique({
    where: { id: documentId },
    select: { scope: true },
  });
  if (doc?.scope !== 'personal') return;
  try {
    await indexDocument(documentId);
  } catch (err) {
    await prisma.document.update({
      where: { id: documentId },
      data: { processStatus: 'failed', errorMessage: 'Không lập được chỉ mục' },
    });
    throw err;
  }
}

async function drain() {
  if (running) return;
  running = true;
  while (queue.length > 0 && !stopping) {
    const documentId = queue.shift();
    current = (async () => {
      const result = await processDocument(documentId);
      if (result?.ok) await indexIfPersonal(documentId);
    })();
    try {
      await current;
    } catch (error) {
      logger.error({ err: error, documentId }, 'Xử lý tài liệu lỗi');
    }
  }
  current = null;
  running = false;
}

export function enqueueDocument(documentId) {
  if (stopping) return;
  if (!queue.includes(documentId)) queue.push(documentId);
  setImmediate(drain);
}

/** Khi tắt máy chủ: ngừng nhận việc mới, chờ tài liệu đang xử lý (tối đa timeoutMs). */
export async function stopQueue(timeoutMs = 20_000) {
  stopping = true;
  if (!current) return;

  let timeout;
  try {
    await Promise.race([
      current.catch(() => {}),
      new Promise((resolve) => {
        timeout = setTimeout(resolve, timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timeout);
  }
}

/** Gọi khi khởi động server: xử lý lại các tài liệu bị dở dang do server tắt giữa chừng. */
export async function recoverPendingDocuments() {
  const pending = await prisma.document.findMany({
    where: { processStatus: { in: ['uploaded', 'processing'] } },
    select: { id: true },
  });
  pending.forEach((d) => enqueueDocument(d.id));
  return pending.length;
}