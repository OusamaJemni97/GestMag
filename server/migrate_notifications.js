// server/migrate_notifications.js
import db from './config/db.js';

const createTable = `
  CREATE TABLE IF NOT EXISTS notifications (
    id               INT AUTO_INCREMENT PRIMARY KEY,
    type             VARCHAR(50)  NOT NULL,
    message          TEXT         NOT NULL,
    reference_type   VARCHAR(50)  DEFAULT NULL,
    reference_id     INT          DEFAULT NULL,
    created_at       TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    read_at          DATETIME     DEFAULT NULL,
    INDEX idx_type (type),
    INDEX idx_read (read_at),
    INDEX idx_created_at (created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

db.query(createTable, (err) => {
  if (err) {
    console.error('❌ Error creating notifications table:', err);
    process.exit(1);
  }
  console.log('✅ Notifications table ready');
  process.exit(0);
});
