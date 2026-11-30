"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Input, Textarea, Select, Checkbox, Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter, Badge, Alert, Progress, Radio, RadioGroup, Label } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import api from '@/lib/api';
import { toast } from 'sonner';

// Types
interface OnboardingStep {
  id: string;
  title: string;
  description: string;
  component: React.ReactNode;
  validation?: () => boolean;
}

interface ClientOnboardingData {
  legalNeed: string;
  urgency: 'asap' | 'week' | 'month' | 'flexible';
  budget: string;
  location: string;
  contactPreference: 'email' | 'phone' | 'platform';
}

interface LawyerOnboardingData {
  barNumber: string;
  stateOfCall: string;
  yearOfCall: number;
  practiceAreas: string[];
  bio: string;
  consultationFee: number;
  city: string;
  state: string;
  availableFrom: string;
  availableTo: string;
  availableDays: string[];
  languages: string[];
  services: Array<{ name: string; duration: number; price: number; type: 'video' | 'audio' | 'in-person' }>;
}

// Client Onboarding Wizard
export function ClientOnboardingWizard() {
  const router = useRouter();
  const { user, refreshUser } = useAuth();
  const [currentStep, setCurrentStep] = useState(0);
  const [data, setData] = useState<ClientOnboardingData>({
    legalNeed: '',
    urgency: 'week',
    budget: '',
    location: '',
    contactPreference: 'platform',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const steps: OnboardingStep[] = [
    {
      id: 'legal-need',
      title: 'Legal Need',
      description: 'Tell us about your legal situation',
      component: (
        <div className="space-y-5">
          <Textarea
            label="Describe your legal issue"
            value={data.legalNeed}
            onChange={(e) => setData({ ...data, legalNeed: e.target.value })}
            placeholder="E.g., I need help reviewing a commercial lease agreement for my new office space..."
            helperText="Be as specific as possible - this helps lawyers understand your needs"
            required
          />
          <Select
            label="How urgent is this?"
            value={data.urgency}
            onChange={(e) => setData({ ...data, urgency: e.target.value as any })}
            options={[
              { value: 'asap', label: 'ASAP - Need help immediately' },
              { value: 'week', label: 'Within a week' },
              { value: 'month', label: 'Within a month' },
              { value: 'flexible', label: 'Flexible timeline' },
            ]}
            required
          />
          <Input
            label="Your location (city, state)"
            value={data.location}
            onChange={(e) => setData({ ...data, location: e.target.value })}
            placeholder="E.g., Lagos, Nigeria"
            required
          />
          <Input
            label="Budget range (optional)"
            value={data.budget}
            onChange={(e) => setData({ ...data, budget: e.target.value })}
            placeholder="E.g., ₦50,000 - ₦200,000"
          />
        </div>
      ),
    },
    {
      id: 'preferences',
      title: 'Preferences',
      description: 'How would you like to work with a lawyer?',
      component: (
        <div className="space-y-5">
          <RadioGroup
            name="contactPreference"
            value={data.contactPreference}
            onChange={(v: string) => setData({ ...data, contactPreference: v as any })}
          >
            <Radio value="platform" label="Platform messaging" description="Secure chat within Advisora Connect (recommended)" />
            <Radio value="email" label="Email" description="Communicate via email" />
            <Radio value="phone" label="Phone call" description="Direct phone conversation" />
          </RadioGroup>
          <Checkbox
            label="I understand this is not a lawyer-client relationship until I hire a lawyer"
            onChange={(e) => {}}
            defaultChecked={false}
          />
        </div>
      ),
    },
    {
      id: 'review',
      title: 'Review & Submit',
      description: 'Confirm your details and post your legal job',
      component: (
        <div className="space-y-4">
          <Card variant="bordered">
            <CardHeader>
              <CardTitle>Your Legal Job Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <Label>Legal Issue</Label>
                <p className="text-sm text-[#667085] mt-1">{data.legalNeed || 'Not provided'}</p>
              </div>
              <div>
                <Label>Urgency</Label>
                <Badge variant={data.urgency === 'asap' ? 'danger' : data.urgency === 'week' ? 'warning' : 'info'} size="sm">
                  {data.urgency.replace('asap', 'ASAP').replace('_', ' ')}
                </Badge>
              </div>
              <div>
                <Label>Location</Label>
                <p className="text-sm text-[#667085] mt-1">{data.location || 'Not provided'}</p>
              </div>
              <div>
                <Label>Budget</Label>
                <p className="text-sm text-[#667085] mt-1">{data.budget || 'Not specified'}</p>
              </div>
              <div>
                <Label>Contact Preference</Label>
                <p className="text-sm text-[#667085] mt-1 capitalize">{data.contactPreference}</p>
              </div>
            </CardContent>
          </Card>
        </div>
      ),
    },
  ];

  const handleNext = async () => {
    const step = steps[currentStep];
    if (step.validation && !step.validation()) {
      toast.error('Please complete all required fields');
      return;
    }

    if (currentStep === steps.length - 1) {
      // Submit onboarding
      setIsSubmitting(true);
      try {
        // Create a legal job post from onboarding data
        await api.createBookingRequest({
          lawyerId: '', // Will be matched later
          service: {
            name: 'Legal Consultation',
            duration: 30,
            price: 0,
            type: 'video',
          },
          date: new Date().toISOString().split('T')[0],
          timeSlot: '10:00 AM',
          duration: 30,
          consultationType: 'video',
          caseSummary: data.legalNeed,
          clientName: `${user?.firstName || ''} ${user?.lastName || ''}`,
          clientEmail: user?.email || '',
        });
        toast.success('Your legal job has been posted! Lawyers will respond shortly.');
        router.push('/dashboard/client?section=enquiries');
      } catch (error: any) {
        toast.error(error.message || 'Failed to post legal job');
      } finally {
        setIsSubmitting(false);
      }
    } else {
      setCurrentStep(currentStep + 1);
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      {/* Progress */}
      <Progress value={((currentStep + 1) / steps.length) * 100} className="mb-8" />
      <div className="flex justify-between text-sm text-[#667085] mb-8">
        {steps.map((step, index) => (
          <span key={step.id} className={index === currentStep ? 'font-semibold text-[#1B2A4A]' : ''}>
            {index + 1}. {step.title}
          </span>
        ))}
      </div>

      {/* Step Content */}
      <Card>
        <CardHeader>
          <CardTitle>{steps[currentStep].title}</CardTitle>
          <CardDescription>{steps[currentStep].description}</CardDescription>
        </CardHeader>
        <CardContent>
          {steps[currentStep].component}
        </CardContent>
        <CardFooter className="flex justify-between">
          <Button variant="ghost" onClick={handleBack} disabled={currentStep === 0}>
            Back
          </Button>
          <Button
            onClick={handleNext}
            disabled={isSubmitting}
            size="lg"
          >
            {isSubmitting ? 'Submitting...' : currentStep === steps.length - 1 ? 'Post Legal Job' : 'Next'}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}

// Lawyer Onboarding Wizard
export function LawyerOnboardingWizard() {
  const router = useRouter();
  const { user, profile, refreshUser } = useAuth();
  const [currentStep, setCurrentStep] = useState(0);
  const [data, setData] = useState<LawyerOnboardingData>({
    barNumber: '',
    stateOfCall: '',
    yearOfCall: new Date().getFullYear() - 5,
    practiceAreas: [],
    bio: '',
    consultationFee: 25000,
    city: '',
    state: '',
    availableFrom: '9:00 AM',
    availableTo: '5:00 PM',
    availableDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
    languages: ['English'],
    services: [
      { name: 'Initial Consultation', duration: 30, price: 25000, type: 'video' },
      { name: 'Document Review', duration: 60, price: 50000, type: 'video' },
    ],
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const PRACTICE_AREAS = [
    'Corporate Law', 'Family Law', 'Property Law', 'Criminal Law',
    'Employment Law', 'Intellectual Property', 'Tax Law', 'Immigration Law',
    'Fractional General Counsel',
  ];

  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  const TIME_OPTIONS_FROM = ['8:00 AM', '9:00 AM', '10:00 AM', '11:00 AM', '12:00 PM', '1:00 PM', '2:00 PM'];
  const TIME_OPTIONS_TO = ['12:00 PM', '1:00 PM', '2:00 PM', '3:00 PM', '4:00 PM', '5:00 PM', '6:00 PM', '7:00 PM'];

  const steps: OnboardingStep[] = [
    {
      id: 'credentials',
      title: 'Professional Credentials',
      description: 'Verify your legal qualifications',
      component: (
        <div className="space-y-5">
          <Input
            label="Bar Number / SCN *"
            value={data.barNumber}
            onChange={(e) => setData({ ...data, barNumber: e.target.value })}
            placeholder="E.g., BN2024/001234"
            required
          />
          <div className="grid md:grid-cols-2 gap-5">
            <Input
              label="State of Call *"
              value={data.stateOfCall}
              onChange={(e) => setData({ ...data, stateOfCall: e.target.value })}
              placeholder="E.g., Lagos"
              required
            />
            <Input
              label="Year of Call *"
              type="number"
              value={data.yearOfCall}
              onChange={(e) => setData({ ...data, yearOfCall: parseInt(e.target.value) || 0 })}
              required
            />
          </div>
          <div>
            <Label className="block mb-2">Practice Areas *</Label>
            <div className="flex flex-wrap gap-2">
              {PRACTICE_AREAS.map((area) => (
                <button
                  key={area}
                  type="button"
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                    data.practiceAreas.includes(area)
                      ? 'bg-[#00A6A6] text-white'
                      : 'bg-[#EEF2F7] text-[#667085] hover:bg-[#E5EAF0]'
                  }`}
                  onClick={() => {
                    const updated = data.practiceAreas.includes(area)
                      ? data.practiceAreas.filter((a) => a !== area)
                      : [...data.practiceAreas, area];
                    setData({ ...data, practiceAreas: updated });
                  }}
                >
                  {area}
                </button>
              ))}
            </div>
          </div>
        </div>
      ),
    },
    {
      id: 'profile',
      title: 'Professional Profile',
      description: 'Showcase your expertise and experience',
      component: (
        <div className="space-y-5">
          <Textarea
            label="Professional Bio *"
            value={data.bio}
            onChange={(e) => setData({ ...data, bio: e.target.value })}
            placeholder="Tell clients about your experience, expertise, and approach..."
            helperText="300-500 characters recommended"
            required
          />
          <div className="grid md:grid-cols-2 gap-5">
            <Input
              label="Consultation Fee (₦) *"
              type="number"
              value={data.consultationFee}
              onChange={(e) => setData({ ...data, consultationFee: parseInt(e.target.value) || 0 })}
              step="1000"
              min="5000"
              required
            />
            <Select
              label="Primary Location (City) *"
              value={data.city}
              onChange={(e) => setData({ ...data, city: e.target.value })}
              options={['Lagos', 'Abuja', 'Port Harcourt', 'Kano', 'Ibadan', 'Kaduna', 'Benin City', 'Other'].map(c => ({ value: c, label: c }))}
              required
            />
          </div>
          <Input
            label="State *"
            value={data.state}
            onChange={(e) => setData({ ...data, state: e.target.value })}
            placeholder="E.g., Lagos"
            required
          />
          <div>
            <Label>Languages Spoken</Label>
            <div className="flex flex-wrap gap-2 mt-1">
              {['English', 'Yoruba', 'Igbo', 'Hausa', 'French', 'Pidgin'].map((lang) => (
                <button
                  key={lang}
                  type="button"
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                    data.languages.includes(lang)
                      ? 'bg-[#00A6A6] text-white'
                      : 'bg-[#EEF2F7] text-[#667085] hover:bg-[#E5EAF0]'
                  }`}
                  onClick={() => {
                    const updated = data.languages.includes(lang)
                      ? data.languages.filter((l) => l !== lang)
                      : [...data.languages, lang];
                    setData({ ...data, languages: updated });
                  }}
                >
                  {lang}
                </button>
              ))}
            </div>
          </div>
        </div>
      ),
    },
    {
      id: 'availability',
      title: 'Availability & Services',
      description: 'Set when and how clients can book you',
      component: (
        <div className="space-y-5">
          <div>
            <Label className="block mb-2">Available Days</Label>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {DAYS.map((day) => (
                <Checkbox
                  key={day}
                  label={day}
                  checked={data.availableDays.includes(day)}
                  onChange={(e) => {
                    const updated = data.availableDays.includes(day)
                      ? data.availableDays.filter((d) => d !== day)
                      : [...data.availableDays, day];
                    setData({ ...data, availableDays: updated });
                  }}
                />
              ))}
            </div>
          </div>
          <div className="grid md:grid-cols-2 gap-5">
            <Select
              label="Available From *"
              value={data.availableFrom}
              onChange={(e) => setData({ ...data, availableFrom: e.target.value })}
              options={TIME_OPTIONS_FROM.map(t => ({ value: t, label: t }))}
              required
            />
            <Select
              label="Available To *"
              value={data.availableTo}
              onChange={(e) => setData({ ...data, availableTo: e.target.value })}
              options={TIME_OPTIONS_TO.map(t => ({ value: t, label: t }))}
              required
            />
          </div>
          <div>
            <Label className="block mb-2">Services Offered</Label>
            <div className="space-y-3">
              {data.services.map((service, index) => (
                <div key={index} className="grid md:grid-cols-4 gap-3 p-3 bg-[#F5F7FA] rounded-lg">
                  <Input
                    label="Service Name"
                    value={service.name}
                    onChange={(e) => {
                      const updated = [...data.services];
                      updated[index] = { ...updated[index], name: e.target.value };
                      setData({ ...data, services: updated });
                    }}
                  />
                  <Input
                    label="Duration (min)"
                    type="number"
                    value={service.duration}
                    onChange={(e) => {
                      const updated = [...data.services];
                      updated[index] = { ...updated[index], duration: parseInt(e.target.value) || 0 };
                      setData({ ...data, services: updated });
                    }}
                    step="15"
                    min="15"
                    max="240"
                  />
                  <Input
                    label="Price (₦)"
                    type="number"
                    value={service.price}
                    onChange={(e) => {
                      const updated = [...data.services];
                      updated[index] = { ...updated[index], price: parseInt(e.target.value) || 0 };
                      setData({ ...data, services: updated });
                    }}
                    step="1000"
                    min="5000"
                  />
                  <Select
                    label="Type"
                    value={service.type}
                    onChange={(e) => {
                      const updated = [...data.services];
                      updated[index] = { ...updated[index], type: e.target.value as any };
                      setData({ ...data, services: updated });
                    }}
                    options={[
                      { value: 'video', label: 'Video Call' },
                      { value: 'audio', label: 'Audio Call' },
                      { value: 'in-person', label: 'In-Person' },
                    ]}
                  />
                </div>
              ))}
              <Button variant="outline" size="sm" onClick={() => setData({ ...data, services: [...data.services, { name: '', duration: 30, price: 0, type: 'video' }] })}>
                + Add Service
              </Button>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: 'verification',
      title: 'Verification Documents',
      description: 'Upload documents for verification (required to go live)',
      component: (
        <div className="space-y-5">
          <Alert variant="info" title="Verification Required">
            To protect clients and maintain platform trust, all lawyers must be verified before receiving enquiries.
            You'll need to upload: Bar Certificate, Government ID, and Professional Indemnity Insurance.
          </Alert>
          <div className="space-y-4">
            {['Bar Certificate', 'Government ID', 'Professional Indemnity Insurance'].map((doc) => (
              <div key={doc} className="p-4 border border-[#E5EAF0] rounded-lg">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <svg className="w-8 h-8 text-[#94A3B8]" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                    </svg>
                    <span className="font-medium text-[#1B2A4A]">{doc}</span>
                  </div>
                  <Button variant="outline" size="sm">Upload</Button>
                </div>
              </div>
            ))}
          </div>
          <Checkbox
            label="I confirm all information provided is accurate and I am in good standing with my bar association"
            onChange={(e) => {}}
            defaultChecked={false}
          />
        </div>
      ),
    },
  ];

  const handleNext = async () => {
    if (currentStep === steps.length - 1) {
      setIsSubmitting(true);
      try {
        // Update profile
        await api.updateProfessionalProfile({
          barNumber: data.barNumber,
          stateOfCall: data.stateOfCall,
          yearOfCall: data.yearOfCall,
          practiceAreas: data.practiceAreas,
          bio: data.bio,
          consultationFee: data.consultationFee,
          city: data.city,
          state: data.state,
          availableFrom: data.availableFrom,
          availableTo: data.availableTo,
          availableDays: data.availableDays,
          languages: data.languages,
          services: data.services,
        });

        // Submit verification
        const categoryDoc = await api.getProfessionals({ category: 'legal' });
        const legalCategoryKey = categoryDoc.professionals?.[0]?.category?.key || 'legal';

        if (legalCategoryKey) {
          await api.submitProfessionalVerification({
            category: legalCategoryKey,
            specialization: data.practiceAreas[0],
            categoryData: {},
            declaration: {
              informationAccurate: true,
              qualifiedToPractise: true,
              noDisciplinaryAction: true,
            },
          });
        }

        await refreshUser();
        toast.success('Profile completed! Verification submitted for review (24-48 hours).');
        router.push('/dashboard/professional');
      } catch (error: any) {
        toast.error(error.message || 'Failed to complete onboarding');
      } finally {
        setIsSubmitting(false);
      }
    } else {
      setCurrentStep(currentStep + 1);
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  return (
    <div className="max-w-3xl mx-auto">
      {/* Progress */}
      <Progress value={((currentStep + 1) / steps.length) * 100} className="mb-8" />
      <div className="flex justify-between text-sm text-[#667085] mb-8">
        {steps.map((step, index) => (
          <span key={step.id} className={index === currentStep ? 'font-semibold text-[#1B2A4A]' : ''}>
            {index + 1}. {step.title}
          </span>
        ))}
      </div>

      {/* Step Content */}
      <Card>
        <CardHeader>
          <CardTitle>{steps[currentStep].title}</CardTitle>
          <CardDescription>{steps[currentStep].description}</CardDescription>
        </CardHeader>
        <CardContent>
          {steps[currentStep].component}
        </CardContent>
        <CardFooter className="flex justify-between">
          <Button variant="ghost" onClick={handleBack} disabled={currentStep === 0}>
            Back
          </Button>
          <Button
            onClick={handleNext}
            disabled={isSubmitting}
            size="lg"
          >
            {isSubmitting ? 'Completing...' : currentStep === steps.length - 1 ? 'Complete Onboarding' : 'Next'}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}