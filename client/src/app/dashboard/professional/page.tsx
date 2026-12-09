"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useProfessionalAppointments, useLeads, useWallet, useNotifications, useProfessional, useUpdateLawyerProfile, useUploadPhoto, useAcceptOnboardingAgreement, useSubmitDeclaration, useSubmitProfessionalVerification, useRequestPayout, useMyFirms, useCreateFirm, useFirmPlans, Firm, FirmPlan, formatPrice } from "@/hooks";
import { useFeaturedListingStatus, usePurchaseFeaturedListing } from "@/hooks/useFeaturedListing";
import { usePublicJobPosts, useMyProposals, useSubmitProposal } from "@/hooks/useJobPosts";
import { FeaturedListingCard } from "@/components/LeadUnlockCard";
import { AppSidebar, sidebarConfigs } from "@/components/AppSidebar";
import { Button, Input, Card, CardHeader, CardTitle, CardDescription, CardContent, Modal, Badge, Select, Skeleton } from "@/components/ui";
import { showToast } from "@/components/ui/Toaster";
import { PLATFORM_FEE_AMOUNT } from "@/lib/api";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const TIME_OPTIONS_FROM = ["8:00 AM", "9:00 AM", "10:00 AM", "11:00 AM", "12:00 PM", "1:00 PM", "2:00 PM"];
const TIME_OPTIONS_TO = ["12:00 PM", "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM", "5:00 PM", "6:00 PM", "7:00 PM"];
const ENQUIRY_FILTERS = [
  { value: "all", label: "All enquiries" },
  { value: "pending", label: "Pending" },
  { value: "accepted", label: "Accepted" },
  { value: "booked", label: "Booked" },
  { value: "declined", label: "Declined" },
] as const;
const ENQUIRY_STATUS_STYLES = {
  pending: { label: "Awaiting response", variant: "warning" as const },
  accepted: { label: "Accepted", variant: "success" as const },
  booked: { label: "Booked", variant: "info" as const },
  declined: { label: "Declined", variant: "danger" as const },
};

