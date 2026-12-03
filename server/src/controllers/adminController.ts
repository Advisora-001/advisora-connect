import { Response } from 'express';
import mongoose from 'mongoose';
import User from '../models/User';
import LawyerProfile from '../models/LawyerProfile';
import Lead from '../models/Lead';
import Subscription from '../models/Subscription';
import PaymentRecord from '../models/PaymentRecord';
import PayoutRequest from '../models/PayoutRequest';
import Wallet from '../models/Wallet';
import { AuthRequest } from '../middleware/auth';

// @desc    Get all lawyer verifications (pending, verified, rejected) for the board
// @route   GET /api/admin/lawyers/pending
const getPendingVerifications = async (_req: AuthRequest, res: Response) => {
  try {
    const lawyers = await LawyerProfile.find()
      .populate('userId', 'firstName lastName email phone createdAt')
      .sort({ createdAt: -1 });

    res.json({ count: lawyers.length, lawyers });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Approve or reject lawyer verification
// @route   PUT /api/admin/lawyers/:id/verify
const verifyLawyer = async (req: AuthRequest, res: Response) => {
  try {
    const { status } = req.body; // 'verified' | 'rejected'

    const profile = await LawyerProfile.findByIdAndUpdate(
      req.params.id,
      {
        verificationStatus: status,
        verificationBadge: status === 'verified',
      },
      { new: true }
    );

    if (!profile) {
      return res.status(404).json({ message: 'Lawyer profile not found' });
    }

    res.json({ message: `Lawyer ${status} successfully`, profile });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get all users (admin)
// @route   GET /api/admin/users
const getUsers = async (_req: AuthRequest, res: Response) => {
  try {
    const users = await User.find().sort({ createdAt: -1 });
    res.json({ count: users.length, users });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Suspend/activate user
// @route   PUT /api/admin/users/:id/toggle-status
const toggleUserStatus = async (req: AuthRequest, res: Response) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    user.isActive = !user.isActive;
    await user.save();

    res.json({ message: `User ${user.isActive ? 'activated' : 'suspended'}`, user });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get admin dashboard analytics
// @route   GET /api/admin/analytics
const getAnalytics = async (_req: AuthRequest, res: Response) => {
  try {
    const totalLawyers = await LawyerProfile.countDocuments();
    const verifiedLawyers = await LawyerProfile.countDocuments({ verificationStatus: 'verified' });
    const pendingLawyers = await LawyerProfile.countDocuments({ verificationStatus: 'pending' });
    const totalClients = await User.countDocuments({ role: 'client' });
    const totalLeads = await Lead.countDocuments();
    const paidLeads = await Lead.countDocuments({ paymentStatus: 'paid' });
    const activeSubscriptions = await Subscription.countDocuments({ status: 'active' });
    const featuredActive = await LawyerProfile.countDocuments({ 'featuredListing.isActive': true });

    res.json({
      totalLawyers,
      verifiedLawyers,
      pendingLawyers,
      totalClients,
      totalLeads,
      paidLeads,
      activeSubscriptions,
      featuredActive,
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get lawyer profile by ID — works with both LawyerProfile._id and User._id
// @route   GET /api/admin/lawyers/:id
const getLawyerProfile = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    // Try to find the lawyer profile by either its own _id or the associated userId
    // This supports both the Verifications tab (which sends profile._id) and the Users tab (which sends user._id)
    const profile = await LawyerProfile.findOne({
      $or: [
        { _id: id },
        { userId: id },
      ],
    }).populate('userId', 'firstName lastName email phone createdAt isActive');

    if (!profile) {
      return res.status(404).json({ message: 'Lawyer profile not found' });
    }

    res.json(profile);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get all payout requests
// @route   GET /api/admin/payouts
const getPayouts = async (_req: AuthRequest, res: Response) => {
  try {
    const PayoutRequest = await import('../models/PayoutRequest').then(m => m.default);
    const payouts = await PayoutRequest.find()
      .populate('lawyerId', 'barNumber city state')
      .populate({ path: 'lawyerId', populate: { path: 'userId', select: 'firstName lastName email' } })
      .sort({ createdAt: -1 });

    res.json({ count: payouts.length, payouts });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Approve/reject/process a payout request
// @route   PUT /api/admin/payouts/:id
const processPayout = async (req: AuthRequest, res: Response) => {
  let session: mongoose.ClientSession | undefined;
  try {
    const { status, adminNote } = req.body;
    if (!['approved', 'rejected', 'processed'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status. Use: approved, rejected, or processed' });
    }

    const expectedStatus = status === 'processed' ? 'approved' : 'pending';
    const transactionSession = await mongoose.startSession();
    session = transactionSession;
    let updatedPayout: InstanceType<typeof PayoutRequest> | undefined;

    await transactionSession.withTransaction(async () => {
      const payout = await PayoutRequest.findById(req.params.id).session(transactionSession);
      if (!payout) {
        throw new PayoutProcessingError('Payout request not found', 404);
      }
      if (payout.status !== expectedStatus) {
        throw new PayoutProcessingError(
          `Payout cannot transition from ${payout.status} to ${status}`,
          409
        );
      }

      if (status === 'rejected' || status === 'processed') {
        const wallet = await Wallet.findById(payout.walletId).session(transactionSession);
        if (!wallet) {
          throw new PayoutProcessingError('Payout wallet not found', 409);
        }
        if (wallet.pendingBalance < payout.amount) {
          throw new PayoutProcessingError('Payout amount exceeds the pending wallet balance', 409);
        }

        wallet.pendingBalance -= payout.amount;
        if (status === 'rejected') {
          wallet.balance += payout.amount;
          wallet.transactions.push({
            type: 'credit',
            amount: payout.amount,
            description: 'Payout rejected - refunded',
            payoutRequestId: payout._id,
          });
        } else {
          wallet.transactions.push({
            type: 'debit',
            amount: payout.amount,
            description: 'Payout processed',
            payoutRequestId: payout._id,
          });
        }
        await wallet.save({ session: transactionSession });
      }

      payout.status = status;
      if (typeof adminNote === 'string') payout.adminNote = adminNote;
      if (status === 'processed') payout.processedAt = new Date();
      await payout.save({ session: transactionSession });
      updatedPayout = payout;
    });

    if (!updatedPayout) {
      throw new Error('Payout transaction completed without an updated request');
    }

    res.json({ message: `Payout ${status}`, payout: updatedPayout });
  } catch (error) {
    if (error instanceof PayoutProcessingError) {
      return res.status(error.statusCode).json({ message: error.message });
    }
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  } finally {
    await session?.endSession();
  }
};

class PayoutProcessingError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number
  ) {
    super(message);
  }
}

// @desc    Get revenue / payment transaction data
// @route   GET /api/admin/revenue
const getRevenue = async (_req: AuthRequest, res: Response) => {
  try {
    // Fetch all completed consultation payments populated with lawyer + client
    const transactions = await PaymentRecord.find({ status: 'completed' })
      .populate({ path: 'lawyerId', populate: { path: 'userId', select: 'firstName lastName email' } })
      .populate('clientId', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .limit(200);

    // Summary totals
    const totalRevenue = transactions.reduce((sum, t) => sum + (t.amount || 0), 0);
    const totalPlatformFees = transactions.reduce((sum, t) => sum + (t.platformFee || 0), 0);
    const totalLawyerPayouts = transactions.reduce((sum, t) => sum + (t.lawyerAmount || 0), 0);

    // Subscription revenue
    const subscriptions = await Subscription.find().populate('userId', 'firstName lastName email').sort({ createdAt: -1 });
    const totalSubscriptionRevenue = subscriptions.reduce((sum, s) => sum + (s.amount || 0), 0);

    // Pending payout total
    const PayoutRequest = await import('../models/PayoutRequest').then(m => m.default);
    const pendingPayouts = await PayoutRequest.find({ status: 'pending' });
    const totalPendingPayouts = pendingPayouts.reduce((sum, p) => sum + (p.amount || 0), 0);

    res.json({
      transactions,
      subscriptions,
      summary: {
        totalRevenue: totalRevenue + totalSubscriptionRevenue,
        totalConsultationRevenue: totalRevenue,
        totalPlatformFees,
        totalLawyerPayouts,
        totalSubscriptionRevenue,
        totalPendingPayouts,
        transactionCount: transactions.length,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export { getPendingVerifications, verifyLawyer, getUsers, toggleUserStatus, getAnalytics, getLawyerProfile, getPayouts, processPayout, getRevenue };
