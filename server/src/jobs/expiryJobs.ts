import mongoose from 'mongoose';
import dotenv from 'dotenv';
// import Proposal from '../models/Proposal'; // Not used
import FractionalProposal from '../models/FractionalProposal';
import Engagement from '../models/Engagement';
import Lead from '../models/Lead';
import Appointment from '../models/Appointment';
import User from '../models/User';
import ProfessionalProfile from '../models/ProfessionalProfile';
import LawyerProfile from '../models/LawyerProfile';
import { createNotification } from '../controllers/notificationController';
import { sendEmail, sendProposalExpiredEmail, sendEngagementExpiredEmail, sendAppointmentCancelledEmail } from '../services/email';

dotenv.config();

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || '');
    console.log('MongoDB connected for cron jobs');
  } catch (error) {
    console.error('MongoDB connection error:', error);
    process.exit(1);
  }
};

// ============================================
// Proposal Expiry (14 days)
// ============================================

const checkProposalExpiry = async () => {
  try {
    const now = new Date();
    const fourteenDaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

    // Find proposals that are pending/sent/viewed for more than 14 days
    const expiredProposals = await FractionalProposal.find({
      status: { $in: ['sent', 'viewed', 'draft'] },
      createdAt: { $lt: fourteenDaysAgo },
      expiresAt: { $lt: now },
    }).populate('lawyerId').populate('clientId');

    console.log(`Found ${expiredProposals.length} expired proposals`);

    for (const proposal of expiredProposals) {
      proposal.status = 'expired';
      proposal.expiresAt = new Date();
      await proposal.save();

      // Update lead
      if (proposal.leadId) {
        await Lead.findByIdAndUpdate(proposal.leadId, { status: 'expired' });
      }

      // Get populated lawyer and client
      const lawyer = proposal.lawyerId as any;
      const client = proposal.clientId as any;

      // Notify client
      try {
        if (client) {
          await createNotification(
            client._id.toString(),
            'fractional_proposal_expired',
            'Proposal Expired',
            `Your proposal from ${lawyer?.firstName} ${lawyer?.lastName} has expired.`,
            `/fractional/proposals/${proposal._id}`
          );
        }
      } catch {}

      // Notify lawyer
      try {
        const lawyerProfile = await ProfessionalProfile.findById(proposal.lawyerId).populate('userId');
        if (lawyerProfile && (lawyerProfile as any).userId) {
          await createNotification(
            (lawyerProfile as any).userId.toString(),
            'fractional_proposal_expired',
            'Proposal Expired',
            `Your proposal to ${client?.firstName} ${client?.lastName} has expired.`,
            `/dashboard/professional?section=fractional`
          );
        }
      } catch {}

      // Send emails
      try {
        if (client?.email) {
          await sendProposalExpiredEmail(client.email, `${lawyer?.firstName} ${lawyer?.lastName}`, {
            clientName: `${client?.firstName} ${client?.lastName}`,
            proposalId: proposal._id.toString(),
          });
        }
        if (lawyer?.email) {
          await sendProposalExpiredEmail(lawyer.email, `${lawyer?.firstName} ${lawyer?.lastName}`, {
            clientName: `${client?.firstName} ${client?.lastName}`,
            proposalId: proposal._id.toString(),
          });
        }
      } catch (emailError) {
        console.error('Failed to send expired proposal emails:', emailError);
      }

      console.log(`Expired proposal: ${proposal._id}`);
    }

    console.log(`Proposal expiry check completed. Expired ${expiredProposals.length} proposals.`);
  } catch (error: any) {
    console.error('Proposal expiry check error:', error);
  }
};

// ============================================
// Engagement Expiry (Past End Date)
// ============================================

