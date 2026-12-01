import { Router } from 'express';
import {
  getFeaturedStatus,
  initializeFeaturedPurchase,
  verifyFeaturedPurchase,
} from '../controllers/featuredListingController';
import { protect } from '../middleware/auth';

const router = Router();

// Public route to get featured status
router.get('/:id/featured-status', getFeaturedStatus);

// Protected routes for professionals
router.post('/:id/featured-purchase', protect, initializeFeaturedPurchase);
router.post('/:id/featured-verify', protect, verifyFeaturedPurchase);

export default router;