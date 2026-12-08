import { Request, Response } from 'express';
import Lead from '../models/Lead';
import LawyerProfile from '../models/LawyerProfile';
import Appointment from '../models/Appointment';
import User from '../models/User';
import { AuthRequest } from '../middleware/auth';
import { createNotification } from './notificationController';
import { sendLeadNotificationEmail } from '../services/email';
import { calculateConsultationPlatformFee, CONSULTATION_PLATFORM_FEE_PERCENT } from '../constants/consultationFees';

// @desc    Submit booking request (unified wizard) - creates a free enquiry with booking context
// @route   POST /api/leads/book-request
const createBookingRequest = async (req: AuthRequest, res: Response) => {
  try {
    const { lawyerId, service, date, timeSlot, duration, consultationType, caseSummary, clientName, clientEmail, clientPhone } = req.body;

    const user = req.user;
    if (!user) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    if (!user.isVerified) {
      return res.status(403).json({
        message: 'Please verify your email before booking.',
        code: 'VERIFICATION_REQUIRED',
      });
    }

    if (!lawyerId || !service || !date || !timeSlot) {
      return res.status(400).json({ message: 'Lawyer, service, date, and time slot are required' });
    }

    if (caseSummary && caseSummary.length > 500) {
      return res.status(400).json({ message: 'Case summary cannot exceed 500 characters.' });
    }

    const lawyer = await LawyerProfile.findById(lawyerId);
    if (!lawyer) {
      return res.status(404).json({ message: 'Lawyer not found' });
    }

    // Check daily enquiry limit
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (user.lastEnquiryDate && user.lastEnquiryDate >= today) {
      if (user.enquiryCount >= 10) {
        return res.status(429).json({ message: 'Daily booking limit reached. Please try again tomorrow.' });
      }
    } else {
      user.enquiryCount = 0;
    }

    // Build enquiry message from booking context
    const enquiryMessage = caseSummary || `Booking request: ${service.name} (${service.duration} min) on ${date} at ${timeSlot}`;

    const lead = await Lead.create({
      lawyerId,
      clientId: user._id,
      enquiryMessage,
      leadFee: 0,
      platformFee: 0,
      paymentStatus: 'free',
      unlockedAt: new Date(),
      clientName: clientName || `${user.firstName} ${user.lastName}`,
      clientEmail: clientEmail || user.email,
      clientPhone: clientPhone || user.phone || '',
      // Store booking context in the lead for later use
      bookingContext: {
        service,
        date,
        timeSlot,
        duration: duration || service.duration || 30,
        consultationType: consultationType || service.type || 'video',
      },
    });

    // Update user enquiry tracking
    user.enquiryCount += 1;
    user.lastEnquiryDate = new Date();
    await user.save();

    // Notify lawyer
    const lawyerProfile = await LawyerProfile.findById(lawyerId).populate('userId', 'firstName lastName email');
    if (lawyerProfile?.userId && typeof lawyerProfile.userId === 'object' && 'email' in lawyerProfile.userId) {
      const lawyerUser = lawyerProfile.userId as { firstName?: string; lastName?: string; email?: string };
      const lawyerName = `${lawyerUser.firstName || ''} ${lawyerUser.lastName || ''}`.trim() || 'your lawyer';
      if (lawyerUser.email) {
        await sendLeadNotificationEmail(lawyerUser.email, lead.clientName, lawyerName, enquiryMessage);
      }
    }

    res.status(201).json({
      message: 'Booking request submitted. The lawyer will review and respond.',
      lead,
      platformFeeApplied: false,
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

// @desc    Submit a free enquiry (create lead)
// @route   POST /api/leads
const createLead = async (req: AuthRequest, res: Response) => {
  try {
    const { lawyerId, enquiryMessage, clientName, clientEmail, clientPhone } = req.body;

    const user = req.user;
    if (!user) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    // Require email verification before sending enquiry
    if (!user.isVerified) {
      return res.status(403).json({
        message: 'Please verify your email before sending an enquiry.',
        code: 'VERIFICATION_REQUIRED',
      });
    }

    // Enquiry length limit (500 chars)
    if (enquiryMessage && enquiryMessage.length > 500) {
      return res.status(400).json({ message: 'Enquiry cannot exceed 500 characters.' });
    }

    // Daily enquiry limit: 5 for unverified users (here all must be verified, so allow 10)
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (user.lastEnquiryDate && user.lastEnquiryDate >= today) {
      if (user.enquiryCount >= 10) {
        return res.status(429).json({ message: 'Daily enquiry limit reached. Please try again tomorrow.' });
      }
    } else {
      // Reset count for new day
      user.enquiryCount = 0;
    }

    const lawyer = await LawyerProfile.findById(lawyerId);
    if (!lawyer) {
      return res.status(404).json({ message: 'Lawyer not found' });
    }

    const lead = await Lead.create({
      lawyerId,
      clientId: user._id,
      enquiryMessage,
      leadFee: 0,
      platformFee: 0,
      paymentStatus: 'free',
      unlockedAt: new Date(),
      clientName,
      clientEmail,
      clientPhone,
    });

    // Update user enquiry tracking
    user.enquiryCount += 1;
    user.lastEnquiryDate = new Date();
    await user.save();

    const lawyerProfile = await LawyerProfile.findById(lawyerId).populate('userId', 'firstName lastName email');
    if (lawyerProfile?.userId && typeof lawyerProfile.userId === 'object' && 'email' in lawyerProfile.userId) {
      const lawyerUser = lawyerProfile.userId as { firstName?: string; lastName?: string; email?: string };
      const lawyerName = `${lawyerUser.firstName || ''} ${lawyerUser.lastName || ''}`.trim() || 'your lawyer';
      if (lawyerUser.email) {
        await sendLeadNotificationEmail(lawyerUser.email, clientName || 'A client', lawyerName, enquiryMessage || '');
      }
    }

    res.status(201).json({
      message: 'Enquiry submitted (free)',
      lead,
      platformFeeApplied: false,
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

// @desc    Lawyer responds to enquiry (accept/decline)
// @route   PUT /api/leads/:id/respond
const respondToLead = async (req: AuthRequest, res: Response) => {
  try {
    const { status } = req.body;
    if (!['accepted', 'declined'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }

    const lead = await Lead.findById(req.params.id);
    if (!lead) {
      return res.status(404).json({ message: 'Lead not found' });
    }

    const profile = await LawyerProfile.findOne({ userId: req.user?._id });
    if (!profile || profile._id.toString() !== lead.lawyerId.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (lead.status !== 'pending') {
      return res.status(400).json({ message: 'Lead already responded to' });
    }

    lead.status = status;
    lead.respondedAt = new Date();
    await lead.save();

    // Notify the client about the response
    try {
      const clientResponse = status === 'accepted' ? 'accepted' : 'declined';
      await createNotification(
        lead.clientId.toString(),
        'enquiry_response',
        `Enquiry ${clientResponse}`,
        `Your enquiry to ${profile.barNumber || 'the lawyer'} has been ${clientResponse}.`,
        '/dashboard/client'
      );
    } catch {}

    res.json({
      message: `Enquiry ${status}`,
      lead: {
        ...lead.toObject(),
        clientEmail: undefined,
        clientPhone: undefined,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get lawyer's leads
// @route   GET /api/leads
const getLeads = async (req: AuthRequest, res: Response) => {
  try {
    const profile = await LawyerProfile.findOne({ userId: req.user?._id });
    if (!profile) {
      return res.status(404).json({ message: 'Lawyer profile not found' });
    }

    const leads = await Lead.find({ lawyerId: profile._id }).sort({ createdAt: -1 });
    const safeLeads = leads.map((lead) => ({
      ...lead.toObject(),
      clientEmail: undefined,
      clientPhone: undefined,
    }));
    res.json({ count: safeLeads.length, leads: safeLeads });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Book consultation after lawyer accepts (charge platform fee + lawyer fee)
// @route   POST /api/leads/:id/book
const bookConsultation = async (req: AuthRequest, res: Response) => {
  try {
    const lead = await Lead.findById(req.params.id);
    if (!lead) {
      return res.status(404).json({ message: 'Lead not found' });
    }

    if (lead.status !== 'accepted') {
      return res.status(400).json({ message: 'Lawyer must accept the enquiry before booking' });
    }

    // Check if lead has booking context (from wizard) or if client provides new details
    const bookingContext = lead.bookingContext;
    const date = req.body.date || bookingContext?.date;
    const timeSlot = req.body.timeSlot || bookingContext?.timeSlot;
    const duration = req.body.duration || bookingContext?.duration || 30;
    const consultationType = req.body.consultationType || bookingContext?.consultationType || 'video';

    if (!date || !timeSlot) {
      return res.status(400).json({ message: 'Date and time slot are required' });
    }

    const lawyer = await LawyerProfile.findById(lead.lawyerId);
    if (!lawyer) {
      return res.status(404).json({ message: 'Lawyer not found' });
    }

    const consultationFee = lawyer.consultationFee || 0;
    const clientSurcharge = calculateConsultationPlatformFee(consultationFee);
    const lawyerPayoutFee = calculateConsultationPlatformFee(consultationFee);
    const totalAmount = consultationFee + clientSurcharge;

    // Generate payment reference for tracking
    const paymentRef = `pay_${lead._id}_${Date.now()}`;

    // Create appointment record with pending payment status
    const appointment = await Appointment.create({
      lawyerId: lead.lawyerId,
      clientId: lead.clientId,
      leadId: lead._id,
      date: new Date(date),
      timeSlot,
      duration,
      consultationType,
      consultationFee,
      platformFee: 0,
      clientSurcharge,
      lawyerPayoutFee,
      totalAmount,
      paymentStatus: 'pending',
      paymentRef,
    });

    // Update lead status to 'booked' immediately with pending payment
    lead.status = 'booked';
    lead.paymentStatus = 'pending';
    lead.paymentRef = paymentRef;
    await lead.save();

    res.status(201).json({
      message: 'Consultation booked. Proceed to payment.',
      appointment,
      paymentRef,
      paymentBreakdown: {
        consultationFee,
        clientSurcharge,
        clientSurchargePercent: CONSULTATION_PLATFORM_FEE_PERCENT,
        lawyerPayoutFee,
        lawyerPayoutFeePercent: CONSULTATION_PLATFORM_FEE_PERCENT,
        platformFee: 0,
        total: totalAmount,
        note: `A ${CONSULTATION_PLATFORM_FEE_PERCENT}% client surcharge is added to the consultation fee. A separate ${CONSULTATION_PLATFORM_FEE_PERCENT}% commission is deducted from the lawyer's payout.`
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

// @desc    Get client's enquiries
// @route   GET /api/leads/my-enquiries
const getMyEnquiries = async (req: AuthRequest, res: Response) => {
  try {
    // Auto-expire leads older than 30 days
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    await Lead.updateMany(
      { status: 'pending', createdAt: { $lt: thirtyDaysAgo } },
      { status: 'expired' }
    );

    const leads = await Lead.find({ clientId: req.user?._id })
      .populate({
        path: 'lawyerId',
        populate: { path: 'userId', select: 'firstName lastName' }
      })
      .sort({ createdAt: -1 });

    res.json({ count: leads.length, leads });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

export { createBookingRequest, createLead, respondToLead, getLeads, bookConsultation, getMyEnquiries };
