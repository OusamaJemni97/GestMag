import db from '../config/db.js';
import { createNotification } from '../services/notificationService.js';

// ─── طلب تعديل المعلومات الشخصية من طرف المستخدم ───
// يقوم المستخدم بإرسال بياناته الجديدة (الاسم، اللقب، الإيميل) دون تطبيقها مباشرة
// بل تُحفظ في جدول انتظار حتى يوافق عليها المدير (Administrateur)
export const requestProfileUpdate = (req, res) => {
  const userId = req.user.id; // جلب هوية المستخدم من الـ Access Token (يتم التحقق منه عبر authToken.js)
  const { nouveau_nom, nouveau_prenom, nouvel_email } = req.body;

  // 1. التحقق من أن الحقول المطلوبة مملوءة
  if (!nouveau_nom || !nouvel_email) {
    return res.status(400).json({ success: false, message: 'Nom et email sont obligatoires.' });
  }

  // 2. التحقق من عدم وجود طلب آخر معلق (EN_ATTENTE) لنفس المستخدم
  //    نمنع المستخدم من إرسال طلبات متعددة في نفس الوقت
  db.query(
    "SELECT id FROM profile_update_requests WHERE user_id = ? AND statut = 'EN_ATTENTE'",
    [userId],
    (err, results) => {
      if (err) {
        console.error('❌ Erreur vérification demande:', err);
        return res.status(500).json({ success: false, message: 'Erreur serveur.' });
      }

      // إذا كان هناك طلب معلق، نرفض إنشاء طلب جديد
      if (results.length > 0) {
        return res.status(409).json({
          success: false,
          message: 'Vous avez déjà une demande en attente. Merci de patienter.',
        });
      }

      // 3. حفظ الطلب الجديد في جدول الانتظار
      db.query(
        'INSERT INTO profile_update_requests (user_id, nouveau_nom, nouveau_prenom, nouvel_email) VALUES (?, ?, ?, ?)',
        [userId, nouveau_nom, nouveau_prenom || null, nouvel_email],
        (err, result) => {
          if (err) {
            console.error('❌ Erreur création demande:', err);
            return res.status(500).json({ success: false, message: 'Erreur lors de la soumission.' });
          }

          createNotification('profil_demande', 'Demande de modification de profil soumise', { type: 'profil', id: result.insertId });

          res.status(201).json({
            success: true,
            message: 'Votre demande de mise à jour a été soumise. En attente d\'approbation.',
            data: { id: result.insertId },
          });
        }
      );
    }
  );
};

// ─── جلب الطلبات التي أرسلها المستخدم الحالي ───
// يتيح للمستخدم أن يرى حالة طلباته (EN_ATTENTE / APPROUVE / REJETE)
export const getMyProfileRequests = (req, res) => {
  const userId = req.user.id;

  db.query(
    'SELECT id, nouveau_nom, nouveau_prenom, nouvel_email, statut, created_at FROM profile_update_requests WHERE user_id = ? ORDER BY created_at DESC',
    [userId],
    (err, results) => {
      if (err) {
        console.error('❌ Erreur getMyProfileRequests:', err);
        return res.status(500).json({ success: false, message: 'Erreur serveur.' });
      }
      res.status(200).json({ success: true, data: results });
    }
  );
};

// ─── تغيير كلمة المرور للمستخدم الحالي ───
export const changePassword = (req, res) => {
  const userId = req.user.id;
  const { ancienMotDePasse, nouveauMotDePasse } = req.body;

  // التحقق من أن جميع الحقول مملوءة
  if (!ancienMotDePasse || !nouveauMotDePasse) {
    return res.status(400).json({ success: false, message: 'Tous les champs sont obligatoires.' });
  }

  // 1. جلب كلمة المرور الحالية للتأكد من صحتها
  db.query('SELECT password FROM users WHERE id = ?', [userId], async (err, results) => {
    if (err) return res.status(500).json({ success: false, message: 'Erreur serveur.' });
    if (results.length === 0) return res.status(404).json({ success: false, message: 'Utilisateur non trouvé.' });

    const bcrypt = await import('bcrypt');
    // مقارنة كلمة المرور القديمة المدخلة مع الكلمة المشفرة في قاعدة البيانات
    const isMatch = await bcrypt.default.compare(ancienMotDePasse, results[0].password);

    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Ancien mot de passe incorrect.' });
    }

    // 2. التحقق من طول كلمة المرور الجديدة (يجب أن تكون 8 أحرف على الأقل)
    if (nouveauMotDePasse.length < 8) {
      return res.status(400).json({ success: false, message: 'Le nouveau mot de passe doit contenir au moins 8 caractères.' });
    }

    // 3. تشفير وحفظ كلمة المرور الجديدة في قاعدة البيانات
    const hashed = await bcrypt.default.hash(nouveauMotDePasse, 10);
    db.query('UPDATE users SET password = ? WHERE id = ?', [hashed, userId], (err) => {
      if (err) return res.status(500).json({ success: false, message: 'Erreur lors de la mise à jour.' });
      res.status(200).json({ success: true, message: 'Mot de passe modifié avec succès.' });
    });
  });
};
