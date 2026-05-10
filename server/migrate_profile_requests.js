import db from './config/db.js';

const migrate = () => {
    const query = `
      CREATE TABLE IF NOT EXISTS profile_update_requests (
        id           INT AUTO_INCREMENT PRIMARY KEY,
        user_id      INT NOT NULL,
        nouveau_nom  VARCHAR(100) NOT NULL,
        nouveau_prenom VARCHAR(100),
        nouvel_email VARCHAR(150) NOT NULL,
        statut       ENUM('EN_ATTENTE', 'APPROUVE', 'REJETE') DEFAULT 'EN_ATTENTE',
        created_at   DATETIME DEFAULT NOW(),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
    `;

    db.query(query, (err) => {
        if (err) {
            console.error('❌ Erreur création table:', err.message);
        } else {
            console.log('✅ Table profile_update_requests créée avec succès.');
        }
        process.exit(0);
    });
};

migrate();
