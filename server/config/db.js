import mysql from 'mysql2';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: resolve(__dirname, '../.env') });

/**
 * إعداد الاتصال بقاعدة البيانات MySQL
 * يتم جلب الإعدادات من ملف .env لضمان الأمان
 */
const sslConfig = process.env.DB_SSL === 'REQUIRED'
  ? { ssl: { rejectUnauthorized: false } }
  : {};

const pool = mysql.createPool({
  host:              process.env.DB_HOST,
  user:              process.env.DB_USER,
  password:          process.env.DB_PASSWORD,
  database:          process.env.DB_NAME,
  port:              process.env.DB_PORT || 3306,
  connectionLimit:   10,
  waitForConnections: true,
  queueLimit:        0,
  connectTimeout:    30000,
  ...sslConfig,
});

// Vérification initiale
pool.getConnection((err, conn) => {
  if (err) {
    console.error('⚠️ MySQL initial connection failed (will retry on demand):', err.message);
  } else {
    console.log('✅ MySQL Connected');
    conn.release();
  }
});

const db = pool;

export default db;