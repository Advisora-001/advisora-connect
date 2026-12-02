import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from './models/User';
import LawyerProfile from './models/LawyerProfile';
import ProfessionalProfile from './models/ProfessionalProfile';
import ProfessionalCategory from './models/ProfessionalCategory';
import Plan from './models/Plan';
import Subscription from './models/Subscription';

dotenv.config();

const migrateLawyers = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || '');
    console.log('MongoDB connected for lawyer migration...\n');

    // 1. Get Legal category
    const legalCategory = await ProfessionalCategory.findOne({ key: 'legal', isActive: true });
    if (!legalCategory) {
      console.log('❌ Legal category not found! Run seed:categories first.');
      process.exit(1);
    }
    console.log(`✅ Found Legal category: ${legalCategory._id}\n`);

    // 2. Get Basic plan
    const basicPlan = await Plan.findOne({ key: 'basic', isActive: true });
    if (!basicPlan) {
      console.log('❌ Basic plan not found! Run seed:plans first.');
      process.exit(1);
    }
    console.log(`✅ Found Basic plan: ${basicPlan._id}\n`);

    // 3. Find all users with role 'lawyer' or 'professional'
    const lawyerUsers = await User.find({
      role: { $in: ['lawyer', 'professional'] },
      isActive: true,
      isVerified: true
    }).lean();

    console.log(`\nFound ${lawyerUsers.length} verified lawyer/professional users:\n`);

    let migrated = 0;
    let skipped = 0;
    let errors = 0;

    for (const user of lawyerUsers) {
      // Check if ProfessionalProfile already exists
      const existingProfile = await ProfessionalProfile.findOne({ userId: user._id });
      if (existingProfile) {
        console.log(`⏭️  Skipping ${user.firstName} ${user.lastName} - ProfessionalProfile exists`);
        skipped++;
        continue;
      }

      // Find legacy LawyerProfile
      const legacyProfile = await LawyerProfile.findOne({ userId: user._id });

      if (!legacyProfile) {
        console.log(`⚠️  No LawyerProfile for ${user.firstName} ${user.lastName} (${user.email})`);
        errors++;
        continue;
      }

      // Migrate data from LawyerProfile to ProfessionalProfile
      const categoryData: Record<string, any> = {};
      if (legacyProfile.barNumber) categoryData.barNumber = legacyProfile.barNumber;
      if (legacyProfile.stateOfCall) categoryData.stateOfCall = legacyProfile.stateOfCall;
      if (legacyProfile.yearOfCall) categoryData.yearOfCall = legacyProfile.yearOfCall;
      if (legacyProfile.practiceAreas?.length) categoryData.practiceAreas = legacyProfile.practiceAreas;
      if (legacyProfile.consultationFee) categoryData.consultationFee = legacyProfile.consultationFee;
      if (legacyProfile.otherNames) categoryData.otherNames = legacyProfile.otherNames;

      const professionalProfile = new ProfessionalProfile({
        userId: user._id,
        category: legalCategory._id,
        specialization: legacyProfile.practiceAreas?.[0] || 'General Practice',
        photo: legacyProfile.photo || '',
        bio: legacyProfile.bio || '',
        officeAddress: legacyProfile.officeAddress || '',
        city: legacyProfile.city || '',
        state: legacyProfile.state || '',
        languages: legacyProfile.languages || ['English'],
        yearsOfExperience: legacyProfile.yearsOfExperience || 0,
        verificationStatus: legacyProfile.verificationStatus === 'verified' ? 'verified' : 'pending',
        verificationBadge: legacyProfile.verificationBadge || false,
        verificationDocs: legacyProfile.verificationDocs || [],
        rating: legacyProfile.rating || 0,
        reviewCount: legacyProfile.reviewCount || 0,
        isAvailable: legacyProfile.isAvailable ?? true,
        availableDays: legacyProfile.availableDays || ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
        availableHours: legacyProfile.availableHours || '9:00 AM - 5:00 PM',
        availableFrom: legacyProfile.availableFrom || '9:00 AM',
        availableTo: legacyProfile.availableTo || '5:00 PM',
        onboardingAgreementAccepted: legacyProfile.onboardingAgreementAccepted || false,
        onboardingAgreementAcceptedAt: legacyProfile.onboardingAgreementAcceptedAt,
        accountName: legacyProfile.accountName || '',
        accountNumber: legacyProfile.accountNumber || '',
        bankName: legacyProfile.bankName || '',
        phone: legacyProfile.phone || '',
        services: legacyProfile.services || [
          { name: 'Initial Consultation', duration: 30, price: legacyProfile.consultationFee || 25000, type: 'video' }
        ],
        requireApproval: legacyProfile.requireApproval ?? true,
        declaration: legacyProfile.declaration,
        legacyLawyerProfileId: legacyProfile._id,
        categoryData,
      });

      await professionalProfile.save();

      // Update user role to 'professional' if still 'lawyer'
      if (user.role === 'lawyer') {
        await User.findByIdAndUpdate(user._id, { role: 'professional' });
        console.log(`  🔄 Updated role: ${user.email} (lawyer → professional)`);
      }

      // Create Basic subscription if none exists
      const existingSub = await Subscription.findOne({
        userId: user._id,
        status: 'active',
        endDate: { $gt: new Date() }
      });

      if (!existingSub) {
        await Subscription.create({
          userId: user._id,
          planId: basicPlan._id,
          plan: 'basic',
          status: 'active',
          startDate: new Date(),
          endDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
          autoRenew: true,
          cancelAtPeriodEnd: false,
          paystackRef: `migration_${user._id}`,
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
        console.log(`  ✅ Created Basic subscription`);
      }

      console.log(`✅ Migrated: ${user.firstName} ${user.lastName} (${user.email})`);
      migrated++;
    }

    console.log(`\n========== MIGRATION SUMMARY ==========`);
    console.log(`✅ Migrated: ${migrated}`);
    console.log(`⏭️  Skipped (already had profile): ${skipped}`);
    console.log(`❌ Errors: ${errors}`);
    console.log(`📊 Total processed: ${lawyerUsers.length}`);

    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('Migration error:', error);
    process.exit(1);
  }
};

migrateLawyers();