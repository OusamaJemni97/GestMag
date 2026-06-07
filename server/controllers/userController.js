import express from 'express';
const router = express.Router();

import db from '../config/db.js';
import crypto from 'crypto';
import transporter from '../config/mailer.js';
import { createNotification } from '../services/notificationService.js';

// ─── جلب جميع المستخدمين مع أدوارهم ───
export const getUsers = (req, res) => {
  // استعلام لجلب جميع المستخدمين وربطهم بالأدوار الخاصة بهم
  const query = `
    SELECT 
      u.id, u.nom, u.prenom, u.email, u.statut, u.created_at,
      GROUP_CONCAT(r.nom SEPARATOR ', ') AS roles
    FROM users u
    LEFT JOIN user_roles ur ON ur.user_id = u.id
    LEFT JOIN roles r       ON r.id = ur.role_id
    GROUP BY u.id
    ORDER BY u.created_at DESC
  `;

  db.query(query, (err, results) => {
    if (err) {
      console.error('❌ Erreur getUsers:', err);
      return res.status(500).json({ success: false, message: 'Erreur serveur' });
    }
    res.status(200).json({ success: true, data: results });
  });
};

// ─── جلب جميع الأدوار المتاحة ───
export const getRoles = (req, res) => {
  const query = 'SELECT id, nom FROM roles';
  db.query(query, (err, results) => {
    if (err) {
      console.error('❌ Erreur getRoles:', err);
      return res.status(500).json({ success: false, message: 'Erreur serveur' });
    }
    res.status(200).json({ success: true, data: results });
  });
};

// ─── جلب مستخدم واحد بالـ ID ───
export const getUserById = (req, res) => {
  // استخراج الـ ID من مسار الطلب
  const { id } = req.params;

  // استعلام خاص لجلب تفاصيل مستخدم واحد بناءً على معرفه
  const query = `
    SELECT 
      u.id, u.nom, u.prenom, u.email, u.statut, u.created_at,
      GROUP_CONCAT(r.nom SEPARATOR ', ') AS roles
    FROM users u
    LEFT JOIN user_roles ur ON ur.user_id = u.id
    LEFT JOIN roles r       ON r.id = ur.role_id
    WHERE u.id = ?
    GROUP BY u.id
  `;

  db.query(query, [id], (err, results) => {
    if (err) {
      console.error('❌ Erreur getUserById:', err);
      return res.status(500).json({ success: false, message: 'Erreur serveur' });
    }
    if (results.length === 0)
      return res.status(404).json({ success: false, message: 'Utilisateur non trouvé' });

    res.status(200).json({ success: true, data: results[0] });
  });
};

// ─── إنشاء مستخدم جديد (Admin Only) ───
export const createUser = (req, res) => {
  // استقبال البيانات المرسلة لإنشاء مستخدم جديد
  const { nom, prenom, email, role_id } = req.body;

  // التحقق من أن جميع الحقول المطلوبة متوفرة
  if (!nom || !prenom || !email || !role_id)
    return res.status(400).json({ success: false, message: 'Champs obligatoires manquants' });

  // التحقق من أن الإيميل غير موجود مسبقاً في قاعدة البيانات
  db.query('SELECT id FROM users WHERE email = ?', [email], async (err, results) => {
    if (err)
      return res.status(500).json({ success: false, message: 'Erreur serveur' });

    if (results.length > 0)
      return res.status(400).json({ success: false, message: 'Email déjà existant' });

    // توليد كلمة مرور عشوائية وآمنة تلقائياً (8 رموز)
    const generatedPassword = crypto.randomBytes(4).toString('hex'); // مثال: 8a4f91b2
    // توليد رمز تحقق لإرساله بالبريد الإلكتروني
    const verificationToken = crypto.randomBytes(32).toString('hex');

    // تشفير كلمة المرور قبل حفظها
    const bcrypt = await import('bcrypt');
    const hashedPassword = await bcrypt.default.hash(generatedPassword, 10);

    const insertUser = 'INSERT INTO users (nom, prenom, email, password, statut, is_verified, verification_token) VALUES (?, ?, ?, ?, ?, ?, ?)';

    // إدخال المستخدم كحساب "نشط" لكن "غير موثق" الافتراضي
    db.query(insertUser, [nom, prenom, email, hashedPassword, 'ACTIF', false, verificationToken], (err, result) => {
      if (err) {
        console.error('❌ Erreur createUser:', err);
        return res.status(500).json({ success: false, message: 'Erreur serveur lors de la création' });
      }

      const userId = result.insertId;

      // ربط المستخدم بالدور (Role) المحدد في الطلب
      db.query('INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)', [userId, role_id], async (roleErr) => {
        if (roleErr) {
          console.error('❌ Erreur user_roles:', err);
          return res.status(500).json({ success: false, message: 'Erreur attribution du rôle' });
        }

        // إعداد وتجهيز رابط التوثيق لإرساله بالإيميل
        const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
        const verificationLink = `${frontendUrl}/verify-email?token=${verificationToken}`;

        try {
          // إرسال الإيميل متضمناً كلمة المرور الأولية ورابط التحقق
          let info = await transporter.sendMail({
            from: '"GestMag Admin" <admin@gestmag.com>',
            to: email,
            subject: "Vos accès et vérification de compte - GestMag",
            html: `
                    <h2>Bienvenue sur GestMag, ${prenom} !</h2>
                    <p>Un compte a été créé pour vous par l'administrateur.</p>
                    <p>Voici vos informations de connexion pour votre première visite :</p>
                    <ul>
                        <li><strong>Email :</strong> ${email}</li>
                        <li><strong>Mot de passe provisoire :</strong> ${generatedPassword}</li>
                    </ul>
                    <p>Pour activer votre compte et pouvoir vous connecter, veuillez cliquer sur le lien ci-dessous :</p>
                    <a href="${verificationLink}" style="padding: 10px 20px; background-color: #7c3aed; color: white; text-decoration: none; border-radius: 5px; display: inline-block;">Vérifier mon compte</a>
                    <br><br>
                    <p>Nous vous conseillons de changer votre mot de passe après votre première connexion.</p>
                `,
          });
          console.log("Email d'accès envoyé: %s", info.messageId);
          // nodemailer preview URL désactivé (non supporté avec SMTP Gmail)
        } catch (mailError) {
          console.error("Erreur envoi email d'accès:", mailError);
        }

        createNotification('utilisateur_cree', `Utilisateur "${prenom} ${nom}" créé`, { type: 'utilisateur', id: userId });

        // الرد بنجاح العملية
        res.status(201).json({
          success: true,
          message: 'Utilisateur créé. Un e-mail avec le mot de passe lui a été envoyé.',
          data: { id: userId, nom, prenom, email, statut: 'ACTIF' },
        });
      });
    });
  });
};

