import { Request, Response } from 'express';
import ProfessionalCategory from '../models/ProfessionalCategory';
import ProfessionalProfile from '../models/ProfessionalProfile';
import LawyerProfile from '../models/LawyerProfile';
import User from '../models/User';
import Wallet from '../models/Wallet';
import PayoutRequest from '../models/PayoutRequest';
import { AuthRequest } from '../middleware/auth';
import { canAddService, getEffectivePlan, getPlanEntitlements } from '../utils/entitlements';

// @desc    Get public professional profiles (canonical) with LawyerProfile fallback
// @route   GET /api/professionals
const getProfessionals = async (req: Request, res: Response) => {
  try {
    const { category, specialization, city, state, isAvailable, firmType } = req.query;

    // Step 1: Try ProfessionalProfile (new canonical model)
    const profileQuery: any = { verificationStatus: 'verified' };

    if (typeof category === 'string' && category.trim()) {
      const categoryKey = category.trim().toLowerCase();
      const categoryDoc = /^[a-f\d]{24}$/i.test(categoryKey)
        ? await ProfessionalCategory.findById(categoryKey).select('_id')
        : await ProfessionalCategory.findOne({ key: categoryKey, isActive: true }).select('_id');

      if (categoryDoc) {
        profileQuery.category = categoryDoc._id;
      }
      // If no categoryDoc found, fall through to LawyerProfile below
    }

    const practiceArea = req.query.practiceArea;
    const location = req.query.location;
    if (specialization || practiceArea) profileQuery.specialization = specialization || practiceArea;
    if (city || location) profileQuery.city = { $regex: (city || location) as string, $options: 'i' };
    if (state) profileQuery.state = state as string;
    if (isAvailable === 'true') profileQuery.isAvailable = true;

    const professionalProfiles = await ProfessionalProfile.find(profileQuery)
      .populate('userId', 'firstName lastName email avatar phone')
      .populate('category', 'key label')
      .sort({ 'featuredListing.isActive': -1, rating: -1 })
      .limit(100);

    // Step 2: If no ProfessionalProfiles found, fall back to LawyerProfile
    let lawyerProfiles: any[] = [];
    if (professionalProfiles.length === 0) {
      const lawyerQuery: any = { verificationStatus: 'verified' };

      if (specialization || practiceArea) {
        lawyerQuery.practiceAreas = { $in: [practiceArea || specialization || ''] as any };
      }
      if (city) lawyerQuery.city = { $regex: city as string, $options: 'i' };
      if (state) lawyerQuery.state = state as string;
      if (isAvailable === 'true') lawyerQuery.isAvailable = true;
      if (firmType === 'solo') lawyerQuery.firm = { $exists: false };
      else if (firmType === 'firm') lawyerQuery.firm = { $exists: true };

      lawyerProfiles = await LawyerProfile.find(lawyerQuery)
        .populate('userId', 'firstName lastName email avatar phone')
        .sort({ 'featuredListing.isActive': -1, rating: -1 })
        .limit(100);
    }

    // Step 3: Transform ProfessionalProfiles to consistent format
    const transformedPros = professionalProfiles.map((p: any) => {
      const categoryData = p.categoryData || {};
      return {
        _id: p._id,
        userId: p.userId,
        photo: p.photo || '',
        specialization: p.specialization || '',
        practiceAreas: categoryData.practiceAreas || (p.specialization ? [p.specialization] : []),
        bio: p.bio || '',
        officeAddress: p.officeAddress || '',
        city: p.city || '',
        state: p.state || '',
        languages: p.languages || [],
        yearsOfExperience: p.yearsOfExperience || 0,
        verificationStatus: p.verificationStatus,
        verificationBadge: p.verificationBadge,
        rating: p.rating || 0,
        reviewCount: p.reviewCount || 0,
        consultationFee: categoryData.consultationFee || 0,
        isAvailable: p.isAvailable,
        availableDays: p.availableDays || [],
        availableHours: p.availableHours || '9:00 AM - 5:00 PM',
        availableFrom: p.availableFrom || '9:00 AM',
        availableTo: p.availableTo || '5:00 PM',
        subscription: p.subscription || undefined,
        category: p.category ? { key: (p.category as any).toString(), label: '' } : undefined,
        source: 'professional',
      };
    });

    // Step 4: Transform LawyerProfiles to same format
    const transformedLawyers = lawyerProfiles.map((l: any) => {
      const obj = l.toObject ? l.toObject() : l;
      return {
        ...obj,
        source: 'legacy',
        practiceAreas: obj.practiceAreas || [],
        consultationFee: obj.consultationFee || 0,
      };
    });

    // Step 5: Merge and deduplicate by userId
    const seen = new Set();
    const merged = [...transformedPros, ...transformedLawyers].filter((l: any) => {
      const uid = l.userId?._id?.toString() || l.userId?.toString();
      if (seen.has(uid)) return false;
      seen.add(uid);
      return true;
    });

    // Step 6: Sort: Professional profiles first (featured), then by rating
    merged.sort((a: any, b: any) => {
      // Professional profiles get priority over legacy lawyers
      const aIsPro = a.source === 'professional';
      const bIsPro = b.source === 'professional';
      if (aIsPro && !bIsPro) return -1;
      if (!aIsPro && bIsPro) return 1;

      // Both professional or both legacy: featured first, then rating
      const aFeatured = a.featuredListing?.isActive ? 1 : 0;
      const bFeatured = b.featuredListing?.isActive ? 1 : 0;
      if (bFeatured !== aFeatured) return bFeatured - aFeatured;
      return (b.rating || 0) - (a.rating || 0);
    });

    res.json({ count: merged.length, professionals: merged });
  } catch (error: any) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc    Get single professional profile by ID (public)
// @route   GET /api/professionals/:id
const getProfessionalById = async (req: Request, res: Response) => {
  try {
    const professional = await ProfessionalProfile.findById(req.params.id)
      .populate('userId', 'firstName lastName email avatar phone')
      .populate('category', 'key label specializations registrationFields');

    if (professional) {
      const categoryData = professional.categoryData || {};
      return res.json({
        _id: professional._id,
        userId: professional.userId,
        photo: professional.photo || '',
        specialization: professional.specialization || '',
        practiceAreas: categoryData.practiceAreas || (professional.specialization ? [professional.specialization] : []),
        bio: professional.bio || '',
        officeAddress: professional.officeAddress || '',
        city: professional.city || '',
        state: professional.state || '',
        languages: professional.languages || [],
        yearsOfExperience: professional.yearsOfExperience || 0,
        verificationStatus: professional.verificationStatus,
        verificationBadge: professional.verificationBadge || false,
        rating: professional.rating || 0,
        reviewCount: professional.reviewCount || 0,
        consultationFee: categoryData.consultationFee || 0,
        isAvailable: professional.isAvailable ?? true,
        availableDays: professional.availableDays || [],
        availableHours: professional.availableHours || '9:00 AM - 5:00 PM',
        availableFrom: professional.availableFrom || '9:00 AM',
        availableTo: professional.availableTo || '5:00 PM',
        subscription: (professional as any)?.subscription || undefined,
        categoryData: professional.categoryData,
        category: professional.category ? { key: (professional.category as any).toString(), label: '' } : undefined,
        source: 'professional',
        featuredListing: { isActive: false },
      });
    }

    // Fall back to legacy LawyerProfile
    const lawyer = await LawyerProfile.findById(req.params.id)
      .populate('userId', 'firstName lastName email avatar');

    if (!lawyer) {
      return res.status(404).json({ message: 'Professional not found' });
    }

    res.json({
      _id: lawyer._id,
      userId: lawyer.userId,
      photo: lawyer.photo || '',
      specialization: lawyer.practiceAreas?.[0] || '',
      practiceAreas: lawyer.practiceAreas || [],
      bio: lawyer.bio || '',
      officeAddress: lawyer.officeAddress || '',
      city: lawyer.city || '',
      state: lawyer.state || '',
      languages: lawyer.languages || [],
      yearsOfExperience: lawyer.yearsOfExperience || 0,
      verificationStatus: lawyer.verificationStatus,
      verificationBadge: lawyer.verificationBadge || false,
      rating: lawyer.rating || 0,
      reviewCount: lawyer.reviewCount || 0,
      consultationFee: lawyer.consultationFee || 0,
      isAvailable: lawyer.isAvailable ?? true,
      availableDays: lawyer.availableDays || [],
      availableHours: lawyer.availableHours || '9:00 AM - 5:00 PM',
      availableFrom: lawyer.availableFrom || '9:00 AM',
      availableTo: lawyer.availableTo || '5:00 PM',
      subscription: lawyer.subscription || undefined,
      categoryData: {
        barNumber: lawyer.barNumber || '',
        stateOfCall: lawyer.stateOfCall || '',
        yearOfCall: lawyer.yearOfCall || 0,
      },
      category: undefined,
      source: 'legacy',
      featuredListing: { isActive: false },
    });
  } catch (error: any) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc    Update own professional profile
// @route   PUT /api/professionals/profile
const updateProfile = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }

    const { profileId } = req.body;
    let profile = await ProfessionalProfile.findOne({
      userId,
      ...(profileId ? { _id: profileId } : {}),
    });
    if (!profile) {
      return res.status(404).json({ message: 'Professional profile not found' });
    }

    const category = await ProfessionalCategory.findById(profile.category);
    if (!category) {
      return res.status(404).json({ message: 'Category not found' });
    }

    // Validate registration fields against category config
    const { categoryData, ...otherFields } = req.body;

    // Validate categoryData against registrationFields if provided
    if (categoryData && category.registrationFields.length > 0) {
      const mergedCategoryData = { ...(profile.categoryData || {}), ...categoryData };
      for (const field of category.registrationFields) {
        if (field.required && (mergedCategoryData as any)[field.name] === undefined) {
          return res.status(400).json({
            message: `Missing required field: ${field.name}`,
          });
        }
      }
      profile.categoryData = mergedCategoryData;
    }

    // Update other fields
    const allowedFields = [
      'specialization', 'photo', 'bio', 'officeAddress', 'city', 'state',
      'languages', 'yearsOfExperience', 'isAvailable', 'availableDays',
      'availableHours', 'availableFrom', 'availableTo', 'accountName',
      'accountNumber', 'bankName', 'phone', 'services', 'requireApproval',
    ];

    allowedFields.forEach((field) => {
      if (otherFields[field] !== undefined) {
        (profile as any)[field] = otherFields[field];
      }
    });

    if (otherFields.services !== undefined) {
      if (!Array.isArray(otherFields.services)) {
        return res.status(400).json({ message: 'Services must be an array' });
      }
      const existingCount = profile.services?.length || 0;
      const requestedCount = otherFields.services.length;
      const { plan } = await getEffectivePlan(userId.toString());
      const limit = getPlanEntitlements(plan).maxServices;
      if (requestedCount > limit) {
        return res.status(403).json({ message: `Your plan allows up to ${limit} services` });
      }
      if (requestedCount > existingCount) {
        const capacity = await canAddService(userId.toString(), profile._id.toString());
        if (!capacity.canAdd) {
          return res.status(403).json({ message: `Your plan allows up to ${capacity.limit} services` });
        }
      }
    }

    await profile.save();
    await profile.populate('userId', 'firstName lastName email avatar phone');
    await profile.populate('category', 'key label');

    res.json({ message: 'Profile updated', profile });
  } catch (error: any) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc    Submit verification for own professional profile
