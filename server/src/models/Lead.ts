import mongoose, { Document, Schema } from 'mongoose';

export interface ILead extends Document {
  lawyerId: mongoose.Types.ObjectId;
  clientId: mongoose.Types.ObjectId;
  status: 'pending' | 'accepted' | 'declined' | 'booked' | 'closed' | 'expired' | 'proposal_sent' | 'active';
  enquiryMessage: string;
  leadFee: number;
  platformFee: number;
  paymentRef?: string;
  paymentStatus: 'unpaid' | 'paid' | 'failed' | 'pending' | 'free';
  // Lead type
  leadType: 'consultation' | 'fractional';
  // Pay-per-lead fields
  paystackReference?: string;
  unlockedAt?: Date;
  unlockedBy?: mongoose.Types.ObjectId;
  clientName: string;
  clientEmail: string;
  clientPhone?: string;
  createdAt: Date;
  respondedAt?: Date;
  expiresAt: Date;
  contactedAt?: Date;
  bookingContext?: {
    service: {
      name: string;
      duration: number;
      price: number;
      type: string;
    };
    date: string;
    timeSlot: string;
    duration: number;
    consultationType: string;
  };
  // Fractional GC details
  fractionalDetails?: {
    companyName: string;
    companyStage?: string;
    industry?: string;
    legalNeeds: string;
    budgetRange?: string;
    preferredStartDate?: Date;
  };
}

const leadSchema = new Schema<ILead>(
  {
    lawyerId: { type: Schema.Types.ObjectId, ref: 'LawyerProfile', required: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'declined', 'booked', 'closed', 'expired', 'proposal_sent', 'active'],
      default: 'pending',
    },
    enquiryMessage: {
      type: String,
      required: true,
      maxlength: [500, 'Enquiry message cannot exceed 500 characters'],
    },
    leadFee: { type: Number, required: true, default: 0 },
    platformFee: { type: Number, required: true, default: 0 },
    paymentRef: { type: String },
    paymentStatus: {
      type: String,
      enum: ['unpaid', 'paid', 'failed', 'pending', 'free'],
      default: 'unpaid',
    },
    // Lead type
    leadType: {
      type: String,
      enum: ['consultation', 'fractional'],
      default: 'consultation',
      index: true,
    },
    // Pay-per-lead fields
    paystackReference: { type: String },
    unlockedAt: { type: Date },
    unlockedBy: { type: Schema.Types.ObjectId, ref: 'LawyerProfile' },
    clientName: { type: String, required: true },
    clientEmail: { type: String, required: true },
    clientPhone: { type: String },
    respondedAt: { type: Date },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 48 * 60 * 60 * 1000), // 48 hours
    },
    contactedAt: { type: Date },
    bookingContext: {
      service: {
        name: { type: String },
        duration: { type: Number },
        price: { type: Number },
        type: { type: String },
      },
      date: { type: String },
      timeSlot: { type: String },
      duration: { type: Number },
      consultationType: { type: String },
    },
    // Fractional GC details
    fractionalDetails: {
      companyName: { type: String },
      companyStage: { type: String },
      industry: { type: String },
      legalNeeds: { type: String },
      budgetRange: { type: String },
      preferredStartDate: { type: Date },
    },
  },
  { timestamps: true }
);

export default mongoose.model<ILead>('Lead', leadSchema);