import db from './config/db.js';

const migrateBR = async () => {
  const promiseDb = db.promise();
  try {
    console.log('🚀 Starting BR migration...');

    // 1. Create bons_reception table
    await promiseDb.query(`
      CREATE TABLE IF NOT EXISTS bons_reception (
        id INT PRIMARY KEY AUTO_INCREMENT,
        num_br VARCHAR(50) UNIQUE NOT NULL,
        date_reception DATE NOT NULL,
        fournisseur_id INT,
        utilisateur_id INT NOT NULL,
        status ENUM('brouillon', 'valide') DEFAULT 'valide',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (fournisseur_id) REFERENCES fournisseurs(id),
        FOREIGN KEY (utilisateur_id) REFERENCES users(id)
      )
    `);
    console.log('✅ Table bons_reception created.');

    // 2. Create br_details table
    await promiseDb.query(`
      CREATE TABLE IF NOT EXISTS br_details (
        id INT PRIMARY KEY AUTO_INCREMENT,
        br_id INT NOT NULL,
        produit_id INT NOT NULL,
        quantite INT NOT NULL,
        prix_unitaire DECIMAL(10, 2) DEFAULT 0,
        FOREIGN KEY (br_id) REFERENCES bons_reception(id) ON DELETE CASCADE,
        FOREIGN KEY (produit_id) REFERENCES produits(id),
        INDEX (br_id)
      )
    `);
    console.log('✅ Table br_details created.');

    console.log('🎉 Migration finished successfully.');
    process.exit(0);
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
};

migrateBR();
