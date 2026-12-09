import { Request, Response } from 'express';
import mongoose from 'mongoose';
import LawyerProfile from '../models/LawyerProfile';
import User from '../models/User';
import ProfessionalCategory from '../models/ProfessionalCategory';
import Wallet from '../models/Wallet';
import PayoutRequest from '../models/PayoutRequest';
import { AuthRequest } from '../middleware/auth';
import { getOrCreateWallet } from '../services/wallet';

const normalizePublicProfileFields = (profile: {
  specialization?: string;
  practiceAreas?: string[];
  consultationFee?: number;
  categoryData?: Record<string, any>;
}) => {
  const legacyPracticeAreas = profile.categoryData?.practiceAreas ?? profile.categoryData?.specializations;
  const categoryPracticeAreas = Array.isArray(legacyPracticeAreas)
    ? legacyPracticeAreas.filter((area: unknown): area is string => typeof area === 'string')
    : [];
  const practiceAreas = profile.practiceAreas?.length ? profile.practiceAreas : categoryPracticeAreas;
  const legacySpecialization =
    typeof profile.categoryData?.specialization === 'string' ? profile.categoryData.specialization : '';
  const specialization = profile.specialization?.trim() || legacySpecialization || practiceAreas[0] || '';
  const legacyConsultationFee = profile.categoryData?.consultationFee;
  const consultationFee =
    typeof profile.consultationFee === 'number' && profile.consultationFee > 0
      ? profile.consultationFee
      : typeof legacyConsultationFee === 'number' && legacyConsultationFee > 0
        ? legacyConsultationFee
        : profile.consultationFee ?? 0;

  return { specialization, practiceAreas, consultationFee };
};

