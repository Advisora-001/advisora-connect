import { Router } from 'express';
import { initializePayment, verifyPayment } from '../controllers/paymentController';
import { protect } from '../middleware/auth';

const router = Router();

router.post('/initialize', protect, initializePayment);
router.post('/verify', protect, verifyPayment);

export default router;