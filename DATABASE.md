# Base de données GestMag

## Informations générales

| Propriété | Valeur |
|-----------|--------|
| SGBD | MySQL 5.5+ / MariaDB 10+ |
| Nom | `gestmag` |
| Charset | `utf8mb4` |
| Collation | `utf8mb4_unicode_ci` |
| Fichier SQL | `server/schema.sql` |

---

## Comment reconstruire la base

```bash
# 1. Lancer le serveur MySQL / MariaDB

# 2. Exécuter le script SQL
mysql -u root -p < server/schema.sql

# 3. (Optionnel) modifier le nom de la base dans schema.sql
#    ligne 25 : CREATE DATABASE IF NOT EXISTS gestmag
```

Le script est **idempotent** : il supprime toutes les tables existantes avant de les recréer, puis insère les données de test.

---

## Liste des tables (17)

| # | Table | Description | Nb colonnes |
|---|-------|-------------|:-----------:|
| 1 | `roles` | Rôles utilisateur (admin, gestionnaire, responsable, employé) | 2 |
| 2 | `users` | Utilisateurs de l'application | 9 |
| 3 | `user_roles` | Liaison N:N entre utilisateurs et rôles | 2 |
| 4 | `refresh_tokens` | Tokens JWT de rafraîchissement | 4 |
| 5 | `categories` | Catégories de produits | 2 |
| 6 | `fournisseurs` | Fournisseurs | 5 |
| 7 | `produits` | Produits en stock | 10 |
| 8 | `mouvements_stock` | Mouvements (entrées/sorties) | 6 |
| 9 | `produit_historique` | Historique des actions sur les produits | 6 |
| 10 | `bons_reception` | Bons de réception marchandises | 7 |
| 11 | `br_details` | Lignes de détail des BR | 5 |
| 12 | `demandes_departement` | Demandes de produits par département | 10 |
| 13 | `profile_update_requests` | Demandes de modification de profil | 7 |
| 14 | `product_units` | Unités physiques tracées par QR | 6 |
| 15 | `tracking_logs` | Historique des scans d'unités | 6 |
| 16 | `deliveries` | Remises de produits aux départements | 9 |

---

## Détail des tables

### 1. `roles`

Rôles attribués aux utilisateurs.

| Colonne | Type | Contraintes | Description |
|---------|------|-------------|-------------|
| `id` | INT | PK, AUTO_INCREMENT | Identifiant |
| `nom` | VARCHAR(50) | NOT NULL, UNIQUE | Nom du rôle |

**Seed** : `administrateur`, `gestionnaire_magasin`, `responsable_departement`, `employe`

---

### 2. `users`

Comptes utilisateurs de l'application.

| Colonne | Type | Contraintes | Description |
|---------|------|-------------|-------------|
| `id` | INT | PK, AUTO_INCREMENT | Identifiant |
| `nom` | VARCHAR(100) | NOT NULL | Nom de famille |
| `prenom` | VARCHAR(100) | DEFAULT NULL | Prénom |
| `email` | VARCHAR(150) | NOT NULL, UNIQUE | Adresse email (login) |
| `password` | VARCHAR(255) | NOT NULL | Hash bcrypt du mot de passe |
| `statut` | VARCHAR(20) | DEFAULT 'ACTIF' | `ACTIF` ou `INACTIF` |
| `is_verified` | TINYINT(1) | DEFAULT 0 | Email vérifié (1) ou non (0) |
| `verification_token` | VARCHAR(255) | DEFAULT NULL | Token de vérification email |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Date de création |

---

### 3. `user_roles`

Liaison plusieurs-à-plusieurs entre utilisateurs et rôles.

| Colonne | Type | Contraintes | Description |
|---------|------|-------------|-------------|
| `user_id` | INT | PK, FK → users(id) ON DELETE CASCADE | Utilisateur |
| `role_id` | INT | PK, FK → roles(id) ON DELETE CASCADE | Rôle |

---

### 4. `refresh_tokens`

Tokens JWT de rafraîchissement pour l'authentification.

| Colonne | Type | Contraintes | Description |
|---------|------|-------------|-------------|
| `id` | INT | PK, AUTO_INCREMENT | Identifiant |
| `user_id` | INT | NOT NULL, FK → users(id) ON DELETE CASCADE | Propriétaire du token |
| `token` | VARCHAR(500) | NOT NULL | Valeur du token |
| `expires_at` | DATETIME | NOT NULL | Date d'expiration |

**Index** : `(user_id)`, `(token(255))`

---

### 5. `categories`

Catégories de produits.

