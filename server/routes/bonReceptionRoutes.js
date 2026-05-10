import express from 'express';
import bonReceptionController from '../controllers/bonReceptionController.js';
import { authentificationToken } from '../middleware/authToken.js';

const router = express.Router();

router.use(authentificationToken);

router.post('/', bonReceptionController.create);
router.get('/', bonReceptionController.getAll);
router.get('/:id', bonReceptionController.getById);

export default router;
