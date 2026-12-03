import { Request, Response } from 'express';
import { createHash, randomBytes } from 'crypto';
import { AuthRequest } from '../middleware/auth';
import ProBonoApplication from '../models/ProBonoApplication';
import VolunteerLawyer from '../models/VolunteerLawyer';
import User from '../models/User';
import { createNotification } from './notificationController';
import {
  sendProBonoApplicationEmail,
  sendProBonoApplicationStatusEmail,
  sendVolunteerRegistrationEmail,
  sendVolunteerStatusEmail,
} from '../services/email';
import { getCloudinaryService } from '../services/cloudinary';

const hashStatusToken = (token: string) => createHash('sha256').update(token).digest('hex');

const addPrivateDocumentLinks = (application: any) => {
  const data = application.toObject();
  const documents = data.supportingDocuments || [];
  const cloudinary = documents.some((document: any) => document.publicId)
    ? getCloudinaryService()
    : undefined;

  data.supportingDocuments = documents.map((document: any) => ({
    fileName: document.fileName,
    fileType: document.fileType,
    fileSize: document.fileSize,
    uploadedAt: document.uploadedAt,
    fileUrl: document.publicId && document.fileFormat && cloudinary
      ? cloudinary.getPrivateDownloadUrl(
          document.publicId,
          document.fileFormat,
          new Date(Date.now() + 15 * 60 * 1000)
        )
      : undefined,
  }));

  return data;
};

// ============================================
// Pro Bono Application (Public)
// ============================================

