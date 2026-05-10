import express from 'express';
import { authorize } from '../middleware/roleMiddleware.js';
import {
    getFournisseurs,
    createFournisseur,
    updateFournisseur,
    deleteFournisseur
} from '../controllers/fournisseurController.js';

const fournisseurRoutes = express.Router();

/**
 * Routes de gestion des Fournisseurs
 * Lecture seule pour l'administrateur, CRUD complet pour le gestionnaire magasin.
 */

// Consulter les fournisseurs (Admin et Gestionnaire)
fournisseurRoutes.get('/', authorize('administrateur', 'gestionnaire_magasin'), getFournisseurs);

// Ajouter un fournisseur (Gestionnaire uniquement)
fournisseurRoutes.post('/', authorize('gestionnaire_magasin'), createFournisseur);

// Modifier un fournisseur (Gestionnaire uniquement)
fournisseurRoutes.put('/:id', authorize('gestionnaire_magasin'), updateFournisseur);

// Supprimer un fournisseur (Gestionnaire uniquement)
fournisseurRoutes.delete('/:id', authorize('gestionnaire_magasin'), deleteFournisseur);

export default fournisseurRoutes;
