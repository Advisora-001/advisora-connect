import { Request, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import mongoose from 'mongoose';
import Engagement from '../models/Engagement';
import ProfessionalProfile from '../models/ProfessionalProfile';
import User from '../models/User';
import { sendEmail } from '../services/email';
import { createNotification } from './notificationController';


// ============================================
// Lawyer Engagement Functions
// ============================================

// @desc    Get lawyer's engagements
// @route   GET /api/engagements/my-engagements
export const getLawyerEngagements = async (req: AuthRequest, res: Response) => {
  try {
    const profile = await ProfessionalProfile.findOne({ userId: req.user?._id });
    if (!profile) {
      return res.status(404).json({ message: 'Professional profile not found' });
    }

    const { status, page = 1, limit = 20 } = req.query;
    const filter: any = { lawyerId: profile._id };
    if (status) filter.status = status;

    const skip = (Number(page) - 1) * Number(limit);

    const [engagements, total] = await Promise.all([
      Engagement.find(filter)
        .populate('clientId', 'firstName lastName email phone')
        .populate('proposalId')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
      Engagement.countDocuments(filter),
    ]);

    res.json({
      count: engagements.length,
      total,
      page: Number(page),
      pages: Math.ceil(total / Number(limit)),
      engagements,
    });
  } catch (error: any) {
    console.error('Get lawyer engagements error:', error);
    res.status(500).json({ message: 'Failed to fetch engagements' });
  }
};

// @desc    Get client's engagements
// @route   GET /api/engagements/client-engagements
export const getClientEngagements = async (req: AuthRequest, res: Response) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const filter: any = { clientId: req.user?._id };
    if (status) filter.status = status;

    const skip = (Number(page) - 1) * Number(limit);

    const [engagements, total] = await Promise.all([
      Engagement.find(filter)
        .populate('lawyerId', 'firstName lastName photo city state fractionalGC')
        .populate('proposalId')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
      Engagement.countDocuments(filter),
    ]);

    res.json({
      count: engagements.length,
      total,
      page: Number(page),
      pages: Math.ceil(total / Number(limit)),
      engagements,
    });
  } catch (error: any) {
    console.error('Get client engagements error:', error);
    res.status(500).json({ message: 'Failed to fetch engagements' });
  }
};

// @desc    Get single engagement
// @route   GET /api/engagements/:id
export const getEngagement = async (req: AuthRequest, res: Response) => {
  try {
    const engagement = await Engagement.findById(req.params.id)
      .populate('lawyerId', 'firstName lastName photo city state fractionalGC bio yearsOfExperience')
      .populate('clientId', 'firstName lastName email phone')
      .populate('proposalId')
      .populate('leadId');

    if (!engagement) {
      return res.status(404).json({ message: 'Engagement not found' });
    }

    // Check authorization
    if (
      engagement.lawyerId.toString() !== req.user?._id.toString() &&
      engagement.clientId.toString() !== req.user?._id.toString()
    ) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    res.json({ engagement });
  } catch (error: any) {
    console.error('Get engagement error:', error);
    res.status(500).json({ message: 'Failed to fetch engagement' });
  }
};