const checkEngagementExpiry = async () => {
  try {
    const now = new Date();

    // Find active engagements past their end date
    const expiredEngagements = await Engagement.find({
      status: 'active',
      endDate: { $lt: new Date() },
    }).populate('lawyerId').populate('clientId');

    console.log(`Found ${expiredEngagements.length} expired engagements`);

    for (const engagement of expiredEngagements) {
      engagement.status = 'expired';
      engagement.statusHistory.push({
        status: 'expired',
        changedAt: new Date(),
        changedBy: engagement.lawyerId,
        reason: 'Engagement end date passed',
      });
      await engagement.save();

      const lawyer = engagement.lawyerId as any;
      const client = engagement.clientId as any;

      // Notify both parties
      try {
        if (client) {
          await createNotification(
            client._id.toString(),
            'engagement_expired',
            'Engagement Expired',
            `Your fractional GC engagement with ${lawyer?.firstName} ${lawyer?.lastName} has expired.`,
            `/engagements/${engagement._id}`
          );
        }

        const lawyerProfile = await ProfessionalProfile.findById(engagement.lawyerId).populate('userId');
        if (lawyerProfile && (lawyerProfile as any).userId) {
          await createNotification(
            (lawyerProfile as any).userId.toString(),
            'engagement_expired',
            'Engagement Expired',
            `Fractional GC engagement with ${client?.firstName} ${client?.lastName} has expired.`,
            `/engagements/${engagement._id}`
          );
        }
      } catch {}

      // Send emails
      try {
        if (client?.email) {
          await sendEngagementExpiredEmail(client.email, `${client.firstName} ${client.lastName}`, {
            lawyerName: `${lawyer?.firstName} ${lawyer?.lastName}`,
            engagementId: engagement._id.toString(),
          });
        }

        const lawyerProfile = await ProfessionalProfile.findById(engagement.lawyerId).populate('userId');
        if (lawyerProfile && (lawyerProfile as any).userId) {
          const lawyerUser = (lawyerProfile as any).userId;
          await sendEngagementExpiredEmail(lawyerUser.email, `${lawyerUser.firstName} ${lawyerUser.lastName}`, {
            lawyerName: `${lawyer?.firstName} ${lawyer?.lastName}`,
            clientName: `${client?.firstName} ${client?.lastName}`,
            engagementId: engagement._id.toString(),
          });
        }
      } catch (emailError) {
        console.error('Failed to send expired engagement emails:', emailError);
      }

      console.log(`Expired engagement: ${engagement._id}`);
    }

    console.log(`Engagement expiry check completed. Expired ${expiredEngagements.length} engagements.`);
  } catch (error: any) {
    console.error('Engagement expiry check error:', error);
  }
};

// ============================================
// Appointment Expiry (Unpaid for > 30 minutes)
// ============================================

const checkAppointmentExpiry = async () => {
  try {
    const now = new Date();
    const thirtyMinutesAgo = new Date(now.getTime() - 30 * 60 * 1000);

    // Find appointments that are unpaid/pending for more than 30 minutes
    const expiredAppointments = await Appointment.find({
      paymentStatus: { $in: ['unpaid', 'pending'] },
      createdAt: { $lt: thirtyMinutesAgo },
      status: { $nin: ['cancelled', 'completed'] },
    })
      .populate('lawyerId')
      .populate('clientId')
      .populate('leadId');

    console.log(`Found ${expiredAppointments.length} expired unpaid appointments`);

    for (const appointment of expiredAppointments) {
      // Cancel the appointment
      appointment.status = 'cancelled';
      appointment.paymentStatus = 'failed';
      await appointment.save();

      // Update lead if exists
      if (appointment.leadId) {
        const lead = await Lead.findById(appointment.leadId);
        if (lead && lead.status === 'booked') {
          // Revert lead status to accepted so it can be re-booked
          lead.status = 'accepted';
          lead.paymentStatus = 'unpaid';
          await lead.save();
        }
      }

      // Get populated data
      const lawyer = appointment.lawyerId as any;
      const client = appointment.clientId as any;

      // Notify client
      try {
        if (client) {
          await createNotification(
            client._id.toString(),
            'appointment_expired',
            'Booking Expired',
            `Your booking for ${appointment.consultationType} consultation has expired due to non-payment.`,
            '/dashboard/client?section=appointments'
          );
        }
      } catch {}

      // Notify lawyer
      try {
        const lawyerProfile = await ProfessionalProfile.findById(appointment.lawyerId).populate('userId');
        if (lawyerProfile && (lawyerProfile as any).userId) {
          await createNotification(
            (lawyerProfile as any).userId.toString(),
            'appointment_expired',
            'Booking Expired',
            `Booking with ${client?.firstName} ${client?.lastName} expired due to non-payment.`,
            '/dashboard/professional?section=appointments'
          );
        }
      } catch {}

      // Send emails
      try {
        if (client?.email) {
          await sendAppointmentCancelledEmail(client.email, `${client?.firstName} ${client?.lastName}`, {
            lawyerName: `${lawyer?.firstName} ${lawyer?.lastName}`,
            appointmentDate: appointment.date.toLocaleDateString(),
            appointmentTime: appointment.timeSlot,
            reason: 'Payment not completed within 30 minutes',
          });
        }
        if (lawyer?.email) {
          const lawyerProfile = await LawyerProfile.findById(appointment.lawyerId).populate('userId');
          if (lawyerProfile && (lawyerProfile as any).userId) {
            const lawyerUser = (lawyerProfile as any).userId;
            await sendAppointmentCancelledEmail(lawyerUser.email, `${lawyerUser.firstName} ${lawyerUser.lastName}`, {
              lawyerName: `${lawyer?.firstName} ${lawyer?.lastName}`,
              appointmentDate: appointment.date.toLocaleDateString(),
              appointmentTime: appointment.timeSlot,
              reason: 'Payment not completed within 30 minutes',
            });
          }
        }
      } catch (emailError) {
        console.error('Failed to send expired appointment emails:', emailError);
      }

      console.log(`Expired appointment: ${appointment._id}`);
    }

    console.log(`Appointment expiry check completed. Cancelled ${expiredAppointments.length} unpaid appointments.`);
  } catch (error: any) {
    console.error('Appointment expiry check error:', error);
  }
};

