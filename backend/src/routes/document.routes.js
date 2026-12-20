// [HS] Xem tài liệu (kho chuẩn đã xuất bản + tài liệu của chính mình)
import { Router } from 'express';
import {
  getDocument, listDocuments, removeDocument, uploadPersonalDocument, viewDocumentFile,
} from '../controllers/document.controller.js';
import { authenticate } from '../middlewares/auth.js';
import { requireClassMember } from '../middlewares/classAccess.js';
import { uploadSingleFile } from '../middlewares/upload.js';
import { uploadDailyQuota } from '../middlewares/usageQuota.js';

const router = Router();

router.get('/classes/:classId/documents', authenticate, requireClassMember, listDocuments);
router.get('/documents/:documentId', authenticate, getDocument);
router.get('/documents/:documentId/view', authenticate, viewDocumentFile);
router.get('/documents/:documentId/file', authenticate, viewDocumentFile);

router.post(
  '/classes/:classId/documents',
  authenticate, requireClassMember, uploadDailyQuota, uploadSingleFile, uploadPersonalDocument,
);
router.delete('/documents/:documentId', authenticate, removeDocument);

export default router;