// @desc    Submit pro bono application
// @route   POST /api/pro-bono/apply
export const submitProBonoApplication = async (req: Request, res: Response) => {
  const uploadedDocuments: Array<{
    fileName: string;
    publicId: string;
    fileFormat: string;
    fileType: string;
    fileSize: number;
    uploadedAt: Date;
  }> = [];
  let cloudinary: ReturnType<typeof getCloudinaryService> | undefined;

  try {
    const {
      firstName,
      lastName,
      email,
      phone,
      dateOfBirth,
      gender,
      address,
      city,
      state,
      country,
      employmentStatus,
      monthlyIncome,
      dependantsCount,
      financialHardshipDetails,
      legalIssueCategory,
      legalIssueDescription,
      urgencyLevel,
      hasExistingLegalProceedings,
      existingProceedingsDetails,
      consentToShareInfo,
      consentToContact,
      declarationOfTruth,
    } = req.body;
    const hasExistingProceedings =
      hasExistingLegalProceedings === true || hasExistingLegalProceedings === 'true';

    // Validate required fields
    const requiredFields = [
      'firstName', 'lastName', 'email', 'phone', 'address', 'city', 'state',
      'employmentStatus', 'financialHardshipDetails', 'legalIssueCategory',
      'legalIssueDescription', 'consentToShareInfo', 'consentToContact', 'declarationOfTruth'
    ];

    for (const field of requiredFields) {
      if (!req.body[field] && field !== 'monthlyIncome' && field !== 'dateOfBirth' && field !== 'gender') {
        return res.status(400).json({ message: `${field} is required` });
      }
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ message: 'Invalid email format' });
    }

    const hasAcceptedDeclarations = [consentToShareInfo, consentToContact, declarationOfTruth]
      .every((value) => value === true || value === 'true');
    if (!hasAcceptedDeclarations) {
      return res.status(400).json({ message: 'All declarations must be accepted' });
    }

    const files = (req.files as Express.Multer.File[] | undefined) || [];
    if (files.length > 0) {
      cloudinary = getCloudinaryService();
      const uploadBatchId = randomBytes(12).toString('hex');

      for (const file of files) {
        const uploaded = await cloudinary.uploadBuffer(file.buffer, {
          folder: `advisora/pro-bono/${uploadBatchId}`,
          resource_type: 'raw',
          type: 'authenticated',
          access_mode: 'authenticated',
        });

        if (!uploaded) {
          throw new Error(`Could not upload supporting document ${file.originalname}`);
        }

        uploadedDocuments.push({
          fileName: file.originalname,
          publicId: uploaded.public_id,
          fileFormat: uploaded.format || file.originalname.split('.').pop()?.toLowerCase() || 'bin',
          fileType: file.mimetype,
          fileSize: file.size,
          uploadedAt: new Date(),
        });
      }
    }

    const statusToken = randomBytes(32).toString('hex');

    // Create application
    const application = await ProBonoApplication.create({
      firstName,
      lastName,
      email,
      phone,
      dateOfBirth,
      gender,
      address,
      city,
      state,
      country: country || 'Nigeria',
      employmentStatus,
      monthlyIncome,
      dependantsCount: dependantsCount || 0,
      financialHardshipDetails,
      legalIssueCategory,
      legalIssueDescription,
      urgencyLevel: urgencyLevel || 'medium',
      hasExistingLegalProceedings: hasExistingProceedings,
      existingProceedingsDetails,
      supportingDocuments: uploadedDocuments,
      statusAccessTokenHash: hashStatusToken(statusToken),
      consentToShareInfo: consentToShareInfo === true || consentToShareInfo === 'true',
      consentToContact: consentToContact === true || consentToContact === 'true',
      declarationOfTruth: declarationOfTruth === true || declarationOfTruth === 'true',
      status: 'submitted',
      submittedAt: new Date(),
    });

    // Send confirmation email to applicant
    try {
      const emailSent = await sendProBonoApplicationEmail(
        email,
        firstName,
        application._id.toString(),
        statusToken
      );
      if (!emailSent) {
        console.error('Failed to send pro bono application confirmation email:', email);
      }
    } catch (emailError) {
      console.error('Failed to send application confirmation email:', emailError);
    }

    // Notify admins
    try {
      const admins = await User.find({ role: 'admin', isActive: true });
      for (const admin of admins) {
        await createNotification(
          admin._id.toString(),
          'pro_bono_application',
          'New Pro Bono Application',
          `${firstName} ${lastName} submitted a pro bono application for ${legalIssueCategory}`,
          '/admin'
        );
      }
    } catch (notifError) {
      console.error('Failed to notify admins:', notifError);
    }

    res.status(201).json({
      message: 'Application submitted successfully. Our team will review and contact you within 5 business days.',
      applicationId: application._id,
      statusToken,
    });
  } catch (error: any) {
    if (cloudinary && uploadedDocuments.length > 0) {
      const cleanup = await Promise.allSettled(
        uploadedDocuments.map((document) =>
          cloudinary!.deleteUpload(document.publicId, 'raw', 'authenticated')
        )
      );
      cleanup.forEach((result) => {
        if (result.status === 'rejected' || !result.value) {
          console.error('Failed to clean up an incomplete pro bono document upload:', result);
        }
      });
    }
    console.error('Submit pro bono application error:', error);
    res.status(500).json({ message: 'Failed to submit application', error: process.env.NODE_ENV === 'development' ? error.message : undefined });
  }
};

// @desc    Get pro bono application status (for applicant)
// @route   GET /api/pro-bono/application/:id
export const getProBonoApplication = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    if (!/^[a-f0-9]{24}$/i.test(id) || !/^[a-f0-9]{64}$/i.test(token)) {
      return res.status(404).json({ message: 'Application not found' });
    }

    const application = await ProBonoApplication.findOne({
      _id: id,
      statusAccessTokenHash: hashStatusToken(token),
    }).select('status submittedAt updatedAt');

    if (!application) {
      return res.status(404).json({ message: 'Application not found' });
    }

    res.json({ application });
  } catch (error: any) {
    console.error('Get pro bono application error:', error);
    res.status(500).json({ message: 'Failed to fetch application' });
  }
};

// ============================================
// Volunteer Lawyer Registration (Public)
// ============================================

