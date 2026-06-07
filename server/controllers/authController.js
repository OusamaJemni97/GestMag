import bcrypt from 'bcrypt';
import db from '../config/db.js';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import nodemailer from 'nodemailer';

// Generate Access and Refresh tokens
const generateTokens = (userId) => {
  // Access Token: temporary access (15m)
  const accessToken = jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: '15m' });
  // Refresh Token: long-term renewal (7d)
  const refreshToken = jwt.sign({ id: userId }, process.env.REFRESH_TOKEN_SECRET, { expiresIn: '7d' });
  return { accessToken, refreshToken };
};

// Login Controller
export const login = async (req, res) => {
  console.log('Login attempt');
  try {
    const { email, password } = req.body;

    // 1. التحقق من إدخال البريد الإلكتروني وكلمة المرور
    if (!email || !password)
      return res.status(400).json({ success: false, message: 'Email et mot de passe requis' });

    // 2. Find user by email
    const query = 'SELECT * FROM users WHERE email = ?';

    db.query(query, [email], async (err, results) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ success: false, message: 'Erreur serveur' });
      }

      // 3. Check if user exists
      if (!results || results.length === 0) {
        return res.status(401).json({ success: false, message: 'Email ou mot de passe incorrect' });
      }

      const user = results[0];

      // 4. Check if account is active
      if (user.statut === 'INACTIF')
        return res.status(403).json({ success: false, message: 'Compte suspendu' });

      // 5. Check if email is verified
      if (user.is_verified === 0 || user.is_verified === false) {
        return res.status(403).json({ success: false, message: 'Veuillez vérifier votre e-mail avant de vous connecter' });
      }

      // 6. Compare passwords
      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch)
        return res.status(401).json({ success: false, message: 'Email ou mot de passe incorrect' });

      // 7. جلب الأدوار (Roles) الممنوحة للمستخدم لربطها في الـ Access Token
      const roleQuery = `
        SELECT r.nom FROM roles r
        INNER JOIN user_roles ur ON ur.role_id = r.id
        WHERE ur.user_id = ?
      `;

      db.query(roleQuery, [user.id], (roleErr, roles) => {
        if (roleErr) {
          console.error('Error fetching roles:', roleErr);
          return res.status(500).json({ success: false, message: 'Erreur serveur' });
        }

        // 8. Generate security tokens
        const { accessToken, refreshToken } = generateTokens(user.id);

        // 9. تخزين رمز التجديد (Refresh Token) في DB ليتم التحقق منه لاحقاً عند تجديد الجلسة
        const saveRefreshTokenQuery = 'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 7 DAY))';
        db.query(saveRefreshTokenQuery, [user.id, refreshToken], (saveErr) => {
          if (saveErr) {
            console.error('Error saving Refresh Token:', saveErr);
            return res.status(500).json({ success: false, message: 'Erreur serveur lors de la session' });
          }

          // 10. إرجاع بيانات نجاح تسجيل الدخول والبيانات الشخصية للمستخدم مع الرموز
          res.status(200).json({
            success: true,
            message: 'Connexion réussie',
            user: {
              id: user.id,
              nom: user.nom,
              prenom: user.prenom,
              email: user.email,
              statut: user.statut,
              roles: roles.map(r => r.nom)
            },
            accessToken,
            refreshToken
          });
        });
      });
    });
  } catch (error) {
    console.error('Unexpected error:', error);
    res.status(500).json({ success: false, message: 'Erreur serveur inattendue' });
  }
};

// Refresh Access Token
export const refreshToken = (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) return res.status(401).json({ message: 'Refresh Token requis' });

  // Verify token in DB
  const query = 'SELECT * FROM refresh_tokens WHERE token = ?';
  db.query(query, [refreshToken], (err, results) => {
    if (err || results.length === 0) return res.status(403).json({ message: 'Refresh Token invalide ou expiré' });

    // التحقق من صحة الرمز برمجياً
    jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET, (jwtErr, user) => {
      if (jwtErr) return res.status(403).json({ message: 'Refresh Token invalide' });

      // Generate new Access Token
      const accessToken = jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: '15m' });
      res.json({ accessToken });
    });
  });
};

// جلب بيانات المستخدم الحالي من الرمز (Token)
export const getMe = (req, res) => {
  const userId = req.user.id;

  const query = `
    SELECT u.id, u.nom, u.prenom, u.email, u.statut, GROUP_CONCAT(r.nom) as roles
    FROM users u
    LEFT JOIN user_roles ur ON u.id = ur.user_id
    LEFT JOIN roles r ON ur.role_id = r.id
    WHERE u.id = ?
    GROUP BY u.id
  `;

  db.query(query, [userId], (err, results) => {
    if (err || results.length === 0) return res.status(404).json({ message: 'Utilisateur non trouvé' });

    const user = results[0];
    user.roles = user.roles ? user.roles.split(',') : [];
    res.json({ success: true, user });
  });
};

