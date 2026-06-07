// server/routes/notificationRoutes.js
import { Router } from 'express';
import { authentificationToken } from '../middleware/authToken.js';
import { list, unreadCount, read, readAll } from '../controllers/notificationController.js';

const router = Router();

router.use(authentificationToken);

router.get('/', list);
router.get('/unread-count', unreadCount);
router.put('/:id/read', read);
router.put('/read-all', readAll);

export default router;
