import mongoose, { Document, Schema } from 'mongoose';

export type PaymentType = 'consultation' | 'lead_fee' | 'featured_listing' | 'subscription' | 'engagement' | 'payout';

export interface IPaymentRecord extends Document {
  userId: mongoose.Types.ObjectId;
  appointmentId?: mongoose.Types.ObjectId;
  lawyerId?: mongoose.Types.ObjectId;
  clientId?: mongoose.Types.ObjectId;
  amount: number;
  platformFee: number;
  lawyerAmount: number;
  paystackRef: string;
  status: 'pending' | 'completed' | 'failed' | 'refunded';
  type: PaymentType;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const paymentRecordSchema = new Schema<IPaymentRecord>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    appointmentId: { type: Schema.Types.ObjectId, ref: 'Appointment', index: true },
    lawyerId: { type: Schema.Types.ObjectId, ref: 'LawyerProfile', index: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    amount: { type: Number, required: true },
    platformFee: { type: Number, required: true },
    lawyerAmount: { type: Number, required: true },
    paystackRef: { type: String, required: true, index: true, unique: true },
    status: {
      type: String,
      enum: ['pending', 'completed', 'failed', 'refunded'],
      default: 'pending',
    },
    type: {
      type: String,
      enum: ['consultation', 'lead_fee', 'featured_listing', 'subscription', 'engagement', 'payout'],
      required: true,
    },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

paymentRecordSchema.index({ userId: 1, status: 1 });
paymentRecordSchema.index({ lawyerId: 1, status: 1 });

export default mongoose.model<IPaymentRecord>('PaymentRecord', paymentRecordSchema);