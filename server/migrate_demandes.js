import db from '../config/db.js';

// Migration to create the `demandes` table (general) and `demandes_departement` view if needed
const migrate = () => {
  const createTable = `
    CREATE TABLE IF NOT EXISTS demandes (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      produit_id INT NOT NULL,
      quantite INT NOT NULL,
      statut ENUM('EN_ATTENTE','ACCEPTEE','REFUSEE','EN_COURS','TERMINEE') DEFAULT 'EN_ATTENTE',
      motif TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (produit_id) REFERENCES produits(id) ON DELETE RESTRICT
    ) ENGINE=InnoDB;
  `;

  db.query(createTable, (err) => {
    if (err) {
      console.error('❌ Error creating demandes table:', err.message);
      process.exit(1);
    }
    console.log('✅ demandes table ensured');
    // Optional: create a view for department-specific requests (if further restrictions needed)
    const createView = `
      CREATE OR REPLACE VIEW demandes_departement AS
      SELECT * FROM demandes WHERE user_id IN (SELECT user_id FROM user_roles ur JOIN roles r ON ur.role_id = r.id WHERE r.nom = 'responsable_departement');
    `;
    db.query(createView, (err2) => {
      if (err2) {
        console.error('⚠️ Could not create view demandes_departement:', err2.message);
      } else {
        console.log('✅ View demandes_departement ready');
      }
      process.exit(0);
    });
  });
};

migrate();
