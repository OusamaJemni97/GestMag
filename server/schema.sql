-- ============================================================================
-- GestMag – Schéma complet (compatible MySQL 5.5)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS sql7826169
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE sql7826169;

-- ============================================================================
-- 1. CORE
-- ============================================================================

CREATE TABLE IF NOT EXISTS roles (
  id   INT         AUTO_INCREMENT PRIMARY KEY,
  nom  VARCHAR(50) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS users (
  id                INT          AUTO_INCREMENT PRIMARY KEY,
  nom               VARCHAR(100) NOT NULL,
  prenom            VARCHAR(100) DEFAULT NULL,
  email             VARCHAR(150) NOT NULL UNIQUE,
  password          VARCHAR(255) NOT NULL,
  statut            VARCHAR(20)  DEFAULT 'ACTIF',
  is_verified       TINYINT(1)   DEFAULT 0,
  verification_token VARCHAR(255) DEFAULT NULL,
  created_at        TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_roles (
  user_id INT NOT NULL,
  role_id INT NOT NULL,
  PRIMARY KEY (user_id, role_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id         INT          AUTO_INCREMENT PRIMARY KEY,
  user_id    INT          NOT NULL,
  token      VARCHAR(500) NOT NULL,
  expires_at DATETIME     NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================================
-- 2. GESTION DE STOCK
-- ============================================================================

CREATE TABLE IF NOT EXISTS categories (
  id  INT         AUTO_INCREMENT PRIMARY KEY,
  nom VARCHAR(100) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS fournisseurs (
  id        INT          AUTO_INCREMENT PRIMARY KEY,
  nom       VARCHAR(150) NOT NULL,
  adresse   VARCHAR(255) DEFAULT NULL,
  telephone VARCHAR(20)  DEFAULT NULL,
  email     VARCHAR(150) DEFAULT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS produits (
  id             INT          AUTO_INCREMENT PRIMARY KEY,
  nom            VARCHAR(200) NOT NULL,
  code           VARCHAR(50)  DEFAULT NULL UNIQUE,
  categorie_id   INT          DEFAULT NULL,
  fournisseur_id INT          DEFAULT NULL,
  quantite       INT          NOT NULL DEFAULT 0,
  seuil_min      INT          NOT NULL DEFAULT 5,
  prix           DECIMAL(10,2) DEFAULT 0.00,
  tracking_type  VARCHAR(20)  NOT NULL DEFAULT 'batch',
  qr_value       VARCHAR(255) DEFAULT NULL UNIQUE,
  created_at     TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (categorie_id)   REFERENCES categories(id)   ON DELETE SET NULL,
  FOREIGN KEY (fournisseur_id) REFERENCES fournisseurs(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS mouvements_stock (
  id              INT       AUTO_INCREMENT PRIMARY KEY,
  produit_id      INT       NOT NULL,
  type            VARCHAR(20) NOT NULL,
  quantite        INT       NOT NULL,
  utilisateur_id  INT       DEFAULT NULL,
  date_mouvement  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (produit_id)     REFERENCES produits(id) ON DELETE CASCADE,
  FOREIGN KEY (utilisateur_id) REFERENCES users(id)    ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS produit_historique (
  id             INT       AUTO_INCREMENT PRIMARY KEY,
  produit_id     INT       DEFAULT NULL,
  action         VARCHAR(20) NOT NULL,
  utilisateur_id INT       DEFAULT NULL,
  details        TEXT      DEFAULT NULL,
  date_action    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (utilisateur_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ============================================================================
-- 3. BON DE RÉCEPTION
-- ============================================================================

CREATE TABLE IF NOT EXISTS bons_reception (
  id              INT         AUTO_INCREMENT PRIMARY KEY,
  num_br          VARCHAR(50) NOT NULL UNIQUE,
  date_reception  DATE        NOT NULL,
  fournisseur_id  INT         DEFAULT NULL,
  utilisateur_id  INT         NOT NULL,
  status          VARCHAR(20) DEFAULT 'valide',
  created_at      TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (fournisseur_id) REFERENCES fournisseurs(id) ON DELETE SET NULL,
  FOREIGN KEY (utilisateur_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS br_details (
  id            INT            AUTO_INCREMENT PRIMARY KEY,
  br_id         INT            NOT NULL,
  produit_id    INT            NOT NULL,
  quantite      INT            NOT NULL,
  prix_unitaire DECIMAL(10,2)  DEFAULT 0.00,
  FOREIGN KEY (br_id)      REFERENCES bons_reception(id) ON DELETE CASCADE,
  FOREIGN KEY (produit_id) REFERENCES produits(id),
  INDEX idx_br_id (br_id)
) ENGINE=InnoDB;

-- ============================================================================
-- 4. DEMANDES DÉPARTEMENT
-- ============================================================================

CREATE TABLE IF NOT EXISTS demandes_departement (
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
) ENGINE=InnoDB;

-- ============================================================================
-- 5. PROFIL
-- ============================================================================

CREATE TABLE IF NOT EXISTS profile_update_requests (
  id             INT       AUTO_INCREMENT PRIMARY KEY,
  user_id        INT       NOT NULL,
  nouveau_nom    VARCHAR(100) NOT NULL,
  nouveau_prenom VARCHAR(100) DEFAULT NULL,
  nouvel_email   VARCHAR(150) NOT NULL,
  statut         VARCHAR(20) DEFAULT 'EN_ATTENTE',
  created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================================
-- 6. TRACKING QR
-- ============================================================================

CREATE TABLE IF NOT EXISTS product_units (
  id              INT          AUTO_INCREMENT PRIMARY KEY,
  product_id      INT          NOT NULL,
  unit_uuid       VARCHAR(255) NOT NULL UNIQUE,
  current_status  VARCHAR(30)  DEFAULT 'Created',
  qr_signature    TEXT         NOT NULL,
  created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (product_id) REFERENCES produits(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS tracking_logs (
  id         INT          AUTO_INCREMENT PRIMARY KEY,
  unit_id    INT          NOT NULL,
  status     VARCHAR(50)  NOT NULL,
  location   VARCHAR(255) DEFAULT NULL,
  scanned_by INT          DEFAULT NULL,
  timestamp  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (unit_id)    REFERENCES product_units(id) ON DELETE CASCADE,
  FOREIGN KEY (scanned_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS deliveries (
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
) ENGINE=InnoDB;

-- ============================================================================
-- 7. SEED DATA
-- ============================================================================

INSERT IGNORE INTO roles (nom) VALUES
  ('administrateur'),
  ('gestionnaire_magasin'),
  ('responsable_departement'),
  ('employe');

INSERT IGNORE INTO users (id, nom, prenom, email, password, statut, is_verified)
VALUES (1, 'Admin', 'Système', 'admin@gestmag.tn',
        '$2b$10$Z/mjQe.JmmU.sJJZ/ZcODehWNCDuwcvoIYsOA1jM4ZDIwWQR1F6Cu',
        'ACTIF', 1);

INSERT IGNORE INTO user_roles (user_id, role_id)
VALUES (1, (SELECT id FROM roles WHERE nom = 'administrateur'));
