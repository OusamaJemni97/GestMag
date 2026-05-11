import mysql from 'mysql2/promise';

const tables = [

  // ── 4. DEMANDES DÉPARTEMENT ──
  `CREATE TABLE IF NOT EXISTS demandes_departement (
    id               INT       AUTO_INCREMENT PRIMARY KEY,
    demandeur_id     INT       NOT NULL,
    produit_id       INT       NOT NULL,
    quantite         INT       NOT NULL DEFAULT 1,
    justification    TEXT      DEFAULT NULL,
    statut           VARCHAR(20) DEFAULT 'EN_ATTENTE',
    commentaire_admin TEXT     DEFAULT NULL,
    created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at       DATETIME  DEFAULT NULL,
    FOREIGN KEY (demandeur_id) REFERENCES users(id)    ON DELETE CASCADE,
    FOREIGN KEY (produit_id)   REFERENCES produits(id) ON DELETE RESTRICT
  ) ENGINE=InnoDB`,

  // ── 5. BON DE RÉCEPTION ──
  `CREATE TABLE IF NOT EXISTS bons_reception (
    id              INT         AUTO_INCREMENT PRIMARY KEY,
    num_br          VARCHAR(50) NOT NULL UNIQUE,
    date_reception  DATE        NOT NULL,
    fournisseur_id  INT         DEFAULT NULL,
    utilisateur_id  INT         NOT NULL,
    status          VARCHAR(20) DEFAULT 'valide',
    created_at      TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (fournisseur_id) REFERENCES fournisseurs(id) ON DELETE SET NULL,
    FOREIGN KEY (utilisateur_id) REFERENCES users(id)
  ) ENGINE=InnoDB`,

  `CREATE TABLE IF NOT EXISTS br_details (
    id            INT            AUTO_INCREMENT PRIMARY KEY,
    br_id         INT            NOT NULL,
    produit_id    INT            NOT NULL,
    quantite      INT            NOT NULL,
    prix_unitaire DECIMAL(10,2)  DEFAULT 0.00,
    FOREIGN KEY (br_id)      REFERENCES bons_reception(id) ON DELETE CASCADE,
    FOREIGN KEY (produit_id) REFERENCES produits(id),
    INDEX idx_br_id (br_id)
  ) ENGINE=InnoDB`,

  // ── 6. PROFIL ──
  `CREATE TABLE IF NOT EXISTS profile_update_requests (
    id             INT       AUTO_INCREMENT PRIMARY KEY,
    user_id        INT       NOT NULL,
    nouveau_nom    VARCHAR(100) NOT NULL,
    nouveau_prenom VARCHAR(100) DEFAULT NULL,
    nouvel_email   VARCHAR(150) NOT NULL,
    statut         VARCHAR(20) DEFAULT 'EN_ATTENTE',
    created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB`,

  // ── 7. TRACKING ──
  `CREATE TABLE IF NOT EXISTS product_units (
    id              INT          AUTO_INCREMENT PRIMARY KEY,
    product_id      INT          NOT NULL,
    unit_uuid       VARCHAR(255) NOT NULL UNIQUE,
    current_status  VARCHAR(30)  DEFAULT 'Created',
    qr_signature    TEXT         NOT NULL,
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES produits(id) ON DELETE CASCADE
  ) ENGINE=InnoDB`,

  `CREATE TABLE IF NOT EXISTS tracking_logs (
    id         INT          AUTO_INCREMENT PRIMARY KEY,
    unit_id    INT          NOT NULL,
    status     VARCHAR(50)  NOT NULL,
    location   VARCHAR(255) DEFAULT NULL,
    scanned_by INT          DEFAULT NULL,
    timestamp  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (unit_id)    REFERENCES product_units(id) ON DELETE CASCADE,
    FOREIGN KEY (scanned_by) REFERENCES users(id)
  ) ENGINE=InnoDB`,

  `CREATE TABLE IF NOT EXISTS deliveries (
    id                  INT          AUTO_INCREMENT PRIMARY KEY,
    unit_id             INT          NOT NULL,
    delivered_to        VARCHAR(255) NOT NULL,
    delivery_date       TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    location            VARCHAR(255) DEFAULT NULL,
    verified_by         INT          DEFAULT NULL,
    final_qr_signature  TEXT         NOT NULL,
    snapshot_data       TEXT         NOT NULL,
    FOREIGN KEY (unit_id)     REFERENCES product_units(id) ON DELETE CASCADE,
    FOREIGN KEY (verified_by) REFERENCES users(id)
  ) ENGINE=InnoDB`,

];

async function run() {
  const c = await mysql.createConnection({
    host: 'sql7.freesqldatabase.com',
    user: 'sql7826169',
    password: '1ilUKcRMG1',
    database: 'sql7826169',
    port: 3306,
  });

  console.log('Connected to remote DB\n');

  for (const sql of tables) {
    const name = sql.match(/TABLE\s+(?:IF NOT EXISTS\s+)?(\w+)/i)?.[1] || '?';
    try {
      await c.query(sql);
      console.log(`  ✅ ${name}`);
    } catch (e) {
      console.log(`  ❌ ${name}: ${e.message.substring(0, 100)}`);
    }
  }

  const [t] = await c.query('SHOW TABLES');
  console.log(`\n📋 Total tables: ${t.length}`);
  t.forEach(r => console.log(`   - ${Object.values(r)[0]}`));

  await c.end();
}

run();