| Colonne | Type | Contraintes | Description |
|---------|------|-------------|-------------|
| `id` | INT | PK, AUTO_INCREMENT | Identifiant |
| `nom` | VARCHAR(100) | NOT NULL, UNIQUE | Nom de la catégorie |

**Seed** : Fournitures de bureau, Équipements informatiques, Produits d'entretien, Mobilier de bureau, Consommables d'impression, Matériel électrique, Articles de sécurité, Conditionnement

---

### 6. `fournisseurs`

Fournisseurs des produits.

| Colonne | Type | Contraintes | Description |
|---------|------|-------------|-------------|
| `id` | INT | PK, AUTO_INCREMENT | Identifiant |
| `nom` | VARCHAR(150) | NOT NULL | Raison sociale |
| `adresse` | VARCHAR(255) | DEFAULT NULL | Adresse postale |
| `telephone` | VARCHAR(20) | DEFAULT NULL | Numéro de téléphone |
| `email` | VARCHAR(150) | DEFAULT NULL | Email de contact |

---

### 7. `produits`

Catalogue des produits gérés en stock.

| Colonne | Type | Contraintes | Description |
|---------|------|-------------|-------------|
| `id` | INT | PK, AUTO_INCREMENT | Identifiant |
| `nom` | VARCHAR(200) | NOT NULL | Désignation |
| `code` | VARCHAR(50) | DEFAULT NULL, UNIQUE | Code interne produit |
| `categorie_id` | INT | DEFAULT NULL, FK → categories(id) ON DELETE SET NULL | Catégorie |
| `fournisseur_id` | INT | DEFAULT NULL, FK → fournisseurs(id) ON DELETE SET NULL | Fournisseur principal |
| `quantite` | INT | NOT NULL DEFAULT 0 | Stock actuel |
| `seuil_min` | INT | NOT NULL DEFAULT 5 | Seuil d'alerte |
| `prix` | DECIMAL(10,2) | DEFAULT 0.00 | Prix unitaire |
| `tracking_type` | VARCHAR(20) | NOT NULL DEFAULT 'batch' | Type de suivi (`batch` ou `unit`) |
| `qr_value` | VARCHAR(255) | DEFAULT NULL, UNIQUE | QR code global du produit |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Date d'ajout |

**Index** : `(categorie_id)`, `(fournisseur_id)`, `(quantite)`

---

### 8. `mouvements_stock`

Mouvements d'entrée ou sortie de stock.

| Colonne | Type | Contraintes | Description |
|---------|------|-------------|-------------|
| `id` | INT | PK, AUTO_INCREMENT | Identifiant |
| `produit_id` | INT | NOT NULL, FK → produits(id) ON DELETE CASCADE | Produit concerné |
| `type` | VARCHAR(20) | NOT NULL | `ENTREE` ou `SORTIE` |
| `quantite` | INT | NOT NULL | Quantité déplacée |
| `utilisateur_id` | INT | DEFAULT NULL, FK → users(id) ON DELETE SET NULL | Opérateur |
| `date_mouvement` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Date de l'opération |

**Index** : `(produit_id)`, `(type)`, `(date_mouvement)`

---

### 9. `produit_historique`

Historique des actions administratives sur les produits.

| Colonne | Type | Contraintes | Description |
|---------|------|-------------|-------------|
| `id` | INT | PK, AUTO_INCREMENT | Identifiant |
| `produit_id` | INT | DEFAULT NULL | Produit (nullable si supprimé) |
| `action` | VARCHAR(20) | NOT NULL | Type d'action (création, modification, suppression) |
| `utilisateur_id` | INT | DEFAULT NULL, FK → users(id) ON DELETE SET NULL | Auteur |
| `details` | TEXT | DEFAULT NULL | Description textuelle |
| `date_action` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Date |

---

### 10. `bons_reception`

Bons de réception de marchandises.

| Colonne | Type | Contraintes | Description |
|---------|------|-------------|-------------|
| `id` | INT | PK, AUTO_INCREMENT | Identifiant |
| `num_br` | VARCHAR(50) | NOT NULL, UNIQUE | Numéro du BR |
| `date_reception` | DATE | NOT NULL | Date de réception |
| `fournisseur_id` | INT | DEFAULT NULL, FK → fournisseurs(id) ON DELETE SET NULL | Fournisseur |
| `utilisateur_id` | INT | NOT NULL, FK → users(id) | Gestionnaire ayant réceptionné |
| `status` | VARCHAR(20) | DEFAULT 'valide' | Statut (`valide`, `annulé`) |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Date de création |

**Index** : `(fournisseur_id)`, `(date_reception)`

---

### 11. `br_details`

Lignes de détail d'un bon de réception.

