// [HS] Tiến độ cá nhân, lộ trình học, bài đến hạn ôn
import { Router } from 'express';
import { learningMap, myHistory, myProgress, reviewDue } from '../controllers/progress.controller.js';
import { authenticate } from '../middlewares/auth.js';
import { requireClassMember } from '../middlewares/classAccess.js';

const router = Router();

router.get('/classes/:classId/progress', authenticate, requireClassMember, myProgress);
router.get('/classes/:classId/history', authenticate, requireClassMember, myHistory);
router.get('/classes/:classId/learning-map', authenticate, requireClassMember, learningMap);
router.get('/classes/:classId/review-due', authenticate, requireClassMember, reviewDue);

export default router;