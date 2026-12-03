import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Appointment from '../models/Appointment';
import Document from '../models/Document';
import Engagement from '../models/Engagement';
import FirmMember from '../models/FirmMember';
import FractionalProposal from '../models/FractionalProposal';
import JobPost from '../models/JobPost';
import Lead from '../models/Lead';
import LawyerProfile from '../models/LawyerProfile';
import LegacyProfessionalProfile from '../models/LegacyProfessionalProfile';
import PaymentRecord from '../models/PaymentRecord';
import PayoutRequest from '../models/PayoutRequest';
import ProfessionalCategory from '../models/ProfessionalCategory';
import Proposal from '../models/Proposal';
import Review from '../models/Review';
import ServiceEngagement from '../models/ServiceEngagement';
import User from '../models/User';
import Wallet from '../models/Wallet';

dotenv.config();
mongoose.set('autoIndex', false);

const applyChanges = process.argv.includes('--apply');
const profileFields = [
  'category',
  'specialization',
  'photo',
  'bio',
  'officeAddress',
  'city',
  'state',
  'languages',
  'yearsOfExperience',
  'verificationStatus',
  'verificationBadge',
  'verificationDocs',
  'rating',
  'reviewCount',
  'isAvailable',
  'availableDays',
  'availableHours',
  'availableFrom',
  'availableTo',
  'onboardingAgreementAccepted',
  'onboardingAgreementAcceptedAt',
  'accountName',
  'accountNumber',
  'bankName',
  'phone',
  'services',
  'requireApproval',
  'declaration',
  'categoryData',
  'fractionalGC',
  'firm',
  'firmRole',
  'firmStatus',
  'featuredListing',
] as const;

const references = [
  { collection: Appointment.collection, fields: ['lawyerId'] },
  { collection: Document.collection, fields: ['lawyerId'] },
  { collection: Engagement.collection, fields: ['lawyerId'] },
  { collection: FractionalProposal.collection, fields: ['lawyerId'] },
  { collection: JobPost.collection, fields: ['hiredLawyerId'] },
  { collection: Lead.collection, fields: ['lawyerId', 'unlockedBy'] },
  { collection: PaymentRecord.collection, fields: ['lawyerId'] },
  { collection: PayoutRequest.collection, fields: ['lawyerId'] },
  { collection: Proposal.collection, fields: ['lawyerId'] },
  { collection: Review.collection, fields: ['lawyerId'] },
  { collection: Wallet.collection, fields: ['lawyerId'] },
];

const hasValue = (value: unknown) => {
  if (value === undefined || value === null || value === '') return false;
  if (Array.isArray(value)) return value.length > 0;
  if (
    typeof value === 'object' &&
    !(value instanceof Date) &&
    !(value instanceof mongoose.Types.ObjectId) &&
    Object.keys(value).length === 0
  ) {
    return false;
  }
  return true;
};

