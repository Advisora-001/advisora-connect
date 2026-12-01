import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Plan from './models/Plan';

dotenv.config();

const seedPlans = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || '');
    console.log('MongoDB connected for seeding plans...');

    const plans = [
      {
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
      },
      {
        key: 'professional',
        name: 'Advisora Professional',
        description: 'Client acquisition and workflow management for active practitioners',
        isActive: true,
        isFree: false,
        billingInterval: 'monthly',
        price: { amount: 15000, currency: 'NGN' },
        entitlements: {
          listing: true,
          searchVisibility: true,
          enhancedPlacement: true,
          appointmentManagement: true,
          analytics: true,
          enquiryManagement: true,
        },
        limits: {
          maxProfiles: 3,
          maxServices: 10,
          maxEnquiriesPerMonth: 200,
        },
        firmPrice: { amount: 25000, currency: 'NGN' },
        includedSeats: 3,
        additionalSeatPrice: { amount: 5000, currency: 'NGN' },
      },
      {
        key: 'premium',
        name: 'Advisora Premium',
        description: 'Complete digital practice management for established firms',
        isActive: true,
        isFree: false,
        billingInterval: 'monthly',
        price: { amount: 50000, currency: 'NGN' },
        entitlements: {
          listing: true,
          searchVisibility: true,
          enhancedPlacement: true,
          appointmentManagement: true,
          analytics: true,
          enquiryManagement: true,
        },
        limits: {
          maxProfiles: 10,
          maxServices: 50,
          maxEnquiriesPerMonth: 1000,
        },
        firmPrice: { amount: 100000, currency: 'NGN' },
        includedSeats: 10,
        additionalSeatPrice: { amount: 8000, currency: 'NGN' },
      },
    ];

    for (const plan of plans) {
      const existing = await Plan.findOne({ key: plan.key });
      if (existing) {
        console.log(`Updating: ${plan.name}`);
        await Plan.findByIdAndUpdate(existing._id, {
          ...plan,
          isActive: true,
        });
      } else {
        console.log(`Creating: ${plan.name}`);
        await Plan.create(plan);
      }
    }

    console.log('\n✅ Plans seeded successfully!');
    console.log('Plans created/updated:');
    plans.forEach((plan) => console.log(`  - ${plan.name} (${plan.key}) - ₦${plan.price.amount}/${plan.billingInterval}`));

    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('Seeding error:', error);
    process.exit(1);
  }
};

seedPlans();