// Nạp tài liệu chuẩn vào một bài học: trích text + chunk -> duyệt -> embed -> đưa vào ChromaDB
// Cách dùng: npm run ingest -- --file ../data/toan12-ch1.pdf --class "Toán 12" --topic "Tính đơn điệu của hàm số"
import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import prisma from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { processDocument } from '../src/services/ingestion/pipeline.js';
import { publishDocument, reviewDocument } from '../src/services/publishing/publishService.js';

const MIME = {
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

const { values } = parseArgs({
  options: {
    file: { type: 'string' },
    class: { type: 'string' },
    topic: { type: 'string' },
  },
});

async function main() {
  if (!values.file || !values.class || !values.topic) {
    throw new Error('Cách dùng: npm run ingest -- --file <đường dẫn> --class "Toán 12" --topic "Tên bài"');
  }
  const ext = path.extname(values.file).toLowerCase();
  const mimeType = MIME[ext];
  if (!mimeType) throw new Error(`Không hỗ trợ định dạng ${ext} (chỉ PDF, DOCX, PNG, JPG)`);

  const cls = await prisma.class.findFirst({ where: { name: values.class } });
  if (!cls) throw new Error(`Không tìm thấy môn học "${values.class}"`);

  const topic = await prisma.topic.findUnique({
    where: { classId_name: { classId: cls.id, name: values.topic } },
  });
  if (!topic) throw new Error(`Không tìm thấy bài "${values.topic}" trong "${cls.name}"`);

  await fs.mkdir(env.UPLOAD_DIR, { recursive: true });
  const stored = `${randomUUID()}${ext}`;
  await fs.copyFile(values.file, path.join(env.UPLOAD_DIR, stored));

  const doc = await prisma.document.create({
    data: {
      classId: cls.id,
      topicId: topic.id,
      scope: 'standard',
      fileName: path.basename(values.file),
      filePath: stored,
      mimeType,
    },
  });

  const result = await processDocument(doc.id);
  if (!result.ok) throw new Error(`Xử lý tài liệu lỗi: ${result.message ?? result.reason}`);

  await reviewDocument(doc.id);
  await publishDocument(doc.id);
  console.log(`Xong: ${result.chunkCount} đoạn đã vào kho chuẩn của bài "${topic.name}"`);
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());