import mongoose from 'mongoose';
import dotenv from 'dotenv';
import ProfessionalCategory from './models/ProfessionalCategory';

dotenv.config();

const seedCategories = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || '');
    console.log('MongoDB connected for seeding categories...');

    const categories = [
      {
        key: 'legal',
        label: 'Legal',
        description: 'Legal professionals including lawyers, attorneys, and legal consultants',
        isActive: true,
        specializations: [
          'Corporate & Commercial Law', 'Mergers & Acquisitions', 'Banking & Finance',
          'Capital Markets', 'Private Equity & Venture Capital', 'Technology Law',
          'Data Protection & Privacy', 'Artificial Intelligence (AI) Law', 'FinTech Law',
          'Intellectual Property', 'Trademarks', 'Copyright', 'Patent Law',
          'Telecommunications', 'Media & Entertainment', 'Employment & Labour Law',
          'Immigration Law', 'Tax Law', 'Competition & Antitrust', 'Regulatory & Compliance',
          'Energy & Power', 'Oil & Gas', 'Mining Law', 'Infrastructure & PPP',
          'Construction Law', 'Real Estate & Property', 'Environmental Law',
          'Maritime & Shipping', 'Aviation Law', 'Insurance Law', 'Litigation',
          'Arbitration', 'Mediation', 'Debt Recovery', 'Insolvency & Restructuring',
          'Criminal Defence', 'Family Law', 'Divorce & Matrimonial', 'Child & Adoption Law',
          'Wills, Probate & Estate Planning', 'Trusts & Wealth Management', 'Human Rights Law',
          'NGO & Non-Profit Law', 'Public Procurement', 'Government Relations & Public Sector',
          'Fractional General Counsel',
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
          { name: 'availableFrom', type: 'text', required: true },
          { name: 'availableTo', type: 'text', required: true },
          { name: 'availableDays', type: 'multiselect', required: true, options: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] },
          { name: 'languages', type: 'multiselect', required: false, options: ['English', 'Yoruba', 'Igbo', 'Hausa', 'French', 'Pidgin'] },
        ],
        verificationRequirements: {
          requiredDocs: ['Bar Certificate', 'Government ID', 'Professional Indemnity Insurance'],
          criteria: ['Active bar membership', 'Good standing with bar association', 'Professional indemnity insurance'],
        },
        serviceTypes: ['Consultation', 'Document Review', 'Contract Drafting', 'Litigation', 'Advisory'],
        consultationModes: ['video', 'audio', 'in-person'],
      },
      {
        key: 'accounting',
        label: 'Accounting',
        description: 'Accountants, auditors, and financial advisors',
        isActive: true,
        specializations: ['Tax Advisory', 'Audit & Assurance', 'Financial Reporting', 'Forensic Accounting', 'Management Accounting'],
        registrationFields: [
          { name: 'licenseNumber', type: 'text', required: true },
          { name: 'certifyingBody', type: 'text', required: true },
          { name: 'specializations', type: 'multiselect', required: true, options: [] },
        ],
        verificationRequirements: {
          requiredDocs: ['Professional License', 'Government ID', 'Professional Indemnity Insurance'],
          criteria: ['Active professional membership', 'Good standing', 'Professional indemnity insurance'],
        },
        serviceTypes: ['Tax Filing', 'Audit', 'Financial Advisory', 'Bookkeeping'],
        consultationModes: ['video', 'audio', 'in-person'],
      },
      {
        key: 'tax',
        label: 'Tax Advisory',
        description: 'Tax consultants and advisors',
        isActive: true,
        specializations: ['Corporate Tax', 'Personal Tax', 'International Tax', 'VAT/GST', 'Transfer Pricing'],
        registrationFields: [
          { name: 'licenseNumber', type: 'text', required: true },
          { name: 'certifyingBody', type: 'text', required: true },
        ],
        verificationRequirements: {
          requiredDocs: ['Tax Practitioner License', 'Government ID'],
          criteria: ['Active tax practitioner license', 'Good standing'],
        },
        serviceTypes: ['Tax Compliance', 'Tax Planning', 'Tax Disputes'],
        consultationModes: ['video', 'audio', 'in-person'],
      },
    ];

    for (const cat of categories) {
      const existing = await ProfessionalCategory.findOne({ key: cat.key });
      if (existing) {
        console.log(`Updating: ${cat.label}`);
        await ProfessionalCategory.findByIdAndUpdate(existing._id, {
          ...cat,
          isActive: true,
        });
      } else {
        console.log(`Creating: ${cat.label}`);
        await ProfessionalCategory.create(cat);
      }
    }

    console.log('\n✅ Categories seeded successfully!');
    console.log('Categories created/updated:');
    categories.forEach((cat) => console.log(`  - ${cat.label} (${cat.key})`));

    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('Seeding error:', error);
    process.exit(1);
  }
};

seedCategories();