// ─── تعديل حالة المستخدم (ACTIF / INACTIF / SUPPRIME) ───
export const updateUserStatus = (req, res) => {
  const { id } = req.params;
  const { statut } = req.body;

  // التأكد من أن الحالة المرسلة صالحة ومن ضمن الخيارات المسموحة
  if (!['ACTIF', 'INACTIF', 'SUPPRIME'].includes(statut))
    return res.status(400).json({ success: false, message: 'Statut invalide' });

  // تحديث حالة المستخدم في قاعدة البيانات بناءً على معرفه
  db.query('UPDATE users SET statut = ? WHERE id = ?', [statut, id], (err, result) => {
    if (err) {
      console.error('❌ Erreur updateUserStatus:', err);
      return res.status(500).json({ success: false, message: 'Erreur serveur' });
    }
    if (result.affectedRows === 0)
      return res.status(404).json({ success: false, message: 'Utilisateur non trouvé' });

    createNotification('utilisateur_modifie', `Utilisateur (id: ${id}) : statut → ${statut}`, { type: 'utilisateur', id });

    res.status(200).json({ success: true, message: `Statut mis à jour : ${statut}` });
  });
};

// ─── تعديل بيانات المستخدم الأساسية ───
export const updateUser = (req, res) => {
  const { id } = req.params;
  const { nom, prenom, email, role_id } = req.body;

  if (!nom || !prenom || !email)
    return res.status(400).json({ success: false, message: 'Champs obligatoires manquants' });

  // تحديث المعلومات الأساسية للمستخدم في جدول المستخدمين
  db.query('UPDATE users SET nom = ?, prenom = ?, email = ? WHERE id = ?', [nom, prenom, email, id], (err, result) => {
    if (err) {
      console.error('❌ Erreur updateUser:', err);
      return res.status(500).json({ success: false, message: 'Erreur serveur' });
    }
    if (result.affectedRows === 0)
      return res.status(404).json({ success: false, message: 'Utilisateur non trouvé' });

    // إذا تم إرسال دور جديد مع التعديل، يتم تحديث جدول الأدوار (user_roles) كذلك
    if (role_id) {
      db.query('UPDATE user_roles SET role_id = ? WHERE user_id = ?', [role_id, id], (roleErr) => {
        if (roleErr) console.warn('Erreur mise à jour rôle:', roleErr);
        createNotification('utilisateur_modifie', `Utilisateur (id: ${id}) modifié`, { type: 'utilisateur', id });
        res.status(200).json({ success: true, message: 'Utilisateur mis à jour avec succès' });
      });
    } else {
      createNotification('utilisateur_modifie', `Utilisateur (id: ${id}) modifié`, { type: 'utilisateur', id });
      res.status(200).json({ success: true, message: 'Utilisateur mis à jour avec succès' });
    }
  });
};

