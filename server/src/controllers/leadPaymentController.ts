import { Request, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import Lead from '../models/Lead';
import LawyerProfile from '../models/LawyerProfile';
import PaymentRecord from '../models/PaymentRecord';
import { getPaystackService } from '../services/paystack';
import { createNotification } from './notificationController';

// @desc    Disable enquiry unlock payments
// @route   POST /api/leads/:id/unlock-payment
export const initializeLeadUnlockPayment = async (_req: AuthRequest, res: Response) => {
  return res.status(410).json({ message: 'Enquiry unlock payments are disabled. Enquiries are free.' });
};

// @desc    Verify lead unlock payment
// @route   POST /api/leads/:id/verify-unlock
export const verifyLeadUnlockPayment = async (req: AuthRequest, res: Response) => {
  try {
    const leadId = req.params.id;
    const { reference } = req.body;

    if (typeof reference !== 'string' || !reference.trim()) {
      return res.status(400).json({ message: 'Reference is required' });
    }

    const lead = await Lead.findById(leadId);
    if (!lead) {
      return res.status(404).json({ message: 'Lead not found' });
    }

    const profile = await LawyerProfile.findOne({ userId: req.user?._id });
    if (!profile || profile._id.toString() !== lead.lawyerId.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (lead.paymentStatus === 'paid' && lead.unlockedAt && lead.paymentRef === reference) {
      return res.json({
        success: true,
        message: 'Lead already unlocked',
        clientDetails: {
          name: lead.clientName,
          email: lead.clientEmail,
          phone: lead.clientPhone,
          message: lead.enquiryMessage,
        },
      });
    }

    if (lead.status !== 'pending' || lead.paystackReference !== reference) {
      return res.status(409).json({ message: 'Payment reference is not active for this enquiry' });
    }

    const paystack = getPaystackService();
    const verification = await paystack.verifyTransaction(reference);

    if (
      !verification.status ||
      verification.data.status !== 'success' ||
      verification.data.reference !== reference ||
      verification.data.currency !== 'NGN' ||
      verification.data.amount !== Math.round(lead.leadFee * 100) ||
      verification.data.metadata?.type !== 'lead_unlock' ||
      String(verification.data.metadata?.leadId) !== lead._id.toString() ||
      String(verification.data.metadata?.lawyerId) !== profile._id.toString() ||
      String(verification.data.metadata?.userId) !== req.user?._id.toString()
    ) {
      await Lead.updateOne(
        { _id: lead._id, paystackReference: reference, paymentStatus: 'pending' },
        { $set: { paymentStatus: 'failed' } }
      );
      return res.status(400).json({ message: 'Payment verification failed' });
    }

    let paymentRecord = await PaymentRecord.findOne({ paystackRef: reference });
    if (
      paymentRecord &&
      (paymentRecord.type !== 'lead_fee' || String(paymentRecord.metadata?.leadId) !== lead._id.toString())
    ) {
      return res.status(409).json({ message: 'Payment reference is already used by another transaction' });
    }

    if (!paymentRecord) {
      try {
        paymentRecord = await PaymentRecord.create({
          userId: req.user!._id,
          lawyerId: profile._id,
          clientId: lead.clientId,
          type: 'lead_fee',
          amount: lead.leadFee,
          platformFee: lead.leadFee,
          lawyerAmount: 0,
          paystackRef: reference,
          status: 'completed',
          metadata: { leadId: lead._id.toString() },
        });
      } catch (error) {
        if ((error as { code?: number }).code !== 11000) throw error;
        paymentRecord = await PaymentRecord.findOne({ paystackRef: reference });
        if (
          !paymentRecord ||
          paymentRecord.type !== 'lead_fee' ||
          String(paymentRecord.metadata?.leadId) !== lead._id.toString()
        ) {
          return res.status(409).json({ message: 'Payment reference is already used by another transaction' });
        }
      }
    }

    const unlockedLead = await Lead.findOneAndUpdate(
      {
        _id: lead._id,
        lawyerId: profile._id,
        status: 'pending',
        paystackReference: reference,
        paymentStatus: { $in: ['unpaid', 'pending', 'failed'] },
      },
      {
        $set: {
          paymentStatus: 'paid',
          paymentRef: reference,
          unlockedAt: new Date(),
          unlockedBy: profile._id,
        },
      },
      { new: true }
    );
    if (!unlockedLead) {
      const currentLead = await Lead.findOne({
        _id: lead._id,
        paymentStatus: 'paid',
        paymentRef: reference,
        unlockedAt: { $exists: true },
      });
      if (!currentLead) {
        return res.status(409).json({ message: 'Enquiry could not be unlocked for this payment' });
      }
    }
    const unlocked = unlockedLead || lead;

    // Notify the client that lawyer has unlocked (optional)
    try {
      await createNotification(
        unlocked.clientId.toString(),
        'lead_unlocked',
        'Lawyer Unlocked Your Enquiry',
        'A lawyer has unlocked your enquiry and can now view your details',
        '/dashboard/client'
      );
    } catch (notifyErr) {
      console.error('Failed to notify client that enquiry was unlocked:', notifyErr);
    }

    // Send email to lawyer with client details
    try {
      const lawyerProfile = await LawyerProfile.findById(unlocked.lawyerId).populate('userId', 'firstName lastName email');
      const lawyerUser = (lawyerProfile as any)?.userId;
      if (lawyerUser?.email) {
        const { sendEmail } = await import('../services/email');
        await sendEmail({
          to: lawyerUser.email,
          subject: 'Lead Unlocked - Client Details Available',
          html: `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <h2 style="color: #1B2A4A;">Lead Unlocked Successfully!</h2>
            <p>You have paid ₦${unlocked.leadFee.toLocaleString()} to unlock this enquiry.</p>
            <h3 style="color: #1B2A4A;">Client Details:</h3>
            <p><strong>Name:</strong> ${unlocked.clientName}</p>
            <p><strong>Email:</strong> ${unlocked.clientEmail}</p>
            <p><strong>Phone:</strong> ${unlocked.clientPhone || 'Not provided'}</p>
            <p><strong>Message:</strong> ${unlocked.enquiryMessage}</p>
            <p>You can now contact the client directly or respond via the platform.</p>
            <p><a href="${process.env.FRONTEND_URL}/dashboard/lawyer?section=enquiries" style="color: #00A6A6;">View in Dashboard</a></p>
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
        name: unlocked.clientName,
        email: unlocked.clientEmail,
        phone: unlocked.clientPhone,
        message: unlocked.enquiryMessage,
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
    const profile = await LawyerProfile.findOne({ userId });
    if (!profile || profile._id.toString() !== lead.lawyerId.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    // Enquiries are free, so assigned lawyers can view client details.
    res.json({
      leadId: lead._id,
      status: lead.status,
      paymentStatus: lead.paymentStatus === 'paid' ? 'paid' : 'free',
      leadFee: 0,
      isUnlocked: true,
      clientDetails: {
        name: lead.clientName,
        email: lead.clientEmail,
        phone: lead.clientPhone,
        message: lead.enquiryMessage,
        unlockedAt: lead.unlockedAt,
      },
    });
  } catch (error: any) {
    console.error('Get lead payment status error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};
