// server/controllers/demandeController.js

import db from '../config/db.js';
import { verifySignature } from '../services/qrService.js';
import { emitDemandeUpdated, emitStockUpdated, emitMovementCreated } from '../services/socketService.js';
import { createNotification } from '../services/notificationService.js';

/**
 * Create one or more department demands (responsable only)
 * Accepts: { items: [{ produit_id, quantite }], justification }
 * All items are inserted in a single transaction.
 */
export const createDemande = (req, res) => {
  const { items, justification } = req.body;
  const demandeur_id = req.user.id;

  if (!items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ success: false, message: 'Au moins un produit requis' });
  }

  for (const item of items) {
    if (!item.produit_id || !item.quantite || item.quantite < 1) {
      return res.status(400).json({ success: false, message: 'Chaque produit doit avoir un ID et une quantité valide' });
    }
  }

  const query = `INSERT INTO demandes_departement (demandeur_id, produit_id, quantite, justification) VALUES (?,?,?,?)`;

  db.getConnection((connErr, conn) => {
    if (connErr) {
      console.error('Get connection error:', connErr);
      return res.status(500).json({ success: false, message: 'Erreur serveur' });
    }

    conn.beginTransaction((txErr) => {
      if (txErr) {
        conn.release();
        console.error('Begin transaction error:', txErr);
        return res.status(500).json({ success: false, message: 'Erreur serveur' });
      }

      const total = items.length;

      const insertNext = (index) => {
        if (index >= total) {
          return conn.commit((commitErr) => {
            if (commitErr) {
              return conn.rollback(() => {
                conn.release();
                res.status(500).json({ success: false, message: 'Erreur lors de la validation' });
              });
            }
            conn.release();
            createNotification('demande_creee', `${total} demande(s) créée(s)`, { type: 'demande' });
            res.status(201).json({ success: true, message: `${total} demande(s) créée(s)`, count: total });
          });
        }

        const item = items[index];
        conn.query(query, [demandeur_id, item.produit_id, item.quantite, justification || null], (queryErr) => {
          if (queryErr) {
            return conn.rollback(() => {
              conn.release();
              res.status(500).json({ success: false, message: "Erreur lors de l'insertion d'un produit" });
            });
          }
          insertNext(index + 1);
        });
      };

      insertNext(0);
    });
  });
};

// ─── Helper: build filter conditions ───
const buildDemandeFilters = (params, userId = null) => {
  const conditions = [];
  const values = [];

  if (userId) {
    conditions.push('d.demandeur_id = ?');
    values.push(userId);
  }

  if (params.statut) {
    conditions.push('d.statut = ?');
    values.push(params.statut);
  }

  if (params.date_from) {
    conditions.push('d.created_at >= ?');
    values.push(params.date_from);
  }

  if (params.date_to) {
    conditions.push('d.created_at <= ?');
    values.push(params.date_to + ' 23:59:59');
  }

  if (params.search) {
    conditions.push('(p.nom LIKE ? OR d.justification LIKE ?)');
    const s = `%${params.search}%`;
    values.push(s, s);
  }

  if (params.demandeur_id) {
    conditions.push('d.demandeur_id = ?');
    values.push(params.demandeur_id);
  }

  return { conditions, values };
};

/**
 * Get demands of the logged‑in user (with filters + pagination)
 */
export const getMyDemandes = (req, res) => {
  const { date_from, date_to, statut, search, page = 1, limit = 20 } = req.query;
  const { conditions, values } = buildDemandeFilters(
    { date_from, date_to, statut, search },
    req.user.id
  );
  const where = conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : '';

  const baseQuery = `FROM demandes_departement d JOIN produits p ON d.produit_id = p.id ${where}`;

  db.query(`SELECT COUNT(*) as total ${baseQuery}`, values, (err, countResult) => {
    if (err) return res.status(500).json({ success: false, message: 'Erreur DB' });
    const total = countResult[0].total;
    const totalPages = Math.ceil(total / limit);
    const offset = (page - 1) * limit;

    db.query(
      `SELECT d.*, p.nom AS produit_nom ${baseQuery} ORDER BY d.created_at DESC LIMIT ? OFFSET ?`,
      [...values, Number(limit), offset],
      (err, rows) => {
        if (err) return res.status(500).json({ success: false, message: 'Erreur DB' });
        res.json({
          success: true,
          data: rows,
          pagination: { page: Number(page), limit: Number(limit), total, totalPages },
        });
      }
    );
  });
};

/**
 * Get all demands (admin/gestionnaire only, with filters + pagination)
 */
