import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
dotenv.config();

/**
 * إعداد ناقل البريد الإلكتروني المركزي
 * يستخدم الإعدادات الموجودة في ملف .env لإرسال رسائل بريد حقيقية
 */
const transporter = nodemailer.createTransport({
  host: process.env.MAIL_HOST || 'smtp.gmail.com',
  port: process.env.MAIL_PORT || 587,
  secure: false, // true لـ 465، false لـ 587
  auth: {
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASS, // استخدم كلمة مرور التطبيق (App Password) لـ Gmail
  },
});

// التحقق من صحة الاتصال عند التشغيل
transporter.verify((error, success) => {
  if (error) {
    console.warn('⚠️ Mailer Warning:', error.message);
  } else {
    console.log('📧 Mailer is ready to send logs');
  }
});

export default transporter;
