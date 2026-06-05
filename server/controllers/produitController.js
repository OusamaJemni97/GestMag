import db from '../config/db.js';
import { generateMovementsPDF, generateMovementsExcel } from '../utils/exportUtils.js';
import { createNotification } from '../services/notificationService.js';

// ─── جلب جميع المنتجات مع الفئة والمورد ───
export const getProduits = (req, res) => {
  // استعلام SQL لجلب المنتجات وربطها بجداول الفئات والموردين
  const query = `
    SELECT 
      p.id, p.nom, p.code, p.quantite, p.seuil_min, p.prix,
      p.categorie_id, p.fournisseur_id,
      c.nom  AS categorie,
      f.nom  AS fournisseur
    FROM produits p
    LEFT JOIN categories  c ON c.id = p.categorie_id
    LEFT JOIN fournisseurs f ON f.id = p.fournisseur_id
    ORDER BY p.nom ASC
  `;

  // تنفيذ الاستعلام في قاعدة البيانات
  db.query(query, (err, results) => {
    if (err) {
      console.error('❌ Erreur getProduits:', err);
      // في حالة وجود خطأ في الخادم، نرسل استجابة 500
      return res.status(500).json({ success: false, message: 'Erreur serveur' });
    }
    // إرجاع البيانات بنجاح في حالة عدم وجود أخطاء
    res.status(200).json({ success: true, data: results });
  });
};

// ─── جلب منتج واحد ───
export const getProduitById = (req, res) => {
  // استخراج المعرف (ID) من مسار الطلب
  const { id } = req.params;

  // استعلام خاص لجلب منتج محدد بناءً على معرفه
  const query = `
    SELECT 
      p.id, p.nom, p.code, p.quantite, p.seuil_min, p.prix,
      p.categorie_id, p.fournisseur_id,
      c.nom  AS categorie,
      f.nom  AS fournisseur
    FROM produits p
    LEFT JOIN categories  c ON c.id = p.categorie_id
    LEFT JOIN fournisseurs f ON f.id = p.fournisseur_id
    WHERE p.id = ?
  `;

  db.query(query, [id], (err, results) => {
    if (err) {
      console.error('❌ Erreur getProduitById:', err);
      return res.status(500).json({ success: false, message: 'Erreur serveur' });
    }
    // التحقق مما إذا كان المنتج غير موجود في قاعدة البيانات
    if (results.length === 0)
      return res.status(404).json({ success: false, message: 'Produit introuvable' });

    // إرجاع المنتج الأول (والوحيد) في القائمة
    res.status(200).json({ success: true, data: results[0] });
  });
};

