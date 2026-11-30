import { Router } from 'express';
import {
  initializeLeadUnlockPayment,
  verifyLeadUnlockPayment,
  getLeadPaymentStatus,
  handleLeadWebhook,
} from '../controllers/leadPaymentController';
import { protect, authorize } from '../middleware/auth';

const router = Router();

// Protected routes for lawyers
router.post('/:id/unlock-payment', protect, authorize('lawyer'), initializeLeadUnlockPayment);
router.post('/:id/verify-unlock', protect, authorize('lawyer'), verifyLeadUnlockPayment);
router.get('/:id/status', protect, authorize('lawyer'), getLeadPaymentStatus);

// Webhook (public)
router.post('/webhook', handleLeadWebhook);

export default router;