import db from './config/db.js';
import { v4 as uuidv4 } from 'uuid';

const migrate = () => {
    // We add tracking_type and qr_value to produits table
    const queries = [
        `ALTER TABLE produits ADD COLUMN tracking_type ENUM('batch', 'unit') NOT NULL DEFAULT 'batch';`,
        `ALTER TABLE produits ADD COLUMN qr_value VARCHAR(255) UNIQUE;`
    ];

    let completed = 0;
    
    queries.forEach((query, index) => {
        db.query(query, (err) => {
            if (err) {
                // Ignore duplicate column errors
                if (err.code === 'ER_DUP_FIELDNAME') {
                    console.log(`✅ Column already exists (Query ${index + 1})`);
                } else {
                    console.error(`❌ Erreur migration (Query ${index + 1}):`, err.message);
                }
            } else {
                console.log(`✅ Migration Query ${index + 1} OK.`);
            }
            
            completed++;
            if (completed === queries.length) {
                // Now, update existing products that don't have a qr_value
                db.query(`SELECT id FROM produits WHERE qr_value IS NULL`, (err, results) => {
                    if (err) {
                        console.error('❌ Erreur SELECT produits:', err.message);
                        process.exit(1);
                    }
                    if (results.length === 0) {
                        console.log('✅ All products have a qr_value.');
                        process.exit(0);
                    }
                    
                    let updatedCount = 0;
                    results.forEach(prod => {
                        // generate unique id based on requested payload format: ID + UUID
                        const qr = `${prod.id}-${uuidv4()}`;
                        db.query(`UPDATE produits SET qr_value = ? WHERE id = ?`, [qr, prod.id], (err) => {
                            if (err) {
                                console.error(`❌ Erreur update qr_value pour produit ${prod.id}:`, err.message);
                            }
                            updatedCount++;
                            if (updatedCount === results.length) {
                                console.log('✅ Updated all existing products with QR values.');
                                process.exit(0);
                            }
                        });
                    });
                });
            }
        });
    });
};

migrate();
