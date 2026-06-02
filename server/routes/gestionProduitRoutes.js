import express from 'express';
import {
  getProduits,
  getProduitById,
  createProduit,
  updateProduit,
  deleteProduit,
  getFournisseurs,
  getProduitHistory,
  getStockMovements,
  exportMovementsPDF,
  exportMovementsExcel,
} from '../controllers/produitController.js';
import { getCategories } from '../controllers/categorieController.js';
import { authorize } from '../middleware/roleMiddleware.js';

const gestionProduitRoutes = express.Router();

/* ────────────────────────────────────────────────────────────────────
   RÈGLES D'ACCÈS :
   • administrateur       → observation et historique
   • gestionnaire_magasin → CRUD complet (ajout/modificaton)
──────────────────────────────────────────────────────────────────── */

// ── Catégories & Fournisseurs (pour les selects du formulaire) ────────────

// GET /api/gestionProduits/categories  — admin + gestionnaire
gestionProduitRoutes.get(
  '/categories',
  authorize('gestionnaire_magasin', 'administrateur'),
  getCategories
);

// GET /api/gestionProduits/fournisseurs  — admin + gestionnaire
gestionProduitRoutes.get(
  '/fournisseurs',
  authorize('administrateur', 'gestionnaire_magasin'),
  getFournisseurs
);

// ── Lecture (GET) — admin + gestionnaire ──────────────────────────────────

// GET /api/gestionProduits/produits
gestionProduitRoutes.get(
  '/produits',
  authorize('administrateur', 'gestionnaire_magasin', 'responsable_departement'),
  getProduits
);

// GET /api/gestionProduits/history — admin only
gestionProduitRoutes.get(
  '/history',
  authorize('administrateur'),
  getProduitHistory
);

// GET /api/gestionProduits/movements — admin + gestionnaire
gestionProduitRoutes.get(
  '/movements',
  authorize('administrateur', 'gestionnaire_magasin'),
  getStockMovements
);

// GET /api/gestionProduits/movements/export/pdf — admin + gestionnaire
gestionProduitRoutes.get(
  '/movements/export/pdf',
  authorize('administrateur', 'gestionnaire_magasin'),
  exportMovementsPDF
);

// GET /api/gestionProduits/movements/export/excel — admin + gestionnaire
gestionProduitRoutes.get(
  '/movements/export/excel',
  authorize('administrateur', 'gestionnaire_magasin'),
  exportMovementsExcel
);

// GET /api/gestionProduits/:id — admin + gestionnaire (gardé en dernier pour éviter les conflits)
gestionProduitRoutes.get(
  '/:id',
  authorize('administrateur', 'gestionnaire_magasin'),
  getProduitById
);

// ── Écriture (POST / PUT / DELETE) — gestionnaire uniquement ─────────────

// POST /api/gestionProduits/
gestionProduitRoutes.post(
  '/',
  authorize('gestionnaire_magasin'),
  createProduit
);

// PUT /api/gestionProduits/up/:id
gestionProduitRoutes.put(
  '/up/:id',
  authorize('gestionnaire_magasin'),
  updateProduit
);

// DELETE /api/gestionProduits/delete/:id
gestionProduitRoutes.delete(
  '/delete/:id',
  authorize('gestionnaire_magasin'),
  deleteProduit
);

export default gestionProduitRoutes;