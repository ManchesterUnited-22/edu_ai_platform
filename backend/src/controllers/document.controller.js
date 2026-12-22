import path from 'node:path';
import mammoth from 'mammoth';
import prisma from '../config/db.js';
import { AppError } from '../utils/AppError.js';
import { resolveUploadPath } from '../utils/files.js';
import { parsePagination } from '../utils/pagination.js';
import fs from 'node:fs/promises';
import { enqueueDocument } from '../jobs/documentQueue.js';
import { SUPPORTED_MIME_TYPES } from '../services/ingestion/pipeline.js';
import { removeDocumentVectors } from '../services/publishing/vectorSync.js';
// Không trả filePath ra ngoài (đường dẫn nội bộ của server)
export const documentSelect = {
  id: true,
  classId: true,
  topicId: true,
  scope: true,
  fileName: true,
  mimeType: true,
  processStatus: true,
  errorMessage: true,
  publishStatus: true,
  publishedAt: true,
  createdAt: true,
  _count: { select: { chunks: true } },
};

/** Học sinh đọc được: kho chuẩn đã xuất bản, hoặc tài liệu do chính mình tải lên. */
const readableBy = (userId) => ({
  OR: [
    { scope: 'standard', publishStatus: 'published' },
    { scope: 'personal', uploaderId: userId },
  ],
});

/** Tải tài liệu mà user được phép đọc; không được phép thì coi như không tồn tại. */
export async function loadDocumentForUser(documentId, user) {
  const doc = await prisma.document.findFirst({
    where: { id: documentId, ...readableBy(user.id) },
  });
  if (!doc) throw new AppError('Không tìm thấy tài liệu', 404, 'DOCUMENT_NOT_FOUND');
  return doc;
}

export const listDocuments = async (req, res, next) => {
  try {
    const { skip, take } = parsePagination(req.query);
    const where = { classId: req.classRecord.id, ...readableBy(req.user.id) };
    if (typeof req.query.topicId === 'string') where.topicId = req.query.topicId;

    const documents = await prisma.document.findMany({
      where,
      select: documentSelect,
      orderBy: { createdAt: 'desc' },
      skip,
      take,
    });
    return res.json({ documents });
  } catch (error) {
    return next(error);
  }
};

export const getDocument = async (req, res, next) => {
  try {
    const doc = await loadDocumentForUser(req.params.documentId, req.user);
    const [document, chunks] = await Promise.all([
      prisma.document.findUnique({ where: { id: doc.id }, select: documentSelect }),
      prisma.chunk.findMany({
        where: { documentId: doc.id },
        orderBy: { chunkIndex: 'asc' },
        select: { id: true, chunkIndex: true, pageNumber: true, text: true },
      }),
    ]);
    return res.json({ document, chunks });
  } catch (error) {
    return next(error);
  }
};

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const pageHtml = (body) => `<!doctype html><html lang="vi"><head><meta charset="utf-8"><style>
body{font:16px/1.7 system-ui,'Segoe UI',Roboto,Arial,'Noto Sans',sans-serif;color:#1f2a3c;max-width:760px;margin:0 auto;padding:32px 24px}
img{max-width:100%;height:auto}
table{border-collapse:collapse;width:100%}
td,th{border:1px solid #cbd5e1;padding:6px 10px;vertical-align:top}
h1,h2,h3{line-height:1.3}
</style></head><body>${body}</body></html>`;

/** Cho xem file gốc: PDF/ảnh trả nguyên file, DOCX chuyển sang HTML. */
export const viewDocumentFile = async (req, res, next) => {
  try {
    const doc = await loadDocumentForUser(req.params.documentId, req.user);
    const filePath = path.resolve(resolveUploadPath(doc.filePath));

    if (doc.mimeType === DOCX_MIME) {
      const { value } = await mammoth.convertToHtml({ path: filePath });
      res.setHeader(
        'Content-Security-Policy',
        "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:",
      );
      res.setHeader('X-Content-Type-Options', 'nosniff');
      return res.type('html').send(pageHtml(value));
    }

    res.setHeader(
      'Content-Disposition',
      `inline; filename*=UTF-8''${encodeURIComponent(doc.fileName)}`,
    );
    return res.type(doc.mimeType).sendFile(filePath);
  } catch (error) {
    return next(error);
  }
};
export const uploadPersonalDocument = async (req, res, next) => {
  try {
    const { file } = req;
    if (!SUPPORTED_MIME_TYPES[file.mimetype]) {
      await fs.unlink(file.path).catch(() => {});
      throw new AppError('Chỉ hỗ trợ PDF, DOCX, PNG, JPG', 400, 'UNSUPPORTED_FILE_TYPE');
    }
    const document = await prisma.document.create({
      data: {
        classId: req.classRecord.id,
        scope: 'personal',
        uploaderId: req.user.id,
        fileName: file.originalname,
        filePath: file.filename,
        mimeType: file.mimetype,
      },
      select: documentSelect,
    });
    enqueueDocument(document.id);
    return res.status(202).json({ document });
  } catch (error) {
    return next(error);
  }
};

export const removeDocument = async (req, res, next) => {
  try {
    const doc = await prisma.document.findFirst({
      where: { id: req.params.documentId, scope: 'personal', uploaderId: req.user.id },
    });
    if (!doc) throw new AppError('Không tìm thấy tài liệu', 404, 'DOCUMENT_NOT_FOUND');
    await removeDocumentVectors(doc.id);
    await prisma.document.delete({ where: { id: doc.id } });
    await fs.unlink(resolveUploadPath(doc.filePath)).catch(() => {});
    return res.status(204).send();
  } catch (error) {
    return next(error);
  }
};