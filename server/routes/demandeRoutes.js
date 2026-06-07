// server/routes/demandeRoutes.js
import express from 'express';
import { authentificationToken } from '../middleware/authToken.js';
import { authorize } from '../middleware/roleMiddleware.js';
import {
  createDemande,
  getMyDemandes,
  getAllDemandes,
  updateStatut,
  deleteDemande,
  getDemandeurs
} from '../controllers/demandeController.js';

const router = express.Router();

// All routes require authentication
router.use(authentificationToken);

// Responsable can create a demand
router.post('/', authorize('responsable_departement'), createDemande);

// Any logged‑in user can view his own demands
router.get('/mes', getMyDemandes);

// Admin / gestionnaire can view all demands
router.get('/', authorize('administrateur', 'gestionnaire_magasin'), getAllDemandes);

// Admin/gestionnaire can list distinct demandeurs (for filter dropdown)
router.get('/demandeurs', authorize('administrateur', 'gestionnaire_magasin'), getDemandeurs);

// Admin can update status (accept/reject)
router.put('/:id/statut', authorize('administrateur', 'gestionnaire_magasin'), updateStatut);

// Owner can delete a pending demand
router.delete('/:id', deleteDemande);

export default router;