// @desc    Register as volunteer lawyer
// @route   POST /api/pro-bono/volunteer
export const registerVolunteerLawyer = async (req: Request, res: Response) => {
  try {
    const {
      firstName,
      lastName,
      email,
      phone,
      licenseType,
      licenseNumber,
      licensingBody,
      yearOfCall,
      jurisdiction,
      isCurrentlyPracticing,
      practiceAreas,
      preferredCategories,
      maxCasesPerMonth,
      availabilityHoursPerWeek,
      preferredConsultationModes,
      languages,
      commitmentLevel,
      willingToMentor,
      noDisciplinaryActions,
      noConflictsOfInterest,
      understandsProBonoObligations,
      professionalIndemnityInsurance,
    } = req.body;

    // Validate required fields
    const requiredFields = [
      'firstName', 'lastName', 'email', 'phone', 'licenseType', 'licenseNumber',
      'licensingBody', 'yearOfCall', 'jurisdiction', 'practiceAreas',
      'preferredCategories', 'noDisciplinaryActions', 'noConflictsOfInterest',
      'understandsProBonoObligations'
    ];

    for (const field of requiredFields) {
      if (!req.body[field] && field !== 'willingToMentor' && field !== 'professionalIndemnityInsurance') {
        return res.status(400).json({ message: `${field} is required` });
      }
    }

    // Validate email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ message: 'Invalid email format' });
    }

    // Validate declarations
    if (!noDisciplinaryActions || !noConflictsOfInterest || !understandsProBonoObligations) {
      return res.status(400).json({ message: 'All professional declarations must be accepted' });
    }

    // Check for existing registration
    const existing = await VolunteerLawyer.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ message: 'A volunteer registration with this email already exists' });
    }

    // Create volunteer registration
    const volunteer = await VolunteerLawyer.create({
      firstName,
      lastName,
      email: email.toLowerCase(),
      phone,
      licenseType,
      licenseNumber,
      licensingBody,
      yearOfCall,
      jurisdiction: jurisdiction || 'Nigeria',
      isCurrentlyPracticing: isCurrentlyPracticing !== false,
      practiceAreas: practiceAreas || [],
      preferredCategories: preferredCategories || [],
      maxCasesPerMonth: maxCasesPerMonth || 2,
      availabilityHoursPerWeek: availabilityHoursPerWeek || 5,
      preferredConsultationModes: preferredConsultationModes || ['video'],
      languages: languages || [],
      commitmentLevel: commitmentLevel || 'regular',
      willingToMentor: willingToMentor || false,
      noDisciplinaryActions,
      noConflictsOfInterest,
      understandsProBonoObligations,
      professionalIndemnityInsurance: professionalIndemnityInsurance || false,
      status: 'pending',
    });

    // Send confirmation email
    try {
      await sendVolunteerRegistrationEmail(email, firstName, volunteer._id.toString());
    } catch (emailError) {
      console.error('Failed to send volunteer confirmation email:', emailError);
    }

    // Notify admins
    try {
      const admins = await User.find({ role: 'admin', isActive: true });
      for (const admin of admins) {
        await createNotification(
          admin._id.toString(),
          'volunteer_registration',
          'New Volunteer Lawyer Registration',
          `${firstName} ${lastName} registered as a volunteer lawyer`,
          '/admin'
        );
      }
    } catch (notifError) {
      console.error('Failed to notify admins:', notifError);
    }

    res.status(201).json({
      message: 'Volunteer registration submitted successfully. Our team will review and contact you within 5 business days.',
      volunteerId: volunteer._id,
    });
  } catch (error: any) {
    console.error('Register volunteer lawyer error:', error);
    if (error.code === 11000) {
      return res.status(409).json({ message: 'A volunteer registration with this email already exists' });
    }
    res.status(500).json({ message: 'Failed to submit volunteer registration', error: process.env.NODE_ENV === 'development' ? error.message : undefined });
  }
};

// ============================================
// Admin Routes
// ============================================

