// server/controllers/demandeController.js

import db from '../config/db.js';
import { verifySignature } from '../services/qrService.js'; // optional use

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

/**
 * Get demands of the logged‑in user
 */
export const getMyDemandes = (req, res) => {
  const userId = req.user.id;
  const query = `SELECT d.*, p.nom AS produit_nom
                 FROM demandes_departement d
                 JOIN produits p ON d.produit_id = p.id
                 WHERE d.demandeur_id = ?
                 ORDER BY d.created_at DESC`;
  db.query(query, [userId], (err, rows) => {
    if (err) return res.status(500).json({ success: false, message: 'Erreur DB' });
    res.json({ success: true, data: rows });
  });
};

/**
 * Get all demands (admin/gestionnaire only)
 */
export const getAllDemandes = (req, res) => {
  const query = `SELECT d.*, p.nom AS product_name, p.quantite AS stock_quantite, u.nom AS demandeur_nom, u.prenom AS demandeur_prenom
                 FROM demandes_departement d
                 JOIN produits p ON d.produit_id = p.id
                 JOIN users u ON d.demandeur_id = u.id
                 ORDER BY d.created_at DESC`;
  db.query(query, (err, rows) => {
    if (err) return res.status(500).json({ success: false, message: 'Erreur DB' });
    res.json({ success: true, data: rows });
  });
};

/**
 * Update demand status (admin only)
 */
export const updateStatut = (req, res) => {
  const { id } = req.params;
  const { statut, commentaire_admin } = req.body; // statut: 'ACCEPTEE' or 'REJETEE'
  if (!['ACCEPTEE', 'REJETEE'].includes(statut)) {
    return res.status(400).json({ success: false, message: 'Statut invalide' });
  }
  if (statut === 'REJETEE' && !commentaire_admin?.trim()) {
    return res.status(400).json({ success: false, message: 'Un motif de rejet est requis' });
  }
  const query = `UPDATE demandes_departement SET statut = ?, commentaire_admin = ? WHERE id = ?`;
  db.query(query, [statut, commentaire_admin || null, id], (err, result) => {
    if (err) return res.status(500).json({ success: false, message: 'Erreur DB' });
    res.json({ success: true, message: 'Statut mis à jour', affectedRows: result.affectedRows });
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
    res.json({ success: true, message: 'Demande محذوفة' });
  });
};