| Colonne | Type | Contraintes | Description |
|---------|------|-------------|-------------|
| `id` | INT | PK, AUTO_INCREMENT | Identifiant |
| `br_id` | INT | NOT NULL, FK → bons_reception(id) ON DELETE CASCADE | BR parent |
| `produit_id` | INT | NOT NULL, FK → produits(id) | Produit reçu |
| `quantite` | INT | NOT NULL | Quantité reçue |
| `prix_unitaire` | DECIMAL(10,2) | DEFAULT 0.00 | Prix d'achat unitaire |

**Index** : `(br_id)`, `(produit_id)`

---

### 12. `demandes_departement`

Demandes de produits faites par les responsables de département.

| Colonne | Type | Contraintes | Description |
|---------|------|-------------|-------------|
| `id` | INT | PK, AUTO_INCREMENT | Identifiant |
| `demandeur_id` | INT | NOT NULL, FK → users(id) ON DELETE CASCADE | Responsable demandeur |
| `produit_id` | INT | NOT NULL, FK → produits(id) ON DELETE RESTRICT | Produit demandé |
| `quantite` | INT | NOT NULL DEFAULT 1 | Quantité |
| `justification` | TEXT | DEFAULT NULL | Justification de la demande |
| `statut` | VARCHAR(20) | DEFAULT 'EN_ATTENTE' | `EN_ATTENTE`, `ACCEPTEE`, `REJETEE` |
| `commentaire_admin` | TEXT | DEFAULT NULL | Motif de rejet ou commentaire |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Date de création |
| `updated_at` | DATETIME | DEFAULT NULL | Date de mise à jour (approbation/rejet) |

**Index** : `(demandeur_id)`, `(produit_id)`, `(statut)`, `(created_at)`

---

### 13. `profile_update_requests`

Demandes de modification des informations personnelles.

| Colonne | Type | Contraintes | Description |
|---------|------|-------------|-------------|
| `id` | INT | PK, AUTO_INCREMENT | Identifiant |
| `user_id` | INT | NOT NULL, FK → users(id) ON DELETE CASCADE | Utilisateur demandeur |
| `nouveau_nom` | VARCHAR(100) | NOT NULL | Nouveau nom |
| `nouveau_prenom` | VARCHAR(100) | DEFAULT NULL | Nouveau prénom |
| `nouvel_email` | VARCHAR(150) | NOT NULL | Nouvel email |
| `statut` | VARCHAR(20) | DEFAULT 'EN_ATTENTE' | `EN_ATTENTE`, `ACCEPTEE`, `REJETEE` |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Date de création |

**Index** : `(user_id)`

---

### 14. `product_units`

Unités physiques individuelles tracées par QR code.

| Colonne | Type | Contraintes | Description |
|---------|------|-------------|-------------|
| `id` | INT | PK, AUTO_INCREMENT | Identifiant |
| `product_id` | INT | NOT NULL, FK → produits(id) ON DELETE CASCADE | Produit parent |
| `unit_uuid` | VARCHAR(255) | NOT NULL, UNIQUE | UUID unique de l'unité |
| `current_status` | VARCHAR(30) | DEFAULT 'Created' | `Created`, `In Stock`, `In Transit`, `Delivered` |
| `qr_signature` | TEXT | NOT NULL | Signature HMAC du QR |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Date de création |

**Index** : `(product_id)`, `(unit_uuid)`, `(current_status)`

---

### 15. `tracking_logs`

Historique de tous les scans et changements de statut d'une unité.

| Colonne | Type | Contraintes | Description |
|---------|------|-------------|-------------|
| `id` | INT | PK, AUTO_INCREMENT | Identifiant |
| `unit_id` | INT | NOT NULL, FK → product_units(id) ON DELETE CASCADE | Unité scannée |
| `status` | VARCHAR(50) | NOT NULL | Statut enregistré |
| `location` | VARCHAR(255) | DEFAULT NULL | Lieu du scan |
| `scanned_by` | INT | DEFAULT NULL, FK → users(id) | Personne ayant scanné |
| `timestamp` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Date du scan |

**Index** : `(unit_id)`, `(timestamp)`

---

### 16. `deliveries`

Remises officielles de produits aux départements.

| Colonne | Type | Contraintes | Description |
|---------|------|-------------|-------------|
| `id` | INT | PK, AUTO_INCREMENT | Identifiant |
| `unit_id` | INT | NOT NULL, FK → product_units(id) ON DELETE CASCADE | Unité remise |
| `delivered_to` | VARCHAR(255) | NOT NULL | Destinataire |
| `delivery_date` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Date de remise |
| `location` | VARCHAR(255) | DEFAULT NULL | Lieu de remise |
| `verified_by` | INT | DEFAULT NULL, FK → users(id) | Vérificateur |
| `final_qr_signature` | TEXT | NOT NULL | Signature QR finale |
| `snapshot_data` | TEXT | NOT NULL | Données JSON de la remise |

