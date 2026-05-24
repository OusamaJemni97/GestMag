-- =============================================================================
-- GestMag – Schéma complet + Données de test
-- Compatible MySQL 5.5+ / MariaDB 10+
-- Usage  : mysql -u root -p < schema.sql
--          ou coller dans phpMyAdmin / Adminer
-- =============================================================================

SET FOREIGN_KEY_CHECKS = 0;

-- Suppression dans l'ordre inverse des dépendances
DROP TABLE IF EXISTS deliveries;
DROP TABLE IF EXISTS tracking_logs;
DROP TABLE IF EXISTS product_units;
DROP TABLE IF EXISTS profile_update_requests;
DROP TABLE IF EXISTS demandes_departement;
DROP TABLE IF EXISTS br_details;
DROP TABLE IF EXISTS bons_reception;
DROP TABLE IF EXISTS produit_historique;
DROP TABLE IF EXISTS mouvements_stock;
DROP TABLE IF EXISTS produits;
DROP TABLE IF EXISTS fournisseurs;
DROP TABLE IF EXISTS categories;
DROP TABLE IF EXISTS refresh_tokens;
DROP TABLE IF EXISTS user_roles;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS roles;

-- =============================================================================
-- 0. BASE DE DONNÉES
-- =============================================================================

CREATE DATABASE IF NOT EXISTS gestmag
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE gestmag;

-- =============================================================================
-- 1. CORE – Authentification & Rôles
-- =============================================================================

-- Table des rôles
CREATE TABLE roles (
  id   INT         AUTO_INCREMENT PRIMARY KEY,
  nom  VARCHAR(50) NOT NULL UNIQUE
) ENGINE=InnoDB;

