import db from '../config/db.js';
import { emitStockUpdated, emitMovementCreated } from '../services/socketService.js';
import { createNotification } from '../services/notificationService.js';

class BonReceptionController {
  /**
   * Create a new Bon de Réception manually
   */
  async create(req, res) {
    const { date_reception, fournisseur_id, items } = req.body;
    let { num_br } = req.body;
    let conn;

    try {
      const utilisateur_id = req.user?.id;
      if (!utilisateur_id) {
        return res.status(401).json({ success: false, message: 'Utilisateur non authentifié' });
      }

      // Auto-generate BR Number if missing
      if (!num_br) {
        const today = new Date().toISOString().split('T')[0].replace(/-/g, '');
        const randomSuffix = Math.floor(1000 + Math.random() * 9000);
        num_br = `BR-${today}-${randomSuffix}`;
      }

      conn = await db.promise().getConnection();
      await conn.beginTransaction();

      // 1. Insert into bons_reception
      const [brResult] = await conn.query(
        'INSERT INTO bons_reception (num_br, date_reception, fournisseur_id, utilisateur_id) VALUES (?, ?, ?, ?)',
        [num_br, date_reception, fournisseur_id || null, utilisateur_id]
      );
      const brId = brResult.insertId;

      // 2. Process items
      if (items && items.length > 0) {
        for (const item of items) {
          const { produit_id, quantite, prix_unitaire } = item;

          if (!produit_id || quantite <= 0) continue;

          // A. Insert into br_details
          await conn.query(
            'INSERT INTO br_details (br_id, produit_id, quantite, prix_unitaire) VALUES (?, ?, ?, ?)',
            [brId, produit_id, quantite, prix_unitaire || 0]
          );

          // B. Update stock in produits table
          await conn.query(
            'UPDATE produits SET quantite = quantite + ? WHERE id = ?',
            [quantite, produit_id]
          );

          // C. Record stock movement
          await conn.query(
            'INSERT INTO mouvements_stock (produit_id, type, quantite, utilisateur_id, date_mouvement) VALUES (?, \'ENTREE\', ?, ?, NOW())',
            [produit_id, quantite, utilisateur_id]
          );
        }
      }

      await conn.commit();

      for (const item of items) {
        const { produit_id, quantite } = item;
        emitStockUpdated(produit_id, quantite);
        emitMovementCreated({ produit_id, type: 'ENTREE', quantite, utilisateur_id, date_mouvement: new Date() });
      }

      createNotification('stock_entre', `BR "${num_br}" : ${items.length} produit(s) reçu(s)`, { type: 'br', id: brId });

      res.status(201).json({ success: true, message: 'Bon de réception enregistré avec succès', br_id: brId });

    } catch (error) {
      if (conn) { try { await conn.rollback(); } catch {} }
      console.error('❌ Error creating BR:', error);
      res.status(500).json({ success: false, message: 'Erreur lors de l\'enregistrement du bon de réception', error: error.message });
    } finally {
      if (conn) conn.release();
    }
  }

  /**
   * Get all Bons de Réception
   */
  async getAll(req, res) {
    try {
      const [rows] = await db.promise().query(`
        SELECT br.*, f.nom as fournisseur_nom, u.nom as utilisateur_nom
        FROM bons_reception br
        LEFT JOIN fournisseurs f ON br.fournisseur_id = f.id
        JOIN users u ON br.utilisateur_id = u.id
        ORDER BY br.date_reception DESC
      `);
      res.status(200).json({ success: true, data: rows });
    } catch (error) {
      res.status(500).json({ success: false, message: 'Erreur lors de la récupération des bons de réception' });
    }
  }

  /**
   * Get BR by ID with details
   */
  async getById(req, res) {
    const { id } = req.params;
    try {
      const [br] = await db.promise().query(`
        SELECT br.*, f.nom as fournisseur_nom, u.nom as utilisateur_nom
        FROM bons_reception br
        LEFT JOIN fournisseurs f ON br.fournisseur_id = f.id
        JOIN users u ON br.utilisateur_id = u.id
        WHERE br.id = ?
      `, [id]);

      if (br.length === 0) return res.status(404).json({ success: false, message: 'Bon de réception non trouvé' });

      const [details] = await db.promise().query(`
        SELECT d.*, p.nom as produit_nom
        FROM br_details d
        JOIN produits p ON d.produit_id = p.id
        WHERE d.br_id = ?
      `, [id]);

      res.status(200).json({ success: true, data: { ...br[0], details } });
    } catch (error) {
      res.status(500).json({ success: false, message: 'Erreur serveur' });
    }
  }
}

export default new BonReceptionController();
