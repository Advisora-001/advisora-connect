import { Request, Response } from 'express';
import mongoose, { FilterQuery } from 'mongoose';
import Subscription from '../models/Subscription';
import LawyerProfile, { ILawyerProfile } from '../models/LawyerProfile';
import Lead from '../models/Lead';
import Plan from '../models/Plan';
import FractionalProposal from '../models/FractionalProposal';
import Engagement from '../models/Engagement';
import PaymentRecord from '../models/PaymentRecord';
import User from '../models/User';
import Wallet from '../models/Wallet';
import Appointment from '../models/Appointment';
import { getPaystackService } from '../services/paystack';
import { createNotification } from './notificationController';
import { handleFractionalSubscriptionPayment } from './fractionalController';
import { createGoogleMeetEvent } from '../services/googleCalendar';
import { sendEmail } from '../services/email';
// import { createEngagementFromProposal } from './engagementController';

const LEAD_FEE_AMOUNT = Number(process.env.LEAD_FEE_AMOUNT) || 5000;
const FEATURED_LISTING_FEE = Number(process.env.FEATURED_LISTING_FEE) || 20000;

interface PaystackWebhookEvent {
  event: string;
  data: {
    reference: string;
    amount: number;
    currency: string;
    status: string;
    paid_at: string;
    channel: string;
    metadata: Record<string, unknown>;
    customer: {
      customer_code: string;
      email: string;
    };
    subscription?: {
      subscription_code: string;
      plan: {
        plan_code: string;
      };
      next_payment_date?: string;
    };
  };
}

// @desc    Paystack webhook handler
// @route   POST /api/webhooks/paystack
export const handlePaystackWebhook = async (req: Request, res: Response) => {
  try {
    // Verify webhook signature
    const paystack = getPaystackService();
    const signature = req.headers['x-paystack-signature'] as string;
    const payload = JSON.stringify(req.body);

    if (!signature || !paystack.verifyWebhookSignature(payload, signature)) {
      console.warn('Invalid Paystack webhook signature');
      return res.status(400).json({ message: 'Invalid signature' });
    }

    const event = req.body as PaystackWebhookEvent;
    console.log(`Paystack webhook: ${event.event}`, { reference: event.data.reference });

    // Handle different event types
    switch (event.event) {
      case 'charge.success':
        await handleChargeSuccess(event);
        break;

      case 'subscription.create':
        await handleSubscriptionCreate(event);
        break;

      case 'subscription.activate':
        await handleSubscriptionActivate(event);
        break;

      case 'subscription.charge.success':
        await handleSubscriptionChargeSuccess(event);
        break;

      case 'subscription.charge.failed':
        await handleSubscriptionChargeFailed(event);
        break;

      case 'subscription.cancel':
        await handleSubscriptionCancel(event);
        break;

      case 'subscription.expiring_cards':
        await handleExpiringCards(event);
        break;

      case 'subscription.expire':
        await handleSubscriptionExpire(event);
        break;

      case 'invoice.payment_failed':
        await handleInvoicePaymentFailed(event);
        break;

      case 'invoice.payment_success':
        await handleInvoicePaymentSuccess(event);
        break;

      default:
        console.log(`Unhandled Paystack event: ${event.event}`);
    }

    res.sendStatus(200);
  } catch (error: any) {
    console.error('Paystack webhook error:', error);
    res.status(500).json({ message: 'Webhook processing failed' });
  }
};

