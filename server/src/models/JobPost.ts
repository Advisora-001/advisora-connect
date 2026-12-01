import mongoose, { Document, Schema } from 'mongoose';

export interface IJobPost extends Document {
  title: string;
  practiceArea: 'Corporate' | 'Family' | 'Property/Real Estate' | 'Employment' | 'Litigation' | 'IP';
  location: string;
  description: string;
  feeStructure: 'Flat Fee' | 'Hourly' | 'Retainer';
  budgetRange: string;
  timelineUrgency: 'ASAP' | 'Within 1 Week' | '1-2 Weeks' | '1 Month' | '2+ Months';
  clientCategory?: 'Individual' | 'Small Business' | 'Enterprise';
  clientId: mongoose.Types.ObjectId;
  status: 'Active' | 'Proposals Received' | 'Hired' | 'Closed';
  hiredProposalId?: mongoose.Types.ObjectId;
  hiredLawyerId?: mongoose.Types.ObjectId;
  proposalsCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const jobPostSchema = new Schema<IJobPost>(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 100,
    },
    practiceArea: {
      type: String,
      required: true,
      enum: ['Corporate', 'Family', 'Property/Real Estate', 'Employment', 'Litigation', 'IP'],
    },
    location: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    description: {
      type: String,
      required: true,
      minlength: 10,
      maxlength: 2000,
    },
    feeStructure: {
      type: String,
      required: true,
      enum: ['Flat Fee', 'Hourly', 'Retainer'],
    },
    budgetRange: {
      type: String,
      required: true,
      trim: true,
    },
    timelineUrgency: {
      type: String,
      required: true,
      enum: ['ASAP', 'Within 1 Week', '1-2 Weeks', '1 Month', '2+ Months'],
    },
    clientCategory: {
      type: String,
      enum: ['Individual', 'Small Business', 'Enterprise'],
    },
    clientId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['Active', 'Proposals Received', 'Hired', 'Closed'],
      default: 'Active',
      index: true,
    },
    hiredProposalId: {
      type: Schema.Types.ObjectId,
      ref: 'Proposal',
    },
    hiredLawyerId: {
      type: Schema.Types.ObjectId,
      ref: 'ProfessionalProfile',
    },
    proposalsCount: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

jobPostSchema.index({ clientId: 1, status: 1 });
jobPostSchema.index({ practiceArea: 1, location: 1, status: 1 });

export default mongoose.model<IJobPost>('JobPost', jobPostSchema);