const migrate = async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is required to run the profile migration.');
  }

  await mongoose.connect(uri);

  const legalCategory = await ProfessionalCategory.findOne({ key: 'legal' }).lean();
  if (!legalCategory) {
    throw new Error('The legal professional category must exist before migrating profiles.');
  }

  const legacyProfiles = await LegacyProfessionalProfile.find().lean();
  const categories = await ProfessionalCategory.find().select('_id key').lean();
  const categoriesById = new Map(categories.map((category) => [category._id.toString(), category._id]));
  const categoriesByKey = new Map(categories.map((category) => [category.key.toLowerCase(), category._id]));
  const lawyerUsers = await User.find({ role: 'lawyer' }).distinct('_id');
  console.log(`Found ${legacyProfiles.length} legacy professional profile(s).`);
  console.log(`Would assign the Legal category to ${lawyerUsers.length} lawyer account(s).`);
  console.log(applyChanges ? 'Applying migration.' : 'Dry run only. Re-run with --apply to write changes.');

  const idMappings: Array<{ sourceId: mongoose.Types.ObjectId; targetId: mongoose.Types.ObjectId }> = [];
  const migrationPlans: Array<{
    legacy: any;
    target: any;
    creatingProfile: boolean;
    categoryId: mongoose.Types.ObjectId;
  }> = [];
  let merged = 0;
  let inserted = 0;

  for (const legacy of legacyProfiles) {
    const rawCategory: unknown = legacy.category;
    const categoryKey = rawCategory instanceof mongoose.Types.ObjectId
      ? rawCategory.toString()
      : typeof rawCategory === 'string'
        ? rawCategory.trim()
        : '';
    const categoryId =
      categoriesById.get(categoryKey) ||
      categoriesByKey.get(categoryKey.toLowerCase());
    if (!categoryId) {
      throw new Error(`Unknown category "${String(rawCategory)}" on legacy profile ${legacy._id.toString()}.`);
    }

    let target = legacy.legacyLawyerProfileId
      ? await LawyerProfile.findById(legacy.legacyLawyerProfileId)
      : null;

    if (!target) {
      target = await LawyerProfile.findOne({ userId: legacy.userId, category: categoryId });
    }

    if (!target && categoryId.equals(legalCategory._id)) {
      target = await LawyerProfile.findOne({
        userId: legacy.userId,
        category: { $exists: false },
      });
    }

    const creatingProfile = !target;
    if (!target) {
      target = new LawyerProfile({ _id: legacy._id, userId: legacy.userId });
    }

    migrationPlans.push({ legacy, target, creatingProfile, categoryId });
    idMappings.push({ sourceId: legacy._id, targetId: target._id });
    if (creatingProfile) inserted++;
    else merged++;
  }

  const conflicts: string[] = [];
  for (const { sourceId, targetId } of idMappings) {
    if (sourceId.equals(targetId)) continue;

    const [sourceWallet, targetWallet] = await Promise.all([
      Wallet.exists({ lawyerId: sourceId }),
      Wallet.exists({ lawyerId: targetId }),
    ]);
    if (sourceWallet && targetWallet) {
      conflicts.push(`wallets for profiles ${sourceId.toString()} and ${targetId.toString()}`);
    }

    const sourceJobIds = await Proposal.distinct('jobPostId', { lawyerId: sourceId });
    if (sourceJobIds.length && await Proposal.exists({
      lawyerId: targetId,
      jobPostId: { $in: sourceJobIds },
    })) {
      conflicts.push(`duplicate proposals for profiles ${sourceId.toString()} and ${targetId.toString()}`);
    }
  }

  if (conflicts.length) {
    throw new Error(
      `Migration stopped before writing because profile merges have unique-record conflicts: ${conflicts.join('; ')}`
    );
  }

  console.log(`Profiles to merge: ${merged}; profiles to insert: ${inserted}.`);

  if (applyChanges) {
    const database = mongoose.connection.db;
    if (!database) {
      throw new Error('MongoDB connection is not initialized.');
    }

    const hasLawyerProfiles = await database
      .listCollections({ name: LawyerProfile.collection.collectionName })
      .hasNext();
    if (hasLawyerProfiles) {
      const indexes = await LawyerProfile.collection.indexes();
      for (const index of indexes) {
        const keys = Object.keys(index.key || {});
        if (index.unique && keys.length === 1 && keys[0] === 'userId' && index.name) {
          await LawyerProfile.collection.dropIndex(index.name);
        }
      }
    }

    await LawyerProfile.updateMany(
      { userId: { $in: lawyerUsers }, category: { $exists: false } },
      { $set: { category: legalCategory._id } }
    );

    for (const { legacy, target, creatingProfile, categoryId } of migrationPlans) {
      const existingCategoryData = target.categoryData || {};
      const legacyCategoryData = legacy.categoryData || {};

      for (const field of profileFields) {
        const value = field === 'category' ? categoryId : legacy[field];
        if (
          field !== 'categoryData' &&
          hasValue(value) &&
          !(field === 'featuredListing' && target.featuredListing?.isActive && !legacy.featuredListing?.isActive)
        ) {
          target[field] = value;
        }
      }

      target.categoryData = { ...existingCategoryData, ...legacyCategoryData };

      if (categoryId.equals(legalCategory._id)) {
        const legalFields = ['barNumber', 'stateOfCall', 'yearOfCall', 'otherNames', 'consultationFee'] as const;
        for (const field of legalFields) {
          const value = legacyCategoryData[field];
          if (hasValue(value)) {
            target[field] = value;
          }
        }
        if (Array.isArray(legacyCategoryData.practiceAreas) && legacyCategoryData.practiceAreas.length) {
          target.practiceAreas = legacyCategoryData.practiceAreas;
        } else if (legacy.specialization) {
          target.practiceAreas = [legacy.specialization];
        }
      }

      await target.save();
      if (!creatingProfile && !target._id.equals(legacy._id)) {
        await LawyerProfile.collection.updateOne(
          { _id: target._id },
          { $addToSet: { legacyProfessionalProfileIds: legacy._id } }
        );
      }
    }
  } else {
    for (const { legacy, target, categoryId } of migrationPlans) {
      for (const field of profileFields) {
        const value = field === 'category' ? categoryId : legacy[field];
        if (hasValue(value)) {
          target[field] = value;
        }
      }
    }
  }

  if (applyChanges) {
    for (const { sourceId, targetId } of idMappings) {
      await FirmMember.collection.updateMany(
        { professionalProfileId: sourceId },
        {
          $set: { lawyerProfileId: targetId },
          $unset: { professionalProfileId: '' },
        }
      );
      await ServiceEngagement.collection.updateMany(
        { professionalId: sourceId },
        {
          $set: { lawyerProfileId: targetId },
          $unset: { professionalId: '' },
        }
      );
      await PaymentRecord.collection.updateMany(
        { 'metadata.professionalId': sourceId.toString() },
        {
          $set: { 'metadata.lawyerProfileId': targetId.toString() },
          $unset: { 'metadata.professionalId': '' },
        }
      );
      await PaymentRecord.collection.updateMany(
        { 'metadata.lawyerProfileId': sourceId.toString() },
        { $set: { 'metadata.lawyerProfileId': targetId.toString() } }
      );
      if (sourceId.equals(targetId)) continue;

      for (const { collection, fields } of references) {
        for (const field of fields) {
          await collection.updateMany(
            { [field]: sourceId },
            { $set: { [field]: targetId } }
          );
        }
      }
    }

    await LawyerProfile.collection.createIndex(
      { userId: 1, category: 1 },
      { unique: true, name: 'userId_1_category_1' }
    );
    console.log('Updated profile references. Legacy professionalprofiles records were retained for rollback.');
  }
};

migrate()
  .catch((error) => {
    console.error('Profile migration failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
