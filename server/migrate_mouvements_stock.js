import db from './config/db.js';

const migrate = async () => {
  const promiseDb = db.promise();
  try {
    console.log('🚀 Creating mouvements_stock table...');

    await promiseDb.query(`
      CREATE TABLE IF NOT EXISTS mouvements_stock (
        id              INT       AUTO_INCREMENT PRIMARY KEY,
        produit_id      INT       NOT NULL,
        type            VARCHAR(20) NOT NULL COMMENT 'ENTREE ou SORTIE',
        quantite        INT       NOT NULL,
        utilisateur_id  INT       NOT NULL,
        date_mouvement  DATETIME  DEFAULT CURRENT_TIMESTAMP,
        reference_type  VARCHAR(50) DEFAULT NULL,
        reference_id    INT       DEFAULT NULL,
        FOREIGN KEY (produit_id) REFERENCES produits(id),
        FOREIGN KEY (utilisateur_id) REFERENCES users(id),
        INDEX idx_produit (produit_id),
        INDEX idx_type (type),
        INDEX idx_date (date_mouvement)
      ) ENGINE=InnoDB
    `);
    console.log('✅ Table mouvements_stock created successfully.');
    process.exit(0);
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
};

migrate();