// ─── إضافة منتج ───
export const createProduit = (req, res) => {
  // استخراج بيانات المنتج من جسم الطلب (Body)
  const { nom, categorie_id, seuil_min } = req.body;
  let { code } = req.body;

  // التحقق من توافر الحقول الأساسية (الاسم فقط الآن)
  if (!nom)
    return res.status(400).json({ success: false, message: 'Le nom du produit est obligatoire' });

  // إذا لم يتم إرسال كود، نقوم بتوليد واحد تلقائياً للحفاظ على سلامة القاعدة
  if (!code) {
    code = `PRD-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  }

  // التحقق من أن الكود غير موجود مسبقاً في قاعدة البيانات
  db.query('SELECT id FROM produits WHERE code = ?', [code], (err, results) => {
    if (err)
      return res.status(500).json({ success: false, message: 'Erreur serveur' });

    if (results.length > 0)
      return res.status(400).json({ success: false, message: 'Code produit déjà existant' });

    // استعلام إدخال منتج جديد - نقتصر على الحقول الأساسية ونصفر الباقي
    const query = `
      INSERT INTO produits (nom, code, categorie_id, fournisseur_id, quantite, seuil_min, prix)
      VALUES (?, ?, ?, NULL, 0, ?, 0)
    `;

    db.query(query, [nom, code, categorie_id || null, seuil_min || 0],
      (err, result) => {
        if (err) {
          console.error('❌ Erreur createProduit:', err);
          return res.status(500).json({ success: false, message: 'Erreur serveur' });
        }

        // سجل العملية في التاريخ
        const historyQuery = 'INSERT INTO produit_historique (produit_id, action, utilisateur_id, details) VALUES (?, ?, ?, ?)';
        const details = JSON.stringify({ nom, code, action: 'Simplification modèle' });
        db.query(historyQuery, [result.insertId, 'CREATION', req.user.id, details]);

        createNotification('produit_cree', `Produit "${nom}" créé`, { type: 'produit', id: result.insertId });

        res.status(201).json({
          success: true,
          message: 'Produit ajouté avec succès',
          data: { id: result.insertId, nom, code, quantite: 0, seuil_min: seuil_min || 0, prix: 0 },
        });
      }
    );
  });
};

// ─── تعديل منتج ───
export const updateProduit = (req, res) => {
  const { id } = req.params;
  const { nom, categorie_id, seuil_min } = req.body;

  db.query('SELECT id FROM produits WHERE id = ?', [id], (err, results) => {
    if (err)
      return res.status(500).json({ success: false, message: 'Erreur serveur' });

    if (results.length === 0)
      return res.status(404).json({ success: false, message: 'Produit introuvable' });

    // استعلام تحديث البيانات الأساسية فقط
    const query = `
      UPDATE produits 
      SET nom = ?, categorie_id = ?, seuil_min = ?
      WHERE id = ?
    `;

    db.query(query, [nom, categorie_id || null, seuil_min || 0, id],
      (err) => {
        if (err) {
          console.error('❌ Erreur updateProduit:', err);
          return res.status(500).json({ success: false, message: 'Erreur serveur' });
        }

        const historyQuery = 'INSERT INTO produit_historique (produit_id, action, utilisateur_id, details) VALUES (?, ?, ?, ?)';
        const details = JSON.stringify({ nom, action: 'Modification simplifiée' });
        db.query(historyQuery, [id, 'MODIFICATION', req.user.id, details]);

        createNotification('produit_modifie', `Produit "${nom}" modifié`, { type: 'produit', id });

        res.status(200).json({ success: true, message: 'Produit mis à jour avec succès' });
      }
    );
  });
};

// ─── Logical delete or physical delete depending on associations ───
export const deleteProduit = (req, res) => {
  const { id } = req.params;

  // التحقق من ارتباط المنتج بحركات المخزون أو الطلبات لتفادي أخطاء قيود قاعدة البيانات
  const checkQuery = `
    SELECT 
      (SELECT COUNT(*) FROM mouvements_stock WHERE produit_id = ?) +
      (SELECT COUNT(*) FROM demandes_departement WHERE produit_id = ?) AS total
  `;

  db.query(checkQuery, [id, id], (err, results) => {
    if (err)
      return res.status(500).json({ success: false, message: 'Erreur serveur' });

    // هل تم استخدامه مسبقاً؟
    const isLinked = results[0].total > 0;

      if (isLinked) {
        // Soft delete: المنتج مرتبط ببيانات أخرى لذا نكتفي بتصفير الكمية لجعلها غير فعالة
        db.query('UPDATE produits SET quantite = 0 WHERE id = ?', [id], (err) => {
          if (err)
            return res.status(500).json({ success: false, message: 'Erreur serveur' });

          createNotification('produit_supprime', `Produit désactivé (id: ${id})`, { type: 'produit', id });

          return res.status(200).json({
            success: true,
            message: 'Produit désactivé (lié à des mouvements ou demandes)',
          });
        });
    } else {
      // Hard delete: المنتج غير مرتبط ويمكن حذفه بشكل نهائي من قاعدة البيانات
      db.query('DELETE FROM produits WHERE id = ?', [id], (err, result) => {
        if (err)
          return res.status(500).json({ success: false, message: 'Erreur serveur' });

        // التأكد من أن المنتج كان موجوداً فعلاً قبل الحذف
        if (result.affectedRows === 0)
          return res.status(404).json({ success: false, message: 'Produit introuvable' });

        // سجل العملية في التاريخ
        const historyQuery = 'INSERT INTO produit_historique (produit_id, action, utilisateur_id, details) VALUES (?, ?, ?, ?)';
        db.query(historyQuery, [id, 'SUPPRESSION', req.user.id, 'Produit supprimé']);

        createNotification('produit_supprime', `Produit supprimé (id: ${id})`, { type: 'produit', id });

        res.status(200).json({ success: true, message: 'Produit supprimé avec succès' });
      });
    }
  });
};



// ─── Fetch all providers ───
export const getFournisseurs = (req, res) => {
  const query = 'SELECT id, nom FROM fournisseurs ORDER BY nom ASC';
  db.query(query, (err, results) => {
    if (err) {
      console.error('❌ Erreur getFournisseurs:', err);
      return res.status(500).json({ success: false, message: 'Erreur serveur' });
    }
    res.status(200).json({ success: true, data: results });
  });
};

/* ─── جلب سجل تاريخ التغييرات (Admin Only) ─── */
export const getProduitHistory = (req, res) => {
  const query = `
    SELECT ph.*, u.nom as user_nom, p.nom as prod_nom
    FROM produit_historique ph
    JOIN users u ON ph.utilisateur_id = u.id
    LEFT JOIN produits p ON ph.produit_id = p.id
    ORDER BY ph.date_action DESC
  `;
  db.query(query, (err, results) => {
    if (err) return res.status(500).json({ success: false, message: 'Erreur serveur history' });
    res.status(200).json({ success: true, data: results });
  });
};

/* ─── جلب تحركات المخزون مع فلاتر و pagination ─── */
export const getStockMovements = (req, res) => {
  const {
    produit_id,
    type,
    date_from,
    date_to,
    page = 1,
    limit = 50
  } = req.query;

  let whereClause = 'WHERE 1=1';
  const params = [];

  if (produit_id) {
    whereClause += ' AND ms.produit_id = ?';
    params.push(produit_id);
  }

  if (type && (type === 'ENTREE' || type === 'SORTIE')) {
    whereClause += ' AND ms.type = ?';
    params.push(type);
  }

  if (date_from) {
    whereClause += ' AND ms.date_mouvement >= ?';
    params.push(date_from);
  }

  if (date_to) {
    whereClause += ' AND ms.date_mouvement <= ?';
    params.push(date_to + ' 23:59:59');
  }

  const countQuery = `SELECT COUNT(*) as total FROM mouvements_stock ms ${whereClause}`;
  const offset = (Number(page) - 1) * Number(limit);
  const dataQuery = `
    SELECT ms.*, p.nom as prod_nom, u.nom as user_nom
    FROM mouvements_stock ms
    JOIN produits p ON ms.produit_id = p.id
    JOIN users u ON ms.utilisateur_id = u.id
    ${whereClause}
    ORDER BY ms.date_mouvement DESC
    LIMIT ? OFFSET ?
  `;
  const dataParams = [...params, Number(limit), offset];

  db.query(countQuery, params, (countErr, countResult) => {
    if (countErr) return res.status(500).json({ success: false, message: 'Erreur serveur' });
    const total = countResult[0].total;

    db.query(dataQuery, dataParams, (dataErr, results) => {
      if (dataErr) return res.status(500).json({ success: false, message: 'Erreur serveur' });
      res.status(200).json({
        success: true,
        data: results,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total,
          totalPages: Math.ceil(total / Number(limit))
        }
      });
    });
  });
};

/* ─── Export PDF des mouvements ─── */
export const exportMovementsPDF = (req, res) => {
  try {
    const { produit_id, type, date_from, date_to } = req.query;

    let whereClause = 'WHERE 1=1';
    const params = [];

    if (produit_id) { whereClause += ' AND ms.produit_id = ?'; params.push(produit_id); }
    if (type && (type === 'ENTREE' || type === 'SORTIE')) { whereClause += ' AND ms.type = ?'; params.push(type); }
    if (date_from) { whereClause += ' AND ms.date_mouvement >= ?'; params.push(date_from); }
    if (date_to) { whereClause += ' AND ms.date_mouvement <= ?'; params.push(date_to + ' 23:59:59'); }

    const query = `
      SELECT ms.*, p.nom as prod_nom, u.nom as user_nom
      FROM mouvements_stock ms
      JOIN produits p ON ms.produit_id = p.id
      JOIN users u ON ms.utilisateur_id = u.id
      ${whereClause}
      ORDER BY ms.date_mouvement DESC
    `;

    db.query(query, params, (err, results) => {
      if (err) return res.status(500).json({ success: false, message: 'Erreur serveur' });

      try {
        const doc = generateMovementsPDF(results, { type, date_from, date_to });
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', 'attachment; filename=mouvements_stock.pdf');

        const chunks = [];
        doc.on('data', chunk => chunks.push(chunk));
        doc.on('end', () => res.send(Buffer.concat(chunks)));
      } catch (pdfErr) {
        console.error('❌ PDF Generation Error:', pdfErr);
        res.status(500).json({ success: false, message: 'Erreur génération PDF: ' + pdfErr.message });
      }
    });
  } catch (error) {
    console.error('❌ Export PDF Error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

/* ─── Export Excel des mouvements ─── */
export const exportMovementsExcel = (req, res) => {
  try {
    const { produit_id, type, date_from, date_to } = req.query;

    let whereClause = 'WHERE 1=1';
    const params = [];

    if (produit_id) { whereClause += ' AND ms.produit_id = ?'; params.push(produit_id); }
    if (type && (type === 'ENTREE' || type === 'SORTIE')) { whereClause += ' AND ms.type = ?'; params.push(type); }
    if (date_from) { whereClause += ' AND ms.date_mouvement >= ?'; params.push(date_from); }
    if (date_to) { whereClause += ' AND ms.date_mouvement <= ?'; params.push(date_to + ' 23:59:59'); }

    const query = `
      SELECT ms.*, p.nom as prod_nom, u.nom as user_nom
      FROM mouvements_stock ms
      JOIN produits p ON ms.produit_id = p.id
      JOIN users u ON ms.utilisateur_id = u.id
      ${whereClause}
      ORDER BY ms.date_mouvement DESC
    `;

    db.query(query, params, async (err, results) => {
      if (err) return res.status(500).json({ success: false, message: 'Erreur serveur' });

      try {
        const buffer = await generateMovementsExcel(results, { type, date_from, date_to });
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', 'attachment; filename=mouvements_stock.xlsx');
        res.send(buffer);
      } catch (excelErr) {
        console.error('❌ Excel Generation Error:', excelErr);
        res.status(500).json({ success: false, message: 'Erreur génération Excel: ' + excelErr.message });
      }
    });
  } catch (error) {
    console.error('❌ Export Excel Error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};
