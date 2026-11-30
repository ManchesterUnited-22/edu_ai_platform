// Thông tin cá nhân
import { Router } from 'express';
import { changePassword } from '../controllers/user.controller.js';
import { authenticate } from '../middlewares/auth.js';
import { changePasswordRateLimiter } from '../middlewares/rateLimit.js';
import { validate } from '../middlewares/validate.js';
import { changePasswordSchema } from '../validators/auth.validator.js';

const router = Router();

router.patch(
  '/me/password',
  authenticate,
  changePasswordRateLimiter,
  validate(changePasswordSchema),
  changePassword,
);

export default router;