// ─── تغيير كلمة المرور ───
export const changePassword = (req, res) => {
  const { id } = req.params;
  const { ancienMotDePasse, nouveauMotDePasse } = req.body;

  if (!ancienMotDePasse || !nouveauMotDePasse)
    return res.status(400).json({ success: false, message: 'Champs obligatoires manquants' });

  // التحقق من كلمة المرور القديمة أولاً
  db.query('SELECT password FROM users WHERE id = ?', [id], async (err, results) => {
    if (err)
      return res.status(500).json({ success: false, message: 'Erreur serveur' });

    if (results.length === 0)
      return res.status(404).json({ success: false, message: 'Utilisateur non trouvé' });

    // مطابقة كلمة المرور القديمة مع كلمة المرور المشفرة المحفوظة في القاعدة
    const bcrypt = await import('bcrypt');
    const isMatch = await bcrypt.default.compare(ancienMotDePasse, results[0].password);

    if (!isMatch)
      return res.status(400).json({ success: false, message: 'Ancien mot de passe incorrect' });

    // التحقق من أن كلمة المرور الجديدة مكونة من 8 أحرف على الأقل
    if (nouveauMotDePasse.length < 8)
      return res.status(400).json({
        success: false,
        message: 'Le mot de passe doit contenir au moins 8 caractères',
      });

    // تشفير كلمة المرور الجديدة
    const hashed = await bcrypt.default.hash(nouveauMotDePasse, 10);

    // تحديث كلمة المرور في قاعدة البيانات
    db.query('UPDATE users SET password = ? WHERE id = ?', [hashed, id], (err) => {
      if (err)
        return res.status(500).json({ success: false, message: 'Erreur serveur' });

      res.status(200).json({ success: true, message: 'Mot de passe mis à jour avec succès' });
    });
  });
};

// ─── جلب جميع طلبات تعديل الملف الشخصي (Admin Only) ───
export const getAllProfileRequests = (req, res) => {
  const query = `
    SELECT pr.id, pr.nouveau_nom, pr.nouveau_prenom, pr.nouvel_email, pr.statut, pr.created_at,
           u.nom as ancien_nom, u.prenom as ancien_prenom, u.email as ancien_email
    FROM profile_update_requests pr
    JOIN users u ON pr.user_id = u.id
    WHERE pr.statut = 'EN_ATTENTE'
    ORDER BY pr.created_at ASC
  `;

  db.query(query, (err, results) => {
    if (err) {
      console.error('❌ Erreur getAllProfileRequests:', err);
      return res.status(500).json({ success: false, message: 'Erreur serveur.' });
    }
    res.status(200).json({ success: true, data: results });
  });
};

// ─── الموافقة على طلب تعديل الملف الشخصي ───
export const approveProfileUpdate = (req, res) => {
  const { id } = req.params;

  // 1. جلب بيانات الطلب للتأكد من وجوده
  db.query('SELECT * FROM profile_update_requests WHERE id = ?', [id], (err, results) => {
    if (err || results.length === 0) {
      return res.status(404).json({ success: false, message: 'Demande introuvable.' });
    }

    const request = results[0];

    // 2. تحديث بيانات المستخدم في جدول users
    const updateUserQuery = 'UPDATE users SET nom = ?, prenom = ?, email = ? WHERE id = ?';
    db.query(updateUserQuery, [request.nouveau_nom, request.nouveau_prenom, request.nouvel_email, request.user_id], (updateErr) => {
      if (updateErr) {
        console.error('❌ Erreur update users:', updateErr);
        return res.status(500).json({ success: false, message: 'Erreur lors de la mise à jour de l\'utilisateur.' });
      }

      // 3. تحديث حالة الطلب إلى APPROUVE
      db.query("UPDATE profile_update_requests SET statut = 'APPROUVE' WHERE id = ?", [id], (statusErr) => {
        if (statusErr) console.warn('Erreur update status request:', statusErr);

        createNotification('profil_approuve', `Demande de profil approuvée (id: ${id})`, { type: 'profil', id });
        
        res.status(200).json({ success: true, message: 'Demande approuvée et profil mis à jour.' });
      });
    });
  });
};

// ─── رفض طلب تعديل الملف الشخصي ───
export const rejectProfileUpdate = (req, res) => {
  const { id } = req.params;

  db.query("UPDATE profile_update_requests SET statut = 'REJETE' WHERE id = ?", [id], (err, result) => {
    if (err) {
      console.error('❌ Erreur rejectProfileUpdate:', err);
      return res.status(500).json({ success: false, message: 'Erreur serveur.' });
    }
    
    if (result.affectedRows === 0)
      return res.status(404).json({ success: false, message: 'Demande introuvable.' });

    createNotification('profil_rejete', `Demande de profil rejetée (id: ${id})`, { type: 'profil', id });

    res.status(200).json({ success: true, message: 'Demande rejetée.' });
  });
};


