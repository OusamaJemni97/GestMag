import db from '../config/db.js';
import { createNotification } from '../services/notificationService.js';

export const getAlerts = (req, res) => {
  const { resolved, page = 1, limit = 50 } = req.query;
  const offset = (page - 1) * limit;

  let where = '';
  const params = [];

  if (resolved === 'true' || resolved === 'false') {
    where = 'WHERE a.resolved = ?';
    params.push(resolved === 'true' ? 1 : 0);
  }

  const countQuery = `
    SELECT COUNT(*) AS total
    FROM alertes a
    ${where}
  `;

  db.query(countQuery, params, (err, countResult) => {
    if (err) return res.status(500).json({ message: 'Erreur comptage alertes', error: err.message });

    const total = countResult[0].total;

    const dataQuery = `
      SELECT a.id, a.produit_id, a.type, a.message,
             a.quantite_actuelle, a.seuil_min,
             a.resolved, a.resolved_at, a.resolved_by,
             a.created_at,
             p.nom AS produit_nom, p.code AS produit_code,
             c.nom AS categorie_nom
      FROM alertes a
      LEFT JOIN produits p ON p.id = a.produit_id
      LEFT JOIN categories c ON c.id = p.categorie_id
      ${where}
      ORDER BY a.resolved ASC, a.created_at DESC
      LIMIT ? OFFSET ?
    `;

    db.query(dataQuery, [...params, Number(limit), Number(offset)], (err2, rows) => {
      if (err2) return res.status(500).json({ message: 'Erreur récupération alertes', error: err2.message });

      res.json({
        success: true,
        data: rows,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total,
          totalPages: Math.ceil(total / limit),
        },
      });
    });
  });
};

export const getUnresolvedCount = (req, res) => {
  db.query(
    'SELECT COUNT(*) AS count FROM alertes WHERE resolved = FALSE',
    (err, result) => {
      if (err) return res.status(500).json({ message: 'Erreur', error: err.message });
      res.json({ success: true, count: result[0].count });
    }
  );
};

export const resolveAlert = (req, res) => {
  const { id } = req.params;

  db.query(
    'UPDATE alertes SET resolved = TRUE, resolved_at = NOW(), resolved_by = ? WHERE id = ?',
    [req.user.id, id],
    (err, result) => {
      if (err) return res.status(500).json({ message: 'Erreur mise à jour', error: err.message });
      if (result.affectedRows === 0) return res.status(404).json({ message: 'Alerte non trouvée' });

      createNotification('alerte_resolue', `Alerte (id: ${id}) résolue`, { type: 'alerte', id });

      res.json({ success: true, message: 'Alerte résolue' });
    }
  );
};

export const resolveAllAlerts = (req, res) => {
  db.query(
    'UPDATE alertes SET resolved = TRUE, resolved_at = NOW(), resolved_by = ? WHERE resolved = FALSE',
    [req.user.id],
    (err, result) => {
      if (err) return res.status(500).json({ message: 'Erreur', error: err.message });
      createNotification('alerte_resolue', `${result.affectedRows} alerte(s) résolue(s)`);
      res.json({ success: true, message: `${result.affectedRows} alerte(s) résolue(s)` });
    }
  );
};

export const getLowStockProducts = (req, res) => {
  const query = `
    SELECT p.id, p.nom, p.code, p.quantite, p.seuil_min,
           c.nom AS categorie_nom,
           (SELECT COUNT(*) FROM alertes
            WHERE produit_id = p.id AND resolved = FALSE AND type = 'seuil_min'
           ) AS alertes_non_resolues
    FROM produits p
    LEFT JOIN categories c ON c.id = p.categorie_id
    WHERE p.quantite < p.seuil_min
    ORDER BY (p.seuil_min - p.quantite) DESC
  `;

  db.query(query, (err, rows) => {
    if (err) return res.status(500).json({ message: 'Erreur', error: err.message });
    res.json({ success: true, data: rows, count: rows.length });
  });
};
