// [GV] Upload/quản lý/xuất bản tài liệu, [HS] xem tài liệu đã công bố
import { Router } from 'express';
import {
  deleteDocument,
  getDocument,
  listDocuments,
  reprocessDocument,
  uploadDocument,
  viewDocumentFile,
} from '../controllers/document.controller.js';
import {
  publish,
  review,
  unpublish,
  updateChunk,
} from '../controllers/documentPublish.controller.js';
import { authenticate } from '../middlewares/auth.js';
import { requireClassMember, requireOwnedClass } from '../middlewares/classAccess.js';
import { requireRole } from '../middlewares/rbac.js';
import { requireVerifiedTeacher } from '../middlewares/teacherVerification.js';
import { uploadSingleFile } from '../middlewares/upload.js';
import { validate } from '../middlewares/validate.js';
import { updateChunkSchema } from '../validators/document.validator.js';

const router = Router();
const teacherOnly = [authenticate, requireRole('teacher')];

// Thứ tự quan trọng: xác thực -> phân quyền -> kiểm tra lớp -> MỚI nhận file
router.post(
  '/classes/:classId/documents',
  ...teacherOnly,
  requireOwnedClass,
  uploadSingleFile,
  uploadDocument,
);
router.get(
  '/classes/:classId/documents',
  authenticate,
  requireRole('teacher', 'student'),
  requireClassMember,
  listDocuments,
);
router.get('/documents/:documentId', authenticate, requireRole('teacher', 'student'), getDocument);
router.get('/documents/:documentId/view', authenticate, requireRole('teacher', 'student'), viewDocumentFile);
router.get('/documents/:documentId/file', authenticate, requireRole('teacher', 'student'), viewDocumentFile);
router.delete('/documents/:documentId', ...teacherOnly, deleteDocument);

// Bước duyệt bắt buộc -> xuất bản -> thu hồi
router.post('/documents/:documentId/review', ...teacherOnly, review);
router.post('/documents/:documentId/publish', ...teacherOnly, requireVerifiedTeacher, publish);
router.post('/documents/:documentId/unpublish', ...teacherOnly, requireVerifiedTeacher, unpublish);
router.post('/documents/:documentId/reprocess', ...teacherOnly, reprocessDocument);
router.patch(
  '/documents/:documentId/chunks/:chunkId',
  ...teacherOnly,
  validate(updateChunkSchema),
  updateChunk,
);

export default router;