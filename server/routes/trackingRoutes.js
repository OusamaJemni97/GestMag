import express from 'express';
import { 
    createProductUnits, 
    processScan, 
    generateHandoverQR, 
    verifyFinalQR, 
    getUnitHistory 
} from '../controllers/trackingController.js';
import { authentificationToken } from '../middleware/authToken.js';

const router = express.Router();

// All tracking routes require authentication
router.use(authentificationToken);

router.post('/units', createProductUnits);
router.post('/scan', processScan);
router.post('/deliveries/generate-handover', generateHandoverQR);
router.post('/deliveries/verify', verifyFinalQR);
router.get('/units/:uuid/history', getUnitHistory);

export default router;