// Handle successful charge (one-time payments)
async function handleChargeSuccess(event: PaystackWebhookEvent) {
  const { reference, metadata, amount, currency, paid_at, channel } = event.data;
  const { type, userId, leadId, appointmentId, planKey, billingInterval } = metadata || {};

  console.log(`Charge success: ${type}`, { reference, amount: amount / 100 });

  // Consultation payment
  if (type === 'consultation' && appointmentId) {
    // Webhook is backup for verifyPayment - handle if not already processed
    const appointment = await Appointment.findById(appointmentId);
    if (appointment && appointment.paymentStatus !== 'paid') {
      appointment.paymentStatus = 'paid';
      appointment.paymentRef = reference;
      appointment.status = 'confirmed';
      await appointment.save();

      const PLATFORM_FEE_PERCENT = 5;
      const platformFeeAmount = Math.round(appointment.consultationFee * PLATFORM_FEE_PERCENT / 100);

      await PaymentRecord.create({
        userId: metadata?.userId || appointment.clientId.toString(),
        appointmentId: appointment._id,
        lawyerId: appointment.lawyerId,
        clientId: appointment.clientId,
        amount: appointment.totalAmount,
        platformFee: platformFeeAmount,
        lawyerAmount: appointment.consultationFee,
        paystackRef: reference,
        status: 'completed',
        type: 'consultation',
        metadata: { platformFeePercent: PLATFORM_FEE_PERCENT, platformFeeAmount },
      });

      // Update lead status to booked after successful payment
      if (appointment.leadId) {
        await Lead.findByIdAndUpdate(appointment.leadId, { status: 'booked', paymentStatus: 'paid', paymentRef: reference });
      }

      // Send payment confirmation email to lawyer
      try {
        const lawyer: any = await LawyerProfile.findById(appointment.lawyerId).populate('userId', 'firstName lastName email');
        const client: any = await User.findById(appointment.clientId).select('firstName lastName email');
        if ((lawyer as any)?.userId?.email) {
          await sendEmail({
            to: (lawyer as any).userId.email,
            subject: 'New Consultation Payment Received - Advisora Connect',
            html: `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
              <h2 style="color: #1B2A4A;">Payment Confirmed!</h2>
              <p>A consultation payment has been received:</p>
              <p><strong>Client:</strong> ${client?.firstName} ${client?.lastName}</p>
              <p><strong>Amount:</strong> ₦${(appointment.consultationFee || 0).toLocaleString()}</p>
              <p><strong>Reference:</strong> ${reference}</p>
              <p>The consultation has been confirmed. Please check your dashboard for details.</p>
            </div>`
          });
        }
      } catch (notifyErr) {
        console.error('Failed to send payment notification:', notifyErr);
      }

      // Send in-app notification to lawyer
      try {
        await createNotification(
          appointment.lawyerId.toString(),
          'payment_received',
          'Payment Received',
          `Payment of ₦${(appointment.consultationFee || 0).toLocaleString()} received for a consultation`,
          `/dashboard/lawyer`
        );
      } catch {}

      // Credit lawyer wallet (full consultation fee, platform fee tracked for payout deduction)
      try {
        const lawyerAmount = appointment.consultationFee || 0;
        const PLATFORM_FEE_PERCENT = 5;
        const platformFeeAmount = Math.round(lawyerAmount * PLATFORM_FEE_PERCENT / 100);

        if (lawyerAmount > 0) {
          let wallet = await Wallet.findOne({ lawyerId: appointment.lawyerId });
          if (!wallet) {
            wallet = new Wallet({ lawyerId: appointment.lawyerId, balance: 0, totalEarned: 0, pendingBalance: 0, platformFeesOwed: 0 });
          }
          wallet.balance += lawyerAmount;
          wallet.totalEarned += lawyerAmount;
          wallet.platformFeesOwed += platformFeeAmount;
          wallet.transactions.push({
            type: 'credit',
            amount: lawyerAmount,
            description: `Consultation payment - ${appointment.consultationType}`,
            appointmentId: appointment._id,
          });
          // Track platform fee as a separate transaction
          wallet.transactions.push({
            type: 'platform_fee',
            amount: platformFeeAmount,
            description: `Platform fee (${PLATFORM_FEE_PERCENT}%) for consultation - ${appointment.consultationType}`,
            appointmentId: appointment._id,
          });
          await wallet.save();
          console.log(`Wallet credited for lawyer ${appointment.lawyerId}: ₦${lawyerAmount}, Platform fee owed: ₦${platformFeeAmount}`);
        }
      } catch (walletErr) {
        console.error('Failed to credit lawyer wallet:', walletErr);
      }

      // Auto-generate Google Meet link after payment
      try {
        const lawyer: any = await LawyerProfile.findById(appointment.lawyerId).populate('userId', 'firstName lastName email');
        const client: any = await User.findById(appointment.clientId).select('firstName lastName email');
        const lawyerUser = (lawyer as any)?.userId;
        const summary = `Consultation: ${lawyerUser?.firstName || 'Lawyer'} & ${client?.firstName || 'Client'}`;
        const description = `Advisora Connect Consultation\nService: ${appointment.consultationType}\nDuration: ${appointment.duration} minutes`;
        const attendees = [lawyerUser?.email, client?.email].filter(Boolean) as string[];

        const meetLink = await createGoogleMeetEvent(
          summary,
          description,
          appointment.date,
          appointment.duration,
          attendees,
        );

        if (meetLink) {
          await Appointment.findByIdAndUpdate(appointment._id, {
            meetingLink: meetLink,
            completionSource: 'auto',
          });
          console.log(`Google Meet link auto-generated for appointment ${appointment._id}`);
        }
      } catch (meetErr) {
        console.error('Failed to auto-generate Meet link:', meetErr);
      }
    }
    return;
  }

  // Lead unlock payment
  if (type === 'lead_unlock' && leadId) {
    const lead = await Lead.findById(leadId);
    if (lead && lead.paymentStatus !== 'paid') {
      lead.paymentStatus = 'paid';
      lead.paymentRef = reference;
      lead.unlockedAt = new Date();
      lead.unlockedBy = new mongoose.Types.ObjectId(metadata.lawyerId as string);
      await lead.save();

      await PaymentRecord.create({
        userId: metadata.lawyerId,
        type: 'lead_fee',
        amount: LEAD_FEE_AMOUNT,
        platformFee: LEAD_FEE_AMOUNT,
        lawyerAmount: 0,
        paystackRef: reference,
        status: 'completed',
        metadata: { leadId },
      });

      // Notify lawyer
      try {
        if (lead.lawyerId) {
          await createNotification(
            lead.lawyerId.toString(),
            'lead_unlocked',
            'Lead Unlocked',
            `A lead has been unlocked and paid for`,
            `/dashboard/professional?section=enquiries`
          );
        }
      } catch {}

      // Notify client
      try {
        await createNotification(
          lead.clientId.toString(),
          'lead_unlocked',
          'Lawyer Unlocked Your Enquiry',
          'A lawyer has unlocked your enquiry and can now view your details',
          '/dashboard/client'
        );
      } catch {}
    }
    return;
  }

  // Featured listing payment
  if (type === 'featured' && metadata?.userId) {
    const startDate = new Date();
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + 30);

    const externalProfileId = metadata.lawyerProfileId || metadata.professionalId;
    const profileQuery: FilterQuery<ILawyerProfile> = { userId: metadata.userId };
    if (externalProfileId) {
      if (typeof externalProfileId !== 'string' || !mongoose.Types.ObjectId.isValid(externalProfileId)) {
        throw new Error('Featured listing payment includes an invalid lawyer profile ID.');
      }
      profileQuery.$or = [
        { _id: externalProfileId },
        { legacyProfessionalProfileIds: externalProfileId },
      ];
    }

    const featuredProfile = await LawyerProfile.findOneAndUpdate(
      profileQuery,
      {
        $set: {
          'featuredListing.isActive': true,
          'featuredListing.startDate': startDate,
          'featuredListing.endDate': endDate,
          'featuredListing.paystackReference': metadata.reference,
        },
      },
      { new: true }
    );
    if (!featuredProfile) {
      throw new Error('Lawyer profile for featured listing payment was not found.');
    }

    await PaymentRecord.create({
      userId: metadata.userId as string,
      type: 'featured_listing',
      amount: FEATURED_LISTING_FEE,
      platformFee: FEATURED_LISTING_FEE,
      lawyerAmount: 0,
      paystackRef: reference,
      status: 'completed',
      metadata: { lawyerProfileId: featuredProfile._id.toString(), startDate, endDate },
    });

    await createNotification(
      metadata.userId as string,
      'featured_activated',
      'Featured Listing Activated',
      'Your profile is now featured for 30 days',
      '/dashboard/professional'
    );
    return;
  }

  // Subscription payment (fallback - subscription.create should handle)
  if (type === 'subscription' && metadata?.userId) {
    console.log('Charge success for subscription (handled by subscription.create)');
    return;
  }

  // Fractional GC subscription payment
  if (type === 'fractional_subscription' && metadata?.proposalId) {
    await handleFractionalSubscriptionPayment(reference);

    // Also create payment record and credit lawyer wallet
    const proposal = await FractionalProposal.findById(metadata.proposalId);
    if (proposal) {
      const PLATFORM_FEE_PERCENT = 5;
      const platformFeeAmount = Math.round(proposal.monthlyRetainer * PLATFORM_FEE_PERCENT / 100);

      await PaymentRecord.create({
        userId: proposal.clientId.toString(),
        type: 'engagement',
        amount: proposal.monthlyRetainer,
        platformFee: platformFeeAmount,
        lawyerAmount: proposal.monthlyRetainer,
        paystackRef: reference,
        status: 'completed',
        metadata: { proposalId: metadata.proposalId, engagementType: 'fractional', platformFeePercent: PLATFORM_FEE_PERCENT, platformFeeAmount },
      });

      // Credit lawyer wallet for fractional engagement
      try {
        const lawyerAmount = proposal.monthlyRetainer;
        if (lawyerAmount > 0) {
          let wallet = await Wallet.findOne({ lawyerId: proposal.lawyerId });
          if (!wallet) {
            wallet = new Wallet({ lawyerId: proposal.lawyerId, balance: 0, totalEarned: 0, pendingBalance: 0, platformFeesOwed: 0 });
          }
          wallet.balance += lawyerAmount;
          wallet.totalEarned += lawyerAmount;
          wallet.platformFeesOwed += platformFeeAmount;
          wallet.transactions.push({
            type: 'credit',
            amount: lawyerAmount,
            description: `Fractional GC engagement - ${proposal._id}`,
            appointmentId: proposal._id,
          });
          wallet.transactions.push({
            type: 'platform_fee',
            amount: platformFeeAmount,
            description: `Platform fee (${PLATFORM_FEE_PERCENT}%) for fractional GC - ${proposal._id}`,
            appointmentId: proposal._id,
          });
          await wallet.save();
          console.log(`Wallet credited for lawyer ${proposal.lawyerId}: ₦${lawyerAmount}, Platform fee owed: ₦${platformFeeAmount}`);
        }
      } catch (walletErr) {
        console.error('Failed to credit lawyer wallet for fractional:', walletErr);
      }
    }
    return;
  }
}