export default function ProfessionalDashboard() {
  const { user, profile, loading: authLoading, refreshUser } = useAuth();
  const router = useRouter();
  const [activeSection, setActiveSection] = useState<
    "dashboard" | "enquiries" | "appointments" | "profile" | "payout" | "wallet" | "fractional" | "firms" | "jobs"
  >("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [meetingLinkInput, setMeetingLinkInput] = useState("");
  const [showMeetingInput, setShowMeetingInput] = useState<string | null>(null);
  const [payoutAmount, setPayoutAmount] = useState("");
  const [profileForm, setProfileForm] = useState<any>({});
  const [enquiryFilter, setEnquiryFilter] = useState<(typeof ENQUIRY_FILTERS)[number]["value"]>("all");
  const [enquirySearch, setEnquirySearch] = useState("");
  const [showEnquiryModal, setShowEnquiryModal] = useState(false);
  const [enquiryMsg, setEnquiryMsg] = useState("");

  // Data fetching hooks
  const { data: professional, isLoading: profLoading, refetch: refetchProfessional } = useProfessional(profile?._id, !!profile?._id);
  const categoryKey = profile?.category?.key ?? professional?.category?.key;
  const registrationNumberField =
    categoryKey === "tax" ? "taxIdNumber" : categoryKey === "accounting" ? "licenseNumber" : "barNumber";
  const certificationField = categoryKey === "tax" ? "certifyingBody" : "stateOfCall";

  // Featured listing hooks
  const { data: featuredStatus, refetch: refetchFeatured } = useFeaturedListingStatus(professional?._id ?? null);
  const { mutate: purchaseFeatured } = usePurchaseFeaturedListing();
  const {
    data: leadsData,
    isLoading: leadsLoading,
    isFetching: leadsFetching,
    isError: leadsError,
    refetch: refetchLeads,
  } = useLeads();
  const dashboardRole = user?.role === "lawyer" ? "lawyer" : "professional";
  const hasDashboardRole = user?.role === "lawyer" || user?.role === "professional";
  const { data: appointmentsData, isLoading: apptLoading, refetch: refetchAppointments } =
    useProfessionalAppointments(dashboardRole, hasDashboardRole);
  const { data: walletData, isLoading: walletLoading, refetch: refetchWallet } =
    useWallet(dashboardRole, hasDashboardRole);
  const { data: notificationsData, refetch: refetchNotifications } = useNotifications();

  // Job hooks
  const { data: publicJobsData, isLoading: jobsLoading } = usePublicJobPosts({ limit: 10 });
  const { data: myProposalsData, isLoading: myProposalsLoading } = useMyProposals();

  // Firm hooks
  const { data: firmsData, isLoading: firmsLoading, refetch: refetchFirms } = useMyFirms();
  const { data: firmPlansData, isLoading: firmPlansLoading } = useFirmPlans();

  // Mutations
  const { mutate: submitProposal, isPending: isSubmittingProposal } = useSubmitProposal();

  // Mutations
  const updateProfileMutation = useUpdateLawyerProfile();
  const uploadPhotoMutation = useUploadPhoto();
  const acceptOnboardingMutation = useAcceptOnboardingAgreement();
  const submitDeclarationMutation = useSubmitDeclaration();
  const submitVerificationMutation = useSubmitProfessionalVerification();
  const requestPayoutMutation = useRequestPayout(dashboardRole);

  const leads = leadsData?.leads || [];
  const firms = firmsData || [];
  const firmPlans = firmPlansData || [];
  const appointments = appointmentsData?.appointments || [];
  const wallet = walletData;
  const notifications = notificationsData?.notifications || [];
  const unreadCount = notificationsData?.unreadCount || 0;

  // Proposal modal state
  const [proposalModal, setProposalModal] = useState<{ open: boolean; jobId: string; jobTitle: string } | null>(null);
  const [proposalForm, setProposalForm] = useState<{
    proposedFee: string;
    proposedStructure: 'Flat Fee' | 'Hourly' | 'Retainer';
    turnaroundTime: 'ASAP' | '3-5 Days' | '1 Week' | '2 Weeks' | '1 Month';
    coverNote: string;
  }>({
    proposedFee: '',
    proposedStructure: 'Flat Fee',
    turnaroundTime: '1 Week',
    coverNote: '',
  });
  const [proposalErrors, setProposalErrors] = useState<Record<string, string>>({});

  const validateProposalForm = () => {
    const newErrors: Record<string, string> = {};

    if (!proposalForm.proposedFee) newErrors.proposedFee = 'Proposed fee is required';
    else if (Number(proposalForm.proposedFee) < 5000) newErrors.proposedFee = 'Minimum fee is ₦5,000';

    if (!proposalForm.proposedStructure) newErrors.proposedStructure = 'Fee structure is required';

    if (!proposalForm.turnaroundTime) newErrors.turnaroundTime = 'Turnaround time is required';

    if (!proposalForm.coverNote.trim()) newErrors.coverNote = 'Cover note is required';
    else if (proposalForm.coverNote.length < 50) newErrors.coverNote = 'Cover note must be at least 50 characters';
    else if (proposalForm.coverNote.length > 500) newErrors.coverNote = 'Cover note must not exceed 500 characters';

    setProposalErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmitProposal = async () => {
    if (!proposalModal) return;

    if (!validateProposalForm()) return;

    await submitProposal({
      jobId: proposalModal.jobId,
      params: {
        proposedFee: Number(proposalForm.proposedFee),
        proposedStructure: proposalForm.proposedStructure,
        turnaroundTime: proposalForm.turnaroundTime as any,
        coverNote: proposalForm.coverNote,
      },
    });

    setProposalModal(null);
  };

  const handleSubmitProposalOpen = (jobId: string, jobTitle: string) => {
    setProposalModal({ open: true, jobId, jobTitle });
    setProposalForm({
      proposedFee: '',
      proposedStructure: 'Flat Fee',
      turnaroundTime: '1 Week',
      coverNote: '',
    });
    setProposalErrors({});
  };

  const closeProposalModal = () => {
    setProposalModal(null);
  };

  useEffect(() => {
    if (authLoading) return;
    if (!user || (user.role !== "lawyer" && user.role !== "professional")) {
      router.push("/login");
      return;
    }
    if (profile) setProfileForm(profile);
  }, [user, profile, authLoading, router]);

  // Update profile form when professional data loads
  useEffect(() => {
    if (professional && Object.keys(profileForm).length === 0) {
      setProfileForm(professional);
    }
  }, [professional]);

  const pendingEnquiries = leads.filter((l: any) => l.status === "pending");
  const acceptedEnquiries = leads.filter((l: any) => l.status === "accepted");
  const bookedEnquiries = leads.filter((l: any) => l.status === "booked");
  const declinedEnquiries = leads.filter((l: any) => l.status === "declined");
  const unpaidLeads = leads.filter((l: any) => l.paymentStatus === "unpaid");
  const normalizedEnquirySearch = enquirySearch.trim().toLowerCase();
  const visibleEnquiries = leads
    .filter((lead: any) => enquiryFilter === "all" || lead.status === enquiryFilter)
    .filter((lead: any) => {
      if (!normalizedEnquirySearch) return true;
      return `${lead.clientName || ""} ${lead.enquiryMessage || ""}`
        .toLowerCase()
        .includes(normalizedEnquirySearch);
    })
    .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const enquiryCounts = {
    all: leads.length,
    pending: pendingEnquiries.length,
    accepted: acceptedEnquiries.length,
    booked: bookedEnquiries.length,
    declined: declinedEnquiries.length,
  };

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileForm._id) {
      showToast.error("Your professional profile could not be loaded. Refresh and try again.");
      return;
    }

    setActionLoading("profile");
    try {
      const dataToSave = { ...profileForm, profileId: profileForm._id };
      if (dataToSave.availableFrom && dataToSave.availableTo) {
        dataToSave.availableHours = `${dataToSave.availableFrom} - ${dataToSave.availableTo}`;
      }
      await updateProfileMutation.mutateAsync(dataToSave);
      await refreshUser();
      showToast.success("Profile updated successfully!");
    } catch (error: any) {
      showToast.error(error.message || "Failed to update profile");
    } finally {
      setActionLoading(null);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showToast.error("File too large. Maximum size is 5MB.");
      return;
    }
    try {
      const formData = new FormData();
      formData.append("photo", file);
      await uploadPhotoMutation.mutateAsync(formData);
      await refreshUser();
      showToast.success("Photo uploaded successfully!");
    } catch (error) {
      showToast.error("Failed to upload photo");
    }
  };

  const handleRespond = async (leadId: string, status: "accepted" | "declined") => {
    setActionLoading(leadId);
    try {
      await api.respondToLead(leadId, status);
      await refetchLeads();
      showToast.success(`Enquiry ${status}!`);
    } catch (error: any) {
      showToast.error(error.message || "Failed to respond");
    } finally {
      setActionLoading(null);
    }
  };

  const handleGenerateMeeting = async (appointmentId: string) => {
    setActionLoading(appointmentId);
    try {
      const result = await api.generateMeetingLink(appointmentId);
      if (result.meetingLink) {
        showToast.success("Google Meet link generated successfully!");
      } else {
        showToast.info(result.message || "Auto-generation unavailable. Please add a link manually.");
      }
      await refetchAppointments();
    } catch (err: any) {
      showToast.error(err.message || "Failed to generate meeting link");
    } finally {
      setActionLoading(null);
    }
  };

  const handleSetMeetingLink = async (appointmentId: string) => {
    if (!meetingLinkInput) return;
    setActionLoading(appointmentId);
    try {
      await api.setMeetingLink(appointmentId, meetingLinkInput);
      setMeetingLinkInput("");
      setShowMeetingInput(null);
      await refetchAppointments();
      showToast.success("Meeting link saved!");
    } catch (err: any) {
      showToast.error(err.message || "Failed to set meeting link");
    } finally {
      setActionLoading(null);
    }
  };

  const handleCompleteAppointment = async (appointmentId: string) => {
    if (!confirm("Mark this consultation as completed?")) return;
    setActionLoading(appointmentId);
    try {
      await api.completeAppointment(appointmentId);
      await refetchAppointments();
      showToast.success("Appointment marked complete!");
    } catch (err: any) {
      showToast.error(err.message || "Failed to complete appointment");
    } finally {
      setActionLoading(null);
    }
  };

  const handleRequestPayout = async () => {
    const amount = Number(payoutAmount);
    if (!amount || amount <= 0) {
      showToast.error("Please enter a valid amount");
      return;
    }
    if (!confirm(`Request a payout of ₦${amount.toLocaleString()}?`)) return;
    setActionLoading("payout");
    try {
      await requestPayoutMutation.mutateAsync(amount);
      setPayoutAmount("");
      await refetchWallet();
      showToast.success("Payout request submitted!");
    } catch (err: any) {
      showToast.error(err.message || "Failed to request payout");
    } finally {
      setActionLoading(null);
    }
  };

  const handleAcceptOnboarding = async () => {
    try {
      await acceptOnboardingMutation.mutateAsync();
      await refreshUser();
      showToast.success("Onboarding agreement accepted!");
    } catch (error: any) {
      showToast.error(error.message || "Failed to accept agreement");
    }
  };

  const handleSubmitDeclaration = async () => {
    try {
      await submitDeclarationMutation.mutateAsync({
        informationAccurate: true,
        qualifiedToPractise: true,
        noDisciplinaryAction: true,
      });
      await refreshUser();
      showToast.success("Declaration submitted!");
    } catch (error: any) {
      showToast.error(error.message || "Failed to submit declaration");
    }
  };

  // Job Board View Component
const renderJobBoardView = ({ jobs, myProposals, isSubmitting, onSubmitProposal }: {
  jobs: any[];
  myProposals: any[];
  isSubmitting: boolean;
  onSubmitProposal: (jobId: string, jobTitle: string) => void;
}) => {
  const myProposalIds = new Set(myProposals?.map((p: any) => p.jobPostId?.toString()) || []);

  return (
    <div className="space-y-4">
      {jobs.length === 0 ? (
        <Card className="text-center py-16">
          <div className="p-12 text-center text-[#667085]">
            <svg className="w-16 h-16 mx-auto text-[#94A3B8] mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
            </svg>
            <h3 className="text-lg font-semibold text-[#1B2A4A] mb-2">No open jobs found</h3>
            <p className="text-[#667085] mb-4">Check back later for new opportunities.</p>
          </div>
        </Card>
      ) : (
        <div className="space-y-4">
          {jobs.map((job: any) => {
            const alreadyApplied = myProposalIds.has(job._id);
            const myProposal = myProposals?.find((p: any) => p.jobPostId?.toString() === job._id);

            return (
              <Card key={job._id} className="hover:shadow-lg transition-shadow">
                <CardContent className="p-5">
                  <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 flex-wrap mb-2">
                        <h3 className="text-lg font-bold text-[#1B2A4A]">{job.title}</h3>
                        <Badge variant={alreadyApplied ? 'success' : 'info'} size="sm">
                          {alreadyApplied ? 'Applied' : 'Open'}
                        </Badge>
                      </div>
                      <p className="text-[#667085] mb-3 line-clamp-2">{job.description}</p>
                      <div className="flex flex-wrap gap-4 text-sm text-[#667085] mb-3">
                        <span className="flex items-center gap-1">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 0111.314 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                          {job.location}
                        </span>
                        <span className="flex items-center gap-1">
                          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                            <path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011-1v-2a1 1 0 011-1h2a1 1 0 001-1v-6.586l4.293 4.293a1 1 0 001.414-1.414l-7-7z" />
                          </svg>
                          {job.practiceArea}
                        </span>
                        <span className="flex items-center gap-1">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5} aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          <Badge variant="info" size="sm">{job.timelineUrgency}</Badge>
                        </span>
                      </div>
                      <div className="mt-2 flex items-center gap-3">
                        <span className="font-semibold text-[#1B2A4A]">Budget: {job.budgetRange}</span>
                        <span className="text-[#667085]">Fee: {job.feeStructure}</span>
                        <span className="text-[#667085]">₦{job.proposalsCount || 0} proposal{job.proposalsCount !== 1 ? 's' : ''}</span>
                      </div>
                    </div>
                    <div className="md:w-auto md:flex-shrink-0 flex gap-2">
                      {myProposal && (
                        <Badge variant="success" size="md">Your Proposal: {myProposal.status}</Badge>
                      )}
                      {!alreadyApplied && (
                        <Button
                          onClick={() => onSubmitProposal(job._id, job.title)}
                          disabled={isSubmitting}
                          size="sm"
                        >
                          Submit Proposal
                        </Button>
                      )}
                      {alreadyApplied && !myProposal && (
                        <Badge variant="outline" size="md">Applied</Badge>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

// Proposal Modal
const ProposalModal = ({ isOpen, onClose, jobTitle, onSubmit, isSubmitting, formData, setFormData, errors }: {
  isOpen: boolean;
  onClose: () => void;
  jobTitle: string;
  onSubmit: () => void;
  isSubmitting: boolean;
  formData: any;
  setFormData: (data: any) => void;
  errors: Record<string, string>;
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="p-6 border-b border-[#E5EAF0] flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-[#1B2A4A]">Submit Proposal</h2>
            <p className="text-sm text-[#667085] mt-1">For: {jobTitle}</p>
          </div>
          <button onClick={onClose} className="text-[#94A3B8] hover:text-[#1B2A4A]">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="p-6 space-y-5">
          <div>
            <label className="block text-sm font-semibold text-[#1B2A4A] mb-1.5">
              Proposed Fee (₦) *
            </label>
            <Input
              type="number"
              name="proposedFee"
              value={formData.proposedFee}
              onChange={(e) => setFormData((prev: typeof formData) => ({ ...prev, proposedFee: e.target.value }))}
              placeholder="e.g., 50000"
              min={5000}
              step={1000}
              error={errors.proposedFee}
            />
          </div>
          <div>
            <Select
              name="proposedStructure"
              label="Fee Structure *"
              value={formData.proposedStructure}
              onChange={(e) => setFormData((prev: typeof formData) => ({ ...prev, proposedStructure: e.target.value }))}
              options={[
                { value: 'Flat Fee', label: 'Flat Fee' },
                { value: 'Hourly', label: 'Hourly' },
                { value: 'Retainer', label: 'Retainer' },
              ]}
              error={errors.proposedStructure}
            />
          </div>
          <div>
            <Select
              name="turnaroundTime"
              label="Turnaround Time *"
              value={formData.turnaroundTime}
              onChange={(e) => setFormData((prev: typeof formData) => ({ ...prev, turnaroundTime: e.target.value }))}
              options={[
                { value: 'ASAP', label: 'ASAP' },
                { value: '3-5 Days', label: '3-5 Days' },
                { value: '1 Week', label: '1 Week' },
                { value: '2 Weeks', label: '2 Weeks' },
                { value: '1 Month', label: '1 Month' },
              ]}
              error={errors.turnaroundTime}
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-[#1B2A4A] mb-1.5">
              Cover Note * <span className="text-[#94A3B8]">({formData.coverNote.length}/500)</span>
            </label>
            <textarea
              name="coverNote"
              value={formData.coverNote}
              onChange={(e) => setFormData((prev: typeof formData) => ({ ...prev, coverNote: e.target.value }))}
              placeholder="Explain why you're the right lawyer for this job. Highlight relevant experience, approach, and value you bring..."
              rows={5}
              maxLength={500}
              className={`w-full px-4 py-3 rounded-lg border transition-colors focus:outline-none focus:ring-2 focus:ring-[#00A6A6]/20 focus:border-[#00A6A6] ${errors.coverNote ? 'border-red-500 focus:ring-red-200 focus:border-red-500' : 'border-[#E5EAF0]'}`}
            />
            {errors.coverNote && <p className="mt-1.5 text-sm text-red-600" role="alert">{errors.coverNote}</p>}
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button onClick={onSubmit} disabled={isSubmitting} size="lg">
              {isSubmitting ? 'Submitting...' : 'Submit Proposal'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

const handleSubmitVerification = async () => {
    if (!professional?.category) {
      showToast.error("Please complete your profile first");
      return;
    }
    try {
      const categoryId = typeof professional.category === 'object'
        ? professional.category._id ?? professional.category.key
        : professional.category;
      await submitVerificationMutation.mutateAsync({
        category: categoryId,
        specialization: professional.specialization,
        categoryData: professional.categoryData,
        declaration: {
          informationAccurate: true,
          qualifiedToPractise: true,
          noDisciplinaryAction: true,
        },
      });
      await refetchProfessional();
      showToast.success("Verification submitted for review!");
    } catch (error: any) {
      showToast.error(error.message || "Failed to submit verification");
    }
  };

  if (!user) return null;
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin w-10 h-10 border-2 border-[#1B2A4A] border-t-transparent rounded-full"></div>
      </div>
    );
  }

  const sidebarConfig = sidebarConfigs.professional(activeSection, setActiveSection, {
    name: `${user.firstName} ${user.lastName}`,
    email: user.email,
  });

  return (
    <div className="flex min-h-[calc(100vh-64px)]">
      <AppSidebar
        {...sidebarConfig}
        mobileOpen={sidebarOpen}
        onMobileClose={() => setSidebarOpen(false)}
      />
      <main className="flex-1 p-4 md:p-6 lg:p-8 overflow-auto bg-[#F5F7FA]">
        {/* Mobile hamburger */}
        <button className="md:hidden mb-4 p-2 text-[#667085] hover:text-[#1B2A4A] rounded-lg hover:bg-[#EEF2F7]" onClick={() => setSidebarOpen(true)}>
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
          </svg>
        </button>

        {/* Dashboard */}
        {activeSection === "dashboard" && (
          <div>
            <div className="mb-8">
              <h1 className="text-2xl font-bold text-[#1B2A4A] tracking-tight">Dashboard</h1>
              <p className="text-[#667085] mt-1">Welcome back, {user.firstName} {user.lastName}</p>
            </div>
            {(profLoading || leadsLoading || apptLoading || walletLoading) ? (
              <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
                {[...Array(4)].map((_, i) => (
                  <Skeleton key={i} variant="rectangular" className="rounded-xl bg-white border border-[#E5EAF0] p-6" style={{ minHeight: 100 }} />
                ))}
              </div>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
                <Card>
                  <p className="text-sm font-medium text-[#667085] uppercase tracking-wide">Total Enquiries</p>
                  <p className="text-3xl font-bold text-[#1B2A4A] mt-2">{leads.length}</p>
                </Card>
                <Card>
                  <p className="text-sm font-medium text-[#667085] uppercase tracking-wide">Unpaid Leads</p>
                  <p className="text-3xl font-bold text-[#F59E0B] mt-2">{unpaidLeads.length}</p>
                </Card>
                <Card>
                  <p className="text-sm font-medium text-[#667085] uppercase tracking-wide">Appointments</p>
                  <p className="text-3xl font-bold text-[#5DBB63] mt-2">{appointments.length}</p>
                </Card>
                <Card>
                  <p className="text-sm font-medium text-[#667085] uppercase tracking-wide">Verification</p>
                  <p className={`text-xl font-bold mt-2 capitalize ${professional?.verificationStatus === "verified" ? "text-[#5DBB63]" : "text-[#F59E0B]"}`}>
                    {professional?.verificationStatus || "pending"}
                  </p>
                  {professional?.verificationStatus !== "verified" && (
                    <p className="text-sm text-[#667085] mt-1">Profile pending admin review</p>
                  )}
                </Card>
              </div>
            )}
          </div>
        )}

        {/* Enquiries */}
        {/* Jobs - Browse and Submit Proposals */}
        {activeSection === "jobs" && (
          <div>
            <div className="mb-8 flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-bold text-[#1B2A4A] tracking-tight">Legal Job Board</h1>
                <p className="text-[#667085] mt-1">Browse open legal jobs and submit proposals</p>
              </div>
            </div>
            {jobsLoading ? (
              <div className="space-y-4">
                {[...Array(3)].map((_, i) => (
                  <Skeleton key={i} variant="rectangular" className="rounded-xl bg-white border border-[#E5EAF0] p-5" style={{ minHeight: 120 }} />
                ))}
              </div>
            ) : (
              renderJobBoardView({
                jobs: publicJobsData?.jobPosts || [],
                myProposals: myProposalsData || [],
                isSubmitting: isSubmittingProposal,
                onSubmitProposal: handleSubmitProposal,
              })
            )}
          </div>
        )}

        {/* Enquiries */}
        {activeSection === "enquiries" && (
          <div className="space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-[#1B2A4A]">Client Enquiries</h1>
                <p className="mt-1 text-[#667085]">Review messages and respond to new client enquiries.</p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => refetchLeads()}
                disabled={leadsFetching}
                aria-label="Refresh enquiries"
              >
                <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M20 7v5h-5M4 17v-5h5m10.2-2A7.5 7.5 0 006.4 6.4L4 9m16 6-2.4 2.6A7.5 7.5 0 014.8 14" />
                </svg>
                {leadsFetching ? "Refreshing…" : "Refresh"}
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                { label: "All enquiries", count: enquiryCounts.all, color: "text-[#1B2A4A]", icon: "✉" },
                { label: "Awaiting response", count: enquiryCounts.pending, color: "text-[#B45309]", icon: "◷" },
                { label: "Accepted", count: enquiryCounts.accepted, color: "text-[#15803D]", icon: "✓" },
                { label: "Booked", count: enquiryCounts.booked, color: "text-[#1D4ED8]", icon: "▣" },
              ].map((item) => (
                <Card key={item.label} padding="md" className="border-[#E5EAF0] shadow-sm">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-[#667085]">{item.label}</p>
                      <p className={`mt-2 text-2xl font-bold ${item.color}`}>{item.count}</p>
                    </div>
                    <span className={`flex h-10 w-10 items-center justify-center rounded-xl bg-[#F5F7FA] text-lg ${item.color}`} aria-hidden="true">
                      {item.icon}
                    </span>
                  </div>
                </Card>
              ))}
            </div>

            <Card padding="none" className="overflow-hidden border-[#E5EAF0] shadow-sm">
              <div className="border-b border-[#E5EAF0] p-4 sm:p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="relative w-full lg:max-w-sm">
                    <label className="sr-only" htmlFor="enquiry-search">Search enquiries</label>
                    <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
                      <circle cx="11" cy="11" r="7" />
                      <path strokeLinecap="round" d="m16 16 4 4" />
                    </svg>
                    <input
                      id="enquiry-search"
                      type="search"
                      value={enquirySearch}
                      onChange={(event) => setEnquirySearch(event.target.value)}
                      placeholder="Search name or message"
                      className="w-full rounded-lg border border-[#E5EAF0] bg-white py-2.5 pl-10 pr-3 text-sm text-[#1B2A4A] outline-none transition focus:border-[#00A6A6] focus:ring-2 focus:ring-[#00A6A6]/15"
                    />
                  </div>
                  <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter enquiries by status">
                    {ENQUIRY_FILTERS.map((filter) => (
                      <button
                        key={filter.value}
                        type="button"
                        aria-pressed={enquiryFilter === filter.value}
                        onClick={() => setEnquiryFilter(filter.value)}
                        className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-2 text-sm font-medium transition ${
                          enquiryFilter === filter.value
                            ? "bg-[#1B2A4A] text-white shadow-sm"
                            : "bg-[#F5F7FA] text-[#667085] hover:bg-[#EEF2F7] hover:text-[#1B2A4A]"
                        }`}
                      >
                        {filter.label}
                        <span className={`rounded-full px-1.5 py-0.5 text-xs ${
                          enquiryFilter === filter.value ? "bg-white/15 text-white" : "bg-white text-[#667085]"
                        }`}>
                          {enquiryCounts[filter.value]}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {leadsError ? (
                <div className="px-6 py-14 text-center" role="alert">
                  <p className="font-semibold text-[#1B2A4A]">We couldn’t load your enquiries.</p>
                  <p className="mt-1 text-sm text-[#667085]">Check your connection and try again.</p>
                  <Button type="button" className="mt-4" size="sm" onClick={() => refetchLeads()} loading={leadsFetching}>
                    Try again
                  </Button>
                </div>
              ) : leadsLoading ? (
                <div className="space-y-4 p-4 sm:p-5" aria-label="Loading enquiries">
                  {[...Array(3)].map((_, index) => (
                    <Skeleton key={index} variant="rectangular" className="rounded-xl bg-white p-5" style={{ minHeight: 150 }} />
                  ))}
                </div>
              ) : leads.length === 0 ? (
                <div className="px-6 py-16 text-center">
                  <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#EEF2F7] text-[#667085]" aria-hidden="true">
                    <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 6.75A2.25 2.25 0 015.25 4.5h13.5A2.25 2.25 0 0121 6.75v10.5a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 17.25V6.75Zm0 .75 7.76 5.17a2.25 2.25 0 002.48 0L21 7.5" />
                    </svg>
                  </span>
                  <h2 className="mt-4 font-semibold text-[#1B2A4A]">No enquiries yet</h2>
                  <p className="mt-1 text-sm text-[#667085]">New client messages will appear here.</p>
                </div>
              ) : visibleEnquiries.length === 0 ? (
                <div className="px-6 py-16 text-center">
                  <h2 className="font-semibold text-[#1B2A4A]">No matching enquiries</h2>
                  <p className="mt-1 text-sm text-[#667085]">Try another status or search term.</p>
                  <button
                    type="button"
                    className="mt-3 text-sm font-semibold text-[#008F8F] hover:underline"
                    onClick={() => {
                      setEnquiryFilter("all");
                      setEnquirySearch("");
                    }}
                  >
                    Clear filters
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-[#E5EAF0]" aria-live="polite">
                  {visibleEnquiries.map((lead: any) => {
                    const status = ENQUIRY_STATUS_STYLES[lead.status as keyof typeof ENQUIRY_STATUS_STYLES];
                    const createdAt = new Date(lead.createdAt);
                    const createdAtLabel = Number.isNaN(createdAt.getTime())
                      ? "Date unavailable"
                      : createdAt.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

                    return (
                      <article key={lead._id} className="p-4 transition-colors hover:bg-[#FAFBFC] sm:p-6">
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h2 className="font-semibold text-[#1B2A4A]">{lead.clientName || "Client"}</h2>
                              <Badge variant={status?.variant ?? "outline"} size="sm" dot>
                                {status?.label ?? lead.status}
                              </Badge>
                            </div>
                            <p className="mt-1 text-xs text-[#667085]">{createdAtLabel}</p>
                          </div>
                          {lead.status === "pending" && (
                            <Badge variant="success" size="sm">Free enquiry</Badge>
                          )}
                        </div>

                        <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-6 text-[#344054]">
                          {lead.enquiryMessage || "No message provided."}
                        </p>

                        {lead.bookingContext && (
                          <div className="mt-4 rounded-lg border border-[#E5EAF0] bg-[#F8FAFC] p-3 sm:p-4">
                            <p className="text-xs font-semibold uppercase tracking-wide text-[#667085]">Booking request</p>
                            <div className="mt-2 flex flex-wrap gap-2">
                              {lead.bookingContext.service?.name && (
                                <Badge variant="info" size="sm">{lead.bookingContext.service.name}</Badge>
                              )}
                              {lead.bookingContext.date && (
                                <Badge variant="outline" size="sm">{lead.bookingContext.date}</Badge>
                              )}
                              {lead.bookingContext.timeSlot && (
                                <Badge variant="outline" size="sm">{lead.bookingContext.timeSlot}</Badge>
                              )}
                              {lead.bookingContext.consultationType && (
                                <Badge variant="default" size="sm" className="capitalize">
                                  {lead.bookingContext.consultationType}
                                </Badge>
                              )}
                            </div>
                          </div>
                        )}

                        <div className="mt-4 flex flex-col gap-3 border-t border-[#EEF2F7] pt-4 sm:flex-row sm:items-center sm:justify-between">
                          <p className="text-xs text-[#667085]">Client contact details remain private.</p>
                          {lead.status === "pending" ? (
                            <div className="flex flex-wrap gap-2">
                              <Button
                                type="button"
                                onClick={() => handleRespond(lead._id, "accepted")}
                                disabled={lead.responding}
                                loading={actionLoading === lead._id}
                                variant="success"
                                size="sm"
                              >
                                Accept enquiry
                              </Button>
                              <Button
                                type="button"
                                onClick={() => handleRespond(lead._id, "declined")}
                                disabled={lead.responding || actionLoading === lead._id}
                                variant="outline"
                                size="sm"
                              >
                                Decline
                              </Button>
                            </div>
                          ) : lead.status === "accepted" ? (
                            <p className="text-sm font-medium text-[#166534]">You accepted this enquiry.</p>
                          ) : lead.status === "booked" ? (
                            <p className="text-sm font-medium text-[#1E40AF]">This enquiry has been booked.</p>
                          ) : lead.status === "declined" ? (
                            <p className="text-sm font-medium text-[#991B1B]">You declined this enquiry.</p>
                          ) : null}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>
        )}

        {/* Appointments */}
        {activeSection === "appointments" && (
          <div>
            <div className="mb-8">
              <h1 className="text-2xl font-bold text-[#1B2A4A] tracking-tight">Appointments</h1>
              <p className="text-[#667085] mt-1">Manage your consultations and meeting links</p>
            </div>
            <Card>
              {apptLoading ? (
                <div className="space-y-4">
                  {[...Array(3)].map((_, i) => (
                    <Skeleton key={i} variant="rectangular" className="rounded-xl bg-white border border-[#E5EAF0] p-5" style={{ minHeight: 140 }} />
                  ))}
                </div>
              ) : appointments.length === 0 ? (
                <div className="p-12 text-center text-[#667085]">No appointments yet.</div>
              ) : (
                <div className="divide-y divide-[#E5EAF0]">
                  {appointments.map((appt: any) => (
                    <div key={appt._id} className="p-5 hover:bg-[#F5F7FA] transition-colors">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-semibold text-[#1B2A4A] capitalize">{appt.consultationType} Consultation</p>
                          <p className="text-sm text-[#667085]">Client: {appt.clientId?.firstName} {appt.clientId?.lastName}</p>
                          <p className="text-sm text-[#667085]">Date: {new Date(appt.date).toLocaleDateString()} at {appt.timeSlot}</p>
                          <p className="text-sm text-[#667085]">Duration: {appt.duration} minutes</p>
                          <p className="text-sm text-[#667085]">Consultation: ₦{appt.consultationFee?.toLocaleString()} · Payout commission: ₦{appt.lawyerPayoutFee?.toLocaleString() || 0}</p>
                          <p className="text-sm font-semibold mt-1 text-[#1B2A4A]">Total: ₦{appt.totalAmount?.toLocaleString()}</p>
                          <div className="flex items-center gap-2 mt-2">
                            <Badge variant={appt.paymentStatus === 'paid' ? 'success' : 'warning'} size="sm">{appt.paymentStatus}</Badge>
                            <Badge
                              variant={
                                appt.status === 'confirmed' ? 'info' :
                                appt.status === 'completed' ? 'success' :
                                appt.status === 'cancelled' ? 'danger' : 'outline'
                              }
                              size="sm"
                            >
                              {appt.status}
                            </Badge>
                            {appt.completionSource && <span className="text-xs text-[#94A3B8]">via {appt.completionSource}</span>}
                          </div>
                        </div>
                        <div className="flex flex-col gap-2 items-end">
                          {appt.paymentStatus === 'paid' && appt.status !== 'cancelled' && appt.status !== 'completed' && (
                            <>
                              {appt.meetingLink ? (
                                <>
                                  <a href={appt.meetingLink} target="_blank" rel="noopener noreferrer" className="bg-[#5DBB63] text-white px-4 py-2 rounded-lg hover:bg-[#4CA652] font-semibold text-sm text-center transition-colors">
                                    Join Consultation
                                  </a>
                                  <Button onClick={() => handleGenerateMeeting(appt._id)} disabled={actionLoading === appt._id} variant="ghost" size="sm">
                                    Regenerate Link
                                  </Button>
                                </>
                              ) : (
                                <>
                                  <Button onClick={() => handleGenerateMeeting(appt._id)} disabled={actionLoading === appt._id} size="sm">
                                    {actionLoading === appt._id ? 'Generating...' : 'Generate Meet Link'}
                                  </Button>
                                  {showMeetingInput === appt._id ? (
                                    <div className="flex gap-2 mt-1">
                                      <Input
                                        type="text"
                                        value={meetingLinkInput}
                                        onChange={(e) => setMeetingLinkInput(e.target.value)}
                                        placeholder="Paste Meet/Zoom link"
                                        className="w-48"
                                      />
                                      <Button onClick={() => handleSetMeetingLink(appt._id)} disabled={actionLoading === appt._id} size="sm">
                                        Save
                                      </Button>
                                    </div>
                                  ) : (
                                    <Button onClick={() => { setShowMeetingInput(appt._id); setMeetingLinkInput(''); }} variant="ghost" size="sm">
                                      Add Link Manually
                                    </Button>
                                  )}
                                </>
                              )}
                              <Button onClick={() => handleCompleteAppointment(appt._id)} disabled={actionLoading === appt._id} variant="secondary" size="sm">
                                {actionLoading === appt._id ? '...' : 'Mark Complete'}
                              </Button>
                            </>
                          )}
                          {appt.status === 'completed' && appt.meetingLink && (
                            <a href={appt.meetingLink} target="_blank" rel="noopener noreferrer" className="bg-[#EEF2F7] text-[#667085] px-4 py-2 rounded-lg font-semibold text-sm">View Meeting Link</a>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}

        {/* Profile */}
        {activeSection === "profile" && (
          <div>
            <div className="mb-8">
              <h1 className="text-2xl font-bold text-[#1B2A4A] tracking-tight">Edit Profile</h1>
              <p className="text-[#667085] mt-1">Manage your professional profile and availability</p>
            </div>
            <Card className="max-w-3xl">
              <form onSubmit={handleProfileUpdate} className="space-y-5">
                {/* Profile Photo */}
                <div className="flex items-center gap-6 p-4 bg-[#F5F7FA] rounded-lg border border-[#E5EAF0]">
                  <div className="w-20 h-20 rounded-full overflow-hidden bg-[#1B2A4A] flex items-center justify-center text-white text-2xl font-bold flex-shrink-0">
                    {profileForm.photo ? (
                      <img src={profileForm.photo} alt="Profile" className="w-full h-full object-cover" />
                    ) : (
                      <span>{user.firstName[0]}{user.lastName[0]}</span>
                    )}
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-[#1B2A4A] mb-2">Profile Photo</p>
                    <label className="inline-block bg-[#1B2A4A] text-white px-4 py-2 rounded-lg hover:bg-[#16213A] cursor-pointer font-medium text-sm transition-colors">
                      Upload Photo
                      <input type="file" accept="image/jpeg,image/png,image/jpg" className="hidden" onChange={handlePhotoUpload} />
                    </label>
                    <p className="text-xs text-[#94A3B8] mt-1">JPG or PNG. Max 5MB.</p>
                  </div>
                </div>

                <Input label="Other Names" value={profileForm.otherNames || ""} onChange={(e) => setProfileForm({ ...profileForm, otherNames: e.target.value })} placeholder="e.g., Maiden name, alias" />
                <Input label="Phone Number" type="tel" value={profileForm.phone || ""} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} placeholder="e.g., +234 800 000 0000" />

                <div className="grid grid-cols-2 gap-5">
                  <Input
                    label="SCN / License Number *"
                    value={
                      profileForm.categoryData?.[registrationNumberField] ??
                      profileForm[registrationNumberField] ??
                      profileForm.barNumber ??
                      profileForm.licenseNumber ??
                      profileForm.taxIdNumber ??
                      ""
                    }
                    onChange={(e) => {
                      const value = e.target.value;
                      setProfileForm((current: any) => ({
                        ...current,
                        [registrationNumberField]: value,
                        categoryData: { ...current.categoryData, [registrationNumberField]: value },
                      }));
                    }}
                    required
                    placeholder={
                      categoryKey === "tax"
                        ? "Enter tax ID number"
                        : categoryKey === "accounting"
                          ? "Enter license number"
                          : "Enter SCN number"
                    }
                  />
                  <Input
                    label="State / Certifying Body *"
                    value={
                      profileForm.categoryData?.[certificationField] ??
                      profileForm[certificationField] ??
                      profileForm.certifyingBody ??
                      ""
                    }
                    onChange={(e) => {
                      const value = e.target.value;
                      setProfileForm((current: any) => ({
                        ...current,
                        [certificationField]: value,
                        categoryData: { ...current.categoryData, [certificationField]: value },
                      }));
                    }}
                    required
                    placeholder={categoryKey === "tax" ? "Enter certifying body" : "Enter state"}
                  />
                </div>

                <div className="grid grid-cols-2 gap-5">
                  <Input label="Year of Call / Experience" type="number" value={profileForm.yearOfCall || profileForm.yearsOfExperience || ""} onChange={(e) => setProfileForm({ ...profileForm, yearOfCall: parseInt(e.target.value), yearsOfExperience: parseInt(e.target.value) })} required placeholder="e.g., 2020" />
                  <Input label="Consultation Fee (₦)" type="number" value={profileForm.consultationFee || ""} onChange={(e) => setProfileForm({ ...profileForm, consultationFee: parseFloat(e.target.value) })} placeholder="e.g., 15000" step="0.01" />
                </div>

                <Input label="Practice Areas / Specializations" value={(profileForm.practiceAreas || profileForm.specializations || [])?.join(", ") || ""} onChange={(e) => setProfileForm({ ...profileForm, practiceAreas: e.target.value.split(",").map((s: string) => s.trim()), specializations: e.target.value.split(",").map((s: string) => s.trim()) })} placeholder="e.g., Corporate Law, Tax Preparation, Audit" />

                <Input label="Office Address" value={profileForm.officeAddress || ""} onChange={(e) => setProfileForm({ ...profileForm, officeAddress: e.target.value })} placeholder="Enter office address" />

                <div className="grid grid-cols-2 gap-5">
                  <Input label="City *" value={profileForm.city || ""} onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })} required placeholder="Enter city" />
                  <Input label="State *" value={profileForm.state || ""} onChange={(e) => setProfileForm({ ...profileForm, state: e.target.value })} required placeholder="Enter state" />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[#1B2A4A] mb-2">Bio</label>
                  <textarea value={profileForm.bio || ""} onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })} rows={4} className="w-full px-4 py-3 border border-[#E5EAF0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00A6A6]/20 focus:border-[#00A6A6] text-sm resize-none" placeholder="Tell clients about yourself and your expertise..." />
                </div>

                <Input label="Languages" value={profileForm.languages?.join(", ") || ""} onChange={(e) => setProfileForm({ ...profileForm, languages: e.target.value.split(",").map((s: string) => s.trim()) })} placeholder="e.g., English, French, Yoruba" />

                <div>
                  <label className="block text-sm font-semibold text-[#1B2A4A] mb-2">Available Days</label>
                  <div className="flex flex-wrap gap-2">
                    {DAYS.map((day) => {
                      const isSelected = profileForm.availableDays?.includes(day);
                      return (
                        <button key={day} type="button" className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${isSelected ? "bg-[#1B2A4A] text-white" : "bg-[#EEF2F7] text-[#667085] hover:bg-[#E5EAF0]"}`} onClick={() => { const days = profileForm.availableDays || []; const updated = isSelected ? days.filter((d: string) => d !== day) : [...days, day]; setProfileForm({ ...profileForm, availableDays: updated }); }}>
                          {day.substring(0, 3)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-5">
                  <div>
                    <label className="block text-sm font-semibold text-[#1B2A4A] mb-2">Available From</label>
                    <Select value={profileForm.availableFrom || ""} onChange={(e) => setProfileForm({ ...profileForm, availableFrom: e.target.value })} options={TIME_OPTIONS_FROM.map(t => ({ value: t, label: t }))} placeholder="Select start time" />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-[#1B2A4A] mb-2">Available To</label>
                    <Select value={profileForm.availableTo || ""} onChange={(e) => setProfileForm({ ...profileForm, availableTo: e.target.value })} options={TIME_OPTIONS_TO.map(t => ({ value: t, label: t }))} placeholder="Select end time" />
                  </div>
                </div>

                <div className="flex items-center gap-3 p-4 bg-[#F5F7FA] rounded-lg border border-[#E5EAF0]">
                  <input type="checkbox" id="isAvailable" checked={profileForm.isAvailable ?? true} onChange={(e) => setProfileForm({ ...profileForm, isAvailable: e.target.checked })} className="w-5 h-5 text-[#00A6A6] border-[#E5EAF0] rounded focus:ring-2 focus:ring-[#00A6A6]/20" />
                  <label htmlFor="isAvailable" className="text-sm font-semibold text-[#1B2A4A] cursor-pointer">Available for new clients</label>
                </div>

                {/* Fractional GC Configuration */}
                {(user?.role === "lawyer" || professional?.category?.key === "legal") && (
                  <div className="p-4 bg-[#F0FDFA] border border-[#00A6A6]/20 rounded-lg">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 bg-[#00A6A6]/10 text-[#00A6A6] rounded-lg flex items-center justify-center text-xl font-bold">
                        ⚖️
                      </div>
                      <div>
                        <h4 className="font-semibold text-[#1B2A4A]">Fractional General Counsel Services</h4>
                        <p className="text-sm text-[#667085]">Offer part-time ongoing legal leadership to businesses on a monthly retainer</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 mb-4">
                      <input type="checkbox" id="fractionalGCOffered" checked={profileForm.fractionalGC?.isAvailable ?? false} onChange={(e) => setProfileForm({ ...profileForm, fractionalGC: { ...profileForm.fractionalGC, isAvailable: e.target.checked } })} className="w-5 h-5 text-[#00A6A6] border-[#E5EAF0] rounded focus:ring-2 focus:ring-[#00A6A6]/20" />
                      <label htmlFor="fractionalGCOffered" className="text-sm font-semibold text-[#1B2A4A] cursor-pointer">I offer Fractional GC services</label>
                    </div>
                    {profileForm.fractionalGC?.isAvailable && (
                      <div className="space-y-5">
                        <div className="grid md:grid-cols-2 gap-5">
                          <Input label="Monthly Retainer Min (₦)" type="number" value={profileForm.fractionalGC?.monthlyRetainerMin || ""} onChange={(e) => setProfileForm({ ...profileForm, fractionalGC: { ...profileForm.fractionalGC, monthlyRetainerMin: parseInt(e.target.value) || 0 } })} placeholder="e.g., 500000" step="50000" min="0" />
                          <Input label="Monthly Retainer Max (₦)" type="number" value={profileForm.fractionalGC?.monthlyRetainerMax || ""} onChange={(e) => setProfileForm({ ...profileForm, fractionalGC: { ...profileForm.fractionalGC, monthlyRetainerMax: parseInt(e.target.value) || 0 } })} placeholder="e.g., 1500000" step="50000" min="0" />
                        </div>
                        <div className="grid md:grid-cols-2 gap-5">
                          <Input label="Hours per Month" type="number" value={profileForm.fractionalGC?.hoursPerMonth || ""} onChange={(e) => setProfileForm({ ...profileForm, fractionalGC: { ...profileForm.fractionalGC, hoursPerMonth: parseInt(e.target.value) || 0 } })} placeholder="e.g., 20" step="5" min="1" max="160" />
                          <Input label="Min Engagement (months)" type="number" value={profileForm.fractionalGC?.minimumEngagementMonths || ""} onChange={(e) => setProfileForm({ ...profileForm, fractionalGC: { ...profileForm.fractionalGC, minimumEngagementMonths: parseInt(e.target.value) || 3 } })} placeholder="e.g., 3" step="1" min="1" max="24" />
                        </div>
                        <div>
                          <label className="block text-sm font-semibold text-[#1B2A4A] mb-2">Industries</label>
                          <div className="flex flex-wrap gap-2">
                            {['SaaS', 'FinTech', 'Healthcare', 'E-commerce', 'Manufacturing', 'Real Estate', 'Education', 'Non-profit', 'Other'].map((industry) => {
                              const isSelected = profileForm.fractionalGC?.industries?.includes(industry);
                              return (
                                <button key={industry} type="button" className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${isSelected ? "bg-[#00A6A6] text-white" : "bg-[#EEF2F7] text-[#667085] hover:bg-[#E5EAF0]"}`} onClick={() => { const industries = profileForm.fractionalGC?.industries || []; const updated = isSelected ? industries.filter((i: string) => i !== industry) : [...industries, industry]; setProfileForm({ ...profileForm, fractionalGC: { ...profileForm.fractionalGC, industries: updated } }); }}>
                                  {industry}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                        <div>
                          <label className="block text-sm font-semibold text-[#1B2A4A] mb-2">Company Stages</label>
                          <div className="flex flex-wrap gap-2">
                            {['Pre-seed/Seed', 'Series A', 'Series B+', 'Growth', 'Enterprise', 'Mature'].map((stage) => {
                              const isSelected = profileForm.fractionalGC?.companyStages?.includes(stage);
                              return (
                                <button key={stage} type="button" className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${isSelected ? "bg-[#00A6A6] text-white" : "bg-[#EEF2F7] text-[#667085] hover:bg-[#E5EAF0]"}`} onClick={() => { const stages = profileForm.fractionalGC?.companyStages || []; const updated = isSelected ? stages.filter((s: string) => s !== stage) : [...stages, stage]; setProfileForm({ ...profileForm, fractionalGC: { ...profileForm.fractionalGC, companyStages: updated } }); }}>
                                  {stage}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                        <div>
                          <label className="block text-sm font-semibold text-[#1B2A4A] mb-2">Engagement Types</label>
                          <div className="flex flex-wrap gap-2">
                            {['Monthly Retainer', 'Project-based', 'Interim GC', 'Board Advisor'].map((type) => {
                              const isSelected = profileForm.fractionalGC?.engagementTypes?.includes(type);
                              return (
                                <button key={type} type="button" className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${isSelected ? "bg-[#00A6A6] text-white" : "bg-[#EEF2F7] text-[#667085] hover:bg-[#E5EAF0]"}`} onClick={() => { const types = profileForm.fractionalGC?.engagementTypes || []; const updated = isSelected ? types.filter((t: string) => t !== type) : [...types, type]; setProfileForm({ ...profileForm, fractionalGC: { ...profileForm.fractionalGC, engagementTypes: updated } }); }}>
                                  {type}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                        <div>
                          <label className="block text-sm font-semibold text-[#1B2A4A] mb-2">Scope of Work</label>
                          <div className="flex flex-wrap gap-2">
                            {['Contract Review & Negotiation', 'Compliance & Regulatory', 'Corporate Governance', 'Employment Law', 'IP Protection', 'Fundraising Support', 'M&A Support', 'Risk Management', 'Policy Development', 'Board Meeting Prep'].map((scope) => {
                              const isSelected = profileForm.fractionalGC?.scopeOfWork?.includes(scope);
                              return (
                                <button key={scope} type="button" className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${isSelected ? "bg-[#00A6A6] text-white" : "bg-[#EEF2F7] text-[#667085] hover:bg-[#E5EAF0]"}`} onClick={() => { const scopes = profileForm.fractionalGC?.scopeOfWork || []; const updated = isSelected ? scopes.filter((s: string) => s !== scope) : [...scopes, scope]; setProfileForm({ ...profileForm, fractionalGC: { ...profileForm.fractionalGC, scopeOfWork: updated } }); }}>
                                  {scope}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <input type="checkbox" id="autoRenew" checked={profileForm.fractionalGC?.autoRenew ?? true} onChange={(e) => setProfileForm({ ...profileForm, fractionalGC: { ...profileForm.fractionalGC, autoRenew: e.target.checked } })} className="w-5 h-5 text-[#00A6A6] border-[#E5EAF0] rounded focus:ring-2 focus:ring-[#00A6A6]/20" />
                          <label htmlFor="autoRenew" className="text-sm font-semibold text-[#1B2A4A] cursor-pointer">Auto-renew engagement</label>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Verification Actions */}
                {professional?.verificationStatus === "pending" && (
                  <div className="p-4 bg-[#FFFBEB] border border-[#F59E0B]/20 rounded-lg">
                    <p className="font-semibold text-[#92400E] mb-2">Verification Pending</p>
                    <p className="text-sm text-[#92400E] mb-3">Your verification is under review. You can resubmit if needed.</p>
                    <Button type="button" onClick={handleSubmitVerification} disabled={submitVerificationMutation.isPending} variant="secondary" size="sm">
                      {submitVerificationMutation.isPending ? "Submitting..." : "Resubmit Verification"}
                    </Button>
                  </div>
                )}

                {professional?.verificationStatus !== "verified" && professional?.onboardingAgreementAccepted !== true && (
                  <div className="p-4 bg-[#EFF6FF] border border-[#00A6A6]/20 rounded-lg">
                    <p className="font-semibold text-[#1E40AF] mb-2">Onboarding Agreement Required</p>
                    <p className="text-sm text-[#1E40AF] mb-3">Please accept the Professional Onboarding Agreement to proceed.</p>
                    <Button type="button" onClick={handleAcceptOnboarding} disabled={acceptOnboardingMutation.isPending} variant="secondary" size="sm">
                      {acceptOnboardingMutation.isPending ? "Accepting..." : "Accept Agreement"}
                    </Button>
                  </div>
                )}

                {professional?.verificationStatus !== "verified" && professional?.onboardingAgreementAccepted === true && professional?.declaration?.informationAccurate !== true && (
                  <div className="p-4 bg-[#EFF6FF] border border-[#00A6A6]/20 rounded-lg">
                    <p className="font-semibold text-[#1E40AF] mb-2">Professional Declaration Required</p>
                    <p className="text-sm text-[#1E40AF] mb-3">Please confirm your professional declaration.</p>
                    <Button type="button" onClick={handleSubmitDeclaration} disabled={submitDeclarationMutation.isPending} variant="secondary" size="sm">
                      {submitDeclarationMutation.isPending ? "Submitting..." : "Submit Declaration"}
                    </Button>
                  </div>
                )}

                {/* Featured Listing */}
                {professional?.verificationStatus === "verified" && (
                  <div className="mt-4">
                    <FeaturedListingCard
                      isActive={featuredStatus?.isActive || false}
                      endDate={featuredStatus?.endDate}
                      onPurchase={() => purchaseFeatured(professional._id)}
                    />
                  </div>
                )}

                <Button type="submit" disabled={actionLoading === "profile" || updateProfileMutation.isPending} className="w-full" size="lg">
                  {actionLoading === "profile" || updateProfileMutation.isPending ? "Saving..." : "Save Changes"}
                </Button>
              </form>
            </Card>
          </div>
        )}

        {/* Payout */}
        {activeSection === "payout" && (
          <div>
            <div className="mb-8">
              <h1 className="text-2xl font-bold text-[#1B2A4A] tracking-tight">Payout Settings</h1>
              <p className="text-[#667085] mt-1">Add your bank account details to receive payouts for consultations</p>
            </div>
            <Card className="max-w-3xl">
              <form onSubmit={handleProfileUpdate} className="space-y-5">
                <Input label="Account Name" value={profileForm.accountName || ""} onChange={(e) => setProfileForm({ ...profileForm, accountName: e.target.value })} placeholder="e.g., John Doe" />
                <Input label="Account Number" value={profileForm.accountNumber || ""} onChange={(e) => setProfileForm({ ...profileForm, accountNumber: e.target.value })} placeholder="e.g., 0123456789" maxLength={10} />
                <Input label="Bank Name" value={profileForm.bankName || ""} onChange={(e) => setProfileForm({ ...profileForm, bankName: e.target.value })} placeholder="e.g., GTBank, Access Bank, First Bank" />
                <Button type="submit" disabled={actionLoading === "payout"} className="w-full" size="lg">
                  Save Payout Details
                </Button>
              </form>
            </Card>
          </div>
        )}

        {/* Wallet */}
        {activeSection === "wallet" && (
          <div>
            <div className="mb-8">
              <h1 className="text-2xl font-bold text-[#1B2A4A] tracking-tight">Wallet</h1>
              <p className="text-[#667085] mt-1">Track your earnings and request payouts</p>
            </div>
            {walletLoading ? (
              <div className="grid md:grid-cols-4 gap-5 mb-6">
                {[...Array(4)].map((_, i) => (
                  <Skeleton key={i} variant="rectangular" className="rounded-xl bg-white border border-[#E5EAF0] p-6" style={{ minHeight: 100 }} />
                ))}
              </div>
            ) : (
              <div className="grid md:grid-cols-4 gap-5 mb-6">
                <Card>
                  <p className="text-sm font-medium text-[#667085] uppercase tracking-wide">Total Balance</p>
                  <p className="text-3xl font-bold text-[#1B2A4A] mt-2">₦{wallet?.balance?.toLocaleString() || 0}</p>
                </Card>
                <Card>
                  <p className="text-sm font-medium text-[#667085] uppercase tracking-wide">Platform Fees</p>
                  <p className="text-3xl font-bold text-[#F59E0B] mt-2">₦{wallet?.platformFeesOwed?.toLocaleString() || 0}</p>
                </Card>
                <Card>
                  <p className="text-sm font-medium text-[#5DBB63] uppercase tracking-wide">Available for Payout</p>
                  <p className="text-3xl font-bold text-[#5DBB63] mt-2">₦{((wallet?.balance ?? 0) - (wallet?.platformFeesOwed ?? 0))?.toLocaleString() || '0'}</p>
                </Card>
                <Card>
                  <p className="text-sm font-medium text-[#667085] uppercase tracking-wide">Total Earned</p>
                  <p className="text-3xl font-bold text-[#1B2A4A] mt-2">₦{wallet?.totalEarned?.toLocaleString() || 0}</p>
                </Card>
              </div>
            )}

            {/* Request Payout */}
            <Card className="max-w-lg mb-6">
              <CardHeader>
                <CardTitle>Request Payout</CardTitle>
                <CardDescription>A 3.9% commission on consultation earnings will be deducted from your payout. Ensure your bank details are saved in Payout Settings.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-col gap-3">
                  <div className="bg-[#F5F7FA] rounded-lg p-4 border border-[#E5EAF0]">
                    <div className="grid grid-cols-3 gap-2 text-sm mb-3">
                      <div>
                        <p className="text-[#667085]">Total Balance</p>
                        <p className="font-semibold text-[#1B2A4A]">₦{wallet?.balance?.toLocaleString() || 0}</p>
                      </div>
                      <div>
                        <p className="text-[#667085]">Platform Fees</p>
                        <p className="font-semibold text-[#F59E0B]">₦{wallet?.platformFeesOwed?.toLocaleString() || 0}</p>
                      </div>
                      <div>
                        <p className="text-[#5DBB63]">Available for Payout</p>
                        <p className="font-semibold text-[#5DBB63]">₦{((wallet?.balance ?? 0) - (wallet?.platformFeesOwed ?? 0))?.toLocaleString() || '0'}</p>
                      </div>
                    </div>
                    <Input type="number" value={payoutAmount} onChange={(e) => setPayoutAmount(e.target.value)} placeholder="Amount (₦)" />
                  </div>
                  <Button onClick={handleRequestPayout} disabled={actionLoading === "payout" || requestPayoutMutation.isPending} size="lg">
                    {actionLoading === "payout" || requestPayoutMutation.isPending ? "..." : "Request Payout"}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Transaction History */}
            <Card>
              <CardHeader>
                <CardTitle>Transaction History</CardTitle>
              </CardHeader>
              <CardContent>
                {wallet && wallet.transactions && wallet.transactions.length > 0 ? (
                  <div className="divide-y divide-[#E5EAF0]">
                    {[...wallet.transactions].reverse().map((tx: any, i: number) => {
                      const isCredit = tx.type === 'credit';
                      const isPlatformFee = tx.type === 'platform_fee';
                      const isPayout = tx.type === 'payout';
                      const isPositive = isCredit;
                      const isNegative = isPlatformFee || isPayout;
                      return (
                        <div key={i} className="p-4 flex justify-between items-center">
                          <div>
                            <p className="text-sm font-medium text-[#1B2A4A]">{tx.description}</p>
                            <p className="text-xs text-[#94A3B8]">{new Date(tx.createdAt).toLocaleDateString()} • {tx.type}</p>
                          </div>
                          <p className={`text-sm font-semibold ${isPositive ? 'text-[#5DBB63]' : isNegative ? 'text-[#EF4444]' : 'text-[#F59E0B]'}`}>
                            {isPositive ? '+' : isNegative ? '-' : ''}₦{Math.abs(tx.amount)?.toLocaleString()}
                          </p>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <div className="p-12 text-center text-[#667085]">No transactions yet.</div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* Fractional GC */}
        {activeSection === "fractional" && (
          <div>
            <div className="mb-8">
              <h1 className="text-2xl font-bold text-[#1B2A4A] tracking-tight">Fractional GC Management</h1>
              <p className="text-[#667085] mt-1">Manage your fractional General Counsel engagements and proposals</p>
            </div>
            <div className="bg-white rounded-xl border border-[#E5EAF0] p-8">
              <div className="text-center py-12">
                <div className="w-16 h-16 bg-[#00A6A6]/10 text-[#00A6A6] rounded-full flex items-center justify-center mx-auto mb-4 text-2xl font-bold">
                  ⚖️
                </div>
                <h3 className="text-lg font-semibold text-[#1B2A4A] mb-2">Fractional GC Dashboard</h3>
                <p className="text-[#667085] mb-6">View and manage your fractional GC requests, proposals, and active engagements.</p>
                <div className="flex flex-wrap gap-4 justify-center">
                  <Link href="/dashboard/professional?section=enquiries" className="bg-[#00A6A6] text-white px-6 py-3 rounded-lg hover:bg-[#008F8F] transition-colors font-semibold">
                    View Requests
                  </Link>
                  <Link href="/fractional/my-proposals" className="border-2 border-[#00A6A6] text-[#00A6A6] px-6 py-3 rounded-lg hover:bg-[#00A6A6] hover:text-white transition-colors font-semibold">
                    My Proposals
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Firms */}
        {activeSection === "firms" && (
          <div>
            <div className="mb-8 flex justify-between items-center">
              <div>
                <h1 className="text-2xl font-bold text-[#1B2A4A] tracking-tight">My Firms</h1>
                <p className="text-[#667085] mt-1">Create and manage law firms, invite team members, and manage subscriptions</p>
              </div>
              <Button onClick={() => router.push('/dashboard/professional/create-firm')} size="lg">
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                </svg>
                Create Firm
              </Button>
            </div>

            {firmsLoading ? (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
                {[...Array(3)].map((_, i) => (
                  <Skeleton key={i} variant="rectangular" className="rounded-xl bg-white border border-[#E5EAF0] p-6" style={{ minHeight: 200 }} />
                ))}
              </div>
            ) : firms.length === 0 ? (
              <div className="bg-white rounded-xl border border-[#E5EAF0] p-12 text-center">
                <div className="w-16 h-16 bg-[#00A6A6]/10 text-[#00A6A6] rounded-full flex items-center justify-center mx-auto mb-4 text-2xl font-bold">
                  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-[#1B2A4A] mb-2">No firms yet</h3>
                <p className="text-[#667085] mb-6">Create your first firm to start collaborating with other lawyers and manage team subscriptions.</p>
                <Button onClick={() => router.push('/dashboard/professional/create-firm')} size="lg">
                  Create Your First Firm
                </Button>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
                {firms.map((firm: Firm) => (
                  <Card key={firm._id} className="hover:shadow-lg transition-shadow">
                    <CardHeader className="pb-3">
                      <div className="flex justify-between items-start">
                        <div>
                          <CardTitle className="text-xl">{firm.name}</CardTitle>
                          <p className="text-sm text-[#667085] mt-1">{firm.status === 'active' ? 'Active' : firm.status}</p>
                        </div>
                        <Badge variant={firm.status === 'active' ? 'success' : 'warning'} size="sm">
                          {firm.status}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {firm.plan && (
                        <div className="p-3 bg-[#F5F7FA] rounded-lg border border-[#E5EAF0]">
                          <div className="flex justify-between items-center mb-2">
                            <span className="font-semibold text-[#1B2A4A]">{firm.plan.name}</span>
                            <Badge variant="info" size="sm">{formatPrice(firm.plan.firmPrice.amount)}/mo</Badge>
                          </div>
                          <div className="grid grid-cols-3 gap-2 text-sm">
                            <div>
                              <p className="text-[#94A3B8]">Included Seats</p>
                              <p className="font-semibold text-[#1B2A4A]">{firm.plan.includedSeats}</p>
                            </div>
                            <div>
                              <p className="text-[#94A3B8]">Per Extra Seat</p>
                              <p className="font-semibold text-[#1B2A4A]">{formatPrice(firm.plan.additionalSeatPrice.amount)}</p>
                            </div>
                            <div>
                              <p className="text-[#94A3B8]">Base Cost</p>
                              <p className="font-semibold text-[#1B2A4A]">{formatPrice(firm.plan.firmPrice.amount)}</p>
                            </div>
                          </div>
                        </div>
                      )}
                      <div className="flex flex-wrap gap-2">
                        <Button variant="outline" size="sm" onClick={() => router.push(`/firm/${firm.slug}`)}>
                          View Firm
                        </Button>
                        <Button variant="secondary" size="sm" onClick={() => router.push(`/dashboard/professional/firm-settings/${firm._id}?tab=members`)}>
                          Manage Members
                        </Button>
                        <Button variant="secondary" size="sm" onClick={() => router.push(`/dashboard/professional/firm-settings/${firm._id}?tab=billing`)}>
                          Billing
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}

      </main>
    </div>
  );
}

// Import api for appointment mutations (they don't have hooks yet)
import api from "@/lib/api";

// Proposal Modal Component
const ProposalModal = ({ isOpen, onClose, jobTitle, onSubmit, isSubmitting, formData, setFormData, errors }: {
  isOpen: boolean;
  onClose: () => void;
  jobTitle: string;
  onSubmit: () => void;
  isSubmitting: boolean;
  formData: any;
  setFormData: (data: any) => void;
  errors: Record<string, string>;
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="p-6 border-b border-[#E5EAF0] flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-[#1B2A4A]">Submit Proposal</h2>
            <p className="text-sm text-[#667085] mt-1">For: {jobTitle}</p>
          </div>
          <button onClick={onClose} className="text-[#94A3B8] hover:text-[#1B2A4A]">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="p-6 space-y-5">
          <div>
            <label className="block text-sm font-semibold text-[#1B2A4A] mb-1.5">
              Proposed Fee (₦) *
            </label>
            <Input
              type="number"
              name="proposedFee"
              value={formData.proposedFee}
              onChange={(e) => setFormData((prev: typeof formData) => ({ ...prev, proposedFee: e.target.value }))}
              placeholder="e.g., 50000"
              min={5000}
              step={1000}
              error={errors.proposedFee}
            />
          </div>
          <div>
            <Select
              name="proposedStructure"
              label="Fee Structure *"
              value={formData.proposedStructure}
              onChange={(e) => setFormData((prev: typeof formData) => ({ ...prev, proposedStructure: e.target.value }))}
              options={[
                { value: 'Flat Fee', label: 'Flat Fee' },
                { value: 'Hourly', label: 'Hourly' },
                { value: 'Retainer', label: 'Retainer' },
              ]}
              error={errors.proposedStructure}
            />
          </div>
          <div>
            <Select
              name="turnaroundTime"
              label="Turnaround Time *"
              value={formData.turnaroundTime}
              onChange={(e) => setFormData((prev: typeof formData) => ({ ...prev, turnaroundTime: e.target.value }))}
              options={[
                { value: 'ASAP', label: 'ASAP' },
                { value: '3-5 Days', label: '3-5 Days' },
                { value: '1 Week', label: '1 Week' },
                { value: '2 Weeks', label: '2 Weeks' },
                { value: '1 Month', label: '1 Month' },
              ]}
              error={errors.turnaroundTime}
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-[#1B2A4A] mb-1.5">
              Cover Note * <span className="text-[#94A3B8]">({formData.coverNote.length}/500)</span>
            </label>
            <textarea
              name="coverNote"
              value={formData.coverNote}
              onChange={(e) => setFormData((prev: typeof formData) => ({ ...prev, coverNote: e.target.value }))}
              placeholder="Explain why you're the right lawyer for this job. Highlight relevant experience, approach, and value you bring..."
              rows={5}
              maxLength={500}
              className={`w-full px-4 py-3 rounded-lg border transition-colors focus:outline-none focus:ring-2 focus:ring-[#00A6A6]/20 focus:border-[#00A6A6] ${errors.coverNote ? 'border-red-500 focus:ring-red-200 focus:border-red-500' : 'border-[#E5EAF0]'}`}
            />
            {errors.coverNote && <p className="mt-1.5 text-sm text-red-600" role="alert">{errors.coverNote}</p>}
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button onClick={onSubmit} disabled={isSubmitting} size="lg">
              {isSubmitting ? 'Submitting...' : 'Submit Proposal'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};