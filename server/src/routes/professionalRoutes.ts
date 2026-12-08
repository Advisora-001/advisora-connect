import { Router } from 'express';
import {
  getProfessionals,
  getProfessionalById,
  updateProfile,
  submitVerification,
  uploadPhoto,
  getWallet,
  requestPayout,
} from '../controllers/professionalProfileController';
import { getAvailability } from '../controllers/lawyerController';
import { getFeaturedStatus, initializeFeaturedPurchase, verifyFeaturedPurchase } from '../controllers/featuredListingController';
import { protect, authorize } from '../middleware/auth';

const router = Router();

// Public routes — professionals page now fetches from LawyerProfile
router.get('/', getProfessionals);
router.get('/:id', getProfessionalById);
router.get('/:id/availability', getAvailability);

// Protected routes (any authenticated professional)
router.put('/profile', protect, updateProfile);
router.post('/verify', protect, submitVerification);
router.post('/verify-upload', protect, uploadPhoto); // renamed from uploadVerificationDocs

// Wallet endpoints (matches client expectation)
router.get('/wallet', protect, authorize('professional'), getWallet);
router.post('/wallet/payout-request', protect, authorize('professional'), requestPayout);

// Featured listing purchase endpoints (matches client expectation)
router.post('/:id/featured-purchase', protect, authorize('professional'), initializeFeaturedPurchase);
router.post('/:id/featured-verify', protect, authorize('professional'), verifyFeaturedPurchase);

export default router;