import { Router } from 'express';
import {
  createJobPost,
  getMyJobPosts,
  getJobPostById,
  updateJobPost,
  closeJobPost,
  getPublicJobPosts,
  submitProposal,
  getJobProposals,
  acceptProposal,
  declineProposal,
  withdrawProposal,
  getMyProposals,
} from '../controllers/jobPostController';
import { protect, authorize } from '../middleware/auth';

const router = Router();

// Client routes
router.post('/', protect, authorize('client'), createJobPost);
router.get('/my-jobs', protect, authorize('client'), getMyJobPosts);
router.get('/my-proposals', protect, authorize('lawyer', 'professional'), getMyProposals);
router.get('/:id', protect, getJobPostById);
router.put('/:id', protect, authorize('client'), updateJobPost);
router.put('/:id/close', protect, authorize('client'), closeJobPost);

// Public job board (for lawyers)
router.get('/', getPublicJobPosts);

// Proposal routes (client side)
router.get('/:id/proposals', protect, authorize('client'), getJobProposals);
router.put('/:jobId/proposals/:proposalId/accept', protect, authorize('client'), acceptProposal);
router.put('/:jobId/proposals/:proposalId/decline', protect, authorize('client'), declineProposal);

// Proposal routes (lawyer side)
router.post('/:id/proposals', protect, authorize('lawyer', 'professional'), submitProposal);
router.put('/:jobId/proposals/:proposalId/withdraw', protect, authorize('lawyer', 'professional'), withdrawProposal);

export default router;