// @route   POST /api/professionals/verify
const submitVerification = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }

    const profile = await ProfessionalProfile.findOne({ userId });
    if (!profile) {
      return res.status(404).json({ message: 'Professional profile not found' });
    }

    const category = await ProfessionalCategory.findById(profile.category);
    if (!category) {
      return res.status(404).json({ message: 'Category not found' });
    }

    // Validate required verification docs
    const { verificationDocs } = req.body;
    if (!verificationDocs || !Array.isArray(verificationDocs)) {
      return res.status(400).json({ message: 'Verification documents are required' });
    }

    const requiredDocs = category.verificationRequirements.requiredDocs || [];
    for (const doc of requiredDocs) {
      if (!verificationDocs.includes(doc)) {
        return res.status(400).json({
          message: `Missing required document: ${doc}`,
        });
      }
    }

    profile.verificationStatus = 'pending';
    profile.verificationDocs = verificationDocs;
    await profile.save();

    res.json({ message: 'Verification submitted', profile });
  } catch (error: any) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc    Upload verification documents
// @route   POST /api/professionals/verify-upload
const uploadVerificationDocs = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }

    const profile = await ProfessionalProfile.findOne({ userId });
    if (!profile) {
      return res.status(404).json({ message: 'Professional profile not found' });
    }

    const { docs } = req.body;
    if (!docs || !Array.isArray(docs)) {
      return res.status(400).json({ message: 'Documents array is required' });
    }

    profile.verificationDocs = [...(profile.verificationDocs || []), ...docs];
    await profile.save();

    res.json({ message: 'Documents uploaded', profile });
  } catch (error: any) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc    Accept onboarding agreement