// Subscription lifecycle events
async function handleSubscriptionCreate(event: PaystackWebhookEvent) {
  const { data } = event;
  const { reference, metadata, paid_at, amount, currency, customer, subscription: subscriptionData } = data;
  const userId = metadata?.userId;
  const planKey = metadata?.planKey;

  console.log('Subscription created', { reference, userId, planKey });

  if (typeof userId !== 'string' || typeof planKey !== 'string') {
    console.warn('Subscription.create missing metadata');
    return;
  }

  const plan = await Plan.findOne({ key: planKey });
  if (!plan) {
    console.warn('Subscription.create references an unknown plan', { planKey });
    return;
  }

  const startDate = new Date(paid_at);
  const endDate = subscriptionData?.next_payment_date
    ? new Date(subscriptionData.next_payment_date)
    : new Date(startDate.getTime() + 30 * 24 * 60 * 60 * 1000);

  // Create/update subscription record
  const subscription = await Subscription.findOneAndUpdate(
    { paystackRef: reference },
    {
      userId,
      plan: planKey,
      planId: plan._id,
      status: 'active',
      paystackRef: reference,
      paystackSubscriptionCode: subscriptionData?.subscription_code,
      paystackCustomerCode: customer.customer_code,
      startDate,
      endDate,
      amount: amount / 100,
      currency,
      billingInterval: plan.billingInterval,
      autoRenew: true,
      planSnapshot: {
        name: plan.name,
        key: planKey,
        entitlements: plan.entitlements,
        limits: plan.limits,
      },
    },
    { upsert: true, new: true }
  );

  // Create payment record for subscription
  await PaymentRecord.create({
    userId,
    type: 'subscription',
    amount: amount / 100,
    platformFee: 0, // Subscription is paid to platform, not a fee
    lawyerAmount: amount / 100,
    paystackRef: reference,
    status: 'completed',
    metadata: { planKey, subscriptionCode: subscriptionData?.subscription_code },
  });

  // Update professional profile
  await LawyerProfile.findOneAndUpdate(
    { userId },
    {
      $set: {
        'subscription.plan': subscription.plan,
        'subscription.status': 'active',
        'subscription.startDate': subscription.startDate,
        'subscription.endDate': subscription.endDate,
        'subscription.paystackSubscriptionCode': subscriptionData?.subscription_code,
      },
    },
  );

  // Notify user
  await createNotification(
    userId ?? '',
    'subscription_activated',
    'Subscription Activated',
    `Your subscription is now active`,
    '/dashboard/professional'
  );
}

