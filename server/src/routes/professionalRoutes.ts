import { Router } from 'express';
import {
  getProfessionals,
  getProfessionalById,
  updateProfile,
  submitVerification,
  uploadVerificationDocs,
  acceptOnboardingAgreement,
  submitDeclaration,
  uploadPhoto,
  getWallet,
  requestPayout,
} from '../controllers/professionalProfileController';
import { getLawyers, getLawyerById } from '../controllers/lawyerController';
import { getFeaturedStatus, initializeFeaturedPurchase, verifyFeaturedPurchase } from '../controllers/featuredListingController';
import { protect, authorize } from '../middleware/auth';

const router = Router();

// Public routes — professionals page now uses lawyer profiles as fallback
router.get('/', getProfessionals);
router.get('/:id', getProfessionalById);

// Lawyer routes (for comparison / fallback)
router.get('/lawyers', getLawyers);
router.get('/lawyers/:id', protect, getLawyerById);

// Featured listing status (matches client expectation)
router.get('/:id/featured-status', getFeaturedStatus);

// Protected routes (any authenticated professional)
router.put('/profile', protect, updateProfile);
router.post('/verify', protect, submitVerification);
router.post('/verify-upload', protect, uploadVerificationDocs);
router.post('/onboarding/accept', protect, acceptOnboardingAgreement);
router.post('/declaration', protect, submitDeclaration);
router.post('/upload-photo', protect, uploadPhoto);

// Wallet endpoints (matches client expectation)
router.get('/wallet', protect, authorize('professional'), getWallet);
router.post('/wallet/payout-request', protect, authorize('professional'), requestPayout);

// Featured listing purchase endpoints (matches client expectation)
router.post('/:id/featured-purchase', protect, authorize('professional'), initializeFeaturedPurchase);
router.post('/:id/featured-verify', protect, authorize('professional'), verifyFeaturedPurchase);

export default router;