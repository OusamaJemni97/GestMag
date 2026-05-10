import express from 'express';
import { authorize } from '../middleware/roleMiddleware.js';
import {
    getCategories,
    createCategorie,
    updateCategorie,
    deleteCategorie
} from '../controllers/categorieController.js';

const categorieRoutes = express.Router();

/**
 * Category Management Routes
 * Access restricted to 'gestionnaire_magasin' role only.
 */

// جلب جميع الفئات
categorieRoutes.get('/', authorize('gestionnaire_magasin', 'administrateur'), getCategories);

// إضافة فئة جديدة
categorieRoutes.post('/', authorize('gestionnaire_magasin'), createCategorie);

// تحديث فئة
categorieRoutes.put('/:id', authorize('gestionnaire_magasin'), updateCategorie);

// حذف فئة
categorieRoutes.delete('/:id', authorize('gestionnaire_magasin'), deleteCategorie);

export default categorieRoutes;
