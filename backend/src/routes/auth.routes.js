import { Router } from 'express';
import {
  changePassword,
  forgotPassword,
  login,
  logoutAll,
  me,
  register,
  resetPassword,
  verifyResetOtp,
} from '../controllers/auth.controller.js';
import { authenticate } from '../middlewares/auth.js';
import {
  changePasswordRateLimiter,
  forgotPasswordRateLimiter,
  loginRateLimiter,
  registerRateLimiter,
  resetPasswordRateLimiter,
} from '../middlewares/rateLimit.js';
import { validate } from '../middlewares/validate.js';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyResetOtpSchema,
} from '../validators/auth.validator.js';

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

router.post(
  '/forgot-password',
  forgotPasswordRateLimiter,
  validate(forgotPasswordSchema),
  forgotPassword,
);
router.post(
  '/verify-reset-otp',
  resetPasswordRateLimiter,
  validate(verifyResetOtpSchema),
  verifyResetOtp,
);
router.post(
  '/reset-password',
  resetPasswordRateLimiter,
  validate(resetPasswordSchema),
  resetPassword,
);

export default router;