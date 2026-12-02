// Đăng ký, đăng nhập (giáo viên/admin có thêm OTP email)
import { Router } from 'express';
import {
  changePassword,
  login,
  logoutAll,
  me,
  register,
  verifyEmailLogin,
} from '../controllers/auth.controller.js';
import { authenticate } from '../middlewares/auth.js';
import {
  changePasswordRateLimiter,
  loginRateLimiter,
  otpRateLimiter,
  registerRateLimiter,
} from '../middlewares/rateLimit.js';
import { validate } from '../middlewares/validate.js';
import {
  changePasswordSchema,
  emailLoginChallengeSchema,
  loginSchema,
  registerSchema,
} from '../validators/auth.validator.js';

const router = Router();

router.post('/register', registerRateLimiter, validate(registerSchema), register);
router.post('/login', loginRateLimiter, validate(loginSchema), login);
router.post('/login/verify-email', otpRateLimiter, validate(emailLoginChallengeSchema), verifyEmailLogin);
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