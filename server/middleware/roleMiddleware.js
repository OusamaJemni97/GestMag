import db from '../config/db.js';

// وسيط (Middleware) للتحقق من صلاحيات المستخدم بناءً على أدواره
export const authorize = (...allowedRoles) => {
  console.log('التحقق من الأدوار المسموح بها:', allowedRoles);
  return (req, res, next) => {
    // الحصول على معرف المستخدم من الطلب (تم وضعه بواسطة authentificationToken)
    const userId = req.user.id;

    // استعلام لجلب أدوار المستخدم من قاعدة البيانات
    const query = `
      SELECT r.nom FROM roles r
      INNER JOIN user_roles ur ON ur.role_id = r.id
      WHERE ur.user_id = ?
    `;

    db.query(query, [userId], (err, results) => {
      if (err) {
        console.error(' خطأ في التحقق من الصلاحيات:', err);
        return res.status(500).json({ message: 'Erreur serveur' });
      }

      // استخراج أسماء الأدوار في مصفوفة
      const userRoles = results.map(r => r.nom);
      console.log('أدوار المستخدم:', userRoles);
      // التحقق مما إذا كان المستخدم يمتلك أحد الأدوار المسموح بها
      const hasRole = allowedRoles.some(role => userRoles.includes(role));

      if (!hasRole) {
        // إذا لم يكن لديه الصلاحية، يتم إرجاع خطأ 403 (Forbidden)
        return res.status(403).json({ message: 'Accès interdit : rôle insuffisant' });
      }

      // إذا كان لديه الصلاحية، يتم الانتقال للخطوة التالية (المتحكم)
      next();
    });
  };
};
