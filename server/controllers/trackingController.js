import db from '../config/db.js';
import { v4 as uuidv4 } from 'uuid';
import { signData, verifySignature, generateInternalQR, generateFinalQR } from '../services/qrService.js';

// ─── Create Product Units ───
export const createProductUnits = (req, res) => {
    const { product_id, quantity } = req.body;

    if (!product_id || !quantity) {
        return res.status(400).json({ success: false, message: 'Product ID and quantity are required' });
    }

    const units = [];
    for (let i = 0; i < quantity; i++) {
        const uuid = uuidv4();
        const signature = signData(uuid);
        units.push([product_id, uuid, 'Created', signature]);
    }

    const query = 'INSERT INTO product_units (product_id, unit_uuid, current_status, qr_signature) VALUES ?';
    db.query(query, [units], (err, result) => {
        if (err) {
            console.error('❌ Error createProductUnits:', err);
            return res.status(500).json({ success: false, message: 'Server error' });
        }

        res.status(201).json({
            success: true,
            message: `${quantity} units created successfully`,
            startId: result.insertId
        });
    });
};

// ─── Process Scan ───
export const processScan = (req, res) => {
    const { qr_data, location } = req.body;
    
    // qr_data should be { id: uuid, sig: signature }
    try {
        const data = typeof qr_data === 'string' ? JSON.parse(qr_data) : qr_data;
        const { id, sig } = data;

        if (!verifySignature(id, sig)) {
            return res.status(401).json({ success: false, message: 'Invalid QR signature' });
        }

        // Find unit and current status
        db.query('SELECT * FROM product_units WHERE unit_uuid = ?', [id], (err, results) => {
            if (err || results.length === 0) {
                return res.status(404).json({ success: false, message: 'Unit not found' });
            }

            const unit = results[0];
            let nextStatus = unit.current_status;

            // Simple state machine
            if (unit.current_status === 'Created') nextStatus = 'In Stock';
            else if (unit.current_status === 'In Stock') nextStatus = 'In Transit';
            else if (unit.current_status === 'In Transit') nextStatus = 'In Stock'; // Returned to stock or intermediate warehouse

            // Update status
            db.query('UPDATE product_units SET current_status = ? WHERE id = ?', [nextStatus, unit.id], (err) => {
                if (err) return res.status(500).json({ success: false, message: 'Update failed' });

                // Log the movement
                const logQuery = 'INSERT INTO tracking_logs (unit_id, status, location, scanned_by) VALUES (?, ?, ?, ?)';
                db.query(logQuery, [unit.id, nextStatus, location, req.user.id], (err) => {
                    res.status(200).json({
                        success: true,
                        message: `Status updated to ${nextStatus}`,
                        unit: { ...unit, current_status: nextStatus }
                    });
                });
            });
        });
    } catch (error) {
        res.status(400).json({ success: false, message: 'Invalid QR data format' });
    }
};

