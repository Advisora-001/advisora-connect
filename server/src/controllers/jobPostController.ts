import { Request, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import JobPost from '../models/JobPost';
import Proposal from '../models/Proposal';
import LawyerProfile from '../models/LawyerProfile';
import Lead from '../models/Lead';
import { getPaystackService } from '../services/paystack';
import { createNotification } from './notificationController';

const LEAD_FEE_AMOUNT = Number(process.env.LEAD_FEE_AMOUNT) || 5000;

// @desc    Create a new legal job post
// @route   POST /api/jobs
export const createJobPost = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    const user = req.user;
    if (user?.role !== 'client') {
      return res.status(403).json({ message: 'Only clients can post legal jobs' });
    }

    const {
      title,
      practiceArea,
      location,
      description,
      feeStructure,
      budgetRange,
      timelineUrgency,
      clientCategory,
    } = req.body;

    // Validation
    if (!title || !practiceArea || !location || !description || !feeStructure || !budgetRange || !timelineUrgency) {
      return res.status(400).json({ message: 'All required fields must be provided' });
    }

    const validPracticeAreas = ['Corporate', 'Family', 'Property/Real Estate', 'Employment', 'Litigation', 'IP'];
    if (!validPracticeAreas.includes(practiceArea)) {
      return res.status(400).json({ message: 'Invalid practice area' });
    }

    const validFeeStructures = ['Flat Fee', 'Hourly', 'Retainer'];
    if (!validFeeStructures.includes(feeStructure)) {
      return res.status(400).json({ message: 'Invalid fee structure' });
    }

    const validTimelines = ['ASAP', 'Within 1 Week', '1-2 Weeks', '1 Month', '2+ Months'];
    if (!validTimelines.includes(timelineUrgency)) {
      return res.status(400).json({ message: 'Invalid timeline' });
    }

    const jobPost = await JobPost.create({
      title,
      practiceArea,
      location,
      description,
      feeStructure,
      budgetRange,
      timelineUrgency,
      clientCategory: clientCategory || 'Individual',
      clientId: userId,
    });

    res.status(201).json({
      message: 'Legal job posted successfully',
      jobPost,
    });
  } catch (error: any) {
    console.error('Create job post error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc    Get client's job posts
// @route   GET /api/jobs/my-jobs
export const getMyJobPosts = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    const { status } = req.query;

    const query: any = { clientId: userId };
    if (status && typeof status === 'string') {
      query.status = status;
    }

    const jobPosts = await JobPost.find(query)
      .sort({ createdAt: -1 })
      .populate('hiredLawyerId', 'userId');

    // Populate proposal counts
    const postsWithProposals = await Promise.all(jobPosts.map(async (post) => {
      const proposalsCount = await Proposal.countDocuments({ jobPostId: post._id });
      return {
        ...post.toObject(),
        proposalsCount,
      };
    }));

    res.json({ count: postsWithProposals.length, jobPosts: postsWithProposals });
  } catch (error: any) {
    console.error('Get my job posts error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get single job post details (for client)
// @route   GET /api/jobs/:id
export const getJobPostById = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    const jobPost = await JobPost.findById(req.params.id);
    if (!jobPost) {
      return res.status(404).json({ message: 'Job post not found' });
    }

    // Check ownership
    if (jobPost.clientId.toString() !== userId.toString() && req.user?.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const proposals = await Proposal.find({ jobPostId: jobPost._id })
      .populate('lawyerId', 'userId specialization city state yearsOfExperience rating reviewCount photo')
      .sort({ createdAt: -1 });

    res.json({ jobPost, proposals });
  } catch (error: any) {
    console.error('Get job post error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update job post (client can edit before proposals)
// @route   PUT /api/jobs/:id
export const updateJobPost = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    const jobPost = await JobPost.findById(req.params.id);
    if (!jobPost) {
      return res.status(404).json({ message: 'Job post not found' });
    }

    if (jobPost.clientId.toString() !== userId.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    // Only allow updates if no proposals yet
    if (jobPost.proposalsCount > 0) {
      return res.status(400).json({ message: 'Cannot edit job post with existing proposals' });
    }

    const allowedFields = ['title', 'practiceArea', 'location', 'description', 'feeStructure', 'budgetRange', 'timelineUrgency', 'clientCategory'];
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        (jobPost as any)[field] = req.body[field];
      }
    });

    await jobPost.save();
    res.json({ message: 'Job post updated', jobPost });
  } catch (error: any) {
    console.error('Update job post error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Close job post
// @route   PUT /api/jobs/:id/close
export const closeJobPost = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    const { reason } = req.body;

    const jobPost = await JobPost.findById(req.params.id);
    if (!jobPost) {
      return res.status(404).json({ message: 'Job post not found' });
    }

    if (jobPost.clientId.toString() !== userId.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    jobPost.status = 'Closed';
    await jobPost.save();

    res.json({ message: 'Job post closed', jobPost });
  } catch (error: any) {
    console.error('Close job post error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get public job posts (for lawyer job board)
// @route   GET /api/jobs
export const getPublicJobPosts = async (req: Request, res: Response) => {
  try {
    const { practiceArea, location, feeStructure, timeline, minBudget, maxBudget, page = 1, limit = 20 } = req.query;

    const query: any = { status: { $in: ['Active', 'Proposals Received'] } };

    if (practiceArea) query.practiceArea = practiceArea;
    if (location) query.location = { $regex: location, $options: 'i' };
    if (feeStructure) query.feeStructure = feeStructure;
    if (timeline) query.timelineUrgency = timeline;

    const skip = (Number(page) - 1) * Number(limit);

    const [jobPosts, total] = await Promise.all([
      JobPost.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit))
        .select('-clientId'), // Don't expose client info
      JobPost.countDocuments(query),
    ]);

    // Add proposal counts
    const postsWithCounts = await Promise.all(jobPosts.map(async (post) => {
      const proposalsCount = await Proposal.countDocuments({ jobPostId: post._id });
      return {
        ...post.toObject(),
        proposalsCount,
      };
    }));

    res.json({
      count: postsWithCounts.length,
      total,
      page: Number(page),
      pages: Math.ceil(total / Number(limit)),
      jobPosts: postsWithCounts,
    });
  } catch (error: any) {
    console.error('Get public job posts error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Lawyer submits proposal on job post
// @route   POST /api/jobs/:id/proposals
export const submitProposal = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    const user = req.user;
    if (user?.role !== 'lawyer' && user?.role !== 'professional') {
      return res.status(403).json({ message: 'Only lawyers can submit proposals' });
    }

    const profile = await LawyerProfile.findOne({ userId });
    if (!profile) {
      return res.status(404).json({ message: 'Lawyer profile not found' });
    }

    if (profile.verificationStatus !== 'verified') {
      return res.status(403).json({ message: 'Profile must be verified to submit proposals' });
    }

    const jobPost = await JobPost.findById(req.params.id);
    if (!jobPost) {
      return res.status(404).json({ message: 'Job post not found' });
    }

    if (jobPost.status !== 'Active' && jobPost.status !== 'Proposals Received') {
      return res.status(400).json({ message: 'Job post is no longer accepting proposals' });
    }

    // Check if lawyer already submitted proposal
    const existingProposal = await Proposal.findOne({ jobPostId: jobPost._id, lawyerId: profile._id });
    if (existingProposal) {
      return res.status(400).json({ message: 'You have already submitted a proposal for this job' });
    }

    const {
      proposedFee,
      proposedStructure,
      turnaroundTime,
      coverNote,
    } = req.body;

    if (!proposedFee || !proposedStructure || !turnaroundTime || !coverNote) {
      return res.status(400).json({ message: 'All proposal fields are required' });
    }

    if (coverNote.length < 50 || coverNote.length > 500) {
      return res.status(400).json({ message: 'Cover note must be between 50 and 500 characters' });
    }

    // Create proposal
    const proposal = await Proposal.create({
      jobPostId: jobPost._id,
      lawyerId: profile._id,
      proposedFee,
      proposedStructure,
      turnaroundTime,
      coverNote,
      leadFee: LEAD_FEE_AMOUNT,
      leadFeeStatus: 'unpaid',
    });

    // Update job post
    jobPost.proposalsCount += 1;
    jobPost.status = 'Proposals Received';
    await jobPost.save();

    // Notify client
    try {
      await createNotification(
        jobPost.clientId.toString(),
        'new_proposal',
        'New Proposal Received',
        `A lawyer has submitted a proposal for "${jobPost.title}"`,
        `/dashboard/client/jobs/${jobPost._id}`
      );
    } catch {}

    res.status(201).json({
      message: 'Proposal submitted successfully',
      proposal,
    });
  } catch (error: any) {
    console.error('Submit proposal error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc    Get proposals for a job post (client view)
// @route   GET /api/jobs/:id/proposals
export const getJobProposals = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    const jobPost = await JobPost.findById(req.params.id);
    if (!jobPost) {
      return res.status(404).json({ message: 'Job post not found' });
    }

    if (jobPost.clientId.toString() !== userId.toString() && req.user?.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const proposals = await Proposal.find({ jobPostId: jobPost._id })
      .populate('lawyerId', 'userId specialization city state yearsOfExperience rating reviewCount photo bio services')
      .sort({ createdAt: -1 });

    res.json({ count: proposals.length, proposals });
  } catch (error: any) {
    console.error('Get job proposals error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Client accepts a proposal
// @route   PUT /api/jobs/:jobId/proposals/:proposalId/accept
export const acceptProposal = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    const { jobId, proposalId } = req.params;

    const jobPost = await JobPost.findById(jobId);
    if (!jobPost) {
      return res.status(404).json({ message: 'Job post not found' });
    }

    if (jobPost.clientId.toString() !== userId.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const proposal = await Proposal.findById(proposalId);
    if (!proposal) {
      return res.status(404).json({ message: 'Proposal not found' });
    }

    if (proposal.jobPostId.toString() !== jobId) {
      return res.status(400).json({ message: 'Proposal does not belong to this job' });
    }

    if (proposal.status !== 'pending' && proposal.status !== 'under-review') {
      return res.status(400).json({ message: 'Proposal cannot be accepted' });
    }

    // Update proposal
    proposal.status = 'accepted';
    await proposal.save();

    // Update job post
    jobPost.status = 'Hired';
    jobPost.hiredProposalId = proposal._id;
    jobPost.hiredLawyerId = proposal.lawyerId;
    await jobPost.save();

    // Decline other proposals
    await Proposal.updateMany(
      { jobPostId: jobId, _id: { $ne: proposalId }, status: { $in: ['pending', 'under-review'] } },
      { status: 'declined' }
    );

    // Notify lawyer
    try {
      await createNotification(
        proposal.lawyerId.toString(),
        'proposal_accepted',
        'Proposal Accepted',
        `Your proposal for "${jobPost.title}" was accepted!`,
        `/dashboard/professional?section=enquiries`
      );
    } catch {}

    // Create lead for pay-per-lead flow
    const lead = await Lead.create({
      lawyerId: proposal.lawyerId,
      clientId: jobPost.clientId,
      enquiryMessage: `Hired via job post: ${jobPost.title}`,
      leadFee: LEAD_FEE_AMOUNT,
      platformFee: LEAD_FEE_AMOUNT,
      leadType: 'consultation',
      clientName: jobPost.clientId.toString(), // Will be populated
      clientEmail: req.user?.email || '',
      status: 'accepted',
    });

    res.json({
      message: 'Proposal accepted',
      proposal,
      leadId: lead._id,
    });
  } catch (error: any) {
    console.error('Accept proposal error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc    Client declines a proposal
// @route   PUT /api/jobs/:jobId/proposals/:proposalId/decline
export const declineProposal = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    const { jobId, proposalId } = req.params;
    const { response } = req.body; // Optional feedback

    const jobPost = await JobPost.findById(jobId);
    if (!jobPost) {
      return res.status(404).json({ message: 'Job post not found' });
    }

    if (jobPost.clientId.toString() !== userId.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const proposal = await Proposal.findById(proposalId);
    if (!proposal) {
      return res.status(404).json({ message: 'Proposal not found' });
    }

    proposal.status = 'declined';
    if (response) proposal.clientResponse = response;
    await proposal.save();

    // Check if all proposals are declined
    const remainingProposals = await Proposal.countDocuments({
      jobPostId: jobId,
      status: { $in: ['pending', 'under-review'] },
    });

    if (remainingProposals === 0) {
      jobPost.status = 'Active';
      await jobPost.save();
    }

    res.json({ message: 'Proposal declined', proposal });
  } catch (error: any) {
    console.error('Decline proposal error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Lawyer withdraws their proposal
// @route   PUT /api/jobs/:jobId/proposals/:proposalId/withdraw
export const withdrawProposal = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    const { jobId, proposalId } = req.params;

    const proposal = await Proposal.findById(proposalId);
    if (!proposal) {
      return res.status(404).json({ message: 'Proposal not found' });
    }

    if (proposal.jobPostId.toString() !== jobId) {
      return res.status(400).json({ message: 'Proposal does not belong to this job' });
    }

    const profile = await LawyerProfile.findOne({ userId });
    if (!profile) {
      return res.status(404).json({ message: 'Lawyer profile not found' });
    }

    if (proposal.lawyerId.toString() !== profile._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (proposal.status !== 'pending' && proposal.status !== 'under-review') {
      return res.status(400).json({ message: 'Cannot withdraw proposal' });
    }

    proposal.status = 'withdrawn';
    await proposal.save();

    // Update job post proposal count
    const jobPost = await JobPost.findById(jobId);
    if (!jobPost) {
      return res.status(404).json({ message: 'Job post not found' });
    }

    jobPost.proposalsCount = Math.max(0, jobPost.proposalsCount - 1);
    if (jobPost.proposalsCount === 0) {
      jobPost.status = 'Active';
    }
    await jobPost.save();

    res.json({ message: 'Proposal withdrawn', proposal });
  } catch (error: any) {
    console.error('Withdraw proposal error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get lawyer's submitted proposals
// @route   GET /api/jobs/my-proposals
export const getMyProposals = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    const profile = await LawyerProfile.findOne({ userId });
    if (!profile) {
      return res.status(404).json({ message: 'Lawyer profile not found' });
    }

    const { status } = req.query;

    const query: any = { lawyerId: profile._id };
    if (status && typeof status === 'string') {
      query.status = status;
    }

    const proposals = await Proposal.find(query)
      .populate('jobPostId', 'title practiceArea location budgetRange timelineUrgency status')
      .sort({ createdAt: -1 });

    res.json({ count: proposals.length, proposals });
  } catch (error: any) {
    console.error('Get my proposals error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

export { LEAD_FEE_AMOUNT };