import mongoose, { Document, Schema } from 'mongoose';

export interface IProposal extends Document {
  jobPostId: mongoose.Types.ObjectId;
  lawyerId: mongoose.Types.ObjectId;
  proposedFee: number;
  proposedStructure: 'Flat Fee' | 'Hourly' | 'Retainer';
  turnaroundTime: 'ASAP' | '3-5 Days' | '1 Week' | '2 Weeks' | '1 Month';
  coverNote: string;
  status: 'pending' | 'under-review' | 'accepted' | 'declined' | 'withdrawn';
  leadFee: number;
  leadFeeStatus: 'unpaid' | 'paid' | 'failed' | 'free';
  paystackReference?: string;
  unlockedAt?: Date;
  clientResponse?: string;
  createdAt: Date;
  updatedAt: Date;
}

const proposalSchema = new Schema<IProposal>(
  {
    jobPostId: {
      type: Schema.Types.ObjectId,
      ref: 'JobPost',
      required: true,
      index: true,
    },
    lawyerId: {
      type: Schema.Types.ObjectId,
      ref: 'LawyerProfile',
      required: true,
      index: true,
    },
    proposedFee: {
      type: Number,
      required: true,
      min: 5000,
    },
    proposedStructure: {
      type: String,
      required: true,
      enum: ['Flat Fee', 'Hourly', 'Retainer'],
    },
    turnaroundTime: {
      type: String,
      required: true,
      enum: ['ASAP', '3-5 Days', '1 Week', '2 Weeks', '1 Month'],
    },
    coverNote: {
      type: String,
      required: true,
      minlength: 50,
      maxlength: 500,
    },
    status: {
      type: String,
      enum: ['pending', 'under-review', 'accepted', 'declined', 'withdrawn'],
      default: 'pending',
      index: true,
    },
    leadFee: {
      type: Number,
      default: 0,
    },
    leadFeeStatus: {
      type: String,
      enum: ['unpaid', 'paid', 'failed', 'free'],
      default: 'free',
    },
    paystackReference: {
      type: String,
    },
    unlockedAt: {
      type: Date,
    },
    clientResponse: {
      type: String,
    },
  },
  { timestamps: true }
);

proposalSchema.index({ jobPostId: 1, lawyerId: 1 }, { unique: true });

export default mongoose.model<IProposal>('Proposal', proposalSchema);