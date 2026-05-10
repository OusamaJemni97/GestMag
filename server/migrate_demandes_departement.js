// migrate_demandes_departement.js
// Run with node to create the 'demandes_departement' and 'demande_details_departement' tables
import db from './config/db.js';

const migrate = () => {
  const createDemandesDept = `
    CREATE TABLE IF NOT EXISTS demandes_departement (
      id INT AUTO_INCREMENT PRIMARY KEY,
      demandeur_id INT NOT NULL,
      produit_id INT NOT NULL,
      quantite INT NOT NULL DEFAULT 1,
      justification TEXT,
      statut ENUM('EN_ATTENTE','ACCEPTEE','REJETEE') DEFAULT 'EN_ATTENTE',
      commentaire_admin TEXT,
      created_at DATETIME DEFAULT NOW(),
      updated_at DATETIME DEFAULT NOW() ON UPDATE NOW(),
      FOREIGN KEY (demandeur_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (produit_id) REFERENCES produits(id) ON DELETE RESTRICT
    );
  `;

  db.query(createDemandesDept, err => {
    if (err) {
      console.error('Error creating demandes_departement table:', err.message);
      process.exit(1);
    }
    console.log('Table demandes_departement created/already exists');
    process.exit(0);
  });
};

migrate();