// ─── Generate QR on Handover (When approved and delivered) ───
export const generateHandoverQR = async (req, res) => {
    const { demande_id, produit_id, location } = req.body;

    if (!demande_id || !produit_id) {
        return res.status(400).json({ success: false, message: 'ID de demande et ID de produit requis' });
    }

    let conn;
    try {
        conn = await db.promise().getConnection();
        await conn.beginTransaction();

        const [demandeRows] = await conn.query(
            `SELECT d.*, p.nom as product_name, p.code as product_code, p.quantite as stock_quantite,
                    u.nom as demandeur_nom, u.prenom as demandeur_prenom
             FROM demandes_departement d
             JOIN produits p ON d.produit_id = p.id
             JOIN users u ON d.demandeur_id = u.id
             WHERE d.id = ? AND d.produit_id = ? AND d.statut = 'ACCEPTEE'
             FOR UPDATE`,
            [demande_id, produit_id]
        );

        if (demandeRows.length === 0) {
            await conn.rollback();
            return res.status(404).json({ success: false, message: 'Demande non trouvée ou non acceptée' });
        }

        const details = demandeRows[0];
        const quantite = details.quantite || 1;

        // Vérification du stock
        if (details.stock_quantite < quantite) {
            await conn.rollback();
            return res.status(400).json({
                success: false,
                message: `Stock insuffisant : ${details.stock_quantite} disponible(s), ${quantite} demandé(s)`,
            });
        }

        // Déduction du stock
        await conn.query(
            'UPDATE produits SET quantite = quantite - ? WHERE id = ? AND quantite >= ?',
            [quantite, produit_id, quantite]
        );

        // Enregistrement du mouvement de sortie
        await conn.query(
            'INSERT INTO mouvements_stock (produit_id, type, quantite, utilisateur_id) VALUES (?, ?, ?, ?)',
            [produit_id, 'SORTIE', quantite, req.user.id]
        );

        // Génération des unités QR
        const now = new Date().toISOString();
        const requester = `${details.demandeur_prenom} ${details.demandeur_nom}`;
        const units = [];
        const qrList = [];

        for (let i = 0; i < quantite; i++) {
            const uuid = uuidv4();
            const signature = signData(uuid);

            units.push([produit_id, uuid, 'Delivered', signature]);

            qrList.push({
                label: `Unité #${i + 1} / ${quantite}`,
                qr_data: { id: uuid, sig: signature },
                unit_uuid: uuid,
                product_name: details.product_name,
                product_code: details.product_code,
                requested_by: requester,
                demande_id: demande_id,
                handover_date: now,
            });
        }

        const [insertResult] = await conn.query(
            'INSERT INTO product_units (product_id, unit_uuid, current_status, qr_signature) VALUES ?',
            [units]
        );

        const startId = insertResult.insertId;

        for (let i = 0; i < quantite; i++) {
            const unitId = startId + i;
            const snapshot = qrList[i];

            await conn.query(
                'INSERT INTO tracking_logs (unit_id, status, location, scanned_by) VALUES (?, ?, ?, ?)',
                [unitId, 'Delivered', location || 'Bureau de remise', req.user.id]
            );

            await conn.query(
                'INSERT INTO deliveries (unit_id, delivered_to, location, verified_by, final_qr_signature, snapshot_data) VALUES (?, ?, ?, ?, ?, ?)',
                [unitId, requester, location || 'Bureau de remise', req.user.id, snapshot.qr_data.sig, JSON.stringify(snapshot)]
            );
        }

        await conn.commit();

        res.status(200).json({
            success: true,
            message: `${quantite} QR codes générés avec succès`,
            quantite: quantite,
            qr_list: qrList,
        });

    } catch (error) {
        if (conn) await conn.rollback();
        console.error('❌ Error generating QR units:', error);
        res.status(500).json({ success: false, message: 'Erreur lors de la génération du QR' });
    } finally {
        if (conn) conn.release();
    }
};

// ─── Verify Final QR (History lookup) ───
export const verifyFinalQR = (req, res) => {
    const { data, sig } = req.body;
    // ... logic remains similar but we'll adapt UI to show handover info
};

// ─── Get Unit History ───
export const getUnitHistory = (req, res) => {
    const { uuid } = req.params;

    db.query(`
        SELECT u.*, p.nom as product_name, d.snapshot_data
        FROM product_units u
        JOIN produits p ON u.product_id = p.id
        LEFT JOIN deliveries d ON u.id = d.unit_id
        WHERE u.unit_uuid = ?
    `, [uuid], (err, results) => {
        if (err || results.length === 0) return res.status(404).json({ success: false, message: 'Unité non trouvée' });

        const unit = results[0];
        const snapshot = unit.snapshot_data ? JSON.parse(unit.snapshot_data) : null;

        db.query('SELECT * FROM tracking_logs WHERE unit_id = ? ORDER BY timestamp DESC', [unit.id], (err, logs) => {
            res.status(200).json({ success: true, unit, snapshot, history: logs });
        });
    });
};