// @route   POST /api/professionals/onboarding/accept
const acceptOnboardingAgreement = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }

    const profile = await ProfessionalProfile.findOne({ userId });
    if (!profile) {
      return res.status(404).json({ message: 'Professional profile not found' });
    }

    profile.onboardingAgreementAccepted = true;
    profile.onboardingAgreementAcceptedAt = new Date();
    await profile.save();

    res.json({ message: 'Onboarding agreement accepted' });
  } catch (error: any) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc    Submit professional declaration
// @route   POST /api/professionals/declaration
const submitDeclaration = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }

    const { informationAccurate, qualifiedToPractise, noDisciplinaryAction } = req.body;

    const profile = await ProfessionalProfile.findOne({ userId });
    if (!profile) {
      return res.status(404).json({ message: 'Professional profile not found' });
    }

    profile.declaration = {
      informationAccurate: Boolean(informationAccurate),
      qualifiedToPractise: Boolean(qualifiedToPractise),
      noDisciplinaryAction: Boolean(noDisciplinaryAction),
      declaredAt: new Date(),
    };
    await profile.save();

    res.json({ message: 'Declaration submitted', profile });
  } catch (error: any) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc    Upload professional photo
// @route   POST /api/professionals/upload-photo
const uploadPhoto = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }

    const { photo } = req.body;
    if (!photo) {
      return res.status(400).json({ message: 'Photo URL is required' });
    }

    const profile = await ProfessionalProfile.findOne({ userId });
    if (!profile) {
      return res.status(404).json({ message: 'Professional profile not found' });
    }

    profile.photo = photo;
    await profile.save();

    res.json({ message: 'Photo updated', profile });
  } catch (error: any) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc    Get professional wallet
