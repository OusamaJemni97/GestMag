import express from 'express';
import { chat } from '../controllers/aiController.js';
import { authentificationToken } from '../middleware/authToken.js';

const router = express.Router();

router.post('/chat', authentificationToken, chat);

export default router;