async function handleSubscriptionActivate(event: PaystackWebhookEvent) {
  const { data } = event;
  const subscriptionCode = data.subscription?.subscription_code;

  await Subscription.findOneAndUpdate(
    { paystackSubscriptionCode: subscriptionCode },
    { status: 'active' }
  );

  // Update professional profile
  const subscription = await Subscription.findOne({ paystackSubscriptionCode: subscriptionCode });
  if (subscription) {
    await LawyerProfile.findOneAndUpdate(
      { userId: subscription.userId },
      { $set: { 'subscription.status': 'active' } }
    );
  }
}

async function handleSubscriptionChargeSuccess(event: PaystackWebhookEvent) {
  const { data } = event;
  const subscriptionCode = data.subscription?.subscription_code;
  const nextPaymentDate = data.subscription?.next_payment_date;

  if (!subscriptionCode || !nextPaymentDate) {
    console.warn('Subscription charge success missing subscription code or next payment date');
    return;
  }

  // Update subscription period
  await Subscription.findOneAndUpdate(
    { paystackSubscriptionCode: subscriptionCode },
    {
      status: 'active',
      startDate: new Date(data.paid_at),
      endDate: new Date(nextPaymentDate),
      $inc: { amount: (data.amount ?? 0) / 100 }, // Track total paid
    }
  );

  // Fetch subscription to get userId for payment record
  const sub = await Subscription.findOne({ paystackSubscriptionCode: subscriptionCode });

  // Create payment record for subscription renewal
  await PaymentRecord.create({
    userId: sub?.userId?.toString() || '',
    type: 'subscription',
    amount: (data.amount ?? 0) / 100,
    platformFee: 0,
    lawyerAmount: (data.amount ?? 0) / 100,
    paystackRef: data.reference,
    status: 'completed',
    metadata: { subscriptionCode, renewal: true },
  });

  // Update professional profile end date
  if (sub) {
    await LawyerProfile.findOneAndUpdate(
      { userId: sub.userId },
      { $set: { 'subscription.endDate': new Date(nextPaymentDate) } }
    );

    // Notify user
    await createNotification(
      sub.userId?.toString() || '',
      'subscription_renewed',
      'Subscription Renewed',
      'Your subscription has been renewed successfully',
      '/dashboard/professional'
    );
  }
}

