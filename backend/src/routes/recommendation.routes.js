// [HS] Gợi ý ôn tập theo chủ đề yếu
import { Router } from 'express';
import { recommendations } from '../controllers/recommendation.controller.js';
import { authenticate } from '../middlewares/auth.js';
import { requireClassMember } from '../middlewares/classAccess.js';

const router = Router();

router.get('/classes/:classId/recommendations', authenticate, requireClassMember, recommendations);

export default router;