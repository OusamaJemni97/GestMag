import mysql from 'mysql2';
import dotenv from 'dotenv';

// تحميل متغيرات البيئة
dotenv.config();

/**
 * إعداد الاتصال بقاعدة البيانات MySQL
 * يتم جلب الإعدادات من ملف .env لضمان الأمان
 */
const db = mysql.createConnection({
  host:     process.env.DB_HOST,
  user:     process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

// محاولة الاتصال والتحقق من النجاح
db.connect((err) => {
  if (err) {
    console.error('❌ MySQL Error:', err.message);
    process.exit(1); // إيقاف التطبيق في حال فشل الاتصال
  }
  console.log('✅ MySQL Connected');
});

export default db;