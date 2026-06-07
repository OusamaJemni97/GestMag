import express from 'express';
import rateLimit from 'express-rate-limit';
import { login, refreshToken, logout, getMe, verifyEmail } from '../controllers/authController.js';
import { authentificationToken } from '../middleware/authToken.js';

const router = express.Router();

// Rate limiter لتسجيل الدخول (5 محاولات كل 15 دقيقة)
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { success: false, message: 'Trop de tentatives. Réessayez dans 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * مسارات المصادقة (Authentication Routes)
 * تبدأ جميعها بـ /api/auth
 */

// مسار تسجيل الدخول - POST /api/auth/login
router.post('/login', loginLimiter, login);

// مسار التحقق من الإيميل - GET /api/auth/verify-email/:token
router.get('/verify-email/:token', verifyEmail);

// مسار تجديد رمز الوصول باستخدام Refresh Token - POST /api/auth/refresh-token
router.post('/refresh-token', refreshToken);

// مسار تسجيل الخروج وإبطال الرموز - POST /api/auth/logout
router.post('/logout', logout);

// مسار جلب بيانات المستخدم الحالي - GET /api/auth/me
// يتم حمايته بواسطة authentificationToken للتأكد من أن المستخدم مسجل دخوله
router.get('/me', authentificationToken, getMe);

export default router;