// تسجيل الخروج (حذف رمز التجديد من قاعدة البيانات)
export const logout = (req, res) => {
  const { refreshToken } = req.body;
  const query = 'DELETE FROM refresh_tokens WHERE token = ?';
  db.query(query, [refreshToken], (err) => {
    if (err) return res.status(500).json({ message: 'Erreur lors de la déconnexion' });
    res.json({ message: 'Déconnexion réussie' });
  });
};

import transporter from '../config/mailer.js';

// Register new user
export const register = async (req, res) => {
  try {
    const { nom, prenom, email, password } = req.body;

    // التأكد من تعبئة جميع الحقول المطلوبة
    if (!nom || !prenom || !email || !password) {
      return res.status(400).json({ success: false, message: 'Tous les champs sont requis' });
    }

    // 1. التحقق من أن البريد الإلكتروني غير مستخدم مسبقاً في النظام
    db.query('SELECT id FROM users WHERE email = ?', [email], async (err, results) => {
      if (err) return res.status(500).json({ success: false, message: 'Erreur serveur' });
      if (results.length > 0) return res.status(400).json({ success: false, message: 'Cet email est déjà utilisé' });

      // 2. تشفير كلمة المرور المختارة من قبل المستخدم باستخدام bcrypt
      const hashedPassword = await bcrypt.hash(password, 10);

      // 3. Create verification token
      const verificationToken = crypto.randomBytes(32).toString('hex');

      // 4. Insert user into DB
      const insertQuery = 'INSERT INTO users (nom, prenom, email, password, statut, is_verified, verification_token) VALUES (?, ?, ?, ?, ?, ?, ?)';

      // ملاحظة: يتم تعيين الحساب كـ ACTIF ولكن is_verified = false لحين التفعيل من الإيميل
      db.query(insertQuery, [nom, prenom, email, hashedPassword, 'ACTIF', false, verificationToken], async (err, result) => {
        if (err) {
          console.error('Erreur inscription:', err);
          return res.status(500).json({ success: false, message: 'Erreur lors de la création du compte' });
        }

        const newUserId = result.insertId;

        // 5. Assign default 'employe' role
        db.query("INSERT INTO user_roles (user_id, role_id) VALUES (?, (SELECT id FROM roles WHERE nom='employe' LIMIT 1))", [newUserId], (roleErr) => {
          if (roleErr) console.warn("Erreur attribution rôle par défaut :", roleErr);
        });

        // 6. تجهيز رابط التفعيل وإرساله عبر البريد الإلكتروني للمستخدم
        const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
        const verificationLink = `${frontendUrl}/verify-email?token=${verificationToken}`;

        try {
          let info = await transporter.sendMail({
            from: '"GestMag Admin" <admin@gestmag.com>',
            to: email,
            subject: "Vérifiez votre adresse e-mail - GestMag",
            html: `
                    <h2>Bienvenue sur GestMag, ${prenom} !</h2>
                    <p>Merci de vous être inscrit. Pour activer votre compte, veuillez cliquer sur le lien ci-dessous :</p>
                    <a href="${verificationLink}" style="padding: 10px 20px; background-color: #7c3aed; color: white; text-decoration: none; border-radius: 5px; display: inline-block;">Vérifier mon compte</a>
                    <br><br>
                    <p>Si le bouton ne fonctionne pas, copiez ce lien : ${verificationLink}</p>
                `,
          });
          console.log("Email envoyé: %s", info.messageId);
          // لغرض التجربة: عرض رابط المعاينة في Node.js console
          // console.log("URL de prévisualisation: %s", nodemailer.getTestMessageUrl(info));

          res.status(201).json({
            success: true,
            message: 'Inscription réussie. Veuillez vérifier votre e-mail pour activer votre compte.'
          });
        } catch (mailError) {
          console.error("Erreur envoi email:", mailError);
          res.status(500).json({ success: false, message: 'Compte créé mais échec de l\'envoi de l\'e-mail de vérification' });
        }
      });
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Erreur serveur inattendue' });
  }
};

// التحقق من البريد الإلكتروني (Verify Email)
export const verifyEmail = (req, res) => {
  const { token } = req.params;

  if (!token) return res.status(400).json({ success: false, message: 'Token manquant' });

  db.query('SELECT id FROM users WHERE verification_token = ?', [token], (err, results) => {
    if (err) return res.status(500).json({ success: false, message: 'Erreur serveur' });
    if (results.length === 0) return res.status(400).json({ success: false, message: 'Lien invalide ou expiré' });

    const userId = results[0].id;

    db.query('UPDATE users SET is_verified = true, verification_token = NULL WHERE id = ?', [userId], (updateErr) => {
      if (updateErr) return res.status(500).json({ success: false, message: 'Erreur lors de la vérification' });

      res.status(200).json({ success: true, message: 'Votre compte a été vérifié avec succès. Vous pouvez maintenant vous connecter.' });
    });
  });
};