"use client";

import React from 'react';
import { CreateJobPostForm } from '@/components/CreateJobPostForm';

export default function CreateJobPostPage() {
  return (
    <div className="min-h-[calc(100vh-200px)] py-12 px-4">
      <div className="max-w-2xl mx-auto">
        <CreateJobPostForm />
      </div>
    </div>
  );
}