// ============================================
// Proposal Reminder (7 days before expiry)
// ============================================

const sendProposalExpiryReminders = async () => {
  try {
    const now = new Date();
    const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    // Find proposals expiring in 7 days
    const expiringProposals = await FractionalProposal.find({
      status: { $in: ['sent', 'viewed'] },
      expiresAt: { $gte: now, $lte: sevenDaysFromNow },
    }).populate('lawyerId').populate('clientId');

    console.log(`Found ${expiringProposals.length} proposals expiring in 7 days`);

    for (const proposal of expiringProposals) {
      const lawyer = proposal.lawyerId as any;
      const client = proposal.clientId as any;

      // Send reminder to client
      try {
        if (client) {
          const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
          const proposalUrl = `${frontendUrl}/fractional/proposals/${proposal._id}`;

          const subject = 'Proposal Expiring Soon - Advisora Connect';
          const html = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
              <div style="background-color: #F59E0B; color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0;">
                <h1 style="margin: 0; font-size: 28px;">Advisora Connect</h1>
                <p style="margin: 10px 0 0 0; opacity: 0.9;">Proposal Expiring Soon</p>
              </div>
              <div style="background-color: #f8f9fa; padding: 40px; border-radius: 0 0 8px 8px; border: 1px solid #e0e0e0;">
                <h2 style="color: #1B2A4A; margin-top: 0;">Proposal Expiring in 7 Days</h2>
                <p>Hi ${client?.firstName},</p>
                <p>The proposal from <strong>${lawyer?.firstName} ${lawyer?.lastName}</strong> will expire in 7 days.</p>
                <div style="background-color: #fff; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #F59E0B;">
                  <p style="margin: 0 0 10px 0;"><strong>Monthly Retainer:</strong> ₦${proposal.monthlyRetainer?.toLocaleString()}</p>
                  <p style="margin: 0 0 10px 0;"><strong>Hours/Month:</strong> ${proposal.hoursPerMonth}</p>
                  <p style="margin: 0 0 10px 0;"><strong>Commitment:</strong> ${proposal.engagementMonths} months</p>
                </div>
                <div style="text-align: center; margin: 30px 0;">
                  <a href="${process.env.FRONTEND_URL}/fractional/proposals/${proposal._id}" style="background-color: #00A6A6; color: white; padding: 15px 40px; text-decoration: none; border-radius: 5px; font-weight: bold; display: inline-block;">Review Proposal</a>
                </div>
                <p style="color: #666; font-size: 14px;">Please review and accept or decline before the proposal expires.</p>
                <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 30px 0;">
                <p style="color: #999; font-size: 12px; text-align: center;">&copy; 2026 Advisora Connect. All rights reserved.</p>
              </div>
            </div>
          `;

          await sendEmail({ to: client.email, subject, html });
        }
      } catch {}

      // Send reminder to lawyer
      try {
        const lawyerProfile = await ProfessionalProfile.findById(proposal.lawyerId).populate('userId');
        if (lawyerProfile && (lawyerProfile as any).userId) {
          const lawyerUser = (lawyerProfile as any).userId;
          const subject = 'Your Proposal Expiring Soon - Advisora Connect';
          const html = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
              <div style="background-color: #F59E0B; color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0;">
                <h1 style="margin: 0; font-size: 28px;">Advisora Connect</h1>
                <p style="margin: 10px 0 0 0; opacity: 0.9;">Proposal Expiring Soon</p>
              </div>
              <div style="background-color: #f8f9fa; padding: 40px; border-radius: 0 0 8px 8px; border: 1px solid #e0e0e0;">
                <h2 style="color: #1B2A4A; margin-top: 0;">Proposal Expiring in 7 Days</h2>
                <p>Hi ${lawyer?.firstName},</p>
                <p>Your proposal to <strong>${client?.firstName} ${client?.lastName}</strong> will expire in 7 days.</p>
                <p>The client has not yet responded. You may want to follow up with them.</p>
                <div style="text-align: center; margin: 30px 0;">
                  <a href="${process.env.FRONTEND_URL}/dashboard/professional?section=fractional" style="background-color: #F59E0B; color: white; padding: 15px 40px; text-decoration: none; border-radius: 5px; font-weight: bold; display: inline-block;">View Proposal</a>
                </div>
                <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 30px 0;">
                <p style="color: #999; font-size: 12px; text-align: center;">&copy; 2026 Advisora Connect. All rights reserved.</p>
              </div>
            </div>
          `;

          await sendEmail({ to: lawyerUser.email, subject, html });
        }
      } catch {}
    }

    console.log(`Proposal expiry reminders sent: ${expiringProposals.length}`);
  } catch (error: any) {
    console.error('Proposal expiry reminders error:', error);
  }
};

