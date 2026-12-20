// [HS] Tiến độ cá nhân
import { Router } from 'express';
import { myHistory, myProgress } from '../controllers/progress.controller.js';
import { authenticate } from '../middlewares/auth.js';
import { requireClassMember } from '../middlewares/classAccess.js';

const router = Router();

router.get('/classes/:classId/progress', authenticate, requireClassMember, myProgress);
router.get('/classes/:classId/history', authenticate, requireClassMember, myHistory);

export default router;