export const getAllDemandes = (req, res) => {
  const { date_from, date_to, statut, search, demandeur_id, page = 1, limit = 20 } = req.query;
  const { conditions, values } = buildDemandeFilters({
    date_from, date_to, statut, search, demandeur_id
  });
  const where = conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : '';

  const baseQuery = `FROM demandes_departement d
                     JOIN produits p ON d.produit_id = p.id
                     JOIN users u ON d.demandeur_id = u.id ${where}`;

  db.query(`SELECT COUNT(*) as total ${baseQuery}`, values, (err, countResult) => {
    if (err) return res.status(500).json({ success: false, message: 'Erreur DB' });
    const total = countResult[0].total;
    const totalPages = Math.ceil(total / limit);
    const offset = (page - 1) * limit;

    db.query(
      `SELECT d.*, p.nom AS product_name, p.quantite AS stock_quantite,
              u.nom AS demandeur_nom, u.prenom AS demandeur_prenom
       ${baseQuery}
       ORDER BY d.created_at DESC LIMIT ? OFFSET ?`,
      [...values, Number(limit), offset],
      (err, rows) => {
        if (err) return res.status(500).json({ success: false, message: 'Erreur DB' });
        res.json({
          success: true,
          data: rows,
          pagination: { page: Number(page), limit: Number(limit), total, totalPages },
        });
      }
    );
  });
};

/**
 * Update demand status (admin only)
 * ACCEPTEE → déduit le stock et enregistre un mouvement SORTIE (transaction)
 * REJETEE  → simple mise à jour du statut
 */
export const updateStatut = async (req, res) => {
  const { id } = req.params;
  const { statut, commentaire_admin } = req.body;
  if (!['ACCEPTEE', 'REJETEE'].includes(statut)) {
    return res.status(400).json({ success: false, message: 'Statut invalide' });
  }
  if (statut === 'REJETEE' && !commentaire_admin?.trim()) {
    return res.status(400).json({ success: false, message: 'Un motif de rejet est requis' });
  }

  // ─── REJETEE : pas de modification de stock ───
  if (statut === 'REJETEE') {
    const query = `UPDATE demandes_departement SET statut = ?, commentaire_admin = ? WHERE id = ?`;
    db.query(query, [statut, commentaire_admin || null, id], (err, result) => {
      if (err) return res.status(500).json({ success: false, message: 'Erreur DB' });
      emitDemandeUpdated(id, statut);
      res.json({ success: true, message: 'Demande rejetée', affectedRows: result.affectedRows });
    });
    return;
  }

  // ─── ACCEPTEE : transaction avec déduction de stock ───
  let conn;
  try {
    conn = await db.promise().getConnection();
    await conn.beginTransaction();

    const [rows] = await conn.query(
      'SELECT produit_id, quantite FROM demandes_departement WHERE id = ? FOR UPDATE',
      [id]
    );
    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Demande non trouvée' });
    }

    const { produit_id, quantite } = rows[0];

    const [stockRows] = await conn.query(
      'SELECT quantite FROM produits WHERE id = ? FOR UPDATE',
      [produit_id]
    );
    if (stockRows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Produit non trouvé' });
    }
    if (stockRows[0].quantite < quantite) {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        message: `Stock insuffisant : ${stockRows[0].quantite} disponible(s), ${quantite} demandé(s)`,
      });
    }

    await conn.query(
      'UPDATE produits SET quantite = quantite - ? WHERE id = ? AND quantite >= ?',
      [quantite, produit_id, quantite]
    );

    await conn.query(
      'INSERT INTO mouvements_stock (produit_id, type, quantite, utilisateur_id) VALUES (?, ?, ?, ?)',
      [produit_id, 'SORTIE', quantite, req.user.id]
    );

    await conn.query(
      'UPDATE demandes_departement SET statut = ?, commentaire_admin = ? WHERE id = ?',
      ['ACCEPTEE', commentaire_admin || null, id]
    );

    await conn.commit();

    emitDemandeUpdated(id, 'ACCEPTEE');
    emitStockUpdated(produit_id, stockRows[0].quantite - quantite);
    emitMovementCreated({
      produit_id,
      type: 'SORTIE',
      quantite,
      utilisateur_id: req.user.id,
      date_mouvement: new Date(),
    });

    res.json({ success: true, message: 'Demande acceptée et stock déduit' });

  } catch (error) {
    if (conn) await conn.rollback();
    console.error('❌ Error accepting demande:', error);
    res.status(500).json({ success: false, message: 'Erreur serveur' });
  } finally {
    if (conn) conn.release();
  }
};

/**
 * Get distinct demandeurs (for filter dropdown, admin/gestionnaire only)
 */
export const getDemandeurs = (req, res) => {
  const query = `SELECT DISTINCT u.id, u.nom, u.prenom
                 FROM demandes_departement d
                 JOIN users u ON d.demandeur_id = u.id
                 ORDER BY u.nom, u.prenom`;
  db.query(query, (err, rows) => {
    if (err) return res.status(500).json({ success: false, message: 'Erreur DB' });
    res.json({ success: true, data: rows });
  });
};

/**
 * Delete a pending demand (owner only)
 */
export const deleteDemande = (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;
  const query = `DELETE FROM demandes_departement WHERE id = ? AND demandeur_id = ? AND statut = 'EN_ATTENTE'`;
  db.query(query, [id, userId], (err, result) => {
    if (err) return res.status(500).json({ success: false, message: 'Erreur DB' });
    if (result.affectedRows === 0) {
      return res.status(403).json({ success: false, message: 'لا يمكن حذف الطلب أو ليس مالكًا' });
    }
    createNotification('demande_supprimee', `Demande supprimée (id: ${id})`, { type: 'demande', id });
    res.json({ success: true, message: 'Demande محذوفة' });
  });
};
