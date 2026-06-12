import db from './config/db.js';

const migrate = () => {
  console.log('🚀 Adding user_id column to notifications table...');

  db.query("SHOW COLUMNS FROM notifications LIKE 'user_id'", (err, results) => {
    if (err) {
      console.error('❌ Error checking notifications table:', err.message);
      process.exit(1);
    }

    if (results.length > 0) {
      console.log('✅ Column user_id already exists, skipping.');
      process.exit(0);
    }

    db.query(
      'ALTER TABLE notifications ADD COLUMN user_id INT DEFAULT NULL, ADD FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL',
      (err2) => {
        if (err2) {
          console.error('❌ Error adding user_id column:', err2.message);
          process.exit(1);
        }
        console.log('✅ Column user_id added to notifications table.');
        process.exit(0);
      }
    );
  });
};

migrate();
