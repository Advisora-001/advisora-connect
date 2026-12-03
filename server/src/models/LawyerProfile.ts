import mongoose, { Document, Schema } from 'mongoose';

export interface ILawyerProfile extends Document {
  userId: mongoose.Types.ObjectId;
  category?: mongoose.Types.ObjectId;
  specialization?: string;
  categoryData?: Record<string, any>;
  legacyProfessionalProfileIds?: mongoose.Types.ObjectId[];
  otherNames?: string;
  photo?: string;
  barNumber?: string;
  stateOfCall?: string;
  yearOfCall?: number;
  practiceAreas?: string[];
  bio?: string;
  officeAddress?: string;
  city?: string;
  state?: string;
  languages?: string[];
  yearsOfExperience?: number;
  verificationStatus?: 'pending' | 'verified' | 'rejected';
  verificationBadge?: boolean;
  verificationDocs?: string[];
  subscription?: {
    plan?: 'basic' | 'professional' | 'premium';
    status?: 'active' | 'expired' | 'cancelled';
    startDate?: Date;
    endDate?: Date;
  };
  featuredListing?: {
    isActive?: boolean;
    startDate?: Date;
    endDate?: Date;
  };
  rating?: number;
  reviewCount?: number;
  consultationFee?: number;
  isAvailable?: boolean;
  availableDays?: string[];
  availableHours?: string;
  availableFrom?: string;
  availableTo?: string;
  onboardingAgreementAccepted?: boolean;
  onboardingAgreementAcceptedAt?: Date;
  accountName?: string;
  accountNumber?: string;
  bankName?: string;
  phone?: string;
  services?: {
    name: string;
    duration: number;
    price: number;
    type: 'video' | 'audio' | 'in-person';
  }[];
  fractionalGC?: {
    isAvailable: boolean;
    monthlyRetainerMin: number;
    monthlyRetainerMax: number;
    hoursPerMonth: number;
    industries: string[];
    companyStages: string[];
    engagementTypes: string[];
    scopeOfWork: string[];
    minimumEngagementMonths: number;
    autoRenew: boolean;
  };
  requireApproval?: boolean;
  declaration?: {
    informationAccurate: boolean;
    qualifiedToPractise: boolean;
    noDisciplinaryAction: boolean;
    declaredAt: Date;
  };
  firm?: mongoose.Types.ObjectId;
  firmRole?: 'owner' | 'admin' | 'member';
  firmStatus?: 'invited' | 'active' | 'removed';
}

const lawyerProfileSchema = new Schema<ILawyerProfile>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    category: { type: Schema.Types.ObjectId, ref: 'ProfessionalCategory', index: true },
    specialization: { type: String, default: '' },
    categoryData: { type: Schema.Types.Mixed, default: {} },
    legacyProfessionalProfileIds: {
      type: [{ type: Schema.Types.ObjectId }],
      select: false,
    },
    photo: { type: String, default: '' },
    otherNames: { type: String, default: '' },
    barNumber: { type: String, default: '' },
    stateOfCall: { type: String, default: '' },
    yearOfCall: { type: Number, default: 0 },
    practiceAreas: [{ type: String, default: [] }],
    bio: { type: String, default: '' },
    officeAddress: { type: String, default: '' },
    city: { type: String, default: '' },
    state: { type: String, default: '' },
    languages: [{ type: String, default: [] }],
    yearsOfExperience: { type: Number, default: 0 },
    verificationStatus: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      default: 'pending',
    },
    verificationBadge: { type: Boolean, default: false },
    verificationDocs: [{ type: String }],
    subscription: {
      plan: {
        type: String,
        enum: ['basic', 'professional', 'premium'],
        default: 'basic',
      },
      status: {
        type: String,
        enum: ['active', 'expired', 'cancelled'],
        default: 'expired',
      },
      startDate: Date,
      endDate: Date,
    },
    featuredListing: {
      isActive: { type: Boolean, default: false },
      startDate: Date,
      endDate: Date,
    },
    rating: { type: Number, default: 0 },
    reviewCount: { type: Number, default: 0 },
    consultationFee: { type: Number, default: 0 },
    isAvailable: { type: Boolean, default: true },
    availableDays: [{ type: String }],
    availableHours: { type: String, default: '9:00 AM - 5:00 PM' },
    availableFrom: { type: String, default: '9:00 AM' },
    availableTo: { type: String, default: '5:00 PM' },
    onboardingAgreementAccepted: { type: Boolean, default: false },
    onboardingAgreementAcceptedAt: { type: Date },
    accountName: { type: String, default: "" },
    accountNumber: { type: String, default: "" },
    bankName: { type: String, default: "" },
    phone: { type: String, default: "" },
    services: [{
      name: { type: String },
      duration: { type: Number },
      price: { type: Number },
      type: { type: String, enum: ['video', 'audio', 'in-person'], default: 'video' },
    }],
    fractionalGC: {
      isAvailable: { type: Boolean, default: false },
      monthlyRetainerMin: { type: Number, default: 0 },
      monthlyRetainerMax: { type: Number, default: 0 },
      hoursPerMonth: { type: Number, default: 0 },
      industries: { type: [{ type: String }], default: [] },
      companyStages: { type: [{ type: String }], default: [] },
      engagementTypes: { type: [{ type: String }], default: [] },
      scopeOfWork: { type: [{ type: String }], default: [] },
      minimumEngagementMonths: { type: Number, default: 3 },
      autoRenew: { type: Boolean, default: true },
    },
    requireApproval: { type: Boolean, default: true },
    declaration: {
      informationAccurate: { type: Boolean, default: false },
      qualifiedToPractise: { type: Boolean, default: false },
      noDisciplinaryAction: { type: Boolean, default: false },
      declaredAt: { type: Date },
    },
    firm: { type: Schema.Types.ObjectId, ref: 'Firm', index: true },
    firmRole: { type: String, enum: ['owner', 'admin', 'member'] },
    firmStatus: { type: String, enum: ['invited', 'active', 'removed'] },
  },
  { timestamps: true }
);

lawyerProfileSchema.index({ userId: 1, category: 1 }, { unique: true });

export default mongoose.model<ILawyerProfile>('LawyerProfile', lawyerProfileSchema);