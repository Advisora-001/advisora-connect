import { Request, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import User from '../models/User';
import LawyerProfile from '../models/LawyerProfile';
import Subscription from '../models/Subscription';
import Appointment from '../models/Appointment';
import { sendEmail } from '../services/email';
import { createNotification } from './notificationController';
import { createGoogleMeetEvent } from '../services/googleCalendar';
import { getPaystackService, PaystackConfigurationError } from '../services/paystack';
import { ConsultationPaymentError, processConsultationPayment } from '../services/consultationPayment';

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
      if (appointment.clientId.toString() !== user?._id?.toString()) {
        return res.status(403).json({ message: 'Only the appointment client can pay for this consultation' });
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

    if (!initResponse.status || !initResponse.data?.authorization_url) {
      console.error('Paystack did not return an authorization URL:', initResponse.message);
      return res.status(502).json({ message: initResponse.message || 'Paystack did not return a payment URL' });
    }

    res.json({
      authorizationUrl: initResponse.data.authorization_url,
      accessCode: initResponse.data.access_code,
      reference: initResponse.data.reference,
    });
  } catch (error: any) {
    console.error('Payment initialization error:', error.response?.data || error.message);
    if (error instanceof PaystackConfigurationError) {
      return res.status(503).json({ message: 'Online payments are temporarily unavailable. Please contact support.' });
    }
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
    if (typeof reference !== 'string' || !reference.trim()) {
      return res.status(400).json({ message: 'Reference is required' });
    }

    const paystack = getPaystackService();
    const response = await paystack.verifyTransaction(reference);

    const payload = response;
    const data = payload?.data;
    const meta = data?.metadata;

    if (payload?.status !== true || data?.status !== 'success' || data.reference !== reference) {
      return res.status(400).json({ message: 'Payment has not been completed successfully' });
    }

    if (meta?.type === 'consultation') {
      if (!meta.appointmentId) {
        return res.status(400).json({ message: 'Payment is missing the appointment reference' });
      }
      if (typeof meta.userId !== 'string') {
        return res.status(400).json({ message: 'Payment is missing the client reference' });
      }

      const { appointment, isNewPayment } = await processConsultationPayment({
        reference,
        amount: data.amount,
        currency: data.currency,
        appointmentId: String(meta.appointmentId),
        userId: meta.userId,
      });

      if (isNewPayment) {
        try {
          const lawyer: any = await LawyerProfile.findById(appointment.lawyerId).populate('userId', 'firstName lastName email');
          const client: any = await User.findById(appointment.clientId).select('firstName lastName email');
          if (lawyer?.userId?.email) {
            await sendEmail({
              to: lawyer.userId.email,
              subject: 'New Consultation Payment Received - Advisora Connect',
              html: `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
                <h2 style="color: #1B2A4A;">Payment Confirmed!</h2>
                <p>A consultation payment has been received:</p>
                <p><strong>Client:</strong> ${client?.firstName} ${client?.lastName}</p>
                <p><strong>Amount:</strong> ₦${(appointment.consultationFee || 0).toLocaleString()}</p>
                <p><strong>Reference:</strong> ${reference}</p>
                <p>The consultation has been confirmed. Please check your dashboard for details.</p>
              </div>`,
            });
          }
        } catch (notifyErr) {
          console.error('Failed to send payment notification:', notifyErr);
        }

        try {
          await createNotification(
            appointment.lawyerId.toString(),
            'payment_received',
            'Payment Received',
            `Payment of ₦${(appointment.consultationFee || 0).toLocaleString()} received for a consultation`,
            '/dashboard/lawyer'
          );
        } catch (notifyErr) {
          console.error('Failed to create payment notification:', notifyErr);
        }

        try {
          const lawyer: any = await LawyerProfile.findById(appointment.lawyerId).populate('userId', 'firstName lastName email');
          const client: any = await User.findById(appointment.clientId).select('firstName lastName email');
          const lawyerUser = lawyer?.userId;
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
    if (error instanceof ConsultationPaymentError) {
      return res.status(error.statusCode).json({ message: error.message });
    }
    console.error('Payment verification error:', error.response?.data || error.message);
    res.status(500).json({ 
      message: 'Verification failed', 
      error: process.env.NODE_ENV === 'development' ? error.response?.data || (error as Error).message : undefined 
    });
  }
};

export { initializePayment, verifyPayment };