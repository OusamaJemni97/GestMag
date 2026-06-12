import express  from 'express';
import http     from 'http';
import dotenv   from 'dotenv';
import cors     from 'cors';
import './config/db.js';  // استيراد وإعداد الاتصال بقاعدة البيانات مباشرة
import authRoutes from './routes/authRoutes.js';
import gestionUsersRoutes from './routes/gestionUsersRoutes.js';
import gestionProduitRoutes from './routes/gestionProduitRoutes.js';
import profileRoutes from './routes/profileRoutes.js';
import categorieRoutes from './routes/categorieRoutes.js';
import fournisseurRoutes from './routes/fournisseurRoutes.js';
import bonReceptionRoutes from './routes/bonReceptionRoutes.js';
import trackingRoutes from './routes/trackingRoutes.js';
import alertRoutes from './routes/alertRoutes.js';
import { authentificationToken } from './middleware/authToken.js';
import { initSocket } from './services/socketService.js';
import { startCronJobs } from './services/cronService.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// تحميل متغيرات البيئة من ملف .env
dotenv.config();

const app = express();
const server = http.createServer(app);

// استخدام CORS للسماح بالطلبات من المصادر المسموح بها
const corsOrigins = process.env.FRONTEND_URL ? process.env.FRONTEND_URL.split(',') : ['http://localhost:5173', 'http://localhost:3000'];
app.use(cors({ origin: corsOrigins, credentials: true }));
// تفعيل معالجة البيانات المرسلة بصيغة JSON
app.use(express.json());

// Serving uploaded files
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

/**
 * تسجيل المسارات (Routes)
 */

// مسارات الملف الشخصي للمستخدمين العاديين
app.use('/api/profile', authentificationToken, profileRoutes);

// مسارات إدارة المستخدمين - محمية بكلمة مرور (Token)
app.use('/api/gestionUsers', authentificationToken, gestionUsersRoutes);

// مسارات إدارة المنتجات - محمية بكلمة مرور (Token)
app.use('/api/gestionProduits', authentificationToken, gestionProduitRoutes);

// مسارات إدارة الفئات - محمية بكلمة مرور (Token)
app.use('/api/categories', authentificationToken, categorieRoutes);

// مسارات إدارة الموردين - محمية بكلمة مرور (Token)
app.use('/api/fournisseurs', authentificationToken, fournisseurRoutes);

// مسارات المصادقة (تسجيل الدخول، تجديد الرمز، الخ)
app.use('/api/auth', authRoutes);

// مسارات Bon de Réception
app.use('/api/br', bonReceptionRoutes);

// مسارات تتبع المنتجات (Tracking)
app.use('/api/tracking', trackingRoutes);

// Department request routes
import demandeRoutes from './routes/demandeRoutes.js';
app.use('/api/demandes', authentificationToken, demandeRoutes);

// مسارات التنبيهات (Alertes) — محمية بكلمة مرور (Token)
app.use('/api/alertes', authentificationToken, alertRoutes);

// مسارات الإشعارات (Notifications)
import notificationRoutes from './routes/notificationRoutes.js';
app.use('/api/notifications', notificationRoutes);

// مسارات التقارير (Rapports)
import rapportRoutes from './routes/rapportRoutes.js';
app.use('/api/rapports', rapportRoutes);

// مسارات الذكاء الاصطناعي (AI Chat) — محمية بكلمة مرور (Token)
import aiRoutes from './routes/aiRoutes.js';
app.use('/api/ai', aiRoutes);

// مسار افتراضي للتأكد من أن الخادم يعمل
app.get('/', (req, res) => res.send('🚀 API Running'));

// تهيئة Socket.IO وبدء الخدمات المجدولة
const io = initSocket(server);
startCronJobs();

// ماسك الأخطاء العام — يعيد JSON دائماً بدل HTML
app.use((err, req, res, next) => {
  console.error('❌ Unhandled error:', err);
  res.status(500).json({ success: false, message: 'Erreur serveur interne' });
});

// بدء تشغيل الخادم على المنفذ المحدد
const PORT = process.env.PORT;
server.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);
});