// @desc    Get public lawyer profiles for professionals page
// @route   GET /api/professionals
const getProfessionals = async (req: Request, res: Response) => {
  try {
    const {
    category,
    specialization,
    city,
    state,
    isAvailable,
    firmType,
    name,
    practiceArea,
  } = req.query;

    const lawyerQuery: any = { verificationStatus: 'verified' };
    const filters: any[] = [];

    if (category) {
      const categoryKey = (category as string).trim().toLowerCase();
      const categoryRecord = await ProfessionalCategory.findOne({
        key: categoryKey,
        isActive: true,
      }).select('_id key label');
      if (!categoryRecord) {
        return res.status(400).json({ message: 'Unknown professional category' });
      }
      lawyerQuery.category = categoryRecord._id;
    }

    if (specialization || (practiceArea as string | undefined)) {
      const pa = practiceArea || specialization;
      filters.push({
        $or: [
          { specialization: pa },
          { practiceAreas: { $in: [pa] as any } },
          { 'categoryData.practiceAreas': { $in: [pa] as any } },
        ],
      });
    }

    // Location filters
    if (city) {
      lawyerQuery.city = { $regex: (city as string), $options: 'i' };
    }
    if (state) {
      lawyerQuery.state = (state as string);
    }
    if (isAvailable === 'true') {
      lawyerQuery.isAvailable = true;
    }

    // Firm type filter
    if (firmType) {
      if (firmType === 'solo') {
        lawyerQuery.firm = { $exists: false };
      } else if (firmType === 'firm') {
        lawyerQuery.firm = { $exists: true };
      }
    }

    const nameFilter = name && (name as string).trim();
    if (nameFilter) {
      const matchingUserIds = await User.find({
        $or: [
          { firstName: { $regex: nameFilter, $options: 'i' } },
          { lastName: { $regex: nameFilter, $options: 'i' } },
        ],
      }).distinct('_id');
      filters.push({
        $or: [
          { userId: { $in: matchingUserIds } },
          { specialization: { $regex: nameFilter, $options: 'i' } },
          { practiceAreas: { $regex: nameFilter, $options: 'i' } },
          { otherNames: { $regex: nameFilter, $options: 'i' } },
        ],
      });
    }

    if (filters.length) {
      lawyerQuery.$and = filters;
    }

    const lawyerProfiles = await LawyerProfile.find(lawyerQuery)
      .populate('userId', 'firstName lastName email avatar phone')
      .populate('category', 'key label')
      .sort({ 'featuredListing.isActive': -1, rating: -1 })
      .limit(100);

    const transformed = lawyerProfiles.map((l: any) => {
      const obj = l.toObject ? l.toObject() : l;

      return {
        _id: obj._id,
        userId: obj.userId,
        photo: obj.photo || '',
        ...normalizePublicProfileFields(obj),
        bio: obj.bio || '',
        officeAddress: obj.officeAddress || '',
        city: obj.city || '',
        state: obj.state || '',
        languages: obj.languages || [],
        yearsOfExperience: obj.yearsOfExperience || 0,
        verificationStatus: obj.verificationStatus,
        verificationBadge: obj.verificationBadge || false,
        rating: obj.rating || 0,
        reviewCount: obj.reviewCount || 0,
        isAvailable: obj.isAvailable ?? true,
        availableDays: obj.availableDays || [],
        availableHours: obj.availableHours || '9:00 AM - 5:00 PM',
        availableFrom: obj.availableFrom || '9:00 AM',
        availableTo: obj.availableTo || '5:00 PM',
        subscription: obj.subscription || undefined,
        fractionalGC: obj.fractionalGC || undefined,
        category: obj.category || null,
        source: 'lawyer',
      };
    });

    res.json({ count: transformed.length, professionals: transformed });
  } catch (error: any) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc    Get single professional profile by ID (public)
// @route   GET /api/professionals/:id
const getProfessionalById = async (req: Request, res: Response) => {
  try {
    const lawyer = await LawyerProfile.findById(req.params.id)
      .populate('userId', 'firstName lastName email avatar phone')
      .populate('category', 'key label');

    if (!lawyer) {
      return res.status(404).json({ message: 'Lawyer not found' });
    }

    res.json({
      _id: lawyer._id,
      userId: lawyer.userId,
      photo: lawyer.photo || '',
      ...normalizePublicProfileFields(lawyer),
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
      isAvailable: lawyer.isAvailable ?? true,
      availableDays: lawyer.availableDays || [],
      availableHours: lawyer.availableHours || '9:00 AM - 5:00 PM',
      availableFrom: lawyer.availableFrom || '9:00 AM',
      availableTo: lawyer.availableTo || '5:00 PM',
      subscription: lawyer.subscription || undefined,
      fractionalGC: lawyer.fractionalGC || undefined,
      categoryData: {
        ...(lawyer.categoryData || {}),
        barNumber: lawyer.barNumber || lawyer.categoryData?.barNumber || '',
        stateOfCall: lawyer.stateOfCall || lawyer.categoryData?.stateOfCall || '',
        yearOfCall: lawyer.yearOfCall || lawyer.categoryData?.yearOfCall || 0,
      },
      category: lawyer.category || null,
      source: 'lawyer',
      featuredListing: lawyer.featuredListing || { isActive: false },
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
    if (typeof profileId !== 'string' || !mongoose.isValidObjectId(profileId)) {
      return res.status(400).json({ message: 'A valid profile ID is required' });
    }

    const profile = await LawyerProfile.findOne({ userId, _id: profileId });
    if (!profile) {
      return res.status(404).json({ message: 'Lawyer profile not found' });
    }

    const allowedFields = [
      'barNumber',
      'stateOfCall',
      'yearOfCall',
      'practiceAreas',
      'specialization',
      'categoryData',
      'bio',
      'officeAddress',
      'city',
      'state',
      'languages',
      'yearsOfExperience',
      'consultationFee',
      'isAvailable',
      'availableDays',
      'availableHours',
      'availableFrom',
      'availableTo',
      'accountName',
      'accountNumber',
      'bankName',
      'otherNames',
      'services',
      'fractionalGC',
      'requireApproval',
      'phone',
    ];

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        (profile as any)[field] = req.body[field];
      }
    });

    const updatedProfile = await profile.save();
    res.json(updatedProfile);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

// @desc    Submit verification for lawyer profile
// @route   POST /api/professionals/verify
const submitVerification = async (req: AuthRequest, res: Response) => {
  try {
    const profile = await LawyerProfile.findOne({ userId: req.user?._id });
    if (!profile) {
      return res.status(404).json({ message: 'Profile not found' });
    }

    const { verificationDocs } = req.body;
    if (verificationDocs) {
      profile.verificationDocs = verificationDocs;
      profile.verificationStatus = 'pending';
      await profile.save();
    }

    res.json({ message: 'Verification documents submitted', verificationStatus: profile.verificationStatus });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Upload profile photo
// @route   POST /api/professionals/upload-photo
const uploadPhoto = async (req: AuthRequest, res: Response) => {
  try {
    const profile = await LawyerProfile.findOne({ userId: req.user?._id });
    if (!profile) {
      return res.status(404).json({ message: "Profile not found" });
    }

    const file = req.file as any;
    if (!file) {
      return res.status(400).json({ message: "No photo uploaded" });
    }

    profile.photo = file.path;
    await profile.save();

    res.json({ message: "Photo uploaded successfully", photo: profile.photo });
  } catch (error) {
    res.status(500).json({ message: "Upload failed", error: (error as Error).message });
  }
};

// @desc    Get professional wallet
// @route   GET /api/professionals/wallet
const getWallet = async (req: AuthRequest, res: Response) => {
  try {
    const profile = await LawyerProfile.findOne({ userId: req.user?._id });
    if (!profile) {
      return res.status(404).json({ message: 'Lawyer profile not found' });
    }

    const wallet = await getOrCreateWallet(profile._id);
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

    const profile = await LawyerProfile.findOne({ userId: req.user?._id });
    if (!profile) {
      return res.status(404).json({ message: 'Lawyer profile not found' });
    }

    if (!profile.accountNumber || !profile.bankName || !profile.accountName) {
      return res.status(400).json({ message: 'Please complete your payout details (bank info) before requesting a payout.' });
    }

    const walletInstance = await Wallet.findOne({ lawyerId: profile._id });
    if (!walletInstance) {
      return res.status(404).json({ message: 'Wallet not found' });
    }

    const platformFeesOwed = walletInstance.platformFeesOwed || 0;
    const availableForPayout = walletInstance.balance - platformFeesOwed;

    if (availableForPayout <= 0) {
      return res.status(400).json({
        message: 'Insufficient balance after platform fees',
        balance: walletInstance.balance,
        platformFeesOwed,
        availableForPayout: 0
      });
    }

    const payoutAmount = Math.min(amount, availableForPayout);

    const request = await PayoutRequest.create({
      lawyerId: profile._id,
      walletId: walletInstance._id,
      amount: payoutAmount,
      bankName: profile.bankName,
      accountNumber: profile.accountNumber,
      accountName: profile.accountName,
      status: 'pending',
    });

    walletInstance.balance -= payoutAmount;
    walletInstance.pendingBalance += payoutAmount;

    const feeRatio = payoutAmount / availableForPayout;
    const feesDeducted = Math.round(platformFeesOwed * feeRatio);
    walletInstance.platformFeesOwed -= feesDeducted;

    walletInstance.transactions.push({
      type: 'payout',
      amount: payoutAmount,
      description: `Payout requested (₦${feesDeducted.toLocaleString()} platform fees deducted)`,
      payoutRequestId: request._id,
    });
    if (feesDeducted > 0) {
      walletInstance.transactions.push({
        type: 'platform_fee',
        amount: -feesDeducted,
        description: `Platform fee deducted from payout`,
        payoutRequestId: request._id,
      });
    }
    await walletInstance.save();

    res.status(201).json({
      message: 'Payout request submitted',
      request,
      wallet: walletInstance,
      breakdown: {
        requestedAmount: amount,
        payoutAmount,
        platformFeesDeducted: feesDeducted,
        remainingPlatformFees: walletInstance.platformFeesOwed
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
  uploadPhoto,
  getWallet,
  requestPayout,
};