**Index** : `(unit_id)`, `(delivery_date)`

---

## Relations entre les tables

```
users ──< user_roles >── roles
users ──< refresh_tokens
users ──< demandes_departement
users ──< profile_update_requests
users ──< mouvements_stock
users ──< tracking_logs
users ──< deliveries (verified_by)

produits ──< mouvements_stock
produits ──< produit_historique
produits ──< br_details
produits ──< product_units
produits ──< demandes_departement
produits >── categories
produits >── fournisseurs

bons_reception ──< br_details
bons_reception >── fournisseurs

product_units ──< tracking_logs
product_units ──< deliveries

fournisseurs ──< bons_reception
fournisseurs ──< produits
```

Légende : `──<` = un-à-plusieurs, `>──` = plusieurs-à-un

---

## Index

| Table | Index | Colonne(s) | Type |
|-------|-------|------------|------|
| `refresh_tokens` | `idx_user_id` | `user_id` | BTREE |
| `refresh_tokens` | `idx_token` | `token(255)` | BTREE |
| `produits` | `idx_categorie` | `categorie_id` | BTREE |
| `produits` | `idx_fournisseur` | `fournisseur_id` | BTREE |
| `produits` | `idx_quantite` | `quantite` | BTREE |
| `mouvements_stock` | `idx_produit` | `produit_id` | BTREE |
| `mouvements_stock` | `idx_type` | `type` | BTREE |
| `mouvements_stock` | `idx_date` | `date_mouvement` | BTREE |
| `bons_reception` | `idx_fournisseur_br` | `fournisseur_id` | BTREE |
| `bons_reception` | `idx_date_reception` | `date_reception` | BTREE |
| `br_details` | `idx_br_id` | `br_id` | BTREE |
| `br_details` | `idx_produit_br` | `produit_id` | BTREE |
| `demandes_departement` | `idx_demandeur` | `demandeur_id` | BTREE |
| `demandes_departement` | `idx_produit_dem` | `produit_id` | BTREE |
| `demandes_departement` | `idx_statut` | `statut` | BTREE |
| `demandes_departement` | `idx_created_at` | `created_at` | BTREE |
| `profile_update_requests` | `idx_user_profile` | `user_id` | BTREE |
| `product_units` | `idx_product` | `product_id` | BTREE |
| `product_units` | `idx_uuid` | `unit_uuid` | BTREE |
| `product_units` | `idx_status` | `current_status` | BTREE |
| `tracking_logs` | `idx_unit` | `unit_id` | BTREE |
| `tracking_logs` | `idx_timestamp` | `timestamp` | BTREE |
| `deliveries` | `idx_unit_del` | `unit_id` | BTREE |
| `deliveries` | `idx_delivery_date` | `delivery_date` | BTREE |

---

## Utilisateurs de test

| Rôle | Email | Mot de passe |
|------|-------|:------------:|
| administrateur | admin@gestmag.tn | `Admin@123` |
| administrateur | admin2@gestmag.tn | `Admin@123` |
| gestionnaire_magasin | gestionnaire@gestmag.tn | `gest1234` |
| responsable_departement | responsable@gestmag.tn | `resp1234` |
| responsable_departement | responsable2@gestmag.tn | `resp1234` |
| employe | employe@gestmag.tn | `emp1234` |

---

## Données de test (quantités)

| Table | Nb lignes |
|-------|:---------:|
| `roles` | 4 |
| `users` | 6 |
| `user_roles` | 6 |
| `categories` | 8 |
| `fournisseurs` | 5 |
| `produits` | 20 |
| `mouvements_stock` | 15 |
| `bons_reception` | 5 |
| `br_details` | 12 |
| `demandes_departement` | 12 |
| `product_units` | 10 |
| `tracking_logs` | 10 |
| `deliveries` | 5 |
| `profile_update_requests` | 3 |

---

## Flux métier résumé

```
1. Responsable département
   → Crée une demande (demandes_departement)
   → Statut: EN_ATTENTE

2. Admin / Gestionnaire
   → Approuve ou rejette la demande
   → Si rejet → commentaire obligatoire
   → Statut: ACCEPTEE ou REJETEE

3. Gestionnaire magasin (si ACCEPTEE)
   → Génère QR code pour les unités du produit
   → Le stock est déduit automatiquement
   → Mouvement SORTIE enregistré
   → Unités tracées dans product_units + tracking_logs + deliveries

4. Réception des bons de réception
   → Gestionnaire crée un BR + détails
   → Stock augmenté
   → Mouvement ENTREE enregistré
```
