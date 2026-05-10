// server/controllers/demandeController.js

import db from '../config/db.js';
import { verifySignature } from '../services/qrService.js'; // optional use

/**
 * Create a new department demand (responsable only)
 */
export const createDemande = (req, res) => {
  const { produit_id, quantite, justification } = req.body;
  const demandeur_id = req.user.id; // set by auth middleware
  if (!produit_id || !quantite) {
    return res.status(400).json({ success: false, message: 'Produit et quantité requis' });
  }
  const query = `INSERT INTO demandes_departement (demandeur_id, produit_id, quantite, justification)
                 VALUES (?,?,?,?)`;
  db.query(query, [demandeur_id, produit_id, quantite, justification || null], (err, result) => {
    if (err) {
      console.error('Create demande error:', err);
      return res.status(500).json({ success: false, message: 'Erreur serveur' });
    }
    res.status(201).json({ success: true, id: result.insertId, message: 'Demande créée' });
  });
};

/**
 * Get demands of the logged‑in user
 */
export const getMyDemandes = (req, res) => {
  const userId = req.user.id;
  const query = `SELECT * FROM demandes_departement WHERE demandeur_id = ? ORDER BY created_at DESC`;
  db.query(query, [userId], (err, rows) => {
    if (err) return res.status(500).json({ success: false, message: 'Erreur DB' });
    res.json({ success: true, data: rows });
  });
};

/**
 * Get all demands (admin/gestionnaire only)
 */
export const getAllDemandes = (req, res) => {
  const query = `SELECT d.*, p.nom AS product_name, u.nom AS demandeur_nom, u.prenom AS demandeur_prenom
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
    return res.status(400).json({ success: false, message: 'Statut غير صالح' });
  }
  const query = `UPDATE demandes_departement SET statut = ?, commentaire_admin = ? WHERE id = ?`;
  db.query(query, [statut, commentaire_admin || null, id], (err, result) => {
    if (err) return res.status(500).json({ success: false, message: 'Erreur DB' });
    res.json({ success: true, message: 'Statut محدث', affectedRows: result.affectedRows });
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
