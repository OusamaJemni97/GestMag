import express  from 'express';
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
import { authentificationToken } from './middleware/authToken.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// تحميل متغيرات البيئة من ملف .env
dotenv.config();

const app = express();

// استخدام CORS للسماح بالطلبات من مصادر مختلفة (مثل واجهة المستخدم)
app.use(cors());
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

// مسار افتراضي للتأكد من أن الخادم يعمل
app.get('/', (req, res) => res.send('🚀 API Running'));

// بدء تشغيل الخادم على المنفذ المحدد
const PORT = process.env.PORT;
app.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);
});