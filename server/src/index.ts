import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import connectDB from './config/db';
import configureCloudinary from './config/cloudinary';

// Load env vars
dotenv.config();

// Import routes
import authRoutes from './routes/authRoutes';
import lawyerRoutes from './routes/lawyerRoutes';
import leadRoutes from './routes/leadRoutes';
import leadPaymentRoutes from './routes/leadPaymentRoutes';
import paymentRoutes from './routes/paymentRoutes';
import adminRoutes from './routes/adminRoutes';
import documentRoutes from './routes/documentRoutes';
import appointmentRoutes from './routes/appointmentRoutes';
import legalRoutes from './routes/legalRoutes';
import reviewRoutes from './routes/reviewRoutes';
import notificationRoutes from './routes/notificationRoutes';
import blogRoutes from './routes/blogRoutes';
import categoryRoutes from './routes/categoryRoutes';
import professionalRoutes from './routes/professionalRoutes';
import featuredListingRoutes from './routes/featuredListingRoutes';
import jobPostRoutes from './routes/jobPostRoutes';
import membershipRoutes from './routes/membershipRoutes';
import firmRoutes from './routes/firmRoutes';
import subscriptionRoutes from './routes/subscriptionRoutes';
import webhookRoutes from './routes/webhookRoutes';
import uploadRoutes from './routes/uploadRoutes';
import proBonoRoutes from './routes/proBonoRoutes';
import fractionalRoutes from './routes/fractionalRoutes';
import engagementRoutes from './routes/engagementRoutes';
import analyticsRoutes from './routes/analyticsRoutes';
import { startCronJobs } from './jobs/expiryJobs';

// Connect to MongoDB
connectDB();

// Configure Cloudinary
configureCloudinary();

const app = express();
const PORT = process.env.PORT || 5000;

if (!process.env.JWT_SECRET || !process.env.JWT_REFRESH_SECRET) {
  throw new Error('JWT_SECRET and JWT_REFRESH_SECRET must be configured');
}

// Middleware
app.use(helmet());
const allowedOrigins = [
  process.env.FRONTEND_URL || 'http://localhost:3000',
  'https://advisora-connect.vercel.app',
  'https://app.advisoraconnect.com',
  'https://advisoraconnect.com',
  'https://www.advisoraconnect.com',
  'http://localhost:3000',
];
const corsOptions: cors.CorsOptions = {
  origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    if (origin === 'https://advisora-connect.vercel.app') return callback(null, true);
    callback(new Error('Origin is not allowed by CORS'));
  },
  credentials: true,
};
app.use(cors(corsOptions));
app.use(morgan('dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/lawyers', lawyerRoutes);
app.use('/api/leads', leadRoutes);
app.use('/api/lead-payments', leadPaymentRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/legal', legalRoutes);
app.use('/api/blog', blogRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/professionals', professionalRoutes);
app.use('/api/featured-listings', featuredListingRoutes);
app.use('/api/jobs', jobPostRoutes);
app.use('/api/membership', membershipRoutes);
app.use('/api/firms', firmRoutes);
app.use('/api/subscriptions', subscriptionRoutes);
app.use('/api/webhooks', webhookRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/pro-bono', proBonoRoutes);
app.use('/api/fractional', fractionalRoutes);
app.use('/api/engagements', engagementRoutes);
app.use('/api/analytics', analyticsRoutes);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Error handler
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err.stack);
  res.status(500).json({ message: 'Internal server error', error: process.env.NODE_ENV === 'development' ? err.message : undefined });
});

app.listen(PORT, async () => {
  console.log(`Server running on port ${PORT} in ${process.env.NODE_ENV || 'development'} mode`);
  // Start cron jobs
  await startCronJobs();
});

export default app;