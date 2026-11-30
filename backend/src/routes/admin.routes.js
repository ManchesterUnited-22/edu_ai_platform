// [Admin] Duyệt giáo viên và xem nhật ký bảo mật
import { Router } from 'express';
import { listSecurityEvents, listTeachers, reviewTeacher } from '../controllers/admin.controller.js';
import { authenticate } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/rbac.js';

const router = Router();
router.use(authenticate, requireRole('admin'));
router.get('/teacher-approvals', listTeachers);
router.patch('/teacher-approvals/:userId', reviewTeacher);
router.get('/security-events', listSecurityEvents);

export default router;