// @desc    Get all pro bono applications (admin)
// @route   GET /api/admin/pro-bono/applications
export const getAdminProBonoApplications = async (req: AuthRequest, res: Response) => {
  try {
    const { status, category, urgency, page = 1, limit = 20 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const filter: any = {};
    if (status) filter.status = status;
    if (category) filter.legalIssueCategory = category;
    if (urgency) filter.urgencyLevel = urgency;

    const [applications, total] = await Promise.all([
      ProBonoApplication.find(filter)
        .populate('assignedVolunteerLawyer', 'firstName lastName email')
        .populate('reviewedBy', 'firstName lastName email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
      ProBonoApplication.countDocuments(filter),
    ]);

    res.json({
      applications: applications.map(addPrivateDocumentLinks),
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error: any) {
    console.error('Get admin pro bono applications error:', error);
    res.status(500).json({ message: 'Failed to fetch applications' });
  }
};

// @desc    Get single pro bono application (admin)
// @route   GET /api/admin/pro-bono/applications/:id
export const getAdminProBonoApplication = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const application = await ProBonoApplication.findById(id)
      .populate('assignedVolunteerLawyer')
      .populate('reviewedBy', 'firstName lastName email');

    if (!application) {
      return res.status(404).json({ message: 'Application not found' });
    }

    res.json({ application: addPrivateDocumentLinks(application) });
  } catch (error: any) {
    console.error('Get admin pro bono application error:', error);
    res.status(500).json({ message: 'Failed to fetch application' });
  }
};

// @desc    Update pro bono application status (admin)
// @route   PUT /api/admin/pro-bono/applications/:id
export const updateProBonoApplication = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { status, reviewNotes, assignedVolunteerLawyer, approvedScope, rejectionReason } = req.body;

    const application = await ProBonoApplication.findById(id);
    if (!application) {
      return res.status(404).json({ message: 'Application not found' });
    }
    const previousStatus = application.status;

    const validStatuses = ['under_review', 'more_info_needed', 'approved_consultation', 'approved_limited', 'approved_representation', 'rejected', 'withdrawn'];
    if (status && !validStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }

    // Update fields
    if (status) application.status = status;
    if (reviewNotes) application.reviewNotes = reviewNotes;
    if (assignedVolunteerLawyer) application.assignedVolunteerLawyer = assignedVolunteerLawyer;
    if (approvedScope) application.approvedScope = approvedScope;
    if (rejectionReason) application.rejectionReason = rejectionReason;
    if (status && status !== 'submitted' && status !== 'under_review') {
      application.reviewedBy = req.user?._id;
      application.reviewedAt = new Date();
    }

    await application.save();

    // Notify the applicant by email; pro bono applicants do not need a platform account.
    if (status && status !== previousStatus) {
      try {
        const statusMessages: Record<string, string> = {
          under_review: 'under review',
          more_info_needed: 'requires additional information',
          approved_consultation: 'approved for a free initial consultation',
          approved_limited: 'approved for limited-scope legal assistance',
          approved_representation: 'approved for legal representation',
          rejected: 'not approved at this time',
          withdrawn: 'withdrawn',
        };

        const emailSent = await sendProBonoApplicationStatusEmail(
          application.email,
          application.firstName,
          statusMessages[status],
          application._id.toString()
        );
        if (!emailSent) {
          console.error('Failed to send pro bono status update email:', application.email);
        }
      } catch (notifError) {
        console.error('Failed to email applicant about status update:', notifError);
      }
    }

    res.json({ message: 'Application updated successfully', application });
  } catch (error: any) {
    console.error('Update pro bono application error:', error);
    res.status(500).json({ message: 'Failed to update application' });
  }
};