// @route   GET /api/professionals/wallet
const getWallet = async (req: AuthRequest, res: Response) => {
  try {
    const profile = await ProfessionalProfile.findOne({ userId: req.user?._id });
    if (!profile) {
      return res.status(404).json({ message: 'Professional profile not found' });
    }

    let wallet = await Wallet.findOne({ lawyerId: profile._id });
    if (!wallet) {
      wallet = new Wallet({ lawyerId: profile._id, balance: 0, totalEarned: 0, pendingBalance: 0 });
      await wallet.save();
    }

    res.json({ wallet });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

// @desc    Request a payout
// @route   POST /api/professionals/wallet/payout-request
const requestPayout = async (req: AuthRequest, res: Response) => {
  try {
    const { amount } = req.body;
    if (!amount || amount <= 0) {
      return res.status(400).json({ message: 'Valid payout amount is required' });
    }

    const profile = await ProfessionalProfile.findOne({ userId: req.user?._id });
    if (!profile) {
      return res.status(404).json({ message: 'Professional profile not found' });
    }

    if (!profile.accountNumber || !profile.bankName || !profile.accountName) {
      return res.status(400).json({ message: 'Please complete your payout details (bank info) before requesting a payout.' });
    }

    const wallet = await Wallet.findOne({ lawyerId: profile._id });
    if (!wallet) {
      return res.status(404).json({ message: 'Wallet not found' });
    }

    // Calculate platform fees owed (5% of consultation earnings)
    const platformFeesOwed = wallet.platformFeesOwed || 0;
    const availableForPayout = wallet.balance - platformFeesOwed;

    if (availableForPayout <= 0) {
      return res.status(400).json({
        message: 'Insufficient balance after platform fees',
        balance: wallet.balance,
        platformFeesOwed,
        availableForPayout: 0
      });
    }

    // Cap requested amount to available balance after fees
    const payoutAmount = Math.min(amount, availableForPayout);

    // Create payout request
    const request = await PayoutRequest.create({
      lawyerId: profile._id,
      walletId: wallet._id,
      amount: payoutAmount,
      bankName: profile.bankName,
      accountNumber: profile.accountNumber,
      accountName: profile.accountName,
      status: 'pending',
    });

    // Deduct payout amount from balance
    wallet.balance -= payoutAmount;
    wallet.pendingBalance += payoutAmount;

    // Deduct proportional platform fees
    const feeRatio = payoutAmount / availableForPayout;
    const feesDeducted = Math.round(platformFeesOwed * feeRatio);
    wallet.platformFeesOwed -= feesDeducted;

    wallet.transactions.push({
      type: 'payout',
      amount: payoutAmount,
      description: `Payout requested (₦${feesDeducted.toLocaleString()} platform fees deducted)`,
      payoutRequestId: request._id,
    });
    // Record platform fee deduction
    if (feesDeducted > 0) {
      wallet.transactions.push({
        type: 'platform_fee',
        amount: -feesDeducted,
        description: `Platform fee deducted from payout`,
        payoutRequestId: request._id,
      });
    }
    await wallet.save();

    res.status(201).json({
      message: 'Payout request submitted',
      request,
      wallet,
      breakdown: {
        requestedAmount: amount,
        payoutAmount,
        platformFeesDeducted: feesDeducted,
        remainingPlatformFees: wallet.platformFeesOwed
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export {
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
};