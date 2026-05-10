import jwt from 'jsonwebtoken';

/**
 * وسيط (Middleware) للتحقق من صحة رمز الوصول (Access Token)
 * يتم استخدامه لحماية المسارات التي تتطلب تسجيل الدخول
 */
export const authentificationToken = (req, res, next) => {
    // الحصول على الرمز من ترويسة الطلب (Authorization Header)
    const authHeader = req.headers['authorization'];
    // استخراج الرمز من الترويسة (يكون عادةً: Bearer TOKEN)
    const token = authHeader && authHeader.split(' ')[1];

    // إذا لم يوجد رمز، يتم إرجاع خطأ 401 (غير مصرح له)
    if (!token) return res.status(401).json({ message: 'Token manquant' });

    // التحقق من صحة الرمز وفك تشفيره
    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
        // إذا كان الرمز غير صحيح أو منتهي الصلاحية، يتم إرجاع خطأ 403 (Forbidden)
        if (err) return res.status(403).json({ message: 'Token invalide' });

        // تخزين بيانات المستخدم المستخرجة من الرمز في كائن الطلب (req.user)
        // ليتم استخدامها في الخطوات التالية (مثل معرف المستخدم id)
        req.user = user;

        // الانتقال للخطوة التالية (المتحكم أو وسيط آخر)
        next();
    });
}
