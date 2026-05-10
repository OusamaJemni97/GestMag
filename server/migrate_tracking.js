import db from './config/db.js';

const migrateTracking = async () => {
    console.log('🚀 Starting tracking migration...');
    
    const queries = [
        {
            name: 'product_units',
            sql: `CREATE TABLE IF NOT EXISTS product_units (
                id INT AUTO_INCREMENT PRIMARY KEY,
                product_id INT NOT NULL,
                unit_uuid VARCHAR(255) UNIQUE NOT NULL,
                current_status ENUM('Created', 'In Stock', 'In Transit', 'Delivered') DEFAULT 'Created',
                qr_signature TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (product_id) REFERENCES produits(id) ON DELETE CASCADE
            );`
        },
        {
            name: 'tracking_logs',
            sql: `CREATE TABLE IF NOT EXISTS tracking_logs (
                id INT AUTO_INCREMENT PRIMARY KEY,
                unit_id INT NOT NULL,
                status VARCHAR(50) NOT NULL,
                location VARCHAR(255),
                scanned_by INT,
                timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (unit_id) REFERENCES product_units(id) ON DELETE CASCADE,
                FOREIGN KEY (scanned_by) REFERENCES users(id)
            );`
        },
        {
            name: 'deliveries',
            sql: `CREATE TABLE IF NOT EXISTS deliveries (
                id INT AUTO_INCREMENT PRIMARY KEY,
                unit_id INT NOT NULL,
                delivered_to VARCHAR(255) NOT NULL,
                delivery_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                location VARCHAR(255),
                verified_by INT,
                final_qr_signature TEXT NOT NULL,
                snapshot_data JSON NOT NULL,
                FOREIGN KEY (unit_id) REFERENCES product_units(id) ON DELETE CASCADE,
                FOREIGN KEY (verified_by) REFERENCES users(id)
            );`
        }
    ];

    for (const query of queries) {
        try {
            await new Promise((resolve, reject) => {
                db.query(query.sql, (err) => {
                    if (err) reject(err);
                    else resolve();
                });
            });
            console.log(`✅ Table "${query.name}" ready.`);
        } catch (err) {
            console.error(`❌ Error creating table "${query.name}":`, err.message);
            if (err.code === 'ER_NO_SUCH_TABLE') {
                console.error('   Hint: Ensure the "produits" and "users" tables exist first.');
            }
        }
    }

    console.log('🏁 Migration process finished.');
    process.exit(0);
};

migrateTracking();
