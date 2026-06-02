import db from '../config/db.js';
import transporter from '../config/mailer.js';

export const checkLowStock = () => {
  return new Promise((resolve, reject) => {
    const query = `
      SELECT p.id, p.nom, p.code, p.quantite, p.seuil_min,
             c.nom AS categorie_nom
      FROM produits p
      LEFT JOIN categories c ON c.id = p.categorie_id
      WHERE p.quantite < p.seuil_min
      ORDER BY (p.seuil_min - p.quantite) DESC
    `;

    db.query(query, (err, products) => {
      if (err) return reject(err);

      if (products.length === 0) {
        return resolve([]);
      }

      const values = products.map(p => [
        p.id,
        'seuil_min',
        `Le produit "${p.nom}" (${p.code || 'N/A'}) a une quantité de ${p.quantite} unités, en dessous du seuil minimum de ${p.seuil_min}.`,
        p.quantite,
        p.seuil_min,
      ]);

      const insertSQL = `
        INSERT IGNORE INTO alertes (produit_id, type, message, quantite_actuelle, seuil_min)
        SELECT * FROM (
          SELECT ? AS produit_id, ? AS type, ? AS message,
                 ? AS quantite_actuelle, ? AS seuil_min
        ) AS tmp
        WHERE NOT EXISTS (
          SELECT 1 FROM alertes
          WHERE produit_id = ? AND resolved = FALSE AND type = 'seuil_min'
        )
      `;

      const promises = values.map(vals => {
        return new Promise((res, rej) => {
          const params = [...vals, vals[0]];
          db.query(insertSQL, params, (err2) => {
            if (err2) return rej(err2);
            res();
          });
        });
      });

      Promise.all(promises)
        .then(() => resolve(products))
        .catch(reject);
    });
  });
};

export const sendAlertEmail = async (products) => {
  try {
    const [admins] = await new Promise((resolve, reject) => {
      db.query(`
        SELECT u.email, u.nom, u.prenom FROM users u
        INNER JOIN user_roles ur ON ur.user_id = u.id
        INNER JOIN roles r ON r.id = ur.role_id
        WHERE r.nom IN ('administrateur', 'gestionnaire_magasin')
          AND u.statut = 'ACTIF'
      `, (err, rows) => {
        if (err) return reject([err, null]);
        resolve([null, rows]);
      });
    });

    if (!admins || admins.length === 0) return;

    const productList = products.map(p =>
      `• ${p.nom} (${p.code || 'N/A'}) — Quantité: ${p.quantite}, Seuil: ${p.seuil_min}`
    ).join('\n');

    const mailOptions = {
      from: `"GestMag Alertes" <${process.env.MAIL_USER}>`,
      subject: `⚠️ Alerte Stock - ${products.length} produit(s) sous le seuil minimum`,
      text: `Bonjour,\n\nLes produits suivants sont en dessous de leur seuil minimum de stock :\n\n${productList}\n\nMerci de prendre les mesures nécessaires.\n\nCordialement,\nGestMag`,
      html: `
        <h2>⚠️ Alerte Stock</h2>
        <p>Les produits suivants sont en dessous de leur seuil minimum :</p>
        <table border="1" cellpadding="8" cellspacing="0" style="border-collapse:collapse;width:100%">
          <tr style="background:#7c3aed;color:#fff">
            <th>Produit</th><th>Code</th><th>Quantité</th><th>Seuil Min</th>
          </tr>
          ${products.map(p => `
            <tr>
              <td>${p.nom}</td>
              <td>${p.code || 'N/A'}</td>
              <td style="color:${p.quantite === 0 ? 'red' : 'orange'};font-weight:bold">${p.quantite}</td>
              <td>${p.seuil_min}</td>
            </tr>
          `).join('')}
        </table>
        <p style="margin-top:16px">Merci de prendre les mesures nécessaires.</p>
        <p>Cordialement,<br>GestMag</p>
      `
    };

    for (const admin of admins) {
      try {
        await transporter.sendMail({ ...mailOptions, to: admin.email });
        console.log(`📧 Alerte email envoyée à ${admin.email}`);
      } catch (e) {
        console.warn(`⚠️ Échec envoi email à ${admin.email}: ${e.message}`);
      }
    }
  } catch (err) {
    console.error('❌ Erreur envoi email alerte:', err.message);
  }
};
