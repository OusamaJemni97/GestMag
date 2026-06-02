import express from 'express';
import {
  getAlerts,
  getUnresolvedCount,
  resolveAlert,
  resolveAllAlerts,
  getLowStockProducts,
} from '../controllers/alertController.js';
import { authorize } from '../middleware/roleMiddleware.js';

const alertRoutes = express.Router();

// GET /api/alertes — Liste des alertes avec pagination + filtre resolved
alertRoutes.get(
  '/',
  authorize('administrateur', 'gestionnaire_magasin'),
  getAlerts
);

// GET /api/alertes/unresolved-count — Nombre d'alertes non résolues
alertRoutes.get(
  '/unresolved-count',
  authorize('administrateur', 'gestionnaire_magasin'),
  getUnresolvedCount
);

// GET /api/alertes/low-stock — Produits actuellement sous le seuil minimum
alertRoutes.get(
  '/low-stock',
  authorize('administrateur', 'gestionnaire_magasin'),
  getLowStockProducts
);

// PUT /api/alertes/:id/resolve — Résoudre une alerte
alertRoutes.put(
  '/:id/resolve',
  authorize('administrateur', 'gestionnaire_magasin'),
  resolveAlert
);

// PUT /api/alertes/resolve-all — Résoudre toutes les alertes
alertRoutes.put(
  '/resolve-all',
  authorize('administrateur', 'gestionnaire_magasin'),
  resolveAllAlerts
);

export default alertRoutes;
