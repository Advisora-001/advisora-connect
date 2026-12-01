import { Router } from 'express';
import {
  getPendingVerifications,
  verifyLawyer,
  getUsers,
  toggleUserStatus,
  getAnalytics,
  getLawyerProfile,
  getPayouts,
  processPayout,
  getRevenue,
} from '../controllers/adminController';
import { protect, authorize } from '../middleware/auth';

const router = Router();

router.use(protect, authorize('admin'));

// Lawyer verification routes (legacy)
router.get('/lawyers/pending', getPendingVerifications);
router.put('/lawyers/:id/verify', verifyLawyer);
router.get('/lawyers/:id', getLawyerProfile);

// Professional verification routes (new - matches client expectation)
router.get('/professionals/pending', getPendingVerifications);
router.put('/professionals/:id/verify', verifyLawyer);

router.get('/users', getUsers);
router.put('/users/:id/toggle-status', toggleUserStatus);
router.get('/analytics', getAnalytics);
router.get('/revenue', getRevenue);
router.get('/payouts', getPayouts);
router.put('/payouts/:id', processPayout);

export default router;
