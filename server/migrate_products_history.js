import db from './config/db.js';

const migrate = () => {
    const queries = [
      `CREATE TABLE IF NOT EXISTS produit_historique (
        id           INT AUTO_INCREMENT PRIMARY KEY,
        produit_id   INT,
        action       ENUM('CREATION', 'MODIFICATION', 'SUPPRESSION') NOT NULL,
        utilisateur_id INT,
        details      TEXT,
        date_action  DATETIME DEFAULT NOW(),
        FOREIGN KEY (utilisateur_id) REFERENCES users(id) ON DELETE SET NULL
      );`
    ];

    queries.forEach(query => {
        db.query(query, (err) => {
            if (err) {
                console.error('❌ Erreur migration:', err.message);
            } else {
                console.log('✅ Migration Table OK.');
            }
        });
    });

    // Wait for queries to potentially finish
    setTimeout(() => process.exit(0), 2000);
};

migrate();