// @desc    Get all volunteer lawyers (admin)
// @route   GET /api/admin/pro-bono/volunteers
export const getAdminVolunteerLawyers = async (req: AuthRequest, res: Response) => {
  try {
    const { status, category, page = 1, limit = 20 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const filter: any = {};
    if (status) filter.status = status;
    if (category) filter.preferredCategories = category;

    const [volunteers, total] = await Promise.all([
      VolunteerLawyer.find(filter)
        .populate('reviewedBy', 'firstName lastName email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
      VolunteerLawyer.countDocuments(filter),
    ]);

    res.json({
      volunteers,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error: any) {
    console.error('Get admin volunteer lawyers error:', error);
    res.status(500).json({ message: 'Failed to fetch volunteers' });
  }
};

// @desc    Get single volunteer lawyer (admin)
// @route   GET /api/admin/pro-bono/volunteers/:id
export const getAdminVolunteerLawyer = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const volunteer = await VolunteerLawyer.findById(id)
      .populate('reviewedBy', 'firstName lastName email')
      .populate('userId', 'firstName lastName email role');

    if (!volunteer) {
      return res.status(404).json({ message: 'Volunteer not found' });
    }

    res.json({ volunteer });
  } catch (error: any) {
    console.error('Get admin volunteer lawyer error:', error);
    res.status(500).json({ message: 'Failed to fetch volunteer' });
  }
};

// @desc    Update volunteer lawyer status (admin)
// @route   PUT /api/admin/pro-bono/volunteers/:id
export const updateVolunteerLawyer = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { status, reviewNotes } = req.body;

    const volunteer = await VolunteerLawyer.findById(id);
    if (!volunteer) {
      return res.status(404).json({ message: 'Volunteer not found' });
    }
    const previousStatus = volunteer.status;

    const validStatuses = ['approved', 'rejected', 'suspended', 'withdrawn'];
    if (status && !validStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }

    if (status) volunteer.status = status;
    if (reviewNotes) volunteer.reviewNotes = reviewNotes;
    if (status && status !== 'pending') {
      volunteer.reviewedBy = req.user?._id;
      volunteer.reviewedAt = new Date();
    }

    await volunteer.save();

    // Volunteer registrations are not linked to platform accounts, so send status by email.
    try {
      if (status && status !== previousStatus) {
        const statusMessages: Record<string, string> = {
          approved: 'approved! You can now receive pro bono referrals',
          rejected: 'not approved at this time',
          suspended: 'suspended',
          withdrawn: 'withdrawn',
        };

        const emailSent = await sendVolunteerStatusEmail(
          volunteer.email,
          volunteer.firstName,
          statusMessages[status] || 'updated'
        );
        if (!emailSent) {
          console.error('Failed to send volunteer status update email:', volunteer.email);
        }
      }
    } catch (notifError) {
      console.error('Failed to email volunteer about status update:', notifError);
    }

    res.json({ message: 'Volunteer updated successfully', volunteer });
  } catch (error: any) {
    console.error('Update volunteer lawyer error:', error);
    res.status(500).json({ message: 'Failed to update volunteer' });
  }
};

// @desc    Get pro bono statistics (admin)
// @route   GET /api/admin/pro-bono/stats
export const getProBonoStats = async (req: AuthRequest, res: Response) => {
  try {
    const [
      totalApplications,
      pendingApplications,
      approvedApplications,
      rejectedApplications,
      totalVolunteers,
      approvedVolunteers,
      pendingVolunteers,
    ] = await Promise.all([
      ProBonoApplication.countDocuments(),
      ProBonoApplication.countDocuments({ status: { $in: ['submitted', 'under_review', 'more_info_needed'] } }),
      ProBonoApplication.countDocuments({ status: { $in: ['approved_consultation', 'approved_limited', 'approved_representation'] } }),
      ProBonoApplication.countDocuments({ status: 'rejected' }),
      VolunteerLawyer.countDocuments(),
      VolunteerLawyer.countDocuments({ status: 'approved' }),
      VolunteerLawyer.countDocuments({ status: 'pending' }),
    ]);

    // Category breakdown
    const categoryStats = await ProBonoApplication.aggregate([
      { $group: { _id: '$legalIssueCategory', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    // Urgency breakdown
    const urgencyStats = await ProBonoApplication.aggregate([
      { $group: { _id: '$urgencyLevel', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    res.json({
      applications: {
        total: totalApplications,
        pending: pendingApplications,
        approved: approvedApplications,
        rejected: rejectedApplications,
      },
      volunteers: {
        total: totalVolunteers,
        approved: approvedVolunteers,
        pending: pendingVolunteers,
      },
      categories: categoryStats,
      urgency: urgencyStats,
    });
  } catch (error: any) {
    console.error('Get pro bono stats error:', error);
    res.status(500).json({ message: 'Failed to fetch statistics' });
  }
};