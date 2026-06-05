import db from '../config/db.js';
import { createNotification } from '../services/notificationService.js';

/**
 * جلب جميع الفئات
 */
export const getCategories = (req, res) => {
    const query = 'SELECT id, nom FROM categories ORDER BY nom ASC';
    db.query(query, (err, results) => {
        if (err) {
            console.error('❌ Erreur getCategories:', err);
            return res.status(500).json({ success: false, message: 'Erreur serveur' });
        }
        res.status(200).json({ success: true, data: results });
    });
};

/**
 * إضافة فئة جديدة
 */
export const createCategorie = (req, res) => {
    const { nom } = req.body;

    if (!nom || nom.trim() === '') {
        return res.status(400).json({ success: false, message: 'Le nom de la catégorie est obligatoire' });
    }

    // التحقق من وجود الاسم مسبقاً
    db.query('SELECT id FROM categories WHERE nom = ?', [nom.trim()], (err, results) => {
        if (err) return res.status(500).json({ success: false, message: 'Erreur serveur' });

        if (results.length > 0) {
            return res.status(400).json({ success: false, message: 'Cette catégorie existe déjà' });
        }

        const query = 'INSERT INTO categories (nom) VALUES (?)';
        db.query(query, [nom.trim()], (err, result) => {
            if (err) {
                console.error('❌ Erreur createCategorie:', err);
                return res.status(500).json({ success: false, message: 'Erreur serveur' });
            }
            createNotification('categorie_creee', `Catégorie "${nom.trim()}" créée`, { type: 'categorie', id: result.insertId });

            res.status(201).json({
                success: true,
                message: 'Catégorie ajoutée avec succès',
                data: { id: result.insertId, nom: nom.trim() }
            });
        });
    });
};

/**
 * تحديث فئة
 */
export const updateCategorie = (req, res) => {
    const { id } = req.params;
    const { nom } = req.body;

    if (!nom || nom.trim() === '') {
        return res.status(400).json({ success: false, message: 'Le nom de la catégorie est obligatoire' });
    }

    // التأكد من أن الفئة موجودة
    db.query('SELECT id FROM categories WHERE id = ?', [id], (err, results) => {
        if (err) return res.status(500).json({ success: false, message: 'Erreur serveur' });
        if (results.length === 0) return res.status(404).json({ success: false, message: 'Catégorie introuvable' });

        // التحقق من عدم تكرار الاسم مع فئة أخرى
        db.query('SELECT id FROM categories WHERE nom = ? AND id != ?', [nom.trim(), id], (err, results) => {
            if (err) return res.status(500).json({ success: false, message: 'Erreur serveur' });
            if (results.length > 0) {
                return res.status(400).json({ success: false, message: 'Ce nom de catégorie est déjà utilisé' });
            }

            const query = 'UPDATE categories SET nom = ? WHERE id = ?';
            db.query(query, [nom.trim(), id], (err) => {
                if (err) {
                    console.error('❌ Erreur updateCategorie:', err);
                    return res.status(500).json({ success: false, message: 'Erreur serveur' });
                }
                createNotification('categorie_modifiee', `Catégorie "${nom.trim()}" modifiée`, { type: 'categorie', id });

                res.status(200).json({ success: true, message: 'Catégorie mise à jour avec succès' });
            });
        });
    });
};

/**
 * حذف فئة
 */
export const deleteCategorie = (req, res) => {
    const { id } = req.params;

    // التحقق من ارتباط الفئة بمنتجات
    const checkQuery = 'SELECT COUNT(*) AS total FROM produits WHERE categorie_id = ?';
    db.query(checkQuery, [id], (err, results) => {
        if (err) return res.status(500).json({ success: false, message: 'Erreur serveur' });

        if (results[0].total > 0) {
            return res.status(400).json({
                success: false,
                message: 'Impossible de supprimer cette catégorie : elle est liée à des produits'
            });
        }

        const query = 'DELETE FROM categories WHERE id = ?';
        db.query(query, [id], (err, result) => {
            if (err) {
                console.error('❌ Erreur deleteCategorie:', err);
                return res.status(500).json({ success: false, message: 'Erreur serveur' });
            }
            if (result.affectedRows === 0) {
                return res.status(404).json({ success: false, message: 'Catégorie introuvable' });
            }
            createNotification('categorie_supprimee', `Catégorie supprimée (id: ${id})`, { type: 'categorie', id });

            res.status(200).json({ success: true, message: 'Catégorie supprimée avec succès' });
        });
    });
};
