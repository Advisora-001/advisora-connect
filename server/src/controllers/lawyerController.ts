import { Request, Response } from 'express';
import mongoose from 'mongoose';
import LawyerProfile from '../models/LawyerProfile';
import User from '../models/User';
import Appointment from '../models/Appointment';
import Wallet from '../models/Wallet';
import PayoutRequest from '../models/PayoutRequest';
import ProfessionalCategory from '../models/ProfessionalCategory';
import { AuthRequest } from '../middleware/auth';

// @desc    Get all lawyers (with search & filters)
// @route   GET /api/lawyers
const getLawyers = async (req: Request, res: Response) => {
  try {
    const { practiceArea, location, state, experience, name, isAvailable, firmType } = req.query;

    const lawyerQuery: any = { verificationStatus: 'verified' };

    const legalCategory = await ProfessionalCategory.findOne({ key: 'legal', isActive: true }).lean();
    const filters: any[] = [];
    if (legalCategory) {
      filters.push({
        $or: [
          { category: legalCategory._id },
          { category: { $exists: false } },
        ],
      });
    }

    if (practiceArea) {
      filters.push({
        $or: [
          { practiceAreas: { $in: [practiceArea as string] } },
          { specialization: practiceArea as string },
          { 'categoryData.practiceAreas': { $in: [practiceArea as string] } },
        ],
      });
    }
    if (location) {
      lawyerQuery.city = { $regex: location as string, $options: 'i' };
    }
    if (state) {
      lawyerQuery.state = state as string;
    }
    if (isAvailable === 'true') {
      lawyerQuery.isAvailable = true;
    }
    if (experience) {
      lawyerQuery.yearsOfExperience = { $gte: parseInt(experience as string) };
    }
    if (firmType === 'solo') {
      lawyerQuery.firm = { $exists: false };
    } else if (firmType === 'firm') {
      lawyerQuery.firm = { $exists: true };
    }

    if (filters.length) {
      lawyerQuery.$and = filters;
    }

    const lawyerProfiles = await LawyerProfile.find(lawyerQuery)
      .populate('userId', 'firstName lastName email avatar')
      .populate('category', 'key label')
      .sort({ 'featuredListing.isActive': -1, rating: -1 })
      .limit(100);

    let allLawyers = lawyerProfiles.map((profile: any) => {
      const data = profile.toObject();
      const categoryData = data.categoryData || {};
      return {
        ...data,
        otherNames: data.otherNames || categoryData.otherNames || '',
        barNumber: data.barNumber || categoryData.barNumber || '',
        stateOfCall: data.stateOfCall || categoryData.stateOfCall || '',
        yearOfCall: data.yearOfCall || categoryData.yearOfCall || 0,
        practiceAreas: data.practiceAreas?.length
          ? data.practiceAreas
          : categoryData.practiceAreas || (data.specialization ? [data.specialization] : []),
        consultationFee: data.consultationFee ?? categoryData.consultationFee ?? 0,
        category: data.category || { key: 'legal', label: 'Legal' },
        source: 'lawyer',
      };
    });

    // If name search, filter by name
    if (name) {
      const nameStr = (name as string).toLowerCase();
      allLawyers = allLawyers.filter((l: any) => {
        const fullName = `${l.userId?.firstName || ''} ${l.userId?.lastName || ''}`.toLowerCase();
        return fullName.includes(nameStr);
      });
    }

    allLawyers.sort((a: any, b: any) => {
      const aFeatured = a.featuredListing?.isActive ? 1 : 0;
      const bFeatured = b.featuredListing?.isActive ? 1 : 0;
      if (bFeatured !== aFeatured) return bFeatured - aFeatured;
      return (b.rating || 0) - (a.rating || 0);
    });

    res.json({ count: allLawyers.length, lawyers: allLawyers });
  } catch (error: any) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc    Get single lawyer profile
// @route   GET /api/lawyers/:id
const getLawyerById = async (req: AuthRequest, res: Response) => {
  try {
    const requester = req.user;
    if (!requester) {
      return res.status(401).json({ message: 'Please log in to view lawyer profiles.', code: 'AUTH_REQUIRED' });
    }

    const lawyer = await LawyerProfile.findById(req.params.id)
      .populate('userId', 'firstName lastName email avatar phone')
      .populate('category', 'key label specializations');

    if (!lawyer) {
      return res.status(404).json({ message: 'Lawyer not found' });
    }

    const data = lawyer.toObject() as any;
    const categoryData = data.categoryData || {};
    res.json({
      ...data,
      otherNames: data.otherNames || categoryData.otherNames || '',
      barNumber: data.barNumber || categoryData.barNumber || '',
      stateOfCall: data.stateOfCall || categoryData.stateOfCall || '',
      yearOfCall: data.yearOfCall || categoryData.yearOfCall || 0,
      practiceAreas: data.practiceAreas?.length
        ? data.practiceAreas
        : categoryData.practiceAreas || (data.specialization ? [data.specialization] : []),
      consultationFee: data.consultationFee ?? categoryData.consultationFee ?? 0,
      category: data.category || { key: 'legal', label: 'Legal' },
      source: 'lawyer',
    });
  } catch (error: any) {
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update lawyer profile
// @route   PUT /api/lawyers/profile
const updateProfile = async (req: AuthRequest, res: Response) => {
  try {
    console.log('Update profile request:', { userId: req.user?._id, body: req.body });

    const { profileId } = req.body;
    let profile = await LawyerProfile.findOne({ userId: req.user?._id });
    if (profileId) {
      profile = await LawyerProfile.findOne({ _id: profileId, userId: req.user?._id });
    }
    if (!profile) {
      if (profileId) {
        return res.status(404).json({ message: 'Lawyer profile not found' });
      }
      profile = new LawyerProfile({ userId: req.user?._id });
    }

    const allowedFields = [
      'barNumber', 'stateOfCall', 'yearOfCall', 'practiceAreas', 'bio',
      'officeAddress', 'city', 'state', 'languages', 'yearsOfExperience',
      'consultationFee', 'isAvailable', 'availableDays', 'availableHours', 'availableFrom', 'availableTo', 'accountName', 'accountNumber', 'bankName', 'otherNames',
      'services', 'requireApproval', 'phone', 'specialization', 'categoryData', 'fractionalGC'
    ];

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        (profile as any)[field] = req.body[field];
      }
    });

    const updatedProfile = await profile.save();
    console.log('Profile updated successfully:', updatedProfile._id);
    res.json(updatedProfile);
  } catch (error) {
    console.error('Error updating profile:', error);
    res.status(500).json({ 
      message: 'Failed to update profile', 
      error: (error as Error).message 
    });
  }
};

