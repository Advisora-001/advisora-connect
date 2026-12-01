import mongoose, { Document, Schema } from 'mongoose';

// Notification types used across the platform
export type NotificationType =
  | 'lead_created'
  | 'lead_accepted'
  | 'lead_declined'
  | 'payment_received'
  | 'appointment_cancelled'
  | 'verification_update'
  | 'enquiry_response'
  | 'new_proposal'
  | 'proposal_accepted'
  | 'proposal_declined'
  | 'proposal_withdrawn'
  | 'job_closed'
  | 'subscription_created'
  | 'subscription_cancelled'
  | 'subscription_renewed'
  | 'payout_requested'
  | 'payout_processed'
  | 'payout_rejected'
  | 'engagement_created'
  | 'engagement_updated'
  | 'engagement_completed'
  | 'engagement_renewed'
  | 'engagement_expiring'
  | 'engagement_status_changed'
  | 'engagement_renewal_confirmed'
  | 'engagement_renewal_declined'
  | 'engagement_expired'
  | 'appointment_expired'
  | 'fractional_requested'
  | 'fractional_request'
  | 'fractional_proposal_received'
  | 'fractional_proposal'
  | 'fractional_proposal_accepted'
  | 'fractional_proposal_rejected'
  | 'fractional_accepted'
  | 'fractional_rejected'
  | 'fractional_activated'
  | 'fractional_engagement_created'
  | 'fractional_proposal_expired'
  | 'probono_application_submitted'
  | 'probono_application_approved'
  | 'probono_application_rejected'
  | 'probono_volunteer_registered'
  | 'probono_status_update'
  | 'pro_bono_application'
  | 'pro_bono_status_update'
  | 'volunteer_registration'
  | 'volunteer_status_update'
  | 'review_received'
  | 'system_announcement'
  | 'lead_unlocked'
  | 'subscription_activated'
  | 'subscription_payment_failed'
  | 'featured_activated'
  | 'card_expiring';

export interface INotification extends Document {
  userId: mongoose.Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  actionUrl?: string;
  read: boolean;
  readAt?: Date;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    type: {
      type: String,
      required: true,
      enum: [
        'lead_created',
        'lead_accepted',
        'lead_declined',
        'payment_received',
        'appointment_cancelled',
        'verification_update',
        'enquiry_response',
        'new_proposal',
        'proposal_accepted',
        'proposal_declined',
        'proposal_withdrawn',
        'job_closed',
        'subscription_created',
        'subscription_cancelled',
        'subscription_renewed',
        'payout_requested',
        'payout_processed',
        'payout_rejected',
        'engagement_created',
        'engagement_updated',
        'engagement_completed',
        'engagement_renewed',
        'engagement_expiring',
        'engagement_status_changed',
        'engagement_renewal_confirmed',
        'engagement_renewal_declined',
        'engagement_expired',
        'appointment_expired',
        'fractional_requested',
        'fractional_request',
        'fractional_proposal_received',
        'fractional_proposal',
        'fractional_proposal_accepted',
        'fractional_proposal_rejected',
        'fractional_accepted',
        'fractional_rejected',
        'fractional_activated',
        'fractional_engagement_created',
        'fractional_proposal_expired',
        'probono_application_submitted',
        'probono_application_approved',
        'probono_application_rejected',
        'probono_volunteer_registered',
        'probono_status_update',
        'pro_bono_application',
        'pro_bono_status_update',
        'volunteer_registration',
        'volunteer_status_update',
        'review_received',
        'system_announcement',
        'lead_unlocked',
        'subscription_activated',
        'subscription_payment_failed',
        'featured_activated',
        'card_expiring',
      ]
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    actionUrl: { type: String, default: '' },
    read: { type: Boolean, default: false },
    readAt: { type: Date },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

// Compound indexes for common queries
notificationSchema.index({ userId: 1, read: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, createdAt: -1 });

export default mongoose.model<INotification>('Notification', notificationSchema);
