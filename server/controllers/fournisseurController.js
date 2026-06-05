import db from '../config/db.js';
import { createNotification } from '../services/notificationService.js';

/**
 * Get all suppliers
 */
export const getFournisseurs = (req, res) => {
    const query = 'SELECT * FROM fournisseurs ORDER BY nom ASC';
    db.query(query, (err, results) => {
        if (err) {
            console.error('❌ Erreur getFournisseurs:', err);
            return res.status(500).json({ success: false, message: 'Erreur serveur' });
        }
        res.status(200).json({ success: true, data: results });
    });
};

/**
 * Create a new supplier
 */
export const createFournisseur = (req, res) => {
    const { nom, adresse, telephone, email } = req.body;

    if (!nom || nom.trim() === '') {
        return res.status(400).json({ success: false, message: 'Le nom est obligatoire' });
    }

    // Phone validation (simple 8+ digits check)
    if (telephone && !/^\d{8,15}$/.test(telephone.replace(/[\s.-]/g, ''))) {
        return res.status(400).json({ success: false, message: 'Numéro de téléphone invalide (8 à 15 chiffres requis)' });
    }

    // Email validation (simple regex)
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ success: false, message: 'Format d\'email invalide' });
    }

    // Check if email unique
    db.query('SELECT id FROM fournisseurs WHERE email = ?', [email], (err, results) => {
        if (err) return res.status(500).json({ success: false, message: 'Erreur serveur' });
        if (results.length > 0 && email) {
            return res.status(400).json({ success: false, message: 'Cet email est déjà utilisé par un autre fournisseur' });
        }

        const query = 'INSERT INTO fournisseurs (nom, adresse, telephone, email) VALUES (?, ?, ?, ?)';
        db.query(query, [nom.trim(), adresse, telephone, email], (err, result) => {
            if (err) {
                console.error('❌ Erreur createFournisseur:', err);
                return res.status(500).json({ success: false, message: 'Erreur serveur' });
            }
            createNotification('fournisseur_cree', `Fournisseur "${nom.trim()}" créé`, { type: 'fournisseur', id: result.insertId });

            res.status(201).json({
                success: true,
                message: 'Fournisseur ajouté avec succès',
                data: { id: result.insertId, nom, adresse, telephone, email }
            });
        });
    });
};

/**
 * Update a supplier
 */
export const updateFournisseur = (req, res) => {
    const { id } = req.params;
    const { nom, adresse, telephone, email } = req.body;

    if (!nom || nom.trim() === '') {
        return res.status(400).json({ success: false, message: 'Le nom est obligatoire' });
    }

    // Check if email unique (excluding self)
    db.query('SELECT id FROM fournisseurs WHERE email = ? AND id != ?', [email, id], (err, results) => {
        if (err) return res.status(500).json({ success: false, message: 'Erreur serveur' });
        if (results.length > 0 && email) {
            return res.status(400).json({ success: false, message: 'Cet email est déjà utilisé' });
        }

        const query = 'UPDATE fournisseurs SET nom = ?, adresse = ?, telephone = ?, email = ? WHERE id = ?';
        db.query(query, [nom.trim(), adresse, telephone, email, id], (err, result) => {
            if (err) {
                console.error('❌ Erreur updateFournisseur:', err);
                return res.status(500).json({ success: false, message: 'Erreur serveur' });
            }
            if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Fournisseur introuvable' });

            createNotification('fournisseur_modifie', `Fournisseur "${nom.trim()}" modifié`, { type: 'fournisseur', id });

            res.status(200).json({ success: true, message: 'Fournisseur mis à jour avec succès' });
        });
    });
};

/**
 * Delete a supplier
 */
export const deleteFournisseur = (req, res) => {
    const { id } = req.params;

    const query = 'DELETE FROM fournisseurs WHERE id = ?';
    db.query(query, [id], (err, result) => {
        if (err) {
            console.error('❌ Erreur deleteFournisseur:', err);
            return res.status(500).json({ success: false, message: 'Erreur serveur' });
        }
        if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Fournisseur introuvable' });

        createNotification('fournisseur_supprime', `Fournisseur supprimé (id: ${id})`, { type: 'fournisseur', id });

        res.status(200).json({ success: true, message: 'Fournisseur supprimé avec succès' });
    });
};