-- Table des utilisateurs
CREATE TABLE users (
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

-- Table de liaison user ↔ role (plusieurs rôles par utilisateur)
CREATE TABLE user_roles (
  user_id INT NOT NULL,
  role_id INT NOT NULL,
  PRIMARY KEY (user_id, role_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Table des refresh tokens (JWT)
CREATE TABLE refresh_tokens (
  id         INT          AUTO_INCREMENT PRIMARY KEY,
  user_id    INT          NOT NULL,
  token      VARCHAR(500) NOT NULL,
  expires_at DATETIME     NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_id (user_id),
  INDEX idx_token (token(255))
) ENGINE=InnoDB;

-- =============================================================================
-- 2. GESTION DE STOCK
-- =============================================================================

-- Catégories de produits
CREATE TABLE categories (
  id  INT         AUTO_INCREMENT PRIMARY KEY,
  nom VARCHAR(100) NOT NULL UNIQUE
) ENGINE=InnoDB;

-- Fournisseurs
CREATE TABLE fournisseurs (
  id        INT          AUTO_INCREMENT PRIMARY KEY,
  nom       VARCHAR(150) NOT NULL,
  adresse   VARCHAR(255) DEFAULT NULL,
  telephone VARCHAR(20)  DEFAULT NULL,
  email     VARCHAR(150) DEFAULT NULL
) ENGINE=InnoDB;

-- Produits (stock principal)
CREATE TABLE produits (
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
  FOREIGN KEY (fournisseur_id) REFERENCES fournisseurs(id) ON DELETE SET NULL,
  INDEX idx_categorie (categorie_id),
  INDEX idx_fournisseur (fournisseur_id),
  INDEX idx_quantite (quantite)
) ENGINE=InnoDB;

-- Mouvements de stock (entrées / sorties)
CREATE TABLE mouvements_stock (
  id              INT       AUTO_INCREMENT PRIMARY KEY,
  produit_id      INT       NOT NULL,
  type            VARCHAR(20) NOT NULL COMMENT 'ENTREE ou SORTIE',
  quantite        INT       NOT NULL,
  utilisateur_id  INT       DEFAULT NULL,
  date_mouvement  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (produit_id)     REFERENCES produits(id) ON DELETE CASCADE,
  FOREIGN KEY (utilisateur_id) REFERENCES users(id)    ON DELETE SET NULL,
  INDEX idx_produit (produit_id),
  INDEX idx_type (type),
  INDEX idx_date (date_mouvement)
) ENGINE=InnoDB;

-- Historique des actions sur les produits
CREATE TABLE produit_historique (
  id             INT       AUTO_INCREMENT PRIMARY KEY,
  produit_id     INT       DEFAULT NULL,
  action         VARCHAR(20) NOT NULL,
  utilisateur_id INT       DEFAULT NULL,
  details        TEXT      DEFAULT NULL,
  date_action    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (utilisateur_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- =============================================================================
-- 3. BON DE RÉCEPTION
-- =============================================================================

CREATE TABLE bons_reception (
  id              INT         AUTO_INCREMENT PRIMARY KEY,
  num_br          VARCHAR(50) NOT NULL UNIQUE,
  date_reception  DATE        NOT NULL,
  fournisseur_id  INT         DEFAULT NULL,
  utilisateur_id  INT         NOT NULL,
  status          VARCHAR(20) DEFAULT 'valide',
  created_at      TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (fournisseur_id) REFERENCES fournisseurs(id) ON DELETE SET NULL,
  FOREIGN KEY (utilisateur_id) REFERENCES users(id),
  INDEX idx_fournisseur_br (fournisseur_id),
  INDEX idx_date_reception (date_reception)
) ENGINE=InnoDB;

CREATE TABLE br_details (
  id            INT            AUTO_INCREMENT PRIMARY KEY,
  br_id         INT            NOT NULL,
  produit_id    INT            NOT NULL,
  quantite      INT            NOT NULL,
  prix_unitaire DECIMAL(10,2)  DEFAULT 0.00,
  FOREIGN KEY (br_id)      REFERENCES bons_reception(id) ON DELETE CASCADE,
  FOREIGN KEY (produit_id) REFERENCES produits(id),
  INDEX idx_br_id (br_id),
  INDEX idx_produit_br (produit_id)
) ENGINE=InnoDB;

-- =============================================================================
-- 4. DEMANDES DÉPARTEMENT
-- =============================================================================

CREATE TABLE demandes_departement (
  id               INT       AUTO_INCREMENT PRIMARY KEY,
  demandeur_id     INT       NOT NULL,
  produit_id       INT       NOT NULL,
  quantite         INT       NOT NULL DEFAULT 1,
  justification    TEXT      DEFAULT NULL,
  statut           VARCHAR(20) DEFAULT 'EN_ATTENTE' COMMENT 'EN_ATTENTE | ACCEPTEE | REJETEE',
  commentaire_admin TEXT     DEFAULT NULL COMMENT 'Motif de rejet ou commentaire interne',
  created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at       DATETIME  DEFAULT NULL,
  FOREIGN KEY (demandeur_id) REFERENCES users(id)    ON DELETE CASCADE,
  FOREIGN KEY (produit_id)   REFERENCES produits(id) ON DELETE RESTRICT,
  INDEX idx_demandeur (demandeur_id),
  INDEX idx_produit_dem (produit_id),
  INDEX idx_statut (statut),
  INDEX idx_created_at (created_at)
) ENGINE=InnoDB;

-- =============================================================================
-- 5. PROFIL – Demandes de modification
-- =============================================================================

CREATE TABLE profile_update_requests (
  id             INT       AUTO_INCREMENT PRIMARY KEY,
  user_id        INT       NOT NULL,
  nouveau_nom    VARCHAR(100) NOT NULL,
  nouveau_prenom VARCHAR(100) DEFAULT NULL,
  nouvel_email   VARCHAR(150) NOT NULL,
  statut         VARCHAR(20) DEFAULT 'EN_ATTENTE',
  created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_profile (user_id)
) ENGINE=InnoDB;

-- =============================================================================
-- 6. TRACKING QR – Unités et traçabilité
-- =============================================================================

CREATE TABLE product_units (
  id              INT          AUTO_INCREMENT PRIMARY KEY,
  product_id      INT          NOT NULL,
  unit_uuid       VARCHAR(255) NOT NULL UNIQUE,
  current_status  VARCHAR(30)  DEFAULT 'Created' COMMENT 'Created | In Stock | In Transit | Delivered',
  qr_signature    TEXT         NOT NULL,
  created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (product_id) REFERENCES produits(id) ON DELETE CASCADE,
  INDEX idx_product (product_id),
  INDEX idx_uuid (unit_uuid),
  INDEX idx_status (current_status)
) ENGINE=InnoDB;

CREATE TABLE tracking_logs (
  id         INT          AUTO_INCREMENT PRIMARY KEY,
  unit_id    INT          NOT NULL,
  status     VARCHAR(50)  NOT NULL,
  location   VARCHAR(255) DEFAULT NULL,
  scanned_by INT          DEFAULT NULL,
  timestamp  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (unit_id)    REFERENCES product_units(id) ON DELETE CASCADE,
  FOREIGN KEY (scanned_by) REFERENCES users(id),
  INDEX idx_unit (unit_id),
  INDEX idx_timestamp (timestamp)
) ENGINE=InnoDB;

CREATE TABLE deliveries (
  id                  INT          AUTO_INCREMENT PRIMARY KEY,
  unit_id             INT          NOT NULL,
  delivered_to        VARCHAR(255) NOT NULL,
  delivery_date       TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  location            VARCHAR(255) DEFAULT NULL,
  verified_by         INT          DEFAULT NULL,
  final_qr_signature  TEXT         NOT NULL,
  snapshot_data       TEXT         NOT NULL,
  FOREIGN KEY (unit_id)     REFERENCES product_units(id) ON DELETE CASCADE,
  FOREIGN KEY (verified_by) REFERENCES users(id),
  INDEX idx_unit_del (unit_id),
  INDEX idx_delivery_date (delivery_date)
) ENGINE=InnoDB;

-- =============================================================================
-- 7. DONNÉES DE TEST (SEED)
-- =============================================================================

-- ── 7.1 Rôles ──
INSERT INTO roles (id, nom) VALUES
  (1, 'administrateur'),
  (2, 'gestionnaire_magasin'),
  (3, 'responsable_departement'),
  (4, 'employe');

-- ── 7.2 Utilisateurs ──
INSERT INTO users (id, nom, prenom, email, password, statut, is_verified) VALUES
  (1, 'Admin',     'Système',  'admin@gestmag.tn',
   '$2b$10$aEjF4y6XWvMyfJtjcF5y0eL/tlLhmcJ8ILdLc.isGfOsw9.cSQLDW', 'ACTIF', 1),
  (2, 'Ben Ali',   'Ahmed',    'gestionnaire@gestmag.tn',
   '$2b$10$aEjF4y6XWvMyfJtjcF5y0ejYycSEoeltGVx3LU.sJEQt0XwIWgs66', 'ACTIF', 1),
  (3, 'Meftah',    'Karim',    'responsable@gestmag.tn',
   '$2b$10$aEjF4y6XWvMyfJtjcF5y0eaCVJtQNEmjyEQ7UUNZKXB4gl3FkMSYm', 'ACTIF', 1),
  (4, 'Bouzid',    'Salma',    'responsable2@gestmag.tn',
   '$2b$10$aEjF4y6XWvMyfJtjcF5y0eaCVJtQNEmjyEQ7UUNZKXB4gl3FkMSYm', 'ACTIF', 1),
  (5, 'Tlili',     'Mohamed',  'employe@gestmag.tn',
   '$2b$10$aEjF4y6XWvMyfJtjcF5y0eSHkWzN7Sr.dOVpPUnTSqutJ.za/18d2', 'ACTIF', 1),
  (6, 'Trabelsi',  'Nadia',    'admin2@gestmag.tn',
   '$2b$10$aEjF4y6XWvMyfJtjcF5y0eL/tlLhmcJ8ILdLc.isGfOsw9.cSQLDW', 'ACTIF', 1);

-- ── 7.3 Liaison users ↔ roles ──
INSERT INTO user_roles (user_id, role_id) VALUES
  (1, 1), -- Admin → administrateur
  (2, 2), -- Ahmed → gestionnaire_magasin
  (3, 3), -- Karim → responsable_departement
  (4, 3), -- Salma → responsable_departement
  (5, 4), -- Mohamed → employe
  (6, 1); -- Nadia → administrateur

-- ── 7.4 Catégories (8) ──
INSERT INTO categories (id, nom) VALUES
  (1, 'Fournitures de bureau'),
  (2, 'Équipements informatiques'),
  (3, 'Produits d''entretien'),
  (4, 'Mobilier de bureau'),
  (5, 'Consommables d''impression'),
  (6, 'Matériel électrique'),
  (7, 'Articles de sécurité'),
  (8, 'Conditionnement');

-- ── 7.5 Fournisseurs (5) ──
INSERT INTO fournisseurs (id, nom, adresse, telephone, email) VALUES
  (1, 'Fournitures Générales TN',  '15 Rue de la Liberté, Tunis',       '71 123 456', 'contact@fourniturestn.tn'),
  (2, 'TechPro Tunisie',           '42 Avenue Habib Bourguiba, Sfax',    '74 789 012', 'ventes@techpro.tn'),
  (3, 'NettPlus Services',         '8 Rue des Usines, Ben Arous',        '79 345 678', 'info@nettplus.tn'),
  (4, 'Meublab Pro',               '23 Rue de la Gare, La Marsa',        '71 901 234', 'commandes@meublab.tn'),
  (5, 'SécuriTunis',               '11 Zone Industrielle, Megrine',      '71 567 890', 'contact@securitunis.tn');

-- ── 7.6 Produits (20) ──
INSERT INTO produits (id, nom, code, categorie_id, fournisseur_id, quantite, seuil_min, prix) VALUES
  ( 1, 'Papier A4 – Ramette 500 feuilles',       'PAP-A4-001', 1, 1, 200, 20, 12.00),
  ( 2, 'Stylo bleu – Boîte de 50',               'STY-BLE-002', 1, 1, 150, 30,  8.50),
  ( 3, 'Classeur dossier suspendu A4',           'CLA-SUS-003', 1, 1,  80, 15, 15.00),
  ( 4, 'Post-it – Paquet de 100 feuilles',       'POS-IT-004', 1, 1, 120, 25,  5.00),
  ( 5, 'Enveloppes A4 – Paquet de 100',          'ENV-A4-005', 1, 1,  90, 20,  6.00),
  ( 6, 'Ordinateur portable Dell Latitude',      'PC-DELL-006', 2, 2,  15,  3, 2500.00),
  ( 7, 'Souris USB optique',                     'SOU-USB-007', 2, 2,  40, 10, 25.00),
  ( 8, 'Clavier AZERTY filaire',                 'CLA-AZE-008', 2, 2,  35,  8, 35.00),
  ( 9, 'Écran 24" Dell',                         'ECR-24-009', 2, 2,  20,  4, 550.00),
  (10, 'Désinfectant surfaces – Bidon 5L',       'DES-5L-010', 3, 3,  60, 10, 18.00),
  (11, 'Sacs poubelles 50L – Rouleau de 50',    'SAC-50-011', 3, 3, 100, 20,  4.00),
  (12, 'Savon liquide – 1L',                     'SAV-1L-012', 3, 3,  45, 10,  7.00),
  (13, 'Table bureau 140x70 cm',                 'TBL-140-013', 4, 4,  12,  2, 320.00),
  (14, 'Chaise ergonomique',                     'CHA-ERG-014', 4, 4,  18,  3, 450.00),
  (15, 'Toner HP LaserJet 85A',                  'TON-HP-015', 5, 2,  30,  8, 120.00),
  (16, 'Rouleau thermique – Boîte de 50',        'ROU-TH-016', 5, 1,  25,  5, 35.00),
  (17, 'Multiprise 6 prises + parafoudre',       'MUL-6P-017', 6, 2,  50, 10, 15.00),
  (18, 'Câble HDMI 3 mètres',                    'CAB-HD-018', 6, 2,  40, 10,  8.00),
  (19, 'Gants de protection – Paire',            'GAN-PR-019', 7, 5, 100, 20,  3.00),
  (20, 'Masques FFP2 – Boîte de 50',             'MAS-FF-020', 7, 5,  80, 15, 25.00);

-- ── 7.7 Mouvements de stock (15) ──
INSERT INTO mouvements_stock (id, produit_id, type, quantite, utilisateur_id, date_mouvement) VALUES
  ( 1,  1, 'ENTREE', 500, 2, '2025-12-01 08:00:00'),
  ( 2,  2, 'ENTREE', 300, 2, '2025-12-01 08:00:00'),
  ( 3,  6, 'ENTREE',  20, 2, '2025-12-02 09:30:00'),
  ( 4, 10, 'ENTREE', 100, 2, '2025-12-03 10:00:00'),
  ( 5, 15, 'ENTREE',  50, 2, '2025-12-05 07:45:00'),
  ( 6,  1, 'SORTIE',  50, 3, '2025-12-10 14:00:00'),
  ( 7,  7, 'SORTIE',   8, 4, '2025-12-12 11:00:00'),
  ( 8, 13, 'ENTREE',  15, 2, '2025-12-15 08:30:00'),
  ( 9, 14, 'ENTREE',  20, 2, '2025-12-15 08:30:00'),
  (10,  3, 'SORTIE',  20, 3, '2025-12-18 09:00:00'),
  (11,  1, 'SORTIE',  30, 3, '2025-12-20 10:00:00'),
  (12, 19, 'ENTREE', 200, 2, '2026-01-05 08:00:00'),
  (13, 20, 'ENTREE', 150, 2, '2026-01-05 08:00:00'),
  (14,  6, 'SORTIE',   3, 3, '2026-01-10 09:30:00'),
  (15, 10, 'SORTIE',  40, 4, '2026-01-15 11:00:00');

-- ── 7.8 Bons de réception (5) ──
INSERT INTO bons_reception (id, num_br, date_reception, fournisseur_id, utilisateur_id) VALUES
  (1, 'BR-2025-001', '2025-12-01', 1, 2),
  (2, 'BR-2025-002', '2025-12-02', 2, 2),
  (3, 'BR-2025-003', '2025-12-03', 3, 2),
  (4, 'BR-2025-004', '2025-12-15', 4, 2),
  (5, 'BR-2026-001', '2026-01-05', 5, 2);

-- ── 7.9 Détails des BR (12) ──
INSERT INTO br_details (id, br_id, produit_id, quantite, prix_unitaire) VALUES
  ( 1, 1,  1, 500, 11.50),
  ( 2, 1,  2, 300,  8.00),
  ( 3, 1,  3, 100, 14.00),
  ( 4, 1,  4, 200,  4.50),
  ( 5, 1,  5, 150,  5.50),
  ( 6, 2,  6,  20, 2400.00),
  ( 7, 2,  7,  50, 23.00),
  ( 8, 2,  8,  40, 33.00),
  ( 9, 3, 10, 100, 17.00),
  (10, 4, 13,  15, 310.00),
  (11, 4, 14,  20, 430.00),
  (12, 5, 19, 200,  2.80);

-- ── 7.10 Demandes département (12) ──
INSERT INTO demandes_departement (id, demandeur_id, produit_id, quantite, justification, statut, commentaire_admin, created_at, updated_at) VALUES
  (1, 3,  1,  50, 'Rapports mensuels RH',               'ACCEPTEE', NULL,                   '2025-12-08 09:00:00', '2025-12-09 10:00:00'),
  (2, 3,  2,  30, 'Besoin urgent services admin',        'ACCEPTEE', NULL,                   '2025-12-08 09:00:00', '2025-12-09 10:00:00'),
  (3, 4,  7,   8, 'Remplacement souris défectueuses',    'ACCEPTEE', NULL,                   '2025-12-11 14:00:00', '2025-12-12 08:00:00'),
  (4, 4,  8,   5, 'Nouveaux employés',                   'REJETEE',  'Stock insuffisant en clavier AZERTY', '2025-12-11 14:00:00', '2025-12-12 08:00:00'),
  (5, 3,  3,  20, 'Archivage documents',                 'ACCEPTEE', NULL,                   '2025-12-16 10:00:00', '2025-12-17 09:00:00'),
  (6, 3,  1,  30, 'Fin de stock département finance',    'ACCEPTEE', NULL,                   '2025-12-18 11:00:00', '2025-12-19 08:00:00'),
  (7, 4, 10,  40, 'Nettoyage printemps locaux',          'ACCEPTEE', NULL,                   '2025-12-22 08:30:00', '2025-12-23 09:00:00'),
  (8, 3, 15,  10, 'Toner épuisé service comptabilité',   'EN_ATTENTE', NULL,                 '2026-01-06 14:00:00', NULL),
  (9, 4, 17,  15, 'Nouveau plateau technique',           'EN_ATTENTE', NULL,                 '2026-01-07 09:00:00', NULL),
  (10, 3, 6,   3, 'Mise à niveau pôle informatique',     'ACCEPTEE', NULL,                   '2026-01-08 10:00:00', '2026-01-09 11:00:00'),
  (11, 4, 19,  60, 'Distribution sécurité ateliers',     'EN_ATTENTE', NULL,                 '2026-01-12 08:00:00', NULL),
  (12, 3, 20,  30, 'Protection COVID service clientèle', 'REJETEE',  'Budget non approuvé pour ce trimestre', '2026-01-14 15:00:00', '2026-01-15 09:00:00');

-- ── 7.11 Product units (10 unités QR) ──
INSERT INTO product_units (id, product_id, unit_uuid, current_status, qr_signature) VALUES
  ( 1, 1, 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'Delivered', 'sig_papier_001'),
  ( 2, 1, 'b2c3d4e5-f6a7-8901-bcde-f12345678901', 'Delivered', 'sig_papier_002'),
  ( 3, 2, 'c3d4e5f6-a7b8-9012-cdef-123456789012', 'Delivered', 'sig_stylo_001'),
  ( 4, 6, 'd4e5f6a7-b8c9-0123-defa-234567890123', 'Delivered', 'sig_pc_001'),
  ( 5, 6, 'e5f6a7b8-c9d0-1234-efab-345678901234', 'In Stock',  'sig_pc_002'),
  ( 6, 6, 'f6a7b8c9-d0e1-2345-fabc-456789012345', 'Created',   'sig_pc_003'),
  ( 7, 7, 'a7b8c9d0-e1f2-3456-abcd-567890123456', 'Delivered', 'sig_souris_001'),
  ( 8, 7, 'b8c9d0e1-f2a3-4567-bcde-678901234567', 'Delivered', 'sig_souris_002'),
  ( 9, 3, 'c9d0e1f2-a3b4-5678-cdef-789012345678', 'In Transit','sig_classeur_001'),
  (10, 13,'d0e1f2a3-b4c5-6789-defa-890123456789', 'Created',   'sig_table_001');

-- ── 7.12 Tracking logs (10) ──
INSERT INTO tracking_logs (id, unit_id, status, location, scanned_by, timestamp) VALUES
  (1,   1, 'Delivered', 'Bureau de remise', 2, '2025-12-09 10:30:00'),
  (2,   2, 'Delivered', 'Bureau de remise', 2, '2025-12-09 10:30:00'),
  (3,   3, 'Delivered', 'Bureau de remise', 2, '2025-12-09 11:00:00'),
  (4,   4, 'Delivered', 'Bureau de remise', 2, '2026-01-09 11:30:00'),
  (5,   5, 'In Stock',  'Entrepôt central', 2, '2025-12-02 10:00:00'),
  (6,   5, 'In Transit','Logistique',        3, '2026-01-10 08:00:00'),
  (7,   5, 'In Stock',  'Département IT',    3, '2026-01-10 14:00:00'),
  (8,   7, 'Delivered', 'Bureau de remise', 2, '2025-12-12 09:00:00'),
  (9,   8, 'Delivered', 'Bureau de remise', 2, '2025-12-12 09:00:00'),
  (10,  9, 'In Transit','Département RH',    4, '2025-12-18 10:00:00');

-- ── 7.13 Deliveries (5) ──
INSERT INTO deliveries (id, unit_id, delivered_to, delivery_date, location, verified_by, final_qr_signature, snapshot_data) VALUES
  (1, 1, 'Karim Meftah',   '2025-12-09 10:30:00', 'Bureau de remise', 2, 'sig_papier_001', '{"label":"Papier A4","demande_id":1}'),
  (2, 2, 'Karim Meftah',   '2025-12-09 10:30:00', 'Bureau de remise', 2, 'sig_papier_002', '{"label":"Papier A4","demande_id":1}'),
  (3, 3, 'Karim Meftah',   '2025-12-09 11:00:00', 'Bureau de remise', 2, 'sig_stylo_001',  '{"label":"Stylo bleu","demande_id":2}'),
  (4, 4, 'Karim Meftah',   '2026-01-09 11:30:00', 'Bureau de remise', 2, 'sig_pc_001',    '{"label":"PC Dell","demande_id":10}'),
  (5, 7, 'Salma Bouzid',   '2025-12-12 09:00:00', 'Bureau de remise', 2, 'sig_souris_001','{"label":"Souris USB","demande_id":3}');

-- ── 7.14 Demandes de modification de profil (3) ──
INSERT INTO profile_update_requests (id, user_id, nouveau_nom, nouveau_prenom, nouvel_email, statut, created_at) VALUES
  (1, 3, 'Meftah',    'Karim',   'karim.meftah@gestmag.tn',    'EN_ATTENTE', '2026-01-10 09:00:00'),
  (2, 5, 'Tlili',     'Mohamed', 'mohamed.tlili@gestmag.tn',   'EN_ATTENTE', '2026-01-14 14:30:00'),
  (3, 4, 'Bouzid',    'Salma',   'salma.bouzid@gestmag.tn',    'EN_ATTENTE', '2026-01-20 11:00:00');

-- =============================================================================
SET FOREIGN_KEY_CHECKS = 1;
-- =============================================================================
-- FIN – Base de données initialisée avec succès
-- =============================================================================
