import db from './config/db.js';

const createAlertesTable = `
  CREATE TABLE IF NOT EXISTS alertes (
    id              INT          AUTO_INCREMENT PRIMARY KEY,
    produit_id      INT          NOT NULL,
    type            VARCHAR(50)  NOT NULL DEFAULT 'seuil_min',
    message         TEXT         NOT NULL,
    quantite_actuelle INT        NOT NULL,
    seuil_min       INT          NOT NULL,
    resolved        BOOLEAN      DEFAULT FALSE,
    resolved_at     DATETIME     DEFAULT NULL,
    resolved_by     INT          DEFAULT NULL,
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (produit_id) REFERENCES produits(id) ON DELETE CASCADE,
    FOREIGN KEY (resolved_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_produit_alert (produit_id),
    INDEX idx_resolved (resolved),
    INDEX idx_created_at (created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

db.query(createAlertesTable, (err) => {
  if (err) {
    console.error('❌ Erreur création table alertes:', err.message);
    process.exit(1);
  }
  console.log('✅ Table alertes créée avec succès');
  process.exit(0);
});
