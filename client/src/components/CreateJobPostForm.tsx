"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCreateJobPost } from '@/hooks/useJobPosts';
import { Button, Input, Textarea, Select, Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter, Alert } from '@/components/ui';

const PRACTICE_AREAS = [
  { value: 'Corporate', label: 'Corporate Law' },
  { value: 'Family', label: 'Family Law' },
  { value: 'Property/Real Estate', label: 'Property/Real Estate' },
  { value: 'Employment', label: 'Employment Law' },
  { value: 'Litigation', label: 'Litigation' },
  { value: 'IP', label: 'Intellectual Property' },
];

const FEE_STRUCTURES = [
  { value: 'Flat Fee', label: 'Flat Fee' },
  { value: 'Hourly', label: 'Hourly' },
  { value: 'Retainer', label: 'Retainer' },
];

const TIMELINES = [
  { value: 'ASAP', label: 'ASAP' },
  { value: 'Within 1 Week', label: 'Within 1 Week' },
  { value: '1-2 Weeks', label: '1-2 Weeks' },
  { value: '1 Month', label: '1 Month' },
  { value: '2+ Months', label: '2+ Months' },
];

const CLIENT_CATEGORIES = [
  { value: 'Individual', label: 'Individual' },
  { value: 'Small Business', label: 'Small Business' },
  { value: 'Enterprise', label: 'Enterprise' },
];

interface CreateJobPostFormProps {
  onSuccess?: () => void;
}

export function CreateJobPostForm({ onSuccess }: CreateJobPostFormProps) {
  const router = useRouter();
  const { mutateAsync: createJobPost, isPending } = useCreateJobPost();

  const [formData, setFormData] = useState<{
    title: string;
    practiceArea: 'Corporate' | 'Family' | 'Property/Real Estate' | 'Employment' | 'Litigation' | 'IP';
    location: string;
    description: string;
    feeStructure: 'Flat Fee' | 'Hourly' | 'Retainer';
    budgetRange: string;
    timelineUrgency: 'ASAP' | 'Within 1 Week' | '1-2 Weeks' | '1 Month' | '2+ Months';
    clientCategory: 'Individual' | 'Small Business' | 'Enterprise';
  }>({
    title: '',
    practiceArea: 'Corporate',
    location: '',
    description: '',
    feeStructure: 'Flat Fee',
    budgetRange: '',
    timelineUrgency: 'ASAP',
    clientCategory: 'Individual',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState('');

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));

    // Clear error for this field
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.title.trim()) newErrors.title = 'Title is required';
    else if (formData.title.length < 3) newErrors.title = 'Title must be at least 3 characters';
    else if (formData.title.length > 100) newErrors.title = 'Title must not exceed 100 characters';

    if (!formData.practiceArea) newErrors.practiceArea = 'Practice area is required';

    if (!formData.location.trim()) newErrors.location = 'Location is required';
    else if (formData.location.length > 100) newErrors.location = 'Location must not exceed 100 characters';

    if (!formData.description.trim()) newErrors.description = 'Description is required';
    else if (formData.description.length < 10) newErrors.description = 'Description must be at least 10 characters';
    else if (formData.description.length > 2000) newErrors.description = 'Description must not exceed 2000 characters';

    if (!formData.feeStructure) newErrors.feeStructure = 'Fee structure is required';

    if (!formData.budgetRange.trim()) newErrors.budgetRange = 'Budget range is required';

    if (!formData.timelineUrgency) newErrors.timelineUrgency = 'Timeline is required';

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError('');

    if (!validateForm()) return;

    try {
      await createJobPost(formData);
      if (onSuccess) onSuccess();
      else router.push('/dashboard/client?section=enquiries');
    } catch (error: any) {
      setGeneralError(error.response?.data?.message || 'Failed to create job post');
    }
  };

  return (
    <Card className="max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle>Post a Legal Job</CardTitle>
        <CardDescription>
          Describe your legal need and receive proposals from verified lawyers
        </CardDescription>
      </CardHeader>
      <CardContent>
        {generalError && (
          <Alert variant="error" className="mb-4">
            {generalError}
          </Alert>
        )}

        <form id="job-post-form" onSubmit={handleSubmit} className="space-y-5">
          {/* Title */}
          <div>
            <Input
              name="title"
              label="Job Title *"
              value={formData.title}
              onChange={handleChange}
              placeholder="e.g., Commercial Lease Review for New Office"
              error={errors.title}
              maxLength={100}
            />
          </div>

          {/* Practice Area */}
          <div>
            <Select
              name="practiceArea"
              label="Practice Area *"
              value={formData.practiceArea}
              onChange={handleChange}
              options={PRACTICE_AREAS}
              placeholder="Select practice area"
              error={errors.practiceArea}
            />
          </div>

          {/* Location */}
          <div>
            <Input
              name="location"
              label="Location/Jurisdiction *"
              value={formData.location}
              onChange={handleChange}
              placeholder="e.g., Lagos, Nigeria"
              error={errors.location}
              maxLength={100}
            />
          </div>

          {/* Description */}
          <div>
            <Textarea
              name="description"
              label="Description *"
              value={formData.description}
              onChange={handleChange}
              placeholder="Describe your legal issue in detail. The more specific you are, the better lawyers can tailor their proposals..."
              error={errors.description}
              rows={5}
              maxLength={2000}
            />
          </div>

          {/* Fee Structure */}
          <div>
            <Select
              name="feeStructure"
              label="Fee Structure *"
              value={formData.feeStructure}
              onChange={handleChange}
              options={FEE_STRUCTURES}
              placeholder="Select fee structure"
              error={errors.feeStructure}
            />
          </div>

          {/* Budget Range */}
          <div>
            <Input
              name="budgetRange"
              label="Budget Range *"
              value={formData.budgetRange}
              onChange={handleChange}
              placeholder="e.g., ₦50,000 - ₦200,000 or 'Negotiable'"
              error={errors.budgetRange}
            />
          </div>

          {/* Timeline */}
          <div>
            <Select
              name="timelineUrgency"
              label="Timeline/Urgency *"
              value={formData.timelineUrgency}
              onChange={handleChange}
              options={TIMELINES}
              placeholder="Select urgency"
              error={errors.timelineUrgency}
            />
          </div>

          {/* Client Category */}
          <div>
            <Select
              name="clientCategory"
              label="Your Category"
              value={formData.clientCategory}
              onChange={handleChange}
              options={CLIENT_CATEGORIES}
              placeholder="Select your category"
            />
          </div>
        </form>
      </CardContent>
      <CardFooter className="flex justify-end gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push('/dashboard/client')}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          form="job-post-form"
          disabled={isPending}
          size="lg"
        >
          {isPending ? 'Posting...' : 'Post Legal Job'}
        </Button>
      </CardFooter>
    </Card>
  );
}