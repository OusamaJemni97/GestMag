// server/routes/rapportRoutes.js
import { Router } from 'express';
import { authentificationToken } from '../middleware/authToken.js';
import { authorize } from '../middleware/roleMiddleware.js';
import { getTopProducts } from '../controllers/rapportController.js';

const router = Router();

router.use(authentificationToken);

router.get('/top-produits', authorize('administrateur', 'gestionnaire_magasin', 'responsable_departement'), getTopProducts);

export default router;