// ============================================
// Engagement Renewal Reminder (30 days before end)
// ============================================

const sendEngagementRenewalReminders = async () => {
  try {
    const now = new Date();
    const thirtyDaysFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const expiringEngagements = await Engagement.find({
      status: 'active',
      endDate: { $gte: new Date(), $lte: thirtyDaysFromNow },
      autoRenew: true,
    }).populate('lawyerId').populate('clientId');

    console.log(`Found ${expiringEngagements.length} engagements expiring in 30 days`);

    for (const engagement of expiringEngagements) {
      const lawyer = engagement.lawyerId as any;
      const client = engagement.clientId as any;

      // Send reminder to client
      try {
        if (client && client.email) {
          const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
          const subject = 'Engagement Renewal Approaching - Advisora Connect';
          const html = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
              <div style="background-color: #00A6A6; color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0;">
                <h1 style="margin: 0; font-size: 28px;">Advisora Connect</h1>
                <p style="margin: 10px 0 0 0; opacity: 0.9;">Engagement Renewal</p>
              </div>
              <div style="background-color: #f8f9fa; padding: 40px; border-radius: 0 0 8px 8px; border: 1px solid #e0e0e0;">
                <h2 style="color: #1B2A4A; margin-top: 0;">Engagement Renewal Approaching</h2>
                <p>Hi ${client.firstName},</p>
                <p>Your fractional GC engagement with <strong>${lawyer?.firstName} ${lawyer?.lastName}</strong> is set to auto-renew in 30 days.</p>
                <div style="background-color: #fff; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #00A6A6;">
                  <p style="margin: 0 0 10px 0;"><strong>Current End Date:</strong> ${new Date(engagement.endDate).toLocaleDateString()}</p>
                  <p style="margin: 0 0 10px 0;"><strong>Monthly Retainer:</strong> ₦${engagement.monthlyRetainer.toLocaleString()}</p>
                  <p style="margin: 0;"><strong>Engagement Type:</strong> ${engagement.engagementType}</p>
                </div>
                <p>If you wish to modify or cancel the renewal, please log in to your dashboard.</p>
                <div style="text-align: center; margin: 30px 0;">
                  <a href="${process.env.FRONTEND_URL}/engagements/${engagement._id}" style="background-color: #00A6A6; color: white; padding: 15px 40px; text-decoration: none; border-radius: 5px; font-weight: bold; display: inline-block;">View Engagement</a>
                </div>
                <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 30px 0;">
                <p style="color: #999; font-size: 12px; text-align: center;">&copy; 2026 Advisora Connect. All rights reserved.</p>
              </div>
            </div>
          `;
          await sendEmail({ to: client.email, subject, html });
        }
      } catch {}

      // Send reminder to lawyer
      try {
        const lawyerProfile = await ProfessionalProfile.findById(engagement.lawyerId).populate('userId');
        if (lawyerProfile && (lawyerProfile as any).userId) {
          const lawyerUser = (lawyerProfile as any).userId;
          const subject = 'Engagement Renewal Approaching - Advisora Connect';
          const html = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
              <div style="background-color: #1B2A4A; color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0;">
                <h1 style="margin: 0; font-size: 28px;">Advisora Connect</h1>
                <p style="margin: 10px 0 0 0; opacity: 0.9;">Engagement Renewal</p>
              </div>
              <div style="background-color: #f8f9fa; padding: 40px; border-radius: 0 0 8px 8px; border: 1px solid #e0e0e0;">
                <h2 style="color: #1B2A4A; margin-top: 0;">Engagement Renewal Approaching</h2>
                <p>Hi ${lawyer?.firstName},</p>
                <p>Your engagement with <strong>${client?.firstName} ${client?.lastName}</strong> is set to auto-renew in 30 days.</p>
                <div style="text-align: center; margin: 30px 0;">
                  <a href="${process.env.FRONTEND_URL}/engagements/${engagement._id}" style="background-color: #00A6A6; color: white; padding: 15px 40px; text-decoration: none; border-radius: 5px; font-weight: bold; display: inline-block;">View Engagement</a>
                </div>
                <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 30px 0;">
                <p style="color: #999; font-size: 12px; text-align: center;">&copy; 2026 Advisora Connect. All rights reserved.</p>
              </div>
            </div>
          `;
          await sendEmail({ to: lawyerUser.email, subject: 'Engagement Renewal Approaching - Advisora Connect', html });
        }
      } catch {}
    }
  } catch (error: any) {
    console.error('Engagement renewal reminders error:', error);
  }
};