// @desc    Add hour entry to engagement
// @route   POST /api/engagements/:id/hours
export const addHourEntry = async (req: AuthRequest, res: Response) => {
  try {
    const engagement = await Engagement.findById(req.params.id);

    if (!engagement) {
      return res.status(404).json({ message: 'Engagement not found' });
    }

    // Only lawyer can add hour entries
    const profile = await ProfessionalProfile.findOne({ userId: req.user?._id });
    if (!profile || engagement.lawyerId.toString() !== profile._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const { date, hours, description, category } = req.body;

    if (!date || !hours || !description || !category) {
      return res.status(400).json({ message: 'Date, hours, description, and category are required' });
    }

    engagement.hourEntries.push({
      date: new Date(date),
      hours,
      description,
      category,
      billed: false,
    });

    engagement.hoursUsedTotal += hours;
    engagement.hoursUsedThisMonth += hours;

    await engagement.save();

    res.status(201).json({ message: 'Hour entry added', engagement });
  } catch (error: any) {
    console.error('Add hour entry error:', error);
    res.status(500).json({ message: 'Failed to add hour entry' });
  }
};

// @desc    Add meeting to engagement
// @route   POST /api/engagements/:id/meetings
export const addMeeting = async (req: AuthRequest, res: Response) => {
  try {
    const engagement = await Engagement.findById(req.params.id);

    if (!engagement) {
      return res.status(404).json({ message: 'Engagement not found' });
    }

    // Both lawyer and client can add meetings
    const isLawyer = engagement.lawyerId.toString() === req.user?._id.toString();
    const isClient = engagement.clientId.toString() === req.user?._id.toString();

    if (!isLawyer && !isClient) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const { date, duration, type, notes } = req.body;

    if (!date || !duration || !type) {
      return res.status(400).json({ message: 'Date, duration, and type are required' });
    }

    const attendedBy: ('lawyer' | 'client')[] = isLawyer ? ['lawyer'] : ['client'];

    engagement.meetings.push({
      date: new Date(date),
      duration,
      type,
      notes,
      attendedBy,
    });

    engagement.lastMeetingDate = new Date(date);

    // Set next meeting date if not set or if this meeting is later
    if (!engagement.nextMeetingDate || new Date(date) > engagement.nextMeetingDate) {
      // Estimate next meeting in 2 weeks
      engagement.nextMeetingDate = new Date(new Date(date).getTime() + 14 * 24 * 60 * 60 * 1000);
    }

    await engagement.save();

    res.status(201).json({ message: 'Meeting added', engagement });
  } catch (error: any) {
    console.error('Add meeting error:', error);
    res.status(500).json({ message: 'Failed to add meeting' });
  }
};

// @desc    Update engagement status
// @route   PUT /api/engagements/:id/status
export const updateEngagementStatus = async (req: AuthRequest, res: Response) => {
  try {
    const { status, reason } = req.body;
    const engagement = await Engagement.findById(req.params.id);

    if (!engagement) {
      return res.status(404).json({ message: 'Engagement not found' });
    }

    // Both lawyer and client can update status
    const isLawyer = engagement.lawyerId.toString() === req.user?._id.toString();
    const isClient = engagement.clientId.toString() === req.user?._id.toString();

    if (!isLawyer && !isClient) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const validStatuses = ['active', 'paused', 'completed', 'terminated', 'expired'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }

    // If terminating, require reason
    if (status === 'terminated' && !reason) {
      return res.status(400).json({ message: 'Reason required for termination' });
    }

    const oldStatus = engagement.status;
    engagement.status = status;

    engagement.statusHistory.push({
      status,
      changedAt: new Date(),
      changedBy: req.user!._id,
      reason: reason || `Status changed from ${oldStatus} to ${status}`,
    });

    if (status === 'terminated') {
      engagement.terminatedAt = new Date();
      engagement.terminatedBy = req.user?._id;
      engagement.terminationReason = reason;
    }

    await engagement.save();

    // Notify other party
    try {
      const otherPartyId = isLawyer ? engagement.clientId.toString() : engagement.lawyerId.toString();
      await createNotification(
        otherPartyId,
        'engagement_status_changed',
        'Engagement Status Updated',
        `Engagement status changed to ${status}`,
        `/engagements/${engagement._id}`
      );
    } catch {}

    res.json({ message: 'Engagement status updated', engagement });
  } catch (error: any) {
    console.error('Update engagement status error:', error);
    res.status(500).json({ message: 'Failed to update engagement status' });
  }
};

// @desc    Renew engagement
// @route   POST /api/engagements/:id/renew
export const renewEngagement = async (req: AuthRequest, res: Response) => {
  try {
    const engagement = await Engagement.findById(req.params.id);

    if (!engagement) {
      return res.status(404).json({ message: 'Engagement not found' });
    }

    // Only lawyer can manually renew
    const profile = await ProfessionalProfile.findOne({ userId: req.user?._id });
    if (!profile || engagement.lawyerId.toString() !== profile._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (engagement.status !== 'active' && engagement.status !== 'expired') {
      return res.status(400).json({ message: 'Can only renew active or expired engagements' });
    }

    // Extend end date by engagementMonths
    const newEndDate = new Date(engagement.endDate);
    newEndDate.setMonth(newEndDate.getMonth() + engagement.engagementMonths);

    engagement.endDate = newEndDate;
    engagement.status = 'active';
    engagement.nextBillingDate = new Date();

    engagement.statusHistory.push({
      status: 'renewed',
      changedAt: new Date(),
      changedBy: req.user!._id,
      reason: `Engagement renewed for ${engagement.engagementMonths} months`,
    });

    await engagement.save();

    // Notify client
    try {
      await createNotification(
        engagement.clientId.toString(),
        'engagement_renewed',
        'Engagement Renewed',
        `Your engagement has been renewed until ${newEndDate.toLocaleDateString()}`,
        `/engagements/${engagement._id}`
      );
    } catch {}

    res.json({ message: 'Engagement renewed', engagement });
  } catch (error: any) {
    console.error('Renew engagement error:', error);
    res.status(500).json({ message: 'Failed to renew engagement' });
  }
};

// @desc    Get engagement stats for lawyer
// @route   GET /api/engagements/stats
export const getEngagementStats = async (req: AuthRequest, res: Response) => {
  try {
    const profile = await ProfessionalProfile.findOne({ userId: req.user?._id });
    if (!profile) {
      return res.status(404).json({ message: 'Professional profile not found' });
    }

    const [
      totalEngagements,
      activeEngagements,
      pausedEngagements,
      completedEngagements,
      totalHoursUsed,
      totalBilled,
    ] = await Promise.all([
      Engagement.countDocuments({ lawyerId: profile._id }),
      Engagement.countDocuments({ lawyerId: profile._id, status: 'active' }),
      Engagement.countDocuments({ lawyerId: profile._id, status: 'paused' }),
      Engagement.countDocuments({ lawyerId: profile._id, status: 'completed' }),
      Engagement.aggregate([
        { $match: { lawyerId: profile._id } },
        { $unwind: '$hourEntries' },
        { $group: { _id: null, total: { $sum: '$hourEntries.hours' } } },
      ]),
      Engagement.aggregate([
        { $match: { lawyerId: profile._id } },
        { $group: { _id: null, total: { $sum: '$totalBilled' } } },
      ]),
    ]);

    const hoursResult = totalHoursUsed[0]?.total || 0;
    const billedResult = totalBilled[0]?.total || 0;

    // Get monthly hours for current month
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    const monthlyHoursResult = await Engagement.aggregate([
      { $match: { lawyerId: profile._id } },
      { $unwind: '$hourEntries' },
      { $match: { 'hourEntries.date': { $gte: startOfMonth, $lte: endOfMonth } } },
      { $group: { _id: null, total: { $sum: '$hourEntries.hours' } } },
    ]);

    const monthlyHours = monthlyHoursResult[0]?.total || 0;

    res.json({
      totalEngagements,
      activeEngagements,
      pausedEngagements,
      completedEngagements,
      totalHoursUsed: hoursResult,
      totalBilled: billedResult,
      monthlyHours,
    });
  } catch (error: any) {
    console.error('Get engagement stats error:', error);
    res.status(500).json({ message: 'Failed to fetch engagement stats' });
  }
};

// ============================================
// Admin Engagement Functions
// ============================================

// @desc    Get all engagements (admin)
// @route   GET /api/engagements/admin
export const getAdminEngagements = async (req: AuthRequest, res: Response) => {
  try {
    const { status, lawyerId, clientId, page = 1, limit = 20 } = req.query;
    const filter: any = {};
    if (status) filter.status = status;
    if (lawyerId) filter.lawyerId = lawyerId;
    if (clientId) filter.clientId = clientId;

    const skip = (Number(page) - 1) * Number(limit);

    const [engagements, total] = await Promise.all([
      Engagement.find(filter)
        .populate('lawyerId', 'firstName lastName email photo city state')
        .populate('clientId', 'firstName lastName email phone')
        .populate('proposalId')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
      Engagement.countDocuments(filter),
    ]);

    res.json({
      engagements,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error: any) {
    console.error('Get admin engagements error:', error);
    res.status(500).json({ message: 'Failed to fetch engagements' });
  }
};

// @desc    Get single engagement (admin)
// @route   GET /api/engagements/admin/:id
export const getAdminEngagement = async (req: AuthRequest, res: Response) => {
  try {
    const engagement = await Engagement.findById(req.params.id)
      .populate('lawyerId', 'firstName lastName email photo city state fractionalGC')
      .populate('clientId', 'firstName lastName email phone')
      .populate('proposalId')
      .populate('leadId')
      .populate('subscriptionId');

    if (!engagement) {
      return res.status(404).json({ message: 'Engagement not found' });
    }

    res.json({ engagement });
  } catch (error: any) {
    console.error('Get admin engagement error:', error);
    res.status(500).json({ message: 'Failed to fetch engagement' });
  }
};

// @desc    Update engagement (admin)
// @route   PUT /api/engagements/admin/:id
export const updateAdminEngagement = async (req: AuthRequest, res: Response) => {
  try {
    const { status, monthlyRetainer, hoursPerMonth, engagementMonths, autoRenew, notes } = req.body;

    const engagement = await Engagement.findById(req.params.id);
    if (!engagement) {
      return res.status(404).json({ message: 'Engagement not found' });
    }

    if (status) engagement.status = status;
    if (monthlyRetainer !== undefined) engagement.monthlyRetainer = monthlyRetainer;
    if (hoursPerMonth !== undefined) engagement.hoursPerMonth = hoursPerMonth;
    if (engagementMonths !== undefined) engagement.engagementMonths = engagementMonths;
    if (autoRenew !== undefined) engagement.autoRenew = autoRenew;
    if (notes !== undefined) engagement.notes = notes;

    if (status) {
      engagement.statusHistory.push({
        status,
        changedAt: new Date(),
        changedBy: req.user!._id,
        reason: `Admin updated status to ${status}`,
      });
    }

    await engagement.save();

    res.json({ message: 'Engagement updated successfully', engagement });
  } catch (error: any) {
    console.error('Update admin engagement error:', error);
    res.status(500).json({ message: 'Failed to update engagement' });
  }
};

// @desc    Check engagement expiry (admin/manual)
// @route   POST /api/engagements/check-expiry
export const checkEngagementExpiry = async (req: AuthRequest, res: Response) => {
  try {
    const now = new Date();

    // Find active engagements past their end date
    const expiredEngagements = await Engagement.find({
      status: 'active',
      endDate: { $lt: now },
    });

    let expiredCount = 0;

    for (const engagement of expiredEngagements) {
      engagement.status = 'expired';
      engagement.statusHistory.push({
        status: 'expired',
        changedAt: new Date(),
        changedBy: engagement.lawyerId,
        reason: 'Engagement end date passed (manual check)',
      });
      await engagement.save();
      expiredCount++;
    }

    res.json({ message: `Expiry check completed. ${expiredCount} engagements expired.`, expiredCount });
  } catch (error: any) {
    console.error('Check engagement expiry error:', error);
    res.status(500).json({ message: 'Failed to check engagement expiry' });
  }
};

// ============================================
// Renewal Confirmation Flow
// ============================================

// @desc    Request renewal confirmation from client
// @route   POST /api/engagements/:id/request-renewal
export const requestRenewalConfirmation = async (req: AuthRequest, res: Response) => {
  try {
    const engagement = await Engagement.findById(req.params.id);

    if (!engagement) {
      return res.status(404).json({ message: 'Engagement not found' });
    }

    // Only lawyer can request renewal
    const profile = await ProfessionalProfile.findOne({ userId: req.user?._id });
    if (!profile || engagement.lawyerId.toString() !== profile._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (engagement.status !== 'active') {
      return res.status(400).json({ message: 'Can only renew active engagements' });
    }

    if (!engagement.autoRenew) {
      return res.status(400).json({ message: 'Auto-renewal is not enabled for this engagement' });
    }

    // Send renewal confirmation request to client
    try {
      const client = await User.findById(engagement.clientId);
      const lawyerProfile = await ProfessionalProfile.findById(engagement.lawyerId).populate('userId');

      if (client && lawyerProfile && (lawyerProfile as any).userId) {
        const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
        const confirmationUrl = `${frontendUrl}/engagements/${engagement._id}/confirm-renewal`;

        const subject = 'Engagement Renewal Confirmation Required - Advisora Connect';
        const html = `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="background-color: #00A6A6; color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0;">
              <h1 style="margin: 0; font-size: 28px;">Advisora Connect</h1>
              <p style="margin: 10px 0 0 0; opacity: 0.9;">Engagement Renewal Confirmation</p>
            </div>
            <div style="background-color: #f8f9fa; padding: 40px; border-radius: 0 0 8px 8px; border: 1px solid #e0e0e0;">
              <h2 style="color: #1B2A4A; margin-top: 0;">Engagement Renewal Confirmation Required</h2>
              <p>Hi ${client.firstName},</p>
              <p>Your fractional GC engagement with <strong>${(lawyerProfile as any).userId?.firstName} ${(lawyerProfile as any).userId?.lastName}</strong> is set to auto-renew in 30 days.</p>
              <div style="background-color: #fff; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #00A6A6;">
                <p style="margin: 0 0 10px 0;"><strong>Current End Date:</strong> ${new Date(engagement.endDate).toLocaleDateString()}</p>
                <p style="margin: 0 0 10px 0;"><strong>Monthly Retainer:</strong> ₦${engagement.monthlyRetainer.toLocaleString()}</p>
                <p style="margin: 0 0 10px 0;"><strong>New End Date (if renewed):</strong> ${new Date(new Date(engagement.endDate).setMonth(new Date(engagement.endDate).getMonth() + engagement.engagementMonths)).toLocaleDateString()}</p>
              </div>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${confirmationUrl}?action=confirm" style="background-color: #5DBB63; color: white; padding: 15px 40px; text-decoration: none; border-radius: 5px; font-weight: bold; display: inline-block; margin-right: 10px;">Confirm Renewal</a>
                <a href="${confirmationUrl}?action=decline" style="background-color: #EF4444; color: white; padding: 15px 40px; text-decoration: none; border-radius: 5px; font-weight: bold; display: inline-block; margin-left: 10px;">Decline Renewal</a>
              </div>
              <p style="color: #666; font-size: 14px;">Please respond before the renewal date. If no action is taken, the engagement will auto-renew based on your current settings.</p>
              <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 30px 0;">
              <p style="color: #999; font-size: 12px; text-align: center;">&copy; 2026 Advisora Connect. All rights reserved.</p>
            </div>
          </div>
        `;

        await sendEmail({ to: client.email, subject, html });
      }
    } catch (emailError) {
      console.error('Failed to send renewal confirmation email:', emailError);
    }

    res.json({ message: 'Renewal confirmation request sent to client' });
  } catch (error: any) {
    console.error('Request renewal confirmation error:', error);
    res.status(500).json({ message: 'Failed to send renewal confirmation' });
  }
};

// @desc    Client confirms or declines renewal
// @route   POST /api/engagements/:id/confirm-renewal
export const confirmRenewal = async (req: AuthRequest, res: Response) => {
  try {
    const { action } = req.body; // 'confirm' or 'decline'
    const engagement = await Engagement.findById(req.params.id);

    if (!engagement) {
      return res.status(404).json({ message: 'Engagement not found' });
    }

    if (engagement.clientId.toString() !== req.user?._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (engagement.status !== 'active') {
      return res.status(400).json({ message: 'Engagement is not active' });
    }

    if (action === 'confirm') {
      // Client confirms renewal - engagement will auto-renew
      // The renewal will happen automatically via the webhook when subscription renews
      // But we can send confirmation
      engagement.statusHistory.push({
        status: 'renewal_confirmed',
        changedAt: new Date(),
        changedBy: req.user!._id,
        reason: 'Client confirmed auto-renewal',
      });
      await engagement.save();

      // Notify lawyer
      try {
        const lawyerProfile = await ProfessionalProfile.findById(engagement.lawyerId).populate('userId');
        if (lawyerProfile && (lawyerProfile as any).userId) {
          await createNotification(
            (lawyerProfile as any).userId.toString(),
            'engagement_renewal_confirmed',
            'Renewal Confirmed',
            `Client confirmed auto-renewal for engagement`,
            `/engagements/${engagement._id}`
          );
        }
      } catch {}

      res.json({ message: 'Renewal confirmed. Engagement will auto-renew on the renewal date.' });
    } else if (action === 'decline') {
      // Client declines - disable auto-renew
      engagement.autoRenew = false;
      engagement.statusHistory.push({
        status: 'renewal_declined',
        changedAt: new Date(),
        changedBy: req.user!._id,
        reason: 'Client declined auto-renewal',
      });
      await engagement.save();

      // Notify lawyer
      try {
        const lawyerProfile = await ProfessionalProfile.findById(engagement.lawyerId).populate('userId');
        if (lawyerProfile && (lawyerProfile as any).userId) {
          await createNotification(
            (lawyerProfile as any).userId.toString(),
            'engagement_renewal_declined',
            'Renewal Declined',
            `Client declined auto-renewal for engagement`,
            `/engagements/${engagement._id}`
          );
        }
      } catch {}

      res.json({ message: 'Auto-renewal disabled. Engagement will end on the current end date.' });
    } else {
      return res.status(400).json({ message: 'Invalid action' });
    }
  } catch (error: any) {
    console.error('Confirm renewal error:', error);
    res.status(500).json({ message: 'Failed to process renewal confirmation' });
  }
};

// @desc    Update auto-renewal setting
// @route   PUT /api/engagements/:id/auto-renew
export const updateAutoRenew = async (req: AuthRequest, res: Response) => {
  try {
    const { autoRenew } = req.body;
    const engagement = await Engagement.findById(req.params.id);

    if (!engagement) {
      return res.status(404).json({ message: 'Engagement not found' });
    }

    // Both lawyer and client can update
    const isLawyer = engagement.lawyerId.toString() === req.user?._id.toString();
    const isClient = engagement.clientId.toString() === req.user?._id.toString();

    if (!isLawyer && !isClient) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    engagement.autoRenew = autoRenew;
    engagement.statusHistory.push({
      status: autoRenew ? 'auto_renew_enabled' : 'auto_renew_disabled',
      changedAt: new Date(),
      changedBy: req.user!._id,
      reason: autoRenew ? 'Auto-renewal enabled' : 'Auto-renewal disabled',
    });
    await engagement.save();

    res.json({ message: `Auto-renewal ${autoRenew ? 'enabled' : 'disabled'}`, engagement });
  } catch (error: any) {
    console.error('Update auto-renew error:', error);
    res.status(500).json({ message: 'Failed to update auto-renewal setting' });
  }
};

// @desc    Get renewal status
// @route   GET /api/engagements/:id/renewal-status
export const getRenewalStatus = async (req: AuthRequest, res: Response) => {
  try {
    const engagement = await Engagement.findById(req.params.id);

    if (!engagement) {
      return res.status(404).json({ message: 'Engagement not found' });
    }

    // Check authorization
    if (engagement.lawyerId.toString() !== req.user?._id.toString() &&
        engagement.clientId.toString() !== req.user?._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const now = new Date();
    const daysUntilEnd = Math.ceil((engagement.endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

    res.json({
      autoRenew: engagement.autoRenew,
      endDate: engagement.endDate,
      daysUntilEnd,
      canRenew: engagement.status === 'active' && engagement.autoRenew,
      lastRenewalStatus: engagement.statusHistory
        .filter(h => h.status.includes('renewal') || h.status.includes('auto_renew'))
        .slice(-1)[0] || null,
    });
  } catch (error: any) {
    console.error('Get renewal status error:', error);
    res.status(500).json({ message: 'Failed to fetch renewal status' });
  }
};