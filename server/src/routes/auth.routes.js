import { Router } from 'express';
import {
  changePassword,
  getMe,
  login,
  logout,
  register,
  resendVerification,
  updateAccount,
  verifyEmail
} from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { authLimiter } from '../middleware/security.js';
import { validate } from '../middleware/validate.js';
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateAccountSchema,
  verifyEmailSchema
} from '../validators/auth.schemas.js';

const router = Router();

router.post('/register', authLimiter, validate(registerSchema), register);
router.post('/login', authLimiter, validate(loginSchema), login);
router.post('/verify-email', validate(verifyEmailSchema), verifyEmail);
router.get('/verify-email', verifyEmail);

router.post('/logout', requireAuth, logout);
router.get('/me', requireAuth, getMe);
router.post('/resend-verification', requireAuth, authLimiter, resendVerification);
router.patch('/account', requireAuth, validate(updateAccountSchema), updateAccount);
router.patch('/password', requireAuth, validate(changePasswordSchema), changePassword);

export default router;
