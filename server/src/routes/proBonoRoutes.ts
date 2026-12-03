import { NextFunction, Request, Response, Router } from 'express';
import multer from 'multer';
import { authenticate, authorize } from '../middleware/auth';
import {
  submitProBonoApplication,
  getProBonoApplication,
  registerVolunteerLawyer,
  getAdminProBonoApplications,
  getAdminProBonoApplication,
  updateProBonoApplication,
  getAdminVolunteerLawyers,
  getAdminVolunteerLawyer,
  updateVolunteerLawyer,
  getProBonoStats,
} from '../controllers/proBonoController';

const router = Router();

const allowedDocumentTypes = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

const supportingDocumentUpload = multer({
  storage: multer.memoryStorage(),
  limits: { files: 5, fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    if (!allowedDocumentTypes.has(file.mimetype)) {
      return callback(new Error('Only PDF, JPG, PNG, DOC, and DOCX files are allowed'));
    }
    callback(null, true);
  },
}).array('supportingDocuments', 5);

const parseSupportingDocuments = (req: Request, res: Response, next: NextFunction) => {
  supportingDocumentUpload(req, res, (error) => {
    if (error) {
      return res.status(400).json({ message: error.message });
    }
    next();
  });
};

// Public routes
router.post('/apply', parseSupportingDocuments, submitProBonoApplication);
router.post('/volunteer', registerVolunteerLawyer);
router.get('/application/:id', getProBonoApplication);

// Admin routes
router.use('/admin', authenticate, authorize('admin'));
router.get('/admin/stats', getProBonoStats);
router.get('/admin/applications', getAdminProBonoApplications);
router.get('/admin/applications/:id', getAdminProBonoApplication);
router.put('/admin/applications/:id', updateProBonoApplication);
router.get('/admin/volunteers', getAdminVolunteerLawyers);
router.get('/admin/volunteers/:id', getAdminVolunteerLawyer);
router.put('/admin/volunteers/:id', updateVolunteerLawyer);

export default router;