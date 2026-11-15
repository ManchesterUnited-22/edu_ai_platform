// Đăng ký, đăng nhập, refresh token
import { Router } from 'express';
import {
  confirmMfaSetup,
  approveEmailLogin,
  login,
  me,
  register,
  setupMfa,
  verifyEmailLogin,
  verifyMfaLogin,
} from '../controllers/auth.controller.js';
import { authenticate } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import {
  loginSchema,
  mfaCodeSchema,
  mfaTokenSchema,
  emailLoginChallengeSchema,
  registerSchema,
} from '../validators/auth.validator.js';

const router = Router();

router.post('/register', validate(registerSchema), register);
router.post('/login', validate(loginSchema), login);
router.post('/login/verify-email', validate(emailLoginChallengeSchema), verifyEmailLogin);
router.get('/login-approval', approveEmailLogin);
router.post('/mfa/setup', validate(mfaTokenSchema), setupMfa);
router.post('/mfa/confirm', validate(mfaCodeSchema), confirmMfaSetup);
router.post('/mfa/verify', validate(mfaCodeSchema), verifyMfaLogin);
router.get('/me', authenticate, me);

export default router;