// ============================================
// Cron Job Setup (using setInterval as fallback since 'cron' package not installed)
// ============================================

let jobsStarted = false;
let cronIntervals: NodeJS.Timeout[] = [];

// Simple cron-like scheduler using setInterval
const scheduleJob = (cronExpression: string, callback: () => Promise<void>) => {
  // For now, just log and run once on startup
  // In production, install 'cron' package and use CronJob
  console.log(`Scheduled job: ${cronExpression}`);

  // Run every hour for testing (replace with actual cron in production)
  const interval = setInterval(async () => {
    try {
      await callback();
    } catch (error) {
      console.error('Cron job error:', error);
    }
  }, 60 * 60 * 1000); // 1 hour

  cronIntervals.push(interval);
  return interval;
};

export const startCronJobs = async () => {
  if (jobsStarted) {
    console.log('Cron jobs already started');
    return;
  }

  await connectDB();

  // Run proposal expiry check every 6 hours
  scheduleJob('0 */6 * * *', async () => {
    console.log('Running proposal expiry check...');
    await checkProposalExpiry();
  });

  // Run engagement expiry check daily at midnight
  scheduleJob('0 0 * * *', async () => {
    console.log('Running engagement expiry check...');
    await checkEngagementExpiry();
  });

  // Run appointment expiry check every 15 minutes
  scheduleJob('*/15 * * * *', async () => {
    console.log('Running appointment expiry check...');
    await checkAppointmentExpiry();
  });

  // Send proposal expiry reminders daily at 9 AM
  scheduleJob('0 9 * * *', async () => {
    console.log('Sending proposal expiry reminders...');
    await sendProposalExpiryReminders();
  });

  // Send engagement renewal reminders daily at 10 AM
  scheduleJob('0 10 * * *', async () => {
    console.log('Sending engagement renewal reminders...');
    await sendEngagementRenewalReminders();
  });

  console.log('Cron jobs started successfully (using setInterval fallback)');
  jobsStarted = true;
};

// Run once on startup (for testing)
export const runExpiryChecksOnce = async () => {
  await connectDB();
  await checkProposalExpiry();
  await checkEngagementExpiry();
  await checkAppointmentExpiry();
  await sendProposalExpiryReminders();
  await sendEngagementRenewalReminders();
};

export const stopCronJobs = () => {
  cronIntervals.forEach(interval => clearInterval(interval));
  cronIntervals = [];
  jobsStarted = false;
};

export { checkProposalExpiry, checkEngagementExpiry, checkAppointmentExpiry, sendProposalExpiryReminders, sendEngagementRenewalReminders };