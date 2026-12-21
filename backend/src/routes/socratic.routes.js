// [HS] Giải bài từng bước Socratic
import { Router } from 'express';
import { solveStep } from '../controllers/socratic.controller.js';
import { authenticate } from '../middlewares/auth.js';
import { requireClassMember } from '../middlewares/classAccess.js';
import { qaRateLimiter } from '../middlewares/rateLimit.js';
import { socraticDailyQuota } from '../middlewares/usageQuota.js';
import { validate } from '../middlewares/validate.js';
import { socraticSchema } from '../validators/qa.validator.js';

const router = Router();

router.post(
  '/classes/:classId/socratic',
  authenticate,
  requireClassMember,
  qaRateLimiter,
  validate(socraticSchema),
  socraticDailyQuota,
  validate(socraticSchema),
  solveStep,
);

export default router;