"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useProfessional, useFirmPlans, useCreateFirm, FirmPlan } from "@/hooks";
import { Button, Input, Card, CardHeader, CardTitle, CardContent, Select } from "@/components/ui";
import { showToast } from "@/components/ui/Toaster";
import { formatPrice } from "@/hooks";

export default function CreateFirmPage() {
  const { profile } = useAuth();
  const router = useRouter();
  const { data: professional, isLoading: profLoading, refetch: refetchProfessional } = useProfessional(profile?._id, !!profile?._id);
  const { data: firmPlansData, isLoading: firmPlansLoading } = useFirmPlans();
  const createFirmMutation = useCreateFirm();

  const [formData, setFormData] = useState({
    name: '',
    professionalProfileId: '',
    planKey: 'firm-starter',
  });
  const [loading, setLoading] = useState(false);

  const firmPlans = firmPlansData || [];

  useEffect(() => {
    if (professional && !formData.professionalProfileId) {
      setFormData(prev => ({ ...prev, professionalProfileId: professional._id }));
    }
  }, [professional]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.professionalProfileId || !formData.planKey) {
      showToast.error('Please fill in all required fields');
      return;
    }
    setLoading(true);
    try {
      await createFirmMutation.mutateAsync(formData);
      showToast.success('Firm created successfully!');
      router.push('/dashboard/professional?section=firms');
    } catch (error: any) {
      showToast.error(error.response?.data?.message || 'Failed to create firm');
    } finally {
      setLoading(false);
    }
  };

  if (profLoading) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center">
        <div className="animate-spin w-10 h-10 border-2 border-[#1B2A4A] border-t-transparent rounded-full"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-[#1B2A4A]">Create New Firm</h1>
          <p className="text-[#667085] mt-2">Set up a new law firm and invite team members to collaborate.</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Firm Details</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-5">
              <Input
                label="Firm Name *"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., Smith & Associates"
                required
              />

              <div>
                <label className="block text-sm font-semibold text-[#1B2A4A] mb-2">Select Your Professional Profile *</label>
                <Select
                  value={formData.professionalProfileId}
                  onChange={(e) => setFormData({ ...formData, professionalProfileId: e.target.value })}
                  required
                  options={professional ? [
                    { value: professional._id, label: `${professional.userId?.firstName} ${professional.userId?.lastName} - ${professional.specialization || 'Lawyer'}` }
                  ] : []}
                  placeholder="Select profile"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#1B2A4A] mb-2">Firm Plan *</label>
                <p className="text-xs text-[#667085] mb-2">Your lawyer subscription is separate. This plan determines team features (seats, CRM, document storage).</p>
                <Select
                  value={formData.planKey}
                  onChange={(e) => setFormData({ ...formData, planKey: e.target.value })}
                  required
                  options={firmPlans.map((p: FirmPlan) => ({
                    value: p.key,
                    label: `${p.name} - ${formatPrice(p.firmPrice.amount)}/mo (${p.includedSeats} seats included)`
                  }))}
                  placeholder="Select plan"
                />
              </div>

              <div className="p-3 bg-[#F5F7FA] rounded-lg border border-[#E5EAF0]">
                <p className="text-sm text-[#667085]">As the firm owner, you'll be added as the first member (Owner role). You can invite additional members after creation.</p>
              </div>

              <div className="flex gap-3 pt-4">
                <Button type="button" variant="outline" onClick={() => router.back()} className="flex-1">
                  Cancel
                </Button>
                <Button type="submit" disabled={loading || createFirmMutation.isPending} className="flex-1" size="lg">
                  {loading || createFirmMutation.isPending ? 'Creating...' : 'Create Firm'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}