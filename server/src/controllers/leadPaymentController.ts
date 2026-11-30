import { Request, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import Lead from '../models/Lead';
import ProfessionalProfile from '../models/ProfessionalProfile';
import PaymentRecord from '../models/PaymentRecord';
import Wallet from '../models/Wallet';
import { getPaystackService } from '../services/paystack';
import { createNotification } from './notificationController';

const LEAD_FEE_AMOUNT = Number(process.env.LEAD_FEE_AMOUNT) || 5000; // ₦5,000 fixed fee

// @desc    Initialize pay-per-lead payment
// @route   POST /api/leads/:id/unlock-payment
export const initializeLeadUnlockPayment = async (req: AuthRequest, res: Response) => {
  try {
    const leadId = req.params.id;
    const userId = req.user?._id;

    if (!userId) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    const lead = await Lead.findById(leadId);
    if (!lead) {
      return res.status(404).json({ message: 'Lead not found' });
    }

    // Check if user is the lawyer for this lead
    const profile = await ProfessionalProfile.findOne({ userId });
    if (!profile || profile._id.toString() !== lead.lawyerId.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    // Check if already unlocked/paid
    if (lead.paymentStatus === 'paid' && lead.unlockedAt) {
      return res.status(400).json({ message: 'Lead already unlocked' });
    }

    // Check if lead is still pending
    if (lead.status !== 'pending') {
      return res.status(400).json({ message: 'Lead is no longer available for unlock' });
    }

    // Check if lead has expired
    if (lead.expiresAt && new Date(lead.expiresAt) < new Date()) {
      return res.status(400).json({ message: 'Lead has expired' });
    }

    // Set lead fee if not set
    if (!lead.leadFee || lead.leadFee === 0) {
      lead.leadFee = LEAD_FEE_AMOUNT;
      await lead.save();
    }

    // Initialize Paystack payment
    const paystack = getPaystackService();
    const reference = `lead_${leadId}_${Date.now()}`;

    const initResponse = await paystack.initializeTransaction({
      email: req.user!.email!,
      amount: LEAD_FEE_AMOUNT * 100, // Convert to kobo
      currency: 'NGN',
      reference,
      callback_url: `${process.env.FRONTEND_URL}/dashboard/professional?leadUnlocked=${leadId}`,
      metadata: {
        type: 'lead_unlock',
        leadId: leadId.toString(),
        lawyerId: profile._id.toString(),
        userId: userId.toString(),
      },
    });

    // Update lead with payment reference
    lead.paystackReference = reference;
    await lead.save();

    res.json({
      authorizationUrl: initResponse.data.authorization_url,
      accessCode: initResponse.data.access_code,
      reference,
      amount: LEAD_FEE_AMOUNT,
    });
  } catch (error: any) {
    console.error('Lead unlock payment initialization error:', error);
    res.status(500).json({
      message: 'Failed to initialize payment',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Verify lead unlock payment
// @route   POST /api/leads/:id/verify-unlock
export const verifyLeadUnlockPayment = async (req: AuthRequest, res: Response) => {
  try {
    const leadId = req.params.id;
    const { reference } = req.body;

    if (!reference) {
      return res.status(400).json({ message: 'Reference is required' });
    }

    const lead = await Lead.findById(leadId);
    if (!lead) {
      return res.status(404).json({ message: 'Lead not found' });
    }

    // Verify with Paystack
    const paystack = getPaystackService();
    const verification = await paystack.verifyTransaction(reference);

    if (!verification.status || verification.data.status !== 'success') {
      // Update lead payment status
      lead.paymentStatus = 'failed';
      await lead.save();
      return res.status(400).json({ message: 'Payment verification failed' });
    }

    // Update lead as unlocked
    lead.paymentStatus = 'paid';
    lead.paymentRef = reference;
    lead.unlockedAt = new Date();
    lead.unlockedBy = req.user?._id;
    await lead.save();

    // Create payment record
    await PaymentRecord.create({
      userId: lead.lawyerId,
      type: 'lead_fee',
      amount: LEAD_FEE_AMOUNT,
      platformFee: LEAD_FEE_AMOUNT, // Platform keeps the full fee
      lawyerAmount: 0,
      paystackRef: reference,
      status: 'completed',
      metadata: {
        leadId: leadId.toString(),
      },
    });

    // Notify the client that lawyer has unlocked (optional)
    try {
      await createNotification(
        lead.clientId.toString(),
        'lead_unlocked',
        'Lawyer Unlocked Your Enquiry',
        'A lawyer has unlocked your enquiry and can now view your details',
        '/dashboard/client'
      );
    } catch {}

    // Send email to lawyer with client details
    try {
      const profile = await ProfessionalProfile.findById(lead.lawyerId).populate('userId', 'firstName lastName email');
      const lawyerUser = (profile as any)?.userId;
      if (lawyerUser?.email) {
        const { sendEmail } = await import('../services/email');
        await sendEmail({
          to: lawyerUser.email,
          subject: 'Lead Unlocked - Client Details Available',
          html: `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <h2 style="color: #1B2A4A;">Lead Unlocked Successfully!</h2>
            <p>You have paid ₦${LEAD_FEE_AMOUNT.toLocaleString()} to unlock this lead.</p>
            <h3 style="color: #1B2A4A;">Client Details:</h3>
            <p><strong>Name:</strong> ${lead.clientName}</p>
            <p><strong>Email:</strong> ${lead.clientEmail}</p>
            <p><strong>Phone:</strong> ${lead.clientPhone || 'Not provided'}</p>
            <p><strong>Message:</strong> ${lead.enquiryMessage}</p>
            <p>You can now contact the client directly or respond via the platform.</p>
            <p><a href="${process.env.FRONTEND_URL}/dashboard/professional" style="color: #00A6A6;">View in Dashboard</a></p>
          </div>`
        });
      }
    } catch (emailErr) {
      console.error('Failed to send unlock email:', emailErr);
    }

    res.json({
      success: true,
      message: 'Lead unlocked successfully',
      clientDetails: {
        name: lead.clientName,
        email: lead.clientEmail,
        phone: lead.clientPhone,
        message: lead.enquiryMessage,
      },
    });
  } catch (error: any) {
    console.error('Lead unlock verification error:', error);
    res.status(500).json({
      message: 'Verification failed',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Get lead with payment status (for lawyer dashboard)
// @route   GET /api/leads/:id/status
export const getLeadPaymentStatus = async (req: AuthRequest, res: Response) => {
  try {
    const leadId = req.params.id;
    const userId = req.user?._id;

    if (!userId) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    const lead = await Lead.findById(leadId);
    if (!lead) {
      return res.status(404).json({ message: 'Lead not found' });
    }

    // Check authorization
    const profile = await ProfessionalProfile.findOne({ userId });
    if (!profile || profile._id.toString() !== lead.lawyerId.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    // Return masked client details if not unlocked
    const isUnlocked = lead.paymentStatus === 'paid' && lead.unlockedAt;

    res.json({
      leadId: lead._id,
      status: lead.status,
      paymentStatus: lead.paymentStatus,
      leadFee: lead.leadFee || LEAD_FEE_AMOUNT,
      isUnlocked,
      clientDetails: isUnlocked ? {
        name: lead.clientName,
        email: lead.clientEmail,
        phone: lead.clientPhone,
        message: lead.enquiryMessage,
        unlockedAt: lead.unlockedAt,
      } : {
        name: 'Hidden - Unlock to view',
        email: 'Hidden - Unlock to view',
        phone: 'Hidden - Unlock to view',
        message: lead.enquiryMessage, // Show message as preview
      },
    });
  } catch (error: any) {
    console.error('Get lead payment status error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Webhook for lead unlock payments
// @route   POST /api/payments/lead-webhook
export const handleLeadWebhook = async (req: Request, res: Response) => {
  try {
    const event = req.body;

    if (event.event === 'charge.success') {
      const { reference, metadata } = event.data;
      const { type, leadId, lawyerId, userId } = metadata || {};

      if (type === 'lead_unlock' && leadId) {
        const lead = await Lead.findById(leadId);
        if (lead && lead.paymentStatus !== 'paid') {
          lead.paymentStatus = 'paid';
          lead.paymentRef = reference;
          lead.unlockedAt = new Date();
          lead.unlockedBy = lawyerId;
          await lead.save();

          await PaymentRecord.create({
            userId: lawyerId,
            type: 'lead_fee',
            amount: LEAD_FEE_AMOUNT,
            platformFee: LEAD_FEE_AMOUNT,
            lawyerAmount: 0,
            paystackRef: reference,
            status: 'completed',
            metadata: { leadId },
          });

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
      }
    }

    res.sendStatus(200);
  } catch (error) {
    console.error('Lead webhook error:', error);
    res.sendStatus(500);
  }
};

export { LEAD_FEE_AMOUNT };