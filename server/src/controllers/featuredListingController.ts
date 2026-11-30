import { Request, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import ProfessionalProfile from '../models/ProfessionalProfile';
import { getPaystackService } from '../services/paystack';
import { createNotification } from './notificationController';

const FEATURED_LISTING_FEE = Number(process.env.FEATURED_LISTING_FEE) || 20000; // ₦20,000 for 30 days

// @desc    Get featured listing status for a professional
// @route   GET /api/professionals/:id/featured-status
export const getFeaturedStatus = async (req: Request, res: Response) => {
  try {
    const professionalId = req.params.id;

    const profile = await ProfessionalProfile.findById(professionalId);
    if (!profile) {
      return res.status(404).json({ message: 'Professional not found' });
    }

    const isActive = profile.featuredListing?.isActive === true;
    const endDate = profile.featuredListing?.endDate;
    const isExpired = endDate && new Date(endDate) < new Date();

    res.json({
      isActive: isActive && !isExpired,
      startDate: profile.featuredListing?.startDate,
      endDate: profile.featuredListing?.endDate,
      amount: FEATURED_LISTING_FEE,
      isExpired,
    });
  } catch (error: any) {
    console.error('Get featured status error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Initialize featured listing purchase
// @route   POST /api/professionals/:id/featured-purchase
export const initializeFeaturedPurchase = async (req: AuthRequest, res: Response) => {
  try {
    const professionalId = req.params.id;
    const userId = req.user?._id;

    if (!userId) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    const profile = await ProfessionalProfile.findById(professionalId);
    if (!profile) {
      return res.status(404).json({ message: 'Professional not found' });
    }

    // Check ownership
    if (profile.userId.toString() !== userId.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    // Check if already has active featured listing
    const isActive = profile.featuredListing?.isActive === true;
    const endDate = profile.featuredListing?.endDate;
    const isExpired = endDate && new Date(endDate) < new Date();

    if (isActive && !isExpired) {
      return res.status(400).json({ message: 'Already has an active featured listing' });
    }

    // Initialize Paystack payment
    const paystack = getPaystackService();
    const reference = `featured_${professionalId}_${Date.now()}`;

    const initResponse = await paystack.initializeTransaction({
      email: req.user!.email!,
      amount: FEATURED_LISTING_FEE * 100, // Convert to kobo
      currency: 'NGN',
      reference,
      callback_url: `${process.env.FRONTEND_URL}/dashboard/professional?featuredPurchased=${professionalId}`,
      metadata: {
        type: 'featured',
        professionalId: professionalId.toString(),
        userId: userId.toString(),
      },
    });

    res.json({
      authorizationUrl: initResponse.data.authorization_url,
      accessCode: initResponse.data.access_code,
      reference,
      amount: FEATURED_LISTING_FEE,
    });
  } catch (error: any) {
    console.error('Featured purchase initialization error:', error);
    res.status(500).json({
      message: 'Failed to initialize purchase',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Verify featured listing purchase
// @route   POST /api/professionals/:id/featured-verify
export const verifyFeaturedPurchase = async (req: AuthRequest, res: Response) => {
  try {
    const professionalId = req.params.id;
    const { reference } = req.body;

    if (!reference) {
      return res.status(400).json({ message: 'Reference is required' });
    }

    const profile = await ProfessionalProfile.findById(professionalId);
    if (!profile) {
      return res.status(404).json({ message: 'Professional not found' });
    }

    // Verify with Paystack
    const paystack = getPaystackService();
    const verification = await paystack.verifyTransaction(reference);

    if (!verification.status || verification.data.status !== 'success') {
      return res.status(400).json({ message: 'Payment verification failed' });
    }

    // Activate featured listing for 30 days
    const startDate = new Date();
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + 30);

    profile.featuredListing = {
      isActive: true,
      startDate,
      endDate,
    };
    await profile.save();

    // Create payment record
    const PaymentRecord = (await import('../models/PaymentRecord')).default;
    await PaymentRecord.create({
      userId: profile.userId,
      type: 'featured_listing',
      amount: FEATURED_LISTING_FEE,
      platformFee: FEATURED_LISTING_FEE,
      lawyerAmount: 0,
      paystackRef: reference,
      status: 'completed',
      metadata: {
        professionalId: professionalId.toString(),
        startDate,
        endDate,
      },
    });

    res.json({
      success: true,
      message: 'Featured listing activated for 30 days',
      isActive: true,
      endDate,
    });
  } catch (error: any) {
    console.error('Featured verify error:', error);
    res.status(500).json({
      message: 'Verification failed',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Webhook for featured listing payments
// @route   POST /api/payments/featured-webhook
export const handleFeaturedWebhook = async (req: Request, res: Response) => {
  try {
    const event = req.body;

    if (event.event === 'charge.success') {
      const { reference, metadata } = event.data;
      const { type, professionalId, userId } = metadata || {};

      if (type === 'featured' && professionalId) {
        const profile = await ProfessionalProfile.findById(professionalId);
        const endDate = profile?.featuredListing?.endDate;
        const isExpired = endDate && new Date(endDate) < new Date();

        if (profile && (!profile.featuredListing?.isActive || isExpired)) {
          const startDate = new Date();
          const newEndDate = new Date();
          newEndDate.setDate(newEndDate.getDate() + 30);

          profile.featuredListing = { isActive: true, startDate, endDate: newEndDate };
          await profile.save();

          const PaymentRecord = (await import('../models/PaymentRecord')).default;
          await PaymentRecord.create({
            userId,
            type: 'featured_listing',
            amount: FEATURED_LISTING_FEE,
            platformFee: FEATURED_LISTING_FEE,
            lawyerAmount: 0,
            paystackRef: reference,
            status: 'completed',
            metadata: { professionalId, startDate, endDate: newEndDate },
          });
        }
      }
    }

    res.sendStatus(200);
  } catch (error) {
    console.error('Featured webhook error:', error);
    res.sendStatus(500);
  }
};