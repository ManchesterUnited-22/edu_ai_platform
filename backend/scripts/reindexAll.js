// Dựng lại vector DB theo Postgres. Chạy: npm run reindex
import prisma from '../src/config/db.js';
import * as store from '../src/services/rag/vectorStore.js';
import { computeSyncDrift, indexDocument } from '../src/services/publishing/vectorSync.js';

try {
  const published = await prisma.document.findMany({
     where: {
    OR: [
      { scope: 'standard', publishStatus: 'published' },
      { scope: 'personal', processStatus: 'ready' },
    ],
  },
    select: { id: true, fileName: true },
    orderBy: { createdAt: 'asc' },
  });
  const publishedIds = new Set(published.map((d) => d.id));

  // 1) Xóa vector mồ côi (tài liệu không còn ở trạng thái published)
  const vectors = await store.listAllVectorIds();
  let orphans = 0;
  for (const documentId of vectors.keys()) {
    if (!publishedIds.has(documentId)) {
      await store.deleteByDocument(documentId);
      orphans += 1;
    }
  }

  // 2) Index lại từng tài liệu published; lỗi một tài liệu không làm dừng cả đợt
  const failed = [];
  let done = 0;
  for (const [i, doc] of published.entries()) {
    const tag = `[${i + 1}/${published.length}] ${doc.fileName}`;
    try {
      const chunks = await indexDocument(doc.id);
      done += 1;
      console.log(`${tag}: ${chunks} chunk`);
    } catch (error) {
      failed.push({ documentId: doc.id, fileName: doc.fileName, error: error.message });
      console.error(`${tag}: LỖI - ${error.message}`);
    }
  }

  console.log(`\nĐã index lại ${done}/${published.length} tài liệu, xóa vector mồ côi của ${orphans} tài liệu.`);
  if (failed.length > 0) {
    console.log(`${failed.length} tài liệu lỗi (vector cũ được giữ nguyên):`);
    console.table(failed);
    process.exitCode = 1;
  }

  // 3) Kiểm tra lại độ lệch
  const { problems } = await computeSyncDrift();
  if (problems.length === 0) console.log('Đồng bộ: OK, Postgres và ChromaDB khớp nhau.');
  else {
    console.log(`Vẫn còn ${problems.length} điểm lệch:`);
    console.table(problems);
    process.exitCode = 1;
  }
} catch (error) {
  console.error('Reindex thất bại:', error.message);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}