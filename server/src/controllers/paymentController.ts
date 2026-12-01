import { Request, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import User from '../models/User';
import LawyerProfile from '../models/LawyerProfile';
import Subscription from '../models/Subscription';
import Lead from '../models/Lead';
import Appointment from '../models/Appointment';
import PaymentRecord from '../models/PaymentRecord';
import { sendEmail } from '../services/email';
import { createNotification } from './notificationController';
import { createGoogleMeetEvent } from '../services/googleCalendar';
import Wallet from '../models/Wallet';
import { getPaystackService } from '../services/paystack';

const PLATFORM_FEE_AMOUNT = Number(process.env.PLATFORM_FEE_AMOUNT) || 10000;

// @desc    Initialize Paystack payment
// @route   POST /api/payments/initialize
const initializePayment = async (req: AuthRequest, res: Response) => {
  try {
    const { amount, metadata } = req.body;
    const user = req.user;

    if (!amount || !metadata) {
      return res.status(400).json({ message: 'Amount and metadata are required' });
    }

    // Validate amount for consultation bookings
    if (metadata?.type === 'consultation' && metadata.appointmentId) {
      const appointment = await Appointment.findById(metadata.appointmentId);
      if (!appointment) {
        return res.status(404).json({ message: 'Appointment not found' });
      }
      if (appointment.paymentStatus === 'paid') {
        return res.status(400).json({ message: 'Appointment already paid' });
      }
      if (amount !== appointment.totalAmount) {
        return res.status(400).json({ message: `Amount mismatch: expected ${appointment.totalAmount}, got ${amount}` });
      }
    }

    // Use Paystack service instead of direct axios calls
    const paystack = getPaystackService();

    const reference = metadata?.reference || `pay_${user?._id}_${Date.now()}`;

    const initResponse = await paystack.initializeTransaction({
      email: user?.email!,
      amount: amount * 100, // Paystack uses kobo
      currency: 'NGN',
      reference,
      callback_url: `${process.env.FRONTEND_URL}/payment/callback`,
      metadata: {
        ...metadata,
        userId: user?._id?.toString(),
        platformFee: PLATFORM_FEE_AMOUNT,
      },
    });

    if (!initResponse.status) {
      return res.status(400).json({ message: 'Paystack initialization failed', data: initResponse });
    }

    res.json(initResponse.data);
  } catch (error: any) {
    console.error('Payment initialization error:', error.response?.data || error.message);
    res.status(500).json({
      message: 'Payment initialization failed',
      error: process.env.NODE_ENV === 'development' ? error.response?.data || (error as Error).message : undefined
    });
  }
};

// @desc    Verify Paystack payment
// @route   POST /api/payments/verify
const verifyPayment = async (req: Request, res: Response) => {
  try {
    const { reference } = req.body;
    if (!reference) {
      return res.status(400).json({ message: 'Reference is required' });
    }

    const paystack = getPaystackService();
    const response = await paystack.verifyTransaction(reference);

    const payload = response;
    const data = payload?.data;
    const meta = data?.metadata;

    // Consultation payments: mark appointment as paid
    if (payload?.status === true && meta?.type === 'consultation' && meta?.appointmentId) {
      const appointment = await Appointment.findByIdAndUpdate(
        meta.appointmentId,
        {
          paymentStatus: 'paid',
          paymentRef: reference,
          status: 'confirmed',
        },
        { new: true }
      );

      if (appointment) {
        const PLATFORM_FEE_PERCENT = 5;
        const platformFeeAmount = Math.round(appointment.consultationFee * PLATFORM_FEE_PERCENT / 100);

        await PaymentRecord.create({
          userId: meta.userId,
          appointmentId: meta.appointmentId,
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
    }

    res.json(payload);
  } catch (error: any) {
    console.error('Payment verification error:', error.response?.data || error.message);
    res.status(500).json({ 
      message: 'Verification failed', 
      error: process.env.NODE_ENV === 'development' ? error.response?.data || (error as Error).message : undefined 
    });
  }
};

export { initializePayment, verifyPayment };