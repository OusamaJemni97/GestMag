import db from './config/db.js';

const migrate = () => {
    // We add verification_token (VARCHAR 255) and is_verified (BOOLEAN default false)
    const query = `
      ALTER TABLE users 
      ADD COLUMN verification_token VARCHAR(255) NULL,
      ADD COLUMN is_verified BOOLEAN DEFAULT false;
    `;
    db.query(query, (err, res) => {
        if (err) {
            console.error('Error adding columns. They might already exist:', err.message);
        } else {
            console.log('Successfully added columns (verification_token, is_verified).');
            // Assuming we set existing users to verified so we don't lock everyone out
            db.query('UPDATE users SET is_verified = true', () => {
                console.log('Marked existing users as verified.');
                process.exit(0);
            });
        }
    });
};

migrate();
