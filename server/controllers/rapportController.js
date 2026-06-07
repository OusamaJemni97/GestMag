// server/controllers/rapportController.js
import db from '../config/db.js';

/**
 * GET /api/rapports/top-produits
 * Retourne les produits les plus demandés (agrégation depuis demandes_departement)
 */
export const getTopProducts = (req, res) => {
  const { date_from, date_to, statut, categorie_id, limit = 10 } = req.query;

  const conditions = [];
  const values = [];

  if (statut) {
    conditions.push('d.statut = ?');
    values.push(statut);
  }
  if (date_from) {
    conditions.push('d.created_at >= ?');
    values.push(date_from);
  }
  if (date_to) {
    conditions.push('d.created_at <= ?');
    values.push(date_to + ' 23:59:59');
  }
  if (categorie_id) {
    conditions.push('p.categorie_id = ?');
    values.push(categorie_id);
  }

  const where = conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : '';

  const sql = `
    SELECT
      p.id, p.nom, p.code, p.quantite AS stock_actuel,
      c.nom AS categorie_nom,
      COUNT(d.id) AS nombre_demandes,
      SUM(d.quantite) AS quantite_totale_demandee,
      ROUND(AVG(d.quantite), 1) AS moyenne_quantite,
      MAX(d.created_at) AS derniere_demande
    FROM demandes_departement d
    JOIN produits p ON d.produit_id = p.id
    LEFT JOIN categories c ON p.categorie_id = c.id
    ${where}
    GROUP BY p.id
    ORDER BY quantite_totale_demandee DESC
    LIMIT ?
  `;

  values.push(Number(limit));

  db.query(sql, values, (err, rows) => {
    if (err) {
      console.error('❌ Error in getTopProducts:', err);
      return res.status(500).json({ success: false, message: 'Erreur serveur' });
    }

    // Résumé
    const resume = {
      total_demandes_unique: rows.length,
      somme_quantite_totale: rows.reduce((acc, r) => acc + Number(r.quantite_totale_demandee || 0), 0),
      somme_nombre_demandes: rows.reduce((acc, r) => acc + Number(r.nombre_demandes || 0), 0),
    };

    res.json({ success: true, data: rows, resume });
  });
};
