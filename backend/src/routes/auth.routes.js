import { Router } from 'express';
import { changePassword, login, logoutAll, me, register } from '../controllers/auth.controller.js';
import { authenticate } from '../middlewares/auth.js';
import {
  changePasswordRateLimiter,
  loginRateLimiter,
  registerRateLimiter,
} from '../middlewares/rateLimit.js';
import { validate } from '../middlewares/validate.js';
import { changePasswordSchema, loginSchema, registerSchema } from '../validators/auth.validator.js';

const router = Router();

router.post('/register', registerRateLimiter, validate(registerSchema), register);
router.post('/login', loginRateLimiter, validate(loginSchema), login);
router.get('/me', authenticate, me);
router.post(
  '/change-password',
  authenticate,
  changePasswordRateLimiter,
  validate(changePasswordSchema),
  changePassword,
);
router.post('/logout-all', authenticate, logoutAll);

export default router;