// [HS] Cây Chương → Bài của một môn học
import { Router } from 'express';
import { list } from '../controllers/topic.controller.js';
import { authenticate } from '../middlewares/auth.js';
import { requireClassMember } from '../middlewares/classAccess.js';

const router = Router();

router.get('/classes/:classId/topics', authenticate, requireClassMember, list);

export default router;