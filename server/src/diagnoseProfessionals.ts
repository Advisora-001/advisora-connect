import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from './models/User';
import ProfessionalProfile from './models/ProfessionalProfile';
import ProfessionalCategory from './models/ProfessionalCategory';
import Plan from './models/Plan';
import Subscription from './models/Subscription';

dotenv.config();

const diagnose = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || '');
    console.log('✅ MongoDB connected\n');

    // 1. Check ProfessionalCategory
    console.log('=== ProfessionalCategory ===');
    const categories = await ProfessionalCategory.find({}).lean();
    console.log(`Total categories: ${categories.length}`);
    categories.forEach(c => {
      console.log(`  - ${c.label} (${c.key}) | Active: ${c.isActive} | ID: ${c._id}`);
    });

    const legalCategory = await ProfessionalCategory.findOne({ key: 'legal', isActive: true });
    if (legalCategory) {
      console.log(`\n✅ Legal category found: ${legalCategory._id}`);
    } else {
      console.log('\n❌ NO LEGAL CATEGORY FOUND!');
    }

    // 2. Check Plans
    console.log('\n=== Plans ===');
    const plans = await Plan.find({ isActive: true }).lean();
    console.log(`Active plans: ${plans.length}`);
    plans.forEach(p => {
      console.log(`  - ${p.name} (${p.key}) | Free: ${p.isFree} | Listing: ${p.entitlements?.listing} | Search: ${p.entitlements?.searchVisibility} | ID: ${p._id}`);
    });

    // 3. Check ProfessionalProfiles
    console.log('\n=== ProfessionalProfiles ===');
    const allProfiles = await ProfessionalProfile.find({}).populate('userId', 'firstName lastName email role isVerified isActive').lean();
    console.log(`Total profiles: ${allProfiles.length}`);

    const verifiedProfiles = allProfiles.filter(p => p.verificationStatus === 'verified');
    console.log(`Verified profiles: ${verifiedProfiles.length}`);

    if (verifiedProfiles.length > 0) {
      verifiedProfiles.forEach((p, i) => {
        const user = p.userId as any;
        console.log(`  ${i+1}. ${user?.firstName} ${user?.lastName} (${user?.email})`);
        console.log(`     Category: ${p.category} | Status: ${p.verificationStatus} | City: ${p.city} | State: ${p.state}`);
      });
    } else {
      console.log('  ❌ NO VERIFIED PROFESSIONALS!');
    }

    // 4. Check Subscriptions for verified professionals
    console.log('\n=== Subscriptions for Verified Professionals ===');
    for (const profile of verifiedProfiles) {
      const userId = (profile.userId as any)?._id?.toString();
      if (userId) {
        const subs = await Subscription.find({ userId, status: 'active', endDate: { $gt: new Date() } }).populate('planId').lean();
        console.log(`\n  User: ${(profile.userId as any)?.firstName} ${(profile.userId as any)?.lastName}`);
        if (subs.length === 0) {
          console.log('    ❌ NO ACTIVE SUBSCRIPTION!');
        } else {
          subs.forEach(s => {
            const plan = s.planId as any;
            console.log(`    ✅ Active: ${plan?.name || s.plan} | Listing: ${plan?.entitlements?.listing} | Search: ${plan?.entitlements?.searchVisibility}`);
          });
        }
      }
    }

    // 5. Check Users with professional role
    console.log('\n=== Users with professional/lawyer role ===');
    const profUsers = await User.find({ role: { $in: ['professional', 'lawyer'] } }).lean();
    console.log(`Total: ${profUsers.length}`);
    profUsers.forEach(u => {
      console.log(`  - ${u.firstName} ${u.lastName} (${u.email}) | Role: ${u.role} | Verified: ${u.isVerified} | Active: ${u.isActive}`);
    });

    // 6. Test the actual query used by getProfessionals
    console.log('\n=== Simulated getProfessionals Query ===');
    if (legalCategory) {
      const query = { verificationStatus: 'verified', category: legalCategory._id };
      const candidates = await ProfessionalProfile.find(query)
        .populate('userId', 'firstName lastName email avatar phone')
        .populate('category', 'key label')
        .sort({ 'featuredListing.isActive': -1, rating: -1 })
        .limit(100)
        .lean();

      console.log(`Raw candidates found: ${candidates.length}`);

      // Apply entitlement filter (same as controller)
      const visible = await Promise.all(candidates.map(async (profile) => {
        const ownerId = (profile.userId as any)?._id?.toString();
        if (!ownerId) return false;

        // Check subscription
        const now = new Date();
        const sub = await Subscription.findOne({
          userId: ownerId,
          status: 'active',
          endDate: { $gt: now },
        }).populate('planId').lean();

        if (!sub) return false;
        const plan = sub.planId as any;
        return plan?.entitlements?.listing && plan?.entitlements?.searchVisibility;
      }));

      const professionals = candidates.filter((_, index) => visible[index]).slice(0, 50);
      console.log(`After entitlement filter: ${professionals.length} visible`);

      if (professionals.length > 0) {
        professionals.forEach((p, i) => {
          const user = p.userId as any;
          console.log(`  ${i+1}. ${user?.firstName} ${user?.lastName} - ${p.city}, ${p.state}`);
        });
      }
    }

    await mongoose.disconnect();
    console.log('\n✅ Diagnosis complete!');
    process.exit(0);
  } catch (error) {
    console.error('Diagnosis error:', error);
    process.exit(1);
  }
};

diagnose();