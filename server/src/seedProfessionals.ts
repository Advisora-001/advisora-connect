import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from './models/User';
import ProfessionalProfile from './models/ProfessionalProfile';
import ProfessionalCategory from './models/ProfessionalCategory';
import Plan from './models/Plan';
import Subscription from './models/Subscription';
import bcrypt from 'bcryptjs';

dotenv.config();

const seedProfessionals = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || '');
    console.log('MongoDB connected for seeding professionals...');

    // 1. Ensure Legal category exists
    let legalCategory = await ProfessionalCategory.findOne({ key: 'legal', isActive: true });
    if (!legalCategory) {
      console.log('Creating Legal category...');
      legalCategory = await ProfessionalCategory.create({
        key: 'legal',
        label: 'Legal',
        description: 'Legal professionals including lawyers, attorneys, and legal consultants',
        isActive: true,
        specializations: [
          'Corporate & Commercial Law', 'Family Law', 'Property Law', 'Criminal Law',
          'Employment Law', 'Intellectual Property', 'Tax Law', 'Immigration Law',
          'Litigation', 'Arbitration', 'Mediation',
        ],
        registrationFields: [
          { name: 'barNumber', type: 'text', required: true },
          { name: 'stateOfCall', type: 'text', required: true },
          { name: 'yearOfCall', type: 'number', required: true },
          { name: 'practiceAreas', type: 'multiselect', required: true, options: [] },
          { name: 'bio', type: 'text', required: true },
          { name: 'consultationFee', type: 'number', required: true },
          { name: 'city', type: 'text', required: true },
          { name: 'state', type: 'text', required: true },
        ],
        verificationRequirements: {
          requiredDocs: ['Bar Certificate', 'Government ID', 'Professional Indemnity Insurance'],
          criteria: ['Active bar membership', 'Good standing', 'Professional indemnity insurance'],
        },
        serviceTypes: ['Consultation', 'Document Review', 'Contract Drafting'],
        consultationModes: ['video', 'audio', 'in-person'],
      });
      console.log('✅ Legal category created');
    } else {
      console.log('✅ Legal category exists:', legalCategory._id);
    }

    // 2. Ensure Basic plan exists (free tier for listing)
    let basicPlan = await Plan.findOne({ key: 'basic', isActive: true });
    if (!basicPlan) {
      console.log('Creating Basic plan...');
      basicPlan = await Plan.create({
        key: 'basic',
        name: 'Advisora Basic',
        description: 'Professional online presence for independent lawyers',
        isActive: true,
        isFree: true,
        billingInterval: 'monthly',
        price: { amount: 0, currency: 'NGN' },
        entitlements: {
          listing: true,
          searchVisibility: true,
          enhancedPlacement: false,
          appointmentManagement: false,
          analytics: false,
          enquiryManagement: true,
        },
        limits: {
          maxProfiles: 1,
          maxServices: 3,
          maxEnquiriesPerMonth: 50,
        },
        firmPrice: { amount: 0, currency: 'NGN' },
        includedSeats: 1,
        additionalSeatPrice: { amount: 0, currency: 'NGN' },
      });
      console.log('✅ Basic plan created');
    } else {
      console.log('✅ Basic plan exists:', basicPlan._id);
    }

    // 3. Create test lawyers
    const lawyers = [
      {
        email: 'lawyer1@advisora.test',
        password: 'TestPass123!',
        firstName: 'Adebayo',
        lastName: 'Okafor',
        phone: '+2348012345678',
        role: 'professional',
        profile: {
          category: legalCategory._id,
          specialization: 'Corporate & Commercial Law',
          bio: 'Senior corporate lawyer with 10+ years experience in M&A, corporate governance, and commercial contracts. Former partner at top-tier Lagos law firm.',
          officeAddress: '12 Marina Road',
          city: 'Lagos',
          state: 'Lagos',
          languages: ['English', 'Yoruba'],
          yearsOfExperience: 12,
          verificationStatus: 'verified',
          verificationBadge: true,
          verificationDocs: ['https://example.com/bar-cert.pdf', 'https://example.com/id.pdf'],
          isAvailable: true,
          availableDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
          availableFrom: '9:00 AM',
          availableTo: '6:00 PM',
          consultationFee: 50000,
          accountName: 'Adebayo Okafor',
          accountNumber: '0123456789',
          bankName: 'Access Bank',
          services: [
            { name: 'Initial Consultation', duration: 30, price: 50000, type: 'video' },
            { name: 'Contract Review', duration: 60, price: 100000, type: 'video' },
            { name: 'Corporate Advisory', duration: 120, price: 200000, type: 'in-person' },
          ],
        }
      },
      {
        email: 'lawyer2@advisora.test',
        password: 'TestPass123!',
        firstName: 'Fatima',
        lastName: 'Adeleke',
        phone: '+2348023456789',
        role: 'professional',
        profile: {
          category: legalCategory._id,
          specialization: 'Family Law',
          bio: 'Compassionate family law specialist handling divorce, child custody, and domestic violence cases. 8 years experience in Lagos State courts.',
          officeAddress: '45 Isaac John Street, GRA',
          city: 'Ikeja',
          state: 'Lagos',
          languages: ['English', 'Yoruba', 'Pidgin'],
          yearsOfExperience: 8,
          verificationStatus: 'verified',
          verificationBadge: true,
          verificationDocs: ['https://example.com/bar-cert.pdf', 'https://example.com/id.pdf'],
          isAvailable: true,
          availableDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
          availableFrom: '10:00 AM',
          availableTo: '5:00 PM',
          consultationFee: 35000,
          accountName: 'Fatima Adeleke',
          accountNumber: '9876543210',
          bankName: 'GTBank',
          services: [
            { name: 'Initial Consultation', duration: 45, price: 35000, type: 'video' },
            { name: 'Divorce Filing', duration: 90, price: 150000, type: 'in-person' },
            { name: 'Custody Agreement', duration: 60, price: 80000, type: 'video' },
          ],
        }
      },
      {
        email: 'lawyer3@advisora.test',
        password: 'TestPass123!',
        firstName: 'Chinedu',
        lastName: 'Eze',
        phone: '+2348034567890',
        role: 'professional',
        profile: {
          category: legalCategory._id,
          specialization: 'Property Law',
          bio: 'Property and real estate lawyer specializing in land transactions, title verification, and property disputes across Nigeria.',
          officeAddress: '23 Ahmadu Bello Way',
          city: 'Abuja',
          state: 'FCT',
          languages: ['English', 'Igbo', 'Hausa'],
          yearsOfExperience: 15,
          verificationStatus: 'verified',
          verificationBadge: true,
          verificationDocs: ['https://example.com/bar-cert.pdf', 'https://example.com/id.pdf'],
          isAvailable: true,
          availableDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
          availableFrom: '8:00 AM',
          availableTo: '4:00 PM',
          consultationFee: 75000,
          accountName: 'Chinedu Eze',
          accountNumber: '1122334455',
          bankName: 'Zenith Bank',
          services: [
            { name: 'Property Consultation', duration: 60, price: 75000, type: 'video' },
            { name: 'Title Verification', duration: 120, price: 200000, type: 'in-person' },
            { name: 'Land Transaction', duration: 180, price: 500000, type: 'in-person' },
          ],
        }
      },
    ];

    for (const lawyerData of lawyers) {
      // Check if user exists
      let user = await User.findOne({ email: lawyerData.email });

      if (!user) {
        const hashedPassword = await bcrypt.hash(lawyerData.password, 12);
        user = await User.create({
          email: lawyerData.email,
          password: hashedPassword,
          firstName: lawyerData.firstName,
          lastName: lawyerData.lastName,
          phone: lawyerData.phone,
          role: lawyerData.role,
          isVerified: true,
          isActive: true,
          termsAccepted: true,
          termsAcceptedAt: new Date(),
          policiesAccepted: true,
          policiesAcceptedAt: new Date(),
        });
        console.log(`✅ Created user: ${lawyerData.email}`);
      } else {
        console.log(`⚠️ User exists: ${lawyerData.email}`);
      }

      // Check if professional profile exists
      let profile = await ProfessionalProfile.findOne({ userId: user._id });

      if (!profile) {
        const profileData = {
          ...lawyerData.profile,
          userId: user._id,
        };
        profile = await ProfessionalProfile.create(profileData);
        console.log(`✅ Created professional profile for ${lawyerData.firstName} ${lawyerData.lastName}`);
      } else {
        console.log(`⚠️ Profile exists for ${lawyerData.firstName} ${lawyerData.lastName}`);
      }

      // Create subscription for the lawyer (Basic plan)
      const existingSub = await Subscription.findOne({ userId: user._id, status: 'active' });
      if (!existingSub) {
        await Subscription.create({
          userId: user._id,
          planId: basicPlan._id,
          plan: 'basic',
          status: 'active',
          startDate: new Date(),
          endDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year
          autoRenew: true,
          cancelAtPeriodEnd: false,
          paystackRef: 'seed_' + user._id,
          amount: 0,
          currency: 'NGN',
          billingInterval: 'monthly',
          planSnapshot: {
            name: basicPlan.name,
            key: basicPlan.key,
            entitlements: basicPlan.entitlements,
            limits: basicPlan.limits,
          },
        });
        console.log(`✅ Created subscription for ${lawyerData.firstName} ${lawyerData.lastName}`);
      }
    }

    console.log('\n✅ Professional seeding completed!');
    console.log('\nTest Lawyer Credentials:');
    console.log('  Email: lawyer1@advisora.test | Pass: TestPass123!');
    console.log('  Email: lawyer2@advisora.test | Pass: TestPass123!');
    console.log('  Email: lawyer3@advisora.test | Pass: TestPass123!');

    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('Seeding error:', error);
    process.exit(1);
  }
};

seedProfessionals();