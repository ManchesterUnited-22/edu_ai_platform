import {
  getDocument, listDocuments, removeDocument, uploadPersonalDocument, viewDocumentFile,
} from '../controllers/document.controller.js';
import { uploadSingleFile } from '../middlewares/upload.js';
import { uploadDailyQuota } from '../middlewares/usageQuota.js';

router.post(
  '/classes/:classId/documents',
  authenticate, requireClassMember, uploadDailyQuota, uploadSingleFile, uploadPersonalDocument,
);
router.delete('/documents/:documentId', authenticate, removeDocument);