async function handleSubscriptionChargeFailed(event: PaystackWebhookEvent) {
  const { data } = event;
  const subscriptionCode = data.subscription?.subscription_code;

  await Subscription.findOneAndUpdate(
    { paystackSubscriptionCode: subscriptionCode },
    { status: 'past_due' }
  );

  // Update professional profile
  const subscription = await Subscription.findOne({ paystackSubscriptionCode: subscriptionCode });
  if (subscription) {
    await LawyerProfile.findOneAndUpdate(
      { userId: subscription.userId },
      { $set: { 'subscription.status': 'past_due' } }
    );

    // Notify user
    await createNotification(
      subscription.userId?.toString() || '',
      'subscription_payment_failed',
      'Payment Failed',
      'Your subscription payment failed. Please update your payment method.',
      '/dashboard/professional'
    );
  }
}

async function handleSubscriptionCancel(event: PaystackWebhookEvent) {
  const { data } = event;
  const subscriptionCode = data.subscription?.subscription_code;

  await Subscription.findOneAndUpdate(
    { paystackSubscriptionCode: subscriptionCode },
    {
      status: 'cancelled',
      autoRenew: false,
      cancelAtPeriodEnd: true,
    }
  );

  const subscription = await Subscription.findOne({ paystackSubscriptionCode: subscriptionCode });
  if (subscription) {
    await LawyerProfile.findOneAndUpdate(
      { userId: subscription.userId },
      { $set: { 'subscription.status': 'cancelled' } }
    );
  }
}

async function handleSubscriptionExpire(event: PaystackWebhookEvent) {
  const { data } = event;
  const subscriptionCode = data.subscription?.subscription_code;

  await Subscription.findOneAndUpdate(
    { paystackSubscriptionCode: subscriptionCode },
    { status: 'expired' }
  );

  const subscription = await Subscription.findOne({ paystackSubscriptionCode: subscriptionCode });
  if (subscription) {
    await LawyerProfile.findOneAndUpdate(
      { userId: subscription.userId },
      { $set: { 'subscription.status': 'expired' } }
    );
  }
}

async function handleExpiringCards(event: PaystackWebhookEvent) {
  const { data } = event;
  const subscriptionCode = data.subscription?.subscription_code;

  const subscription = await Subscription.findOne({ paystackSubscriptionCode: subscriptionCode });
  if (subscription) {
    await createNotification(
      subscription.userId?.toString() || '',
      'card_expiring',
      'Card Expiring Soon',
      'Your payment card is expiring soon. Please update your payment method.',
      '/dashboard/professional'
    );
  }
}

async function handleInvoicePaymentFailed(event: PaystackWebhookEvent) {
  const { data } = event;
  const subscriptionCode = data.subscription?.subscription_code;

  await Subscription.findOneAndUpdate(
    { paystackSubscriptionCode: subscriptionCode },
    { status: 'past_due' }
  );
}

async function handleInvoicePaymentSuccess(event: PaystackWebhookEvent) {
  const { data } = event;
  const subscriptionCode = data.subscription?.subscription_code;

  await Subscription.findOneAndUpdate(
    { paystackSubscriptionCode: subscriptionCode },
    { status: 'active' }
  );
}