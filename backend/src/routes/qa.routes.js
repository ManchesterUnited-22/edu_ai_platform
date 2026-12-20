// [HS] Hỏi-đáp RAG có trích dẫn
import { Router } from 'express';
import { ask, history } from '../controllers/qa.controller.js';
import { authenticate } from '../middlewares/auth.js';
import { requireClassMember } from '../middlewares/classAccess.js';
import { qaDailyQuota } from '../middlewares/qaDailyQuota.js';
import { qaRateLimiter } from '../middlewares/rateLimit.js';
import { validate } from '../middlewares/validate.js';
import { askQuestionSchema } from '../validators/qa.validator.js';

const router = Router();

router.post(
  '/classes/:classId/qa',
  authenticate,
  requireClassMember,
  qaRateLimiter,
  qaDailyQuota,
  validate(askQuestionSchema),
  ask,
);
router.get('/classes/:classId/qa/history', authenticate, requireClassMember, history);

export default router;