// @desc    Upload verification documents
// @route   POST /api/lawyers/verify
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

// @desc    Get lawyers for dropdown (public)
// @route   GET /api/lawyers/list
const getLawyersList = async (_req: Request, res: Response) => {
  try {
    const legalCategory = await ProfessionalCategory.findOne({ key: 'legal', isActive: true }).lean();
    const query: any = { verificationStatus: 'verified' };
    if (legalCategory) {
      query.$or = [
        { category: legalCategory._id },
        { category: { $exists: false } },
      ];
    }
    const lawyers = await LawyerProfile.find(query)
      .populate('userId', 'firstName lastName')
      .select('practiceAreas specialization city state')
      .limit(100);

    res.json(lawyers);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Upload verification documents (multipart)
// @route   POST /api/lawyers/verify-upload
const uploadVerificationDocs = async (req: AuthRequest, res: Response) => {
  try {
    const files = req.files as unknown as Express.Multer.File[] | undefined;
    if (!files || files.length === 0) {
      return res.status(400).json({ message: 'No documents uploaded' });
    }

    const verificationDocs = files.map((file) => (file as any).path);

    const profile = await LawyerProfile.findOne({ userId: req.user?._id });
    if (!profile) {
      return res.status(404).json({ message: 'Profile not found' });
    }

    profile.verificationDocs = verificationDocs;
    profile.verificationStatus = 'pending';
    await profile.save();

    res.status(201).json({
      message: 'Verification documents uploaded',
      verificationStatus: profile.verificationStatus,
      verificationDocs: profile.verificationDocs,
    });
  } catch (error) {
    res.status(500).json({ message: 'Upload failed', error: (error as Error).message });
  }
};

// @desc    Accept onboarding agreement
// @route   POST /api/lawyers/onboarding/accept
const acceptOnboardingAgreement = async (req: AuthRequest, res: Response) => {
  try {
    const profile = await LawyerProfile.findOne({ userId: req.user?._id });
    if (!profile) {
      return res.status(404).json({ message: 'Profile not found' });
    }

    profile.onboardingAgreementAccepted = true;
    profile.onboardingAgreementAcceptedAt = new Date();
    await profile.save();

    res.json({ message: 'Onboarding agreement accepted', onboardingAgreementAccepted: true });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Submit professional declaration
// @route   POST /api/lawyers/declaration
const submitDeclaration = async (req: AuthRequest, res: Response) => {
  try {
    const { informationAccurate, qualifiedToPractise, noDisciplinaryAction } = req.body;

    if (!informationAccurate || !qualifiedToPractise || !noDisciplinaryAction) {
      return res.status(400).json({ message: 'All declaration statements must be confirmed' });
    }

    const profile = await LawyerProfile.findOne({ userId: req.user?._id });
    if (!profile) {
      return res.status(404).json({ message: 'Profile not found' });
    }

    profile.declaration = {
      informationAccurate: true,
      qualifiedToPractise: true,
      noDisciplinaryAction: true,
      declaredAt: new Date(),
    };
    await profile.save();

    res.json({ message: 'Declaration submitted successfully', declaration: profile.declaration });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Upload profile photo
// @route   POST /api/lawyers/upload-photo
const uploadPhoto = async (req: AuthRequest, res: Response) => {
  try {
    const file = req.file as any;
    if (!file) {
      return res.status(400).json({ message: "No photo uploaded" });
    }

    const photoUrl = file.path;

    const profile = await LawyerProfile.findOne({ userId: req.user?._id });
    if (!profile) {
      return res.status(404).json({ message: "Profile not found" });
    }

    profile.photo = photoUrl;
    await profile.save();

    res.json({ message: "Photo uploaded successfully", photo: photoUrl });
  } catch (error) {
    res.status(500).json({ message: "Upload failed", error: (error as Error).message });
  }
};

// @desc    Get lawyer availability for a given date
// @route   GET /api/lawyers/:id/availability?date=YYYY-MM-DD
const getAvailability = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { date } = req.query;

    if (!date || typeof date !== 'string') {
      return res.status(400).json({ message: 'Date query parameter (YYYY-MM-DD) is required' });
    }

    const lawyer = await LawyerProfile.findById(id);
    if (!lawyer) {
      return res.status(404).json({ message: 'Lawyer not found' });
    }

    const dateParts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
    if (!dateParts) {
      return res.status(400).json({ message: 'Date must use YYYY-MM-DD format' });
    }

    const year = Number(dateParts[1]);
    const month = Number(dateParts[2]);
    const day = Number(dateParts[3]);
    const requestedDate = new Date(Date.UTC(year, month - 1, day));
    if (
      requestedDate.getUTCFullYear() !== year ||
      requestedDate.getUTCMonth() !== month - 1 ||
      requestedDate.getUTCDate() !== day
    ) {
      return res.status(400).json({ message: 'Date is invalid' });
    }
    const dayOfWeek = requestedDate.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });

    if (lawyer.isAvailable === false) {
      return res.json({ available: false, slots: [], reason: 'Lawyer is not accepting consultations' });
    }

    // Check if lawyer is available on this day
    if (!lawyer.availableDays?.includes(dayOfWeek)) {
      return res.json({ available: false, slots: [], reason: 'Lawyer not available on this day' });
    }

    // Parse available hours
    const [legacyFrom, legacyTo] = lawyer.availableHours?.split('-').map((time) => time.trim()) || [];
    const availableFrom = lawyer.availableFrom || legacyFrom || '9:00 AM';
    const availableTo = lawyer.availableTo || legacyTo || '5:00 PM';

    // Generate time slots (30-min intervals)
    const slots = generateTimeSlots(availableFrom, availableTo, 30);

    // Get existing appointments for this lawyer on this date
    const startOfDay = requestedDate;
    const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000 - 1);

    const existingAppointments = await Appointment.find({
      lawyerId: id,
      date: { $gte: startOfDay, $lte: endOfDay },
      status: { $ne: 'cancelled' },
    });

    // Filter out booked slots
    const bookedSlots = existingAppointments.map(a => a.timeSlot);
    const availableSlots = slots.filter(slot => !bookedSlots.includes(slot));

    res.json({
      available: availableSlots.length > 0,
      date,
      dayOfWeek,
      slots: availableSlots,
      timezone: 'Africa/Lagos',
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

// Helper: generate time slots
function generateTimeSlots(from: string, to: string, intervalMinutes: number): string[] {
  const slots: string[] = [];
  const parseTime = (t: string): number => {
    const [time, period] = t.split(' ');
    let [hours, minutes] = time.split(':').map(Number);
    if (period?.toUpperCase() === 'PM' && hours !== 12) hours += 12;
    if (period?.toUpperCase() === 'AM' && hours === 12) hours = 0;
    return hours * 60 + (minutes || 0);
  };

  const startMin = parseTime(from);
  const endMin = parseTime(to);

  for (let m = startMin; m + intervalMinutes <= endMin; m += intervalMinutes) {
    const h = Math.floor(m / 60);
    const min = m % 60;
    const period = h >= 12 ? 'PM' : 'AM';
    const displayH = h === 0 ? 12 : h > 12 ? h - 12 : h;
    const displayM = min.toString().padStart(2, '0');
    slots.push(`${displayH}:${displayM} ${period}`);
  }

  return slots;
}

// @desc    Get lawyer wallet
// @route   GET /api/lawyers/wallet
const getWallet = async (req: AuthRequest, res: Response) => {
  try {
    const profile = await LawyerProfile.findOne({ userId: req.user?._id });
    if (!profile) {
      return res.status(404).json({ message: 'Lawyer profile not found' });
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
// @route   POST /api/lawyers/wallet/payout-request
class PayoutRequestError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number
  ) {
    super(message);
  }
}

const requestPayout = async (req: AuthRequest, res: Response) => {
  let session: mongoose.ClientSession | undefined;
  try {
    const amount = Number(req.body?.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ message: 'Valid payout amount is required' });
    }

    const profile = await LawyerProfile.findOne({ userId: req.user?._id });
    if (!profile) {
      return res.status(404).json({ message: 'Lawyer profile not found' });
    }

    if (!profile.accountNumber || !profile.bankName || !profile.accountName) {
      return res.status(400).json({ message: 'Please complete your payout details (bank info) before requesting a payout.' });
    }

    session = await mongoose.startSession();
    let response: {
      request: InstanceType<typeof PayoutRequest>;
      wallet: InstanceType<typeof Wallet>;
      payoutAmount: number;
      feesDeducted: number;
    } | undefined;

    await session.withTransaction(async () => {
      const wallet = await Wallet.findOneAndUpdate(
        { lawyerId: profile._id },
        {
          $setOnInsert: {
            lawyerId: profile._id,
            balance: 0,
            totalEarned: 0,
            pendingBalance: 0,
            platformFeesOwed: 0,
          },
        },
        { new: true, upsert: true, session }
      );

      const platformFeesOwed = wallet.platformFeesOwed || 0;
      const availableForPayout = wallet.balance - platformFeesOwed;
      if (availableForPayout <= 0) {
        throw new PayoutRequestError('Insufficient balance after platform fees', 400);
      }

      const payoutAmount = Math.min(amount, availableForPayout);
      const feesDeducted = Math.round(platformFeesOwed * payoutAmount / availableForPayout);
      const [request] = await PayoutRequest.create([{
        lawyerId: profile._id,
        walletId: wallet._id,
        amount: payoutAmount,
        bankName: profile.bankName,
        accountNumber: profile.accountNumber,
        accountName: profile.accountName,
        status: 'pending',
      }], { session });

      wallet.balance -= payoutAmount;
      wallet.pendingBalance += payoutAmount;
      wallet.platformFeesOwed -= feesDeducted;
      wallet.transactions.push({
        type: 'payout',
        amount: payoutAmount,
        description: `Payout requested (₦${feesDeducted.toLocaleString()} platform fees deducted)`,
        payoutRequestId: request._id,
      });
      if (feesDeducted > 0) {
        wallet.transactions.push({
          type: 'platform_fee',
          amount: -feesDeducted,
          description: 'Platform fee deducted from payout',
          payoutRequestId: request._id,
        });
      }
      await wallet.save({ session });

      response = { request, wallet, payoutAmount, feesDeducted };
    });

    if (!response) {
      throw new Error('Payout request transaction completed without a result');
    }

    res.status(201).json({
      message: 'Payout request submitted',
      request: response.request,
      wallet: response.wallet,
      breakdown: {
        requestedAmount: amount,
        payoutAmount: response.payoutAmount,
        platformFeesDeducted: response.feesDeducted,
        remainingPlatformFees: response.wallet.platformFeesOwed,
      },
    });
  } catch (error) {
    if (error instanceof PayoutRequestError) {
      return res.status(error.statusCode).json({ message: error.message });
    }
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  } finally {
    await session?.endSession();
  }
};

export { getLawyers, getLawyerById, updateProfile, submitVerification, getLawyersList, uploadVerificationDocs, acceptOnboardingAgreement, submitDeclaration, uploadPhoto, getAvailability, getWallet, requestPayout };
