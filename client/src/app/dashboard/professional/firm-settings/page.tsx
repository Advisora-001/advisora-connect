"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useFirm, useFirmMembers, useInviteFirmMember, useRemoveFirmMember, useFirmPlans, Firm, FirmPlan, FirmMember, formatPrice, calculateFirmMonthlyCost } from "@/hooks";
import { Button, Input, Card, CardHeader, CardTitle, CardContent, Badge, Modal, Select } from "@/components/ui";
import { showToast } from "@/components/ui/Toaster";
import { useProfessional } from "@/hooks";

// Simple Tabs implementation
const TabsContext = React.createContext<{ value: string; onValueChange: (v: string) => void } | null>(null);

function Tabs({ value, onValueChange, children, className }: { value: string; onValueChange: (v: string) => void; children: React.ReactNode; className?: string }) {
  return (
    <TabsContext.Provider value={{ value, onValueChange }}>
      <div className={className}>{children}</div>
    </TabsContext.Provider>
  );
}

function TabList({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={`grid w-full grid-cols-3 gap-2 mb-6 ${className || ''}`} role="tablist">{children}</div>;
}

function TabTrigger({ value, children, className }: { value: string; children: React.ReactNode; className?: string }) {
  const context = React.useContext(TabsContext);
  if (!context) throw new Error('TabTrigger must be used within Tabs');
  const { value: ctxValue, onValueChange } = context;
  const isActive = value === ctxValue;
  return (
    <button
      role="tab"
      onClick={() => onValueChange(value)}
      className={`px-4 py-3 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-[#00A6A6] text-white' : 'text-[#667085] hover:bg-[#F5F7FA] hover:text-[#1B2A4A]'}`}
    >
      {children}
    </button>
  );
}

function TabContent({ value, children, className }: { value: string; children: React.ReactNode; className?: string }) {
  const context = React.useContext(TabsContext);
  if (!context) throw new Error('TabContent must be used within Tabs');
  if (context.value !== value) return null;
  return <div role="tabpanel" className={className}>{children}</div>;
}

function renderMembersTab({
  activeMembers,
  invitedMembers,
  isOwner,
  handleRemoveMember,
  showInviteModal,
  setShowInviteModal,
  showToast,
}: {
  activeMembers: FirmMember[];
  invitedMembers: FirmMember[];
  isOwner: boolean;
  handleRemoveMember: (id: string) => void;
  showInviteModal: () => void;
  setShowInviteModal: (v: boolean) => void;
  showToast: any;
}) {
  return (
    <>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-semibold text-[#1B2A4A]">Team Members</h2>
        <Button onClick={showInviteModal}>
          <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
          </svg>
          Invite Member
        </Button>
      </div>

      {activeMembers.length > 0 && (
        <div className="mb-8">
          <h3 className="text-sm font-semibold text-[#667085] uppercase tracking-wide mb-3">Active Members ({activeMembers.length})</h3>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {activeMembers.map((m: FirmMember) => (
              <Card key={m._id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-5">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 bg-[#1B2A4A] rounded-full flex items-center justify-center text-white font-bold flex-shrink-0">
                      {m.user?.firstName?.[0]}{m.user?.lastName?.[0]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="font-semibold text-[#1B2A4A] truncate">
                          {m.user?.firstName} {m.user?.lastName}
                        </h4>
                        <Badge variant={m.role === 'owner' ? 'success' : m.role === 'admin' ? 'info' : 'default'} size="xs">
                          {m.role}
                        </Badge>
                        <Badge variant="success" size="xs">Active</Badge>
                      </div>
                      {m.professionalProfile && (
                        <p className="text-sm text-[#667085] mt-1">{m.professionalProfile.specialization || 'Lawyer'}</p>
                      )}
                      <p className="text-xs text-[#94A3B8] mt-1">
                        {m.professionalProfile?.city}, {m.professionalProfile?.state}
                      </p>
                    </div>
                    {isOwner && m.role !== 'owner' && (
                      <div className="flex flex-col gap-1">
                        {m.role !== 'admin' && (
                          <Button variant="ghost" size="sm" onClick={() => showToast.info('Role change not implemented yet')}>
                            Make Admin
                          </Button>
                        )}
                        <Button variant="danger" size="sm" onClick={() => handleRemoveMember(m._id)}>
                          Remove
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {invitedMembers.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-[#667085] uppercase tracking-wide mb-3">Pending Invitations ({invitedMembers.length})</h3>
          <div className="grid md:grid-cols-2 gap-4">
            {invitedMembers.map((m: FirmMember) => (
              <Card key={m._id} className="border-[#F59E0B]/30 bg-[#FFF7ED]">
                <CardContent className="p-5">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-[#F59E0B] rounded-full flex items-center justify-center text-white font-bold flex-shrink-0">
                      {m.user?.firstName?.[0]}{m.user?.lastName?.[0]}
                    </div>
                    <div className="flex-1">
                      <h4 className="font-semibold text-[#1B2A4A]">
                        {m.user?.firstName} {m.user?.lastName}
                      </h4>
                      <p className="text-sm text-[#92400E]">Invited · {m.role}</p>
                      <p className="text-xs text-[#92400E] mt-1">Expires {m.inviteExpires ? new Date(m.inviteExpires).toLocaleDateString() : 'in 7 days'}</p>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => showToast.info('Resend not implemented')}>Resend</Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

function renderBillingTab({
  currentPlan,
  costBreakdown,
  memberCount,
  firmPlans,
  formatPrice,
}: {
  currentPlan: FirmPlan | undefined;
  costBreakdown: any;
  memberCount: number;
  firmPlans: FirmPlan[];
  formatPrice: (amount: number) => string;
}) {
  if (!currentPlan) return null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-[#1B2A4A] mb-2">Subscription Plan</h2>
        <p className="text-[#667085]">Manage your firm's subscription and billing</p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle>{currentPlan.name}</CardTitle>
              <p className="text-[#667085] mt-1">{currentPlan.description}</p>
            </div>
            <Badge variant="success">Active</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid sm:grid-cols-3 gap-6 mb-6">
            <div className="p-4 bg-[#F5F7FA] rounded-lg text-center">
              <p className="text-xs text-[#94A3B8] uppercase tracking-wide">Base Fee</p>
              <p className="text-2xl font-bold text-[#1B2A4A]">{formatPrice(currentPlan.firmPrice.amount)}/mo</p>
            </div>
            <div className="p-4 bg-[#F5F7FA] rounded-lg text-center">
              <p className="text-xs text-[#94A3B8] uppercase tracking-wide">Included Seats</p>
              <p className="text-2xl font-bold text-[#1B2A4A]">{currentPlan.includedSeats}</p>
            </div>
            <div className="p-4 bg-[#F5F7FA] rounded-lg text-center">
              <p className="text-xs text-[#94A3B8] uppercase tracking-wide">Per Extra Seat</p>
              <p className="text-2xl font-bold text-[#1B2A4A]">{formatPrice(currentPlan.additionalSeatPrice.amount)}</p>
            </div>
          </div>

          <div className="p-4 bg-[#F0FDFA] border border-[#00A6A6]/30 rounded-lg mb-6">
            <p className="font-semibold text-[#006D6D] mb-2">Estimated Monthly Cost: {formatPrice(costBreakdown?.totalCost || 0)}</p>
            <p className="text-sm text-[#006D6D]">
              {memberCount} members · {currentPlan.includedSeats} included · {Math.max(0, memberCount - currentPlan.includedSeats)} additional at {formatPrice(currentPlan.additionalSeatPrice.amount)} each
            </p>
          </div>

          <div className="space-y-4">
            <h4 className="font-semibold text-[#1B2A4A]">Available Plans</h4>
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
              {firmPlans.map((plan: FirmPlan) => {
                const isCurrent = plan.key === currentPlan.key;
                return (
                  <Card key={plan.key} className={isCurrent ? 'border-[#00A6A6] ring-2 ring-[#00A6A6]' : ''}>
                    {isCurrent && (
                      <div className="absolute top-2 right-2">
                        <Badge variant="success" size="xs">Current</Badge>
                      </div>
                    )}
                    <CardHeader>
                      <CardTitle>{plan.name}</CardTitle>
                      <p className="text-sm text-[#667085] mt-1">{plan.description}</p>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="flex justify-between">
                        <span className="text-[#667085]">Base Fee</span>
                        <span className="font-semibold text-[#1B2A4A]">{formatPrice(plan.firmPrice.amount)}/mo</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#667085]">Included Seats</span>
                        <span className="font-semibold text-[#1B2A4A]">{plan.includedSeats}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#667085]">Per Extra Seat</span>
                        <span className="font-semibold text-[#1B2A4A]">{formatPrice(plan.additionalSeatPrice.amount)}</span>
                      </div>
                      <Button
                        variant={isCurrent ? 'ghost' : 'secondary'}
                        className="w-full"
                        disabled={isCurrent}
                        onClick={() => showToast.info('Plan change not implemented yet')}
                      >
                        {isCurrent ? 'Current Plan' : 'Upgrade'}
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function renderSettingsTab({
  firm,
  isOwner,
  showToast,
}: {
  firm: Firm;
  isOwner: boolean;
  showToast: any;
}) {
  return (
    <div className="space-y-6 max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>Firm Information</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="space-y-5" onSubmit={(e) => e.preventDefault()}>
            <Input label="Firm Name" value={firm.name} onChange={() => {}} placeholder="Firm name" disabled />
            <label className="block text-sm font-semibold text-[#1B2A4A] mb-1.5">
            Description
          </label>
          <textarea
            value={firm.description || ''}
            onChange={() => {}}
            placeholder="Describe your firm"
            rows={3}
            className="w-full px-4 py-3 rounded-lg border border-[#E5EAF0] focus:outline-none focus:ring-2 focus:ring-[#00A6A6]/20 focus:border-[#00A6A6] transition-colors"
          />
            <div className="grid sm:grid-cols-2 gap-5">
              <Input label="Website" value={firm.website || ''} onChange={() => {}} placeholder="https://example.com" />
              <Input label="Contact Email" value={firm.contactEmail || ''} onChange={() => {}} placeholder="contact@firm.com" type="email" />
            </div>
            <div className="grid sm:grid-cols-2 gap-5">
              <Input label="Contact Phone" value={firm.contactPhone || ''} onChange={() => {}} placeholder="+234 800 000 000" />
            </div>
            <div className="grid sm:grid-cols-3 gap-5">
              <Input label="Street" value={firm.address?.street || ''} onChange={() => {}} placeholder="Street address" />
              <Input label="City" value={firm.address?.city || ''} onChange={() => {}} placeholder="City" />
              <Input label="State" value={firm.address?.state || ''} onChange={() => {}} placeholder="State" />
            </div>
            <div className="flex justify-end">
              <Button variant="secondary" disabled>Save Changes</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {isOwner && (
        <Card className="border-[#EF4444]/30 bg-[#FEF2F2]">
          <CardHeader>
            <CardTitle className="text-[#EF4444]">Danger Zone</CardTitle>
            <p className="text-sm text-[#991B1B] mt-1">Irreversible actions</p>
          </CardHeader>
          <CardContent>
            <div className="flex justify-between items-center p-4 bg-white border border-[#EF4444]/30 rounded-lg">
              <div>
                <p className="font-semibold text-[#EF4444]">Delete Firm</p>
                <p className="text-sm text-[#991B1B]">Permanently delete this firm and all associated data. This action cannot be undone.</p>
              </div>
              <Button variant="danger" onClick={() => showToast.error('Firm deletion not implemented')}>Delete Firm</Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function FirmSettingsPage() {
  const params = useParams();
  const router = useRouter();
  const { user, profile } = useAuth();
  const firmId = params.firmId as string;

  const [activeTab, setActiveTab] = useState<string>("members");
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteForm, setInviteForm] = useState({ email: '', professionalProfileId: '' });

  const { data: firm, isLoading: firmLoading, refetch: refetchFirm } = useFirm(firmId, !!firmId);
  const { data: membersData, isLoading: membersLoading, refetch: refetchMembers } = useFirmMembers(firmId, !!firmId);
  const { data: firmPlansData, isLoading: firmPlansLoading } = useFirmPlans();
  const { data: professional } = useProfessional(profile?._id, !!profile?._id);

  const inviteMemberMutation = useInviteFirmMember();
  const removeMemberMutation = useRemoveFirmMember();

  const members = membersData || [];
  const activeMembers = members.filter(m => m.status === 'active');
  const invitedMembers = members.filter(m => m.status === 'invited');
  const firmPlans = firmPlansData || [];

  const currentPlan = firmPlans.find(p => p.key === firm?.plan?.key);
  const memberCount = activeMembers.length;
  const costBreakdown = currentPlan ? calculateFirmMonthlyCost(currentPlan, memberCount) : null;

  if (firmLoading) {
    return <div className="animate-pulse space-y-8 p-8"><div className="h-8 bg-[#E5EAF0] rounded w-1/4" /></div>;
  }

  if (!firm) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-[#F5F7FA]">
        <div className="text-center px-4">
          <h1 className="text-2xl font-bold text-[#1B2A4A] mb-2">Firm Not Found</h1>
          <p className="text-[#667085] mb-6">The firm you're looking for doesn't exist.</p>
          <button onClick={() => router.push('/dashboard/professional?section=firms')} className="text-[#00A6A6] font-semibold hover:underline">
            Back to My Firms
          </button>
        </div>
      </div>
    );
  }

  const currentUserMember = members.find(m => m.userId === user?._id);
  const isOwner = currentUserMember?.role === 'owner';
  const isAdmin = currentUserMember?.role === 'admin';
  const canManage = isOwner || isAdmin;

  if (!canManage) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-[#F5F7FA]">
        <div className="text-center px-4">
          <h1 className="text-2xl font-bold text-[#1B2A4A] mb-2">Access Denied</h1>
          <p className="text-[#667085] mb-6">You don't have permission to manage this firm.</p>
        </div>
      </div>
    );
  }

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteForm.email || !inviteForm.professionalProfileId) return;

    try {
      await inviteMemberMutation.mutateAsync({
        firmId,
        data: {
          userId: inviteForm.professionalProfileId,
          professionalProfileId: inviteForm.professionalProfileId,
        }
      });
      setShowInviteModal(false);
      setInviteForm({ email: '', professionalProfileId: '' });
      refetchMembers();
    } catch (error: any) {
      // Error handled by mutation
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!confirm('Are you sure you want to remove this member?')) return;
    if (currentUserMember?.role === 'owner') {
      showToast.error('The firm owner cannot be removed');
      return;
    }

    try {
      await removeMemberMutation.mutateAsync({ firmId, memberId });
      refetchMembers();
      refetchFirm();
    } catch (error: any) {
      // Error handled by mutation
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8 flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-[#1B2A4A] tracking-tight">{firm.name} Settings</h1>
          <p className="text-[#667085] mt-1">Manage members, billing, and firm settings</p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => router.push('/firm/' + firm.slug)}>
            View Public Profile
          </Button>
        </div>
      </div>

      {currentPlan && costBreakdown && (
        <Card className="mb-8 border-[#00A6A6]/30 bg-[#F0FDFA]">
          <CardContent className="p-4">
            <div className="grid sm:grid-cols-4 gap-4">
              <div className="text-center">
                <p className="text-xs text-[#94A3B8] uppercase tracking-wide">Current Plan</p>
                <p className="font-semibold text-[#1B2A4A]">{currentPlan.name}</p>
              </div>
              <div className="text-center">
                <p className="text-xs text-[#94A3B8] uppercase tracking-wide">Monthly Cost</p>
                <p className="font-bold text-[#00A6A6] text-xl">{formatPrice(costBreakdown.totalCost)}</p>
              </div>
              <div className="text-center">
                <p className="text-xs text-[#94A3B8] uppercase tracking-wide">Team Members</p>
                <p className="font-semibold text-[#1B2A4A]">{memberCount} / {currentPlan.includedSeats} included</p>
              </div>
              <div className="text-center">
                <p className="text-xs text-[#94A3B8] uppercase tracking-wide">Per Extra Seat</p>
                <p className="font-semibold text-[#1B2A4A]">{formatPrice(currentPlan.additionalSeatPrice.amount)}</p>
              </div>
            </div>
            {costBreakdown.additionalSeats > 0 && (
              <div className="mt-3 p-3 bg-[#FFF7ED] border border-[#F59E0B]/30 rounded-lg">
                <p className="text-sm text-[#92400E]">
                  <strong>{costBreakdown.additionalSeats}</strong> additional seat(s) at {formatPrice(currentPlan.additionalSeatPrice.amount)} each = {formatPrice(costBreakdown.additionalCost)} extra/month
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabList className="grid w-full grid-cols-3">
          <TabTrigger value="members">👥 Team Members ({activeMembers.length})</TabTrigger>
          <TabTrigger value="billing">💳 Billing & Plan</TabTrigger>
          <TabTrigger value="settings">⚙️ Settings</TabTrigger>
        </TabList>

        <TabContent value="members" className="mt-6">
          {renderMembersTab({
            activeMembers,
            invitedMembers,
            isOwner,
            handleRemoveMember,
            showInviteModal: () => setShowInviteModal(true),
            setShowInviteModal,
            showToast,
          })}
        </TabContent>

        <TabContent value="billing" className="mt-6">
          {renderBillingTab({
            currentPlan,
            costBreakdown,
            memberCount,
            firmPlans,
            formatPrice,
          })}
        </TabContent>

        <TabContent value="settings" className="mt-6">
          {renderSettingsTab({
            firm,
            isOwner,
            showToast,
          })}
        </TabContent>
      </Tabs>

      <Modal isOpen={showInviteModal} onClose={() => setShowInviteModal(false)} title="Invite Team Member" size="md">
        <form onSubmit={handleInvite} className="space-y-5">
          <Input label="Email" value={inviteForm.email} onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })} type="email" placeholder="lawyer@email.com" required />
          <div>
            <label className="block text-sm font-semibold text-[#1B2A4A] mb-2">Select Professional Profile *</label>
            <Select value={inviteForm.professionalProfileId} onChange={(e) => setInviteForm({ ...inviteForm, professionalProfileId: e.target.value })} required options={professional ? [{ value: professional._id, label: professional.userId?.firstName + ' ' + professional.userId?.lastName + ' - ' + (professional.specialization || 'Lawyer') }] : []} placeholder="Select profile" />
          </div>
          <div className="flex gap-3 pt-4">
            <Button type="button" variant="outline" onClick={() => setShowInviteModal(false)} className="flex-1">Cancel</Button>
            <Button type="submit" disabled={inviteMemberMutation.isPending} className="flex-1" size="lg">
              {inviteMemberMutation.isPending ? 'Sending...' : 'Send Invitation'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

