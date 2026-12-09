"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import api from "@/lib/api";
import { toast } from "sonner";
import Sidebar from "@/components/admin/Sidebar";
import KanbanBoard from "@/components/admin/KanbanBoard";
import VerificationCard from "@/components/admin/VerificationCard";
import UserCard from "@/components/admin/UserCard";
import LawyerProfileModal from "@/components/admin/LawyerProfileModal";
import MembershipConfiguration from "@/components/admin/MembershipConfiguration";
import ProBonoApplicationCard from "@/components/admin/ProBonoApplicationCard";
import VolunteerLawyerCard from "@/components/admin/VolunteerLawyerCard";
import FractionalRequestCard from "@/components/admin/FractionalRequestCard";
import FractionalProposalCard from "@/components/admin/FractionalProposalCard";
import BlogManager from "@/components/admin/BlogManager";

export default function AdminDashboard() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [activeSection, setActiveSection] = useState<
    "dashboard" | "blog" | "verifications" | "users" | "reports" | "configuration" | "payouts" | "revenue" | "guide" | "pro-bono-applications" | "pro-bono-volunteers" | "pro-bono-stats" | "fractional-requests" | "fractional-proposals" | "fractional-stats"
  >("dashboard");
  const [analytics, setAnalytics] = useState<any>(null);
  const [pendingLawyers, setPendingLawyers] = useState<any[]>([]);
  const [verifiedLawyers, setVerifiedLawyers] = useState<any[]>([]);
  const [rejectedLawyers, setRejectedLawyers] = useState<any[]>([]);
  const [activeUsers, setActiveUsers] = useState<any[]>([]);
  const [suspendedUsers, setSuspendedUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [manageLawyer, setManageLawyer] = useState<any>(null);
  const [payouts, setPayouts] = useState<any[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [revenueData, setRevenueData] = useState<any>(null);

  // Pro Bono state
  const [proBonoApplications, setProBonoApplications] = useState<{
    submitted: any[];
    under_review: any[];
    more_info_needed: any[];
    approved: any[];
    rejected: any[];
  }>({ submitted: [], under_review: [], more_info_needed: [], approved: [], rejected: [] });
  const [proBonoVolunteers, setProBonoVolunteers] = useState<{
    pending: any[];
    approved: any[];
    rejected: any[];
    suspended: any[];
  }>({ pending: [], approved: [], rejected: [], suspended: [] });
  const [proBonoStats, setProBonoStats] = useState<any>(null);
  const [proBonoLoading, setProBonoLoading] = useState(false);

  // Fractional GC state
  const [fractionalRequests, setFractionalRequests] = useState<{
    pending: any[];
    proposal_sent: any[];
    active: any[];
    rejected: any[];
  }>({ pending: [], proposal_sent: [], active: [], rejected: [] });
  const [fractionalProposals, setFractionalProposals] = useState<{
    draft: any[];
    sent: any[];
    accepted: any[];
    rejected: any[];
  }>({ draft: [], sent: [], accepted: [], rejected: [] });
  const [fractionalStats, setFractionalStats] = useState<any>(null);
  const [fractionalLoading, setFractionalLoading] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!user || user.role !== "admin") { router.push("/login"); return; }
    fetchData();
    fetchPayouts();
    fetchRevenue();
    fetchProBonoApplications();
    fetchProBonoVolunteers();
    fetchProBonoStats();
    fetchFractionalRequests();
    fetchFractionalProposals();
    fetchFractionalStats();
  }, [user, authLoading]);

  async function fetchPayouts() { try { const data = await api.getPayouts(); setPayouts(data.payouts); } catch {} }

  async function fetchRevenue() { try { const data = await api.getRevenue(); setRevenueData(data); } catch {} }

  async function fetchProBonoApplications() {
    try {
      const data = await api.getAdminProBonoApplications({ limit: 100 });
      const apps = data.applications || [];
      setProBonoApplications({
        submitted: apps.filter((a: any) => a.status === "submitted"),
        under_review: apps.filter((a: any) => a.status === "under_review"),
        more_info_needed: apps.filter((a: any) => a.status === "more_info_needed"),
        approved: apps.filter((a: any) => ["approved_consultation", "approved_limited", "approved_representation"].includes(a.status)),
        rejected: apps.filter((a: any) => a.status === "rejected"),
      });
    } catch (error) {
      console.error("Failed to fetch pro bono applications:", error);
    }
  }

  async function fetchProBonoVolunteers() {
    try {
      const data = await api.getAdminVolunteerLawyers({ limit: 100 });
      const vols = data.volunteers || [];
      setProBonoVolunteers({
        pending: vols.filter((v: any) => v.status === "pending"),
        approved: vols.filter((v: any) => v.status === "approved"),
        rejected: vols.filter((v: any) => v.status === "rejected"),
        suspended: vols.filter((v: any) => v.status === "suspended"),
      });
    } catch (error) {
      console.error("Failed to fetch pro bono volunteers:", error);
    }
  }

  async function fetchProBonoStats() {
    try {
      const data = await api.getProBonoStats();
      setProBonoStats(data);
    } catch (error) {
      console.error("Failed to fetch pro bono stats:", error);
    }
  }

  async function fetchFractionalRequests() {
    try {
      // Fetch fractional leads (requests)
      const data = await api.getAdminProBonoApplications({ limit: 100 });
      // Filter for fractional type leads
      const apps = data.applications || [];
      const fractionalLeads = apps.filter((a: any) => a.leadType === 'fractional');
      setFractionalRequests({
        pending: fractionalLeads.filter((a: any) => a.status === "pending"),
        proposal_sent: fractionalLeads.filter((a: any) => a.status === "proposal_sent"),
        active: fractionalLeads.filter((a: any) => a.status === "active"),
        rejected: fractionalLeads.filter((a: any) => a.status === "rejected"),
      });
    } catch (error) {
      console.error("Failed to fetch fractional requests:", error);
    }
  }

  async function fetchFractionalProposals() {
    try {
      const data = await api.getAdminFractionalProposals({ limit: 100 });
      const props = data.proposals || [];
      setFractionalProposals({
        draft: props.filter((p: any) => p.status === "draft"),
        sent: props.filter((p: any) => ["sent", "viewed"].includes(p.status)),
        accepted: props.filter((p: any) => ["accepted", "active"].includes(p.status)),
        rejected: props.filter((p: any) => ["rejected", "expired", "withdrawn"].includes(p.status)),
      });
    } catch (error) {
      console.error("Failed to fetch fractional proposals:", error);
    }
  }

  async function fetchFractionalStats() {
    try {
      console.log("Fractional stats endpoint needed");
    } catch (error) {
      console.error("Failed to fetch fractional stats:", error);
    }
  }

  async function fetchData() {
    setLoading(true);
    try {
      const [analyticsData, pendingData, usersData] = await Promise.all([api.getAnalytics(), api.getPendingVerifications(), api.getAdminUsers()]);
      setAnalytics(analyticsData);
      const allProfessionals = pendingData.professionals || [];
      setPendingLawyers(allProfessionals.filter((l: any) => l.verificationStatus === "pending" || !l.verificationStatus));
      setVerifiedLawyers(allProfessionals.filter((l: any) => l.verificationStatus === "verified"));
      setRejectedLawyers(allProfessionals.filter((l: any) => l.verificationStatus === "rejected"));
      const allUsers = usersData.users || [];
      setActiveUsers(allUsers.filter((u: any) => u.isActive));
      setSuspendedUsers(allUsers.filter((u: any) => !u.isActive));
    } catch (error) { console.error("Failed to fetch admin data:", error); }
    finally { setLoading(false); }
  }

  const fetchLawyerProfile = async (id: string) => {
    try { const profile = await api.getLawyerProfile(id); setManageLawyer(profile); }
    catch (error) {
  console.error('Failed to fetch lawyer profile:', error);
  toast.error('Failed to fetch lawyer profile. Please try again.');
}
  };

  const handleVerify = async (id: string, status: string) => {
    setActionLoading(id);
    try { await api.verifyLawyer(id, status); await fetchData(); }
    catch (error) {
  console.error('Failed to update verification status:', error);
  toast.error('Failed to update verification status. Please try again.');
}
    finally { setActionLoading(null); }
  };

  const handleToggleUserStatus = async (id: string) => {
    setActionLoading(id);
    try { await api.toggleUserStatus(id); await fetchData(); }
    catch (error) {
  console.error('Failed to toggle user status:', error);
  toast.error('Failed to toggle user status. Please try again.');
}
    finally { setActionLoading(null); }
  };

  const handleProcessPayout = async (id: string, status: string) => {
    setActionLoading(id);
    try { await api.processPayout(id, status); await fetchPayouts(); }
    catch (error) {
  console.error('Failed to process payout:', error);
  toast.error('Failed to process payout. Please try again.');
}
    finally { setActionLoading(null); }
  };

  const handleProBonoAppUpdate = async (id: string, status: string) => {
    setActionLoading(id);
    try {
      await api.updateProBonoApplication(id, { status });
      await fetchProBonoApplications();
    } catch (error) {
  console.error('Failed to update application:', error);
  toast.error('Failed to update application. Please try again.');
}
    finally { setActionLoading(null); }
  };

  const handleProBonoVolunteerUpdate = async (id: string, status: string) => {
    setActionLoading(id);
    try {
      await api.updateVolunteerLawyer(id, { status });
      await fetchProBonoVolunteers();
    } catch (error) {
  console.error('Failed to update volunteer:', error);
  toast.error('Failed to update volunteer. Please try again.');
}
    finally { setActionLoading(null); }
  };

  const fetchProBonoApplicationDetails = async (id: string) => {
    try { const profile = await api.getAdminProBonoApplication(id); setManageLawyer(profile); }
    catch (error) { alert(error instanceof Error ? error.message : "Failed to fetch application details"); }
  };

  const fetchProBonoVolunteerDetails = async (id: string) => {
    try { const profile = await api.getAdminVolunteerLawyer(id); setManageLawyer(profile); }
    catch (error) { alert(error instanceof Error ? error.message : "Failed to fetch volunteer details"); }
  };

  if (!user) return null;
  if (loading) return <div className="min-h-screen flex items-center justify-center"><div className="animate-spin w-10 h-10 border-2 border-[#1B2A4A] border-t-transparent rounded-full"></div></div>;

  return (
    <div className="flex h-screen bg-[#F5F7FA]">
      <Sidebar activeSection={activeSection} onSectionChange={setActiveSection} mobileOpen={sidebarOpen} onMobileClose={() => setSidebarOpen(false)} />
      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="bg-white border-b border-[#E5EAF0] px-4 md:px-8 py-4 md:py-6 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button className="md:hidden p-2 text-[#667085] hover:text-[#1B2A4A] rounded-lg hover:bg-[#EEF2F7]" onClick={() => setSidebarOpen(true)}>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" /></svg>
              </button>
              <div>
                <h1 className="text-xl md:text-2xl font-bold text-[#1B2A4A] capitalize">
                  {activeSection === "dashboard" && "Dashboard"}
                  {activeSection === "blog" && "Blog Management"}
                  {activeSection === "verifications" && "Verifications"}
                  {activeSection === "users" && "Users"}
                  {activeSection === "reports" && "Reports"}
                  {activeSection === "configuration" && "Configuration"}
                  {activeSection === "payouts" && "Payouts"}
                  {activeSection === "revenue" && "Revenue"}
                  {activeSection === "pro-bono-applications" && "Pro Bono Applications"}
                  {activeSection === "pro-bono-volunteers" && "Pro Bono Volunteers"}
                  {activeSection === "pro-bono-stats" && "Pro Bono Statistics"}
                  {activeSection === "fractional-requests" && "Fractional GC Requests"}
                  {activeSection === "fractional-proposals" && "Fractional GC Proposals"}
                  {activeSection === "fractional-stats" && "Fractional GC Statistics"}
                  {activeSection === "guide" && "Platform Guide"}
                </h1>
                <p className="text-[#667085] text-xs md:text-sm mt-1">
                  {activeSection === "dashboard" && "Platform overview and analytics"}
                  {activeSection === "blog" && "Create, edit, and publish posts to the public blog"}
                  {activeSection === "verifications" && "Manage lawyer verifications and approvals"}
                  {activeSection === "users" && "User management and account status"}
                  {activeSection === "reports" && "View platform reports and insights"}
                  {activeSection === "configuration" && "Configure platform settings"}
                  {activeSection === "payouts" && "Review and process lawyer payout requests"}
                  {activeSection === "revenue" && "Platform revenue and transaction history"}
                  {activeSection === "pro-bono-applications" && "Review and manage pro bono support applications"}
                  {activeSection === "pro-bono-volunteers" && "Manage volunteer lawyer registrations"}
                  {activeSection === "pro-bono-stats" && "Pro bono initiative statistics and analytics"}
                  {activeSection === "fractional-requests" && "Manage fractional GC client requests"}
                  {activeSection === "fractional-proposals" && "Manage fractional GC lawyer proposals"}
                  {activeSection === "fractional-stats" && "Fractional GC initiative statistics and analytics"}
                  {activeSection === "guide" && "Step-by-step guide for using the platform"}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-4 md:p-8">
          {/* Dashboard */}
          {activeSection === "dashboard" && (<>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-5 mb-6 md:mb-8">
              <div className="bg-white rounded-xl border border-[#E5EAF0] p-4 md:p-6 hover:shadow-md transition-shadow"><p className="text-xs md:text-sm font-medium text-[#667085] uppercase tracking-wide">Total Lawyers</p><p className="text-2xl md:text-3xl font-bold text-[#1B2A4A] mt-2">{analytics?.totalLawyers || 0}</p></div>
              <div className="bg-white rounded-xl border border-[#E5EAF0] p-4 md:p-6 hover:shadow-md transition-shadow"><p className="text-xs md:text-sm font-medium text-[#667085] uppercase tracking-wide">Verified</p><p className="text-2xl md:text-3xl font-bold text-[#5DBB63] mt-2">{analytics?.verifiedLawyers || 0}</p></div>
              <div className="bg-white rounded-xl border border-[#E5EAF0] p-4 md:p-6 hover:shadow-md transition-shadow"><p className="text-xs md:text-sm font-medium text-[#667085] uppercase tracking-wide">Pending</p><p className="text-2xl md:text-3xl font-bold text-[#F59E0B] mt-2">{analytics?.pendingLawyers || 0}</p></div>
              <div className="bg-white rounded-xl border border-[#E5EAF0] p-4 md:p-6 hover:shadow-md transition-shadow"><p className="text-xs md:text-sm font-medium text-[#667085] uppercase tracking-wide">Total Clients</p><p className="text-2xl md:text-3xl font-bold text-[#2476B8] mt-2">{analytics?.totalClients || 0}</p></div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-5">
              <div className="bg-white rounded-xl border border-[#E5EAF0] p-4 md:p-6 hover:shadow-md transition-shadow"><p className="text-xs md:text-sm font-medium text-[#667085] uppercase tracking-wide">Total Leads</p><p className="text-2xl md:text-3xl font-bold text-[#1B2A4A] mt-2">{analytics?.totalLeads || 0}</p></div>
              <div className="bg-white rounded-xl border border-[#E5EAF0] p-4 md:p-6 hover:shadow-md transition-shadow"><p className="text-xs md:text-sm font-medium text-[#667085] uppercase tracking-wide">Paid Leads</p><p className="text-2xl md:text-3xl font-bold text-[#5DBB63] mt-2">{analytics?.paidLeads || 0}</p></div>
              <div className="bg-white rounded-xl border border-[#E5EAF0] p-4 md:p-6 hover:shadow-md transition-shadow"><p className="text-xs md:text-sm font-medium text-[#667085] uppercase tracking-wide">Active Subs</p><p className="text-2xl md:text-3xl font-bold text-[#00A6A6] mt-2">{analytics?.activeSubscriptions || 0}</p></div>
              <div className="bg-white rounded-xl border border-[#E5EAF0] p-4 md:p-6 hover:shadow-md transition-shadow"><p className="text-xs md:text-sm font-medium text-[#667085] uppercase tracking-wide">Featured</p><p className="text-2xl md:text-3xl font-bold text-[#F59E0B] mt-2">{analytics?.featuredActive || 0}</p></div>
            </div>
          </>)}

          {/* Verifications */}
          {activeSection === "verifications" && (
            <div>
              <div className="mb-6 flex items-center justify-between"><div><p className="text-[#667085] text-sm">Manage lawyer verification status by dragging cards between columns</p></div><div className="text-xs text-[#94A3B8]">Total: {pendingLawyers.length + verifiedLawyers.length + rejectedLawyers.length}</div></div>
              <KanbanBoard columns={[{ id: "pending", title: "Pending", color: "bg-[#F59E0B]", badge: pendingLawyers.length }, { id: "verified", title: "Verified", color: "bg-[#5DBB63]", badge: verifiedLawyers.length }, { id: "rejected", title: "Rejected", color: "bg-[#EF4444]", badge: rejectedLawyers.length }]}
                columnContent={{
                  pending: pendingLawyers.map((lawyer) => (<div key={lawyer._id} className="mb-3"><VerificationCard columnId="pending" lawyer={lawyer} onViewDetails={fetchLawyerProfile} onApprove={() => handleVerify(lawyer._id, "verified")} onReject={() => handleVerify(lawyer._id, "rejected")} isLoading={actionLoading === lawyer._id} /></div>)),
                  verified: verifiedLawyers.map((lawyer) => (<div key={lawyer._id} className="mb-3"><VerificationCard columnId="verified" lawyer={lawyer} onViewDetails={fetchLawyerProfile} onApprove={() => handleVerify(lawyer._id, "verified")} onReject={() => handleVerify(lawyer._id, "rejected")} isLoading={actionLoading === lawyer._id} /></div>)),
                  rejected: rejectedLawyers.map((lawyer) => (<div key={lawyer._id} className="mb-3"><VerificationCard columnId="rejected" lawyer={lawyer} onViewDetails={fetchLawyerProfile} onApprove={() => handleVerify(lawyer._id, "verified")} onReject={() => handleVerify(lawyer._id, "rejected")} isLoading={actionLoading === lawyer._id} /></div>)),
                }} />
            </div>
          )}

          {/* Users */}
          {activeSection === "users" && (
            <div>
              <div className="mb-6 flex items-center justify-between"><div><p className="text-[#667085] text-sm">Manage user accounts and status</p></div><div className="text-xs text-[#94A3B8]">Total: {activeUsers.length + suspendedUsers.length}</div></div>
              <KanbanBoard columns={[{ id: "active", title: "Active Users", color: "bg-[#5DBB63]", badge: activeUsers.length }, { id: "suspended", title: "Suspended Users", color: "bg-[#EF4444]", badge: suspendedUsers.length }]}
                columnContent={{
                  active: activeUsers.map((user) => (<div key={user._id} className="mb-3"><UserCard columnId="active" user={user} onManage={fetchLawyerProfile} onToggleStatus={() => handleToggleUserStatus(user._id)} isLoading={actionLoading === user._id} canToggleStatus={user.role !== "admin"} /></div>)),
                  suspended: suspendedUsers.map((user) => (<div key={user._id} className="mb-3"><UserCard columnId="suspended" user={user} onManage={fetchLawyerProfile} onToggleStatus={() => handleToggleUserStatus(user._id)} isLoading={actionLoading === user._id} canToggleStatus={user.role !== "admin"} /></div>)),
                }} />
            </div>
          )}

          {/* Reports */}
          {activeSection === "reports" && (<div className="bg-white rounded-xl border border-[#E5EAF0] p-8"><div className="text-center py-12"><p className="text-[#667085] text-lg font-medium">Reports coming soon</p><p className="text-[#94A3B8] text-sm mt-2">Platform reports and insights will be available here</p></div></div>)}

          {/* Configuration */}
          {activeSection === "configuration" && <MembershipConfiguration />}

          {/* Blog Management */}
          {activeSection === "blog" && <BlogManager />}

          {/* Payouts */}
          {activeSection === "payouts" && (
            <div>
              <div className="mb-6"><p className="text-[#667085] text-sm">Review and process lawyer payout requests</p></div>
              <div className="bg-white rounded-xl border border-[#E5EAF0]">
                {payouts.length === 0 ? (<div className="p-12 text-center text-[#667085]">No payout requests yet.</div>) : (
                  <div className="divide-y divide-[#E5EAF0]">
                    {payouts.map((p: any) => (
                      <div key={p._id} className="p-4 md:p-5 hover:bg-[#F5F7FA] transition-colors">
                        <div className="flex flex-col sm:flex-row justify-between items-start gap-3">
                          <div>
                            <p className="font-semibold text-[#1B2A4A]">{p.lawyerId?.userId?.firstName} {p.lawyerId?.userId?.lastName}</p>
                            <p className="text-sm text-[#667085]">{p.lawyerId?.userId?.email}</p>
                            <p className="text-sm text-[#667085] mt-1">Amount: <span className="font-semibold text-[#1B2A4A]">₦{p.amount?.toLocaleString()}</span></p>
                            <p className="text-sm text-[#667085]">Bank: {p.bankName} | {p.accountNumber} | {p.accountName}</p>
                            <p className="text-xs text-[#94A3B8] mt-1">Requested: {new Date(p.createdAt).toLocaleDateString()}</p>
                            <span className={`inline-block mt-2 text-xs px-2 py-0.5 rounded-full font-medium ${p.status === 'pending' ? 'bg-[#FFFBEB] text-[#92400E]' : p.status === 'approved' ? 'bg-[#EFF6FF] text-[#1E40AF]' : p.status === 'processed' ? 'bg-[#ECFDF5] text-[#166534]' : 'bg-[#FEF2F2] text-[#991B1B]'}`}>{p.status}</span>
                          </div>
                          <div className="flex gap-2 flex-shrink-0">
                            {p.status === 'pending' && (<>
                              <button onClick={() => handleProcessPayout(p._id, 'approved')} disabled={actionLoading === p._id} className="bg-[#5DBB63] text-white px-3 py-1.5 rounded-lg hover:bg-[#4CA652] font-semibold text-sm disabled:opacity-50 transition-colors">Approve</button>
                              <button onClick={() => handleProcessPayout(p._id, 'rejected')} disabled={actionLoading === p._id} className="bg-[#EF4444] text-white px-3 py-1.5 rounded-lg hover:bg-[#DC2626] font-semibold text-sm disabled:opacity-50 transition-colors">Reject</button>
                            </>)}
                            {p.status === 'approved' && (
                              <button onClick={() => handleProcessPayout(p._id, 'processed')} disabled={actionLoading === p._id} className="bg-[#2476B8] text-white px-3 py-1.5 rounded-lg hover:bg-[#1D6299] font-semibold text-sm disabled:opacity-50 transition-colors">Mark Processed</button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Revenue */}
          {activeSection === "revenue" && (
            <div>
              <div className="mb-6"><p className="text-[#667085] text-sm">Track platform earnings, fees, and transaction history</p></div>

              {/* Summary Cards */}
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3 md:gap-5 mb-6">
                <div className="bg-white rounded-xl border border-[#E5EAF0] p-4 md:p-6"><p className="text-xs md:text-sm font-medium text-[#667085] uppercase tracking-wide">Total Revenue</p><p className="text-xl md:text-2xl font-bold text-[#1B2A4A] mt-2">₦{revenueData?.summary?.totalRevenue?.toLocaleString() || 0}</p></div>
                <div className="bg-white rounded-xl border border-[#E5EAF0] p-4 md:p-6"><p className="text-xs md:text-sm font-medium text-[#667085] uppercase tracking-wide">Platform Fees</p><p className="text-xl md:text-2xl font-bold text-[#00A6A6] mt-2">₦{revenueData?.summary?.totalPlatformFees?.toLocaleString() || 0}</p></div>
                <div className="bg-white rounded-xl border border-[#E5EAF0] p-4 md:p-6"><p className="text-xs md:text-sm font-medium text-[#667085] uppercase tracking-wide">Lawyer Earnings</p><p className="text-xl md:text-2xl font-bold text-[#5DBB63] mt-2">₦{revenueData?.summary?.totalLawyerPayouts?.toLocaleString() || 0}</p></div>
                <div className="bg-white rounded-xl border border-[#E5EAF0] p-4 md:p-6"><p className="text-xs md:text-sm font-medium text-[#667085] uppercase tracking-wide">Subscription Revenue</p><p className="text-xl md:text-2xl font-bold text-[#2476B8] mt-2">₦{revenueData?.summary?.totalSubscriptionRevenue?.toLocaleString() || 0}</p></div>
                <div className="bg-white rounded-xl border border-[#E5EAF0] p-4 md:p-6"><p className="text-xs md:text-sm font-medium text-[#667085] uppercase tracking-wide">Pending Payouts</p><p className="text-xl md:text-2xl font-bold text-[#F59E0B] mt-2">₦{revenueData?.summary?.totalPendingPayouts?.toLocaleString() || 0}</p></div>
              </div>

              {/* Transactions Table */}
              <div className="bg-white rounded-xl border border-[#E5EAF0]">
                <div className="p-6 border-b border-[#E5EAF0]"><h2 className="text-lg font-bold text-[#1B2A4A]">Consultation Transactions</h2></div>
                {revenueData?.transactions?.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-[#F5F7FA]">
                        <tr>
                          <th className="text-left px-4 py-3">Date</th>
                          <th className="text-left px-4 py-3">Client</th>
                          <th className="text-left px-4 py-3">Lawyer</th>
                          <th className="text-left px-4 py-3">Amount</th>
                          <th className="text-left px-4 py-3">Platform Fee</th>
                          <th className="text-left px-4 py-3">Lawyer Share</th>
                          <th className="text-left px-4 py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5EAF0]">
                        {revenueData.transactions.map((t: any) => (
                          <tr key={t._id} className="hover:bg-[#F5F7FA]">
                            <td className="px-4 py-3 text-sm text-[#667085]">{new Date(t.createdAt).toLocaleDateString()}</td>
                            <td className="px-4 py-3 text-sm text-[#1B2A4A]">{t.clientId?.firstName} {t.clientId?.lastName}</td>
                            <td className="px-4 py-3 text-sm text-[#1B2A4A]">{t.lawyerId?.userId?.firstName} {t.lawyerId?.userId?.lastName}</td>
                            <td className="px-4 py-3 text-sm font-semibold text-[#1B2A4A]">₦{t.amount?.toLocaleString()}</td>
                            <td className="px-4 py-3 text-sm text-[#00A6A6]">₦{t.platformFee?.toLocaleString()}</td>
                            <td className="px-4 py-3 text-sm text-[#5DBB63]">₦{t.lawyerAmount?.toLocaleString()}</td>
                            <td className="px-4 py-3"><span className="inline-block text-xs px-2 py-0.5 rounded-full font-medium bg-[#ECFDF5] text-[#166534]">{t.status}</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (<div className="p-12 text-center text-[#667085]">No transactions yet.</div>)}
              </div>

              {/* Subscriptions */}
              {revenueData?.subscriptions?.length > 0 && (
                <div className="bg-white rounded-xl border border-[#E5EAF0] mt-6">
                  <div className="p-6 border-b border-[#E5EAF0]"><h2 className="text-lg font-bold text-[#1B2A4A]">Subscriptions</h2></div>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-[#F5F7FA]"><tr><th className="text-left px-4 py-3">Subscriber</th><th className="text-left px-4 py-3">Plan</th><th className="text-left px-4 py-3">Amount</th><th className="text-left px-4 py-3">Status</th><th className="text-left px-4 py-3">Date</th></tr></thead>
                      <tbody className="divide-y divide-[#E5EAF0]">
                        {revenueData.subscriptions.map((s: any) => (
                          <tr key={s._id} className="hover:bg-[#F5F7FA]">
                            <td className="px-4 py-3 text-sm text-[#1B2A4A]">{s.userId?.firstName} {s.userId?.lastName}</td>
                            <td className="px-4 py-3 text-sm capitalize text-[#1B2A4A]">{s.plan}</td>
                            <td className="px-4 py-3 text-sm font-semibold text-[#1B2A4A]">₦{s.amount?.toLocaleString()}</td>
                            <td className="px-4 py-3"><span className={`inline-block text-xs px-2 py-0.5 rounded-full font-medium ${s.status === 'active' ? 'bg-[#ECFDF5] text-[#166534]' : 'bg-[#EEF2F7] text-[#667085]'}`}>{s.status}</span></td>
                            <td className="px-4 py-3 text-sm text-[#667085]">{new Date(s.createdAt).toLocaleDateString()}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Pro Bono Applications */}
          {activeSection === "pro-bono-applications" && (
            <div>
              <div className="mb-6 flex items-center justify-between">
                <div><p className="text-[#667085] text-sm">Review and manage pro bono support applications</p></div>
                <div className="text-xs text-[#94A3B8]">Total: {proBonoApplications.submitted.length + proBonoApplications.under_review.length + proBonoApplications.more_info_needed.length + proBonoApplications.approved.length + proBonoApplications.rejected.length}</div>
              </div>
              <KanbanBoard
                columns={[
                  { id: "submitted", title: "Submitted", color: "bg-[#00A6A6]", badge: proBonoApplications.submitted.length },
                  { id: "under_review", title: "Under Review", color: "bg-[#F59E0B]", badge: proBonoApplications.under_review.length },
                  { id: "more_info_needed", title: "More Info Needed", color: "bg-[#F59E0B]", badge: proBonoApplications.more_info_needed.length },
                  { id: "approved", title: "Approved", color: "bg-[#5DBB63]", badge: proBonoApplications.approved.length },
                  { id: "rejected", title: "Rejected", color: "bg-[#EF4444]", badge: proBonoApplications.rejected.length },
                ]}
                columnContent={{
                  submitted: proBonoApplications.submitted.map((app: any) => (
                    <div key={app._id} className="mb-3">
                      <ProBonoApplicationCard
                        columnId="submitted"
                        application={app}
                        onViewDetails={fetchProBonoApplicationDetails}
                        onUpdateStatus={handleProBonoAppUpdate}
                        isLoading={actionLoading === app._id}
                      />
                    </div>
                  )),
                  under_review: proBonoApplications.under_review.map((app: any) => (
                    <div key={app._id} className="mb-3">
                      <ProBonoApplicationCard
                        columnId="under_review"
                        application={app}
                        onViewDetails={fetchProBonoApplicationDetails}
                        onUpdateStatus={handleProBonoAppUpdate}
                        isLoading={actionLoading === app._id}
                      />
                    </div>
                  )),
                  more_info_needed: proBonoApplications.more_info_needed.map((app: any) => (
                    <div key={app._id} className="mb-3">
                      <ProBonoApplicationCard
                        columnId="more_info_needed"
                        application={app}
                        onViewDetails={fetchProBonoApplicationDetails}
                        onUpdateStatus={handleProBonoAppUpdate}
                        isLoading={actionLoading === app._id}
                      />
                    </div>
                  )),
                  approved: proBonoApplications.approved.map((app: any) => (
                    <div key={app._id} className="mb-3">
                      <ProBonoApplicationCard
                        columnId="approved"
                        application={app}
                        onViewDetails={fetchProBonoApplicationDetails}
                        onUpdateStatus={handleProBonoAppUpdate}
                        isLoading={actionLoading === app._id}
                      />
                    </div>
                  )),
                  rejected: proBonoApplications.rejected.map((app: any) => (
                    <div key={app._id} className="mb-3">
                      <ProBonoApplicationCard
                        columnId="rejected"
                        application={app}
                        onViewDetails={fetchProBonoApplicationDetails}
                        onUpdateStatus={handleProBonoAppUpdate}
                        isLoading={actionLoading === app._id}
                      />
                    </div>
                  )),
                }}
              />
            </div>
          )}

          {/* Pro Bono Volunteers */}
          {activeSection === "pro-bono-volunteers" && (
            <div>
              <div className="mb-6 flex items-center justify-between">
                <div><p className="text-[#667085] text-sm">Manage volunteer lawyer registrations</p></div>
                <div className="text-xs text-[#94A3B8]">Total: {proBonoVolunteers.pending.length + proBonoVolunteers.approved.length + proBonoVolunteers.rejected.length + proBonoVolunteers.suspended.length}</div>
              </div>
              <KanbanBoard
                columns={[
                  { id: "pending", title: "Pending", color: "bg-[#F59E0B]", badge: proBonoVolunteers.pending.length },
                  { id: "approved", title: "Approved", color: "bg-[#5DBB63]", badge: proBonoVolunteers.approved.length },
                  { id: "rejected", title: "Rejected", color: "bg-[#EF4444]", badge: proBonoVolunteers.rejected.length },
                  { id: "suspended", title: "Suspended", color: "bg-[#94A3B8]", badge: proBonoVolunteers.suspended.length },
                ]}
                columnContent={{
                  pending: proBonoVolunteers.pending.map((vol: any) => (
                    <div key={vol._id} className="mb-3">
                      <VolunteerLawyerCard
                        columnId="pending"
                        volunteer={vol}
                        onViewDetails={fetchProBonoVolunteerDetails}
                        onUpdateStatus={handleProBonoVolunteerUpdate}
                        isLoading={actionLoading === vol._id}
                      />
                    </div>
                  )),
                  approved: proBonoVolunteers.approved.map((vol: any) => (
                    <div key={vol._id} className="mb-3">
                      <VolunteerLawyerCard
                        columnId="approved"
                        volunteer={vol}
                        onViewDetails={fetchProBonoVolunteerDetails}
                        onUpdateStatus={handleProBonoVolunteerUpdate}
                        isLoading={actionLoading === vol._id}
                      />
                    </div>
                  )),
                  rejected: proBonoVolunteers.rejected.map((vol: any) => (
                    <div key={vol._id} className="mb-3">
                      <VolunteerLawyerCard
                        columnId="rejected"
                        volunteer={vol}
                        onViewDetails={fetchProBonoVolunteerDetails}
                        onUpdateStatus={handleProBonoVolunteerUpdate}
                        isLoading={actionLoading === vol._id}
                      />
                    </div>
                  )),
                  suspended: proBonoVolunteers.suspended.map((vol: any) => (
                    <div key={vol._id} className="mb-3">
                      <VolunteerLawyerCard
                        columnId="suspended"
                        volunteer={vol}
                        onViewDetails={fetchProBonoVolunteerDetails}
                        onUpdateStatus={handleProBonoVolunteerUpdate}
                        isLoading={actionLoading === vol._id}
                      />
                    </div>
                  )),
                }}
              />
            </div>
          )}

          {/* Pro Bono Statistics */}
          {activeSection === "pro-bono-stats" && (
            <div>
              <div className="mb-6"><p className="text-[#667085] text-sm">Pro bono initiative statistics and analytics</p></div>

              {proBonoStats && (
                <>
                  {/* Summary Cards */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-5 mb-6">
                    <div className="bg-white rounded-xl border border-[#E5EAF0] p-4 md:p-6"><p className="text-xs md:text-sm font-medium text-[#667085] uppercase tracking-wide">Total Applications</p><p className="text-xl md:text-2xl font-bold text-[#1B2A4A] mt-2">{proBonoStats.applications?.total || 0}</p></div>
                    <div className="bg-white rounded-xl border border-[#E5EAF0] p-4 md:p-6"><p className="text-xs md:text-sm font-medium text-[#667085] uppercase tracking-wide">Pending Review</p><p className="text-xl md:text-2xl font-bold text-[#F59E0B] mt-2">{proBonoStats.applications?.pending || 0}</p></div>
                    <div className="bg-white rounded-xl border border-[#E5EAF0] p-4 md:p-6"><p className="text-xs md:text-sm font-medium text-[#667085] uppercase tracking-wide">Approved</p><p className="text-xl md:text-2xl font-bold text-[#5DBB63] mt-2">{proBonoStats.applications?.approved || 0}</p></div>
                    <div className="bg-white rounded-xl border border-[#E5EAF0] p-4 md:p-6"><p className="text-xs md:text-sm font-medium text-[#667085] uppercase tracking-wide">Rejected</p><p className="text-xl md:text-2xl font-bold text-[#EF4444] mt-2">{proBonoStats.applications?.rejected || 0}</p></div>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-5 mb-6">
                    <div className="bg-white rounded-xl border border-[#E5EAF0] p-4 md:p-6"><p className="text-xs md:text-sm font-medium text-[#667085] uppercase tracking-wide">Total Volunteers</p><p className="text-xl md:text-2xl font-bold text-[#1B2A4A] mt-2">{proBonoStats.volunteers?.total || 0}</p></div>
                    <div className="bg-white rounded-xl border border-[#E5EAF0] p-4 md:p-6"><p className="text-xs md:text-sm font-medium text-[#667085] uppercase tracking-wide">Approved</p><p className="text-xl md:text-2xl font-bold text-[#5DBB63] mt-2">{proBonoStats.volunteers?.approved || 0}</p></div>
                    <div className="bg-white rounded-xl border border-[#E5EAF0] p-4 md:p-6"><p className="text-xs md:text-sm font-medium text-[#667085] uppercase tracking-wide">Pending</p><p className="text-xl md:text-2xl font-bold text-[#F59E0B] mt-2">{proBonoStats.volunteers?.pending || 0}</p></div>
                    <div className="bg-white rounded-xl border border-[#E5EAF0] p-4 md:p-6"><p className="text-xs md:text-sm font-medium text-[#667085] uppercase tracking-wide">Active Cases</p><p className="text-xl md:text-2xl font-bold text-[#00A6A6] mt-2">{proBonoStats.volunteers?.approved || 0}</p></div>
                  </div>

                  {/* Category Breakdown */}
                  <div className="grid md:grid-cols-2 gap-6 mb-6">
                    <div className="bg-white rounded-xl border border-[#E5EAF0] p-6">
                      <h3 className="text-lg font-bold text-[#1B2A4A] mb-4">Applications by Category</h3>
                      {proBonoStats.categories?.length > 0 ? (
                        <div className="space-y-3">
                          {proBonoStats.categories.map((cat: any) => (
                            <div key={cat._id} className="flex justify-between items-center p-3 bg-[#F5F7FA] rounded-lg">
                              <span className="text-sm font-medium text-[#1B2A4A]">{cat._id.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase())}</span>
                              <span className="text-lg font-bold text-[#00A6A6]">{cat.count}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-center text-[#667085] py-8">No category data available</p>
                      )}
                    </div>

                    <div className="bg-white rounded-xl border border-[#E5EAF0] p-6">
                      <h3 className="text-lg font-bold text-[#1B2A4A] mb-4">Applications by Urgency</h3>
                      {proBonoStats.urgency?.length > 0 ? (
                        <div className="space-y-3">
                          {proBonoStats.urgency.map((urg: any) => (
                            <div key={urg._id} className="flex justify-between items-center p-3 bg-[#F5F7FA] rounded-lg">
                              <span className="text-sm font-medium text-[#1B2A4A] capitalize">{urg._id}</span>
                              <span className="text-lg font-bold text-[#F59E0B]">{urg.count}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-center text-[#667085] py-8">No urgency data available</p>
                      )}
                    </div>
                  </div>
                </>
              )}

              {!proBonoStats && !proBonoLoading && (
                <div className="bg-white rounded-xl border border-[#E5EAF0] p-8"><div className="text-center py-12"><p className="text-[#667085] text-lg font-medium">Loading statistics...</p></div></div>
              )}
            </div>
          )}

          {/* Fractional GC Requests */}
          {activeSection === "fractional-requests" && (
            <div>
              <div className="mb-6 flex items-center justify-between">
                <div><p className="text-[#667085] text-sm">Manage fractional GC client requests</p></div>
                <div className="text-xs text-[#94A3B8]">Total: {fractionalRequests.pending.length + fractionalRequests.proposal_sent.length + fractionalRequests.active.length + fractionalRequests.rejected.length}</div>
              </div>
              <KanbanBoard
                columns={[
                  { id: "pending", title: "Pending", color: "bg-[#00A6A6]", badge: fractionalRequests.pending.length },
                  { id: "proposal_sent", title: "Proposal Sent", color: "bg-[#F59E0B]", badge: fractionalRequests.proposal_sent.length },
                  { id: "active", title: "Active", color: "bg-[#5DBB63]", badge: fractionalRequests.active.length },
                  { id: "rejected", title: "Rejected", color: "bg-[#EF4444]", badge: fractionalRequests.rejected.length },
                ]}
                columnContent={{
                  pending: fractionalRequests.pending.map((req: any) => (
                    <div key={req._id} className="mb-3">
                      <FractionalRequestCard
                        columnId="pending"
                        request={req}
                        onViewDetails={fetchProBonoApplicationDetails}
                        onUpdateStatus={handleProBonoAppUpdate}
                        isLoading={actionLoading === req._id}
                      />
                    </div>
                  )),
                  proposal_sent: fractionalRequests.proposal_sent.map((req: any) => (
                    <div key={req._id} className="mb-3">
                      <FractionalRequestCard
                        columnId="proposal_sent"
                        request={req}
                        onViewDetails={fetchProBonoApplicationDetails}
                        onUpdateStatus={handleProBonoAppUpdate}
                        isLoading={actionLoading === req._id}
                      />
                    </div>
                  )),
                  active: fractionalRequests.active.map((req: any) => (
                    <div key={req._id} className="mb-3">
                      <FractionalRequestCard
                        columnId="active"
                        request={req}
                        onViewDetails={fetchProBonoApplicationDetails}
                        onUpdateStatus={handleProBonoAppUpdate}
                        isLoading={actionLoading === req._id}
                      />
                    </div>
                  )),
                  rejected: fractionalRequests.rejected.map((req: any) => (
                    <div key={req._id} className="mb-3">
                      <FractionalRequestCard
                        columnId="rejected"
                        request={req}
                        onViewDetails={fetchProBonoApplicationDetails}
                        onUpdateStatus={handleProBonoAppUpdate}
                        isLoading={actionLoading === req._id}
                      />
                    </div>
                  )),
                }}
              />
            </div>
          )}

          {/* Fractional GC Proposals */}
          {activeSection === "fractional-proposals" && (
            <div>
              <div className="mb-6 flex items-center justify-between">
                <div><p className="text-[#667085] text-sm">Manage fractional GC lawyer proposals</p></div>
                <div className="text-xs text-[#94A3B8]">Total: {fractionalProposals.draft.length + fractionalProposals.sent.length + fractionalProposals.accepted.length + fractionalProposals.rejected.length}</div>
              </div>
              <KanbanBoard
                columns={[
                  { id: "draft", title: "Draft", color: "bg-[#667085]", badge: fractionalProposals.draft.length },
                  { id: "sent", title: "Sent", color: "bg-[#00A6A6]", badge: fractionalProposals.sent.length },
                  { id: "accepted", title: "Accepted", color: "bg-[#5DBB63]", badge: fractionalProposals.accepted.length },
                  { id: "rejected", title: "Rejected", color: "bg-[#EF4444]", badge: fractionalProposals.rejected.length },
                ]}
                columnContent={{
                  draft: fractionalProposals.draft.map((prop: any) => (
                    <div key={prop._id} className="mb-3">
                      <FractionalProposalCard
                        columnId="draft"
                        proposal={prop}
                        onViewDetails={fetchProBonoApplicationDetails}
                        onUpdateStatus={handleProBonoAppUpdate}
                        isLoading={actionLoading === prop._id}
                      />
                    </div>
                  )),
                  sent: fractionalProposals.sent.map((prop: any) => (
                    <div key={prop._id} className="mb-3">
                      <FractionalProposalCard
                        columnId="sent"
                        proposal={prop}
                        onViewDetails={fetchProBonoApplicationDetails}
                        onUpdateStatus={handleProBonoAppUpdate}
                        isLoading={actionLoading === prop._id}
                      />
                    </div>
                  )),
                  accepted: fractionalProposals.accepted.map((prop: any) => (
                    <div key={prop._id} className="mb-3">
                      <FractionalProposalCard
                        columnId="accepted"
                        proposal={prop}
                        onViewDetails={fetchProBonoApplicationDetails}
                        onUpdateStatus={handleProBonoAppUpdate}
                        isLoading={actionLoading === prop._id}
                      />
                    </div>
                  )),
                  rejected: fractionalProposals.rejected.map((prop: any) => (
                    <div key={prop._id} className="mb-3">
                      <FractionalProposalCard
                        columnId="rejected"
                        proposal={prop}
                        onViewDetails={fetchProBonoApplicationDetails}
                        onUpdateStatus={handleProBonoAppUpdate}
                        isLoading={actionLoading === prop._id}
                      />
                    </div>
                  )),
                }}
              />
            </div>
          )}

          {/* Fractional GC Statistics */}
          {activeSection === "fractional-stats" && (
            <div>
              <div className="mb-6"><p className="text-[#667085] text-sm">Fractional GC initiative statistics and analytics</p></div>

              {fractionalStats && (
                <>
                  {/* Summary Cards */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-5 mb-6">
                    <div className="bg-white rounded-xl border border-[#E5EAF0] p-4 md:p-6"><p className="text-xs md:text-sm font-medium text-[#667085] uppercase tracking-wide">Total Requests</p><p className="text-xl md:text-2xl font-bold text-[#1B2A4A] mt-2">{fractionalStats.requests?.total || 0}</p></div>
                    <div className="bg-white rounded-xl border border-[#E5EAF0] p-4 md:p-6"><p className="text-xs md:text-sm font-medium text-[#667085] uppercase tracking-wide">Pending</p><p className="text-xl md:text-2xl font-bold text-[#F59E0B] mt-2">{fractionalStats.requests?.pending || 0}</p></div>
                    <div className="bg-white rounded-xl border border-[#E5EAF0] p-4 md:p-6"><p className="text-xs md:text-sm font-medium text-[#667085] uppercase tracking-wide">Active Engagements</p><p className="text-xl md:text-2xl font-bold text-[#5DBB63] mt-2">{fractionalStats.engagements?.active || 0}</p></div>
                    <div className="bg-white rounded-xl border border-[#E5EAF0] p-4 md:p-6"><p className="text-xs md:text-sm font-medium text-[#667085] uppercase tracking-wide">Revenue</p><p className="text-xl md:text-2xl font-bold text-[#EF4444] mt-2">₦{fractionalStats.revenue?.total || 0}</p></div>
                  </div>
                </>
              )}

              {!fractionalStats && !fractionalLoading && (
                <div className="bg-white rounded-xl border border-[#E5EAF0] p-8"><div className="text-center py-12"><p className="text-[#667085] text-lg font-medium">Fractional GC statistics coming soon...</p></div></div>
              )}
            </div>
          )}

          {/* Platform Guide */}
          {activeSection === "guide" && (
            <div className="space-y-6">
              <div className="rounded-xl border border-[#00A6A6]/20 bg-gradient-to-r from-[#EFFBFA] to-white p-5 md:p-6">
                <p className="text-xs font-bold uppercase tracking-wider text-[#008F8F]">Platform workflow · current</p>
                <h2 className="mt-2 text-lg font-bold text-[#1B2A4A]">How consultations and enquiries work</h2>
                <p className="mt-2 max-w-4xl text-sm leading-6 text-[#475569]">
                  Enquiries and booking requests are free. The client pays only after the lawyer accepts and a consultation is booked:
                  the consultation fee plus a 3.9% client surcharge. A separate 3.9% commission on consultation earnings is tracked for
                  the lawyer and deducted when they request a payout.
                </p>
              </div>

              <div className="grid items-start gap-6 lg:grid-cols-3">
                {/* Client Guide */}
                <div className="bg-white rounded-xl border border-[#E5EAF0] p-6">
                  <div className="flex items-center gap-3 mb-4 pb-3 border-b border-[#E5EAF0]">
                    <span className="text-2xl">👤</span>
                    <h2 className="text-lg font-bold text-[#1B2A4A]">Client Flow</h2>
                  </div>
                  <ol className="space-y-3">
                    {[
                      { step: "1", title: "Create an account", desc: "Register as a client and verify your email. Email verification is required to send an enquiry or booking request." },
                      { step: "2", title: "Find a professional", desc: "Browse verified profiles and review practice areas, profile details, fees, and availability." },
                      { step: "3", title: "Send a free enquiry", desc: "Ask a question or submit a booking request with a preferred service, date, and time. There is no enquiry or unlock charge." },
                      { step: "4", title: "Wait for the lawyer", desc: "The lawyer reviews the request and accepts or declines it. An accepted enquiry is not yet a paid consultation." },
                      { step: "5", title: "Book and pay", desc: "After acceptance, confirm the appointment and pay securely through Paystack. The total is the consultation fee plus a 3.9% client surcharge." },
                      { step: "6", title: "Attend your consultation", desc: "After successful payment, check My Appointments for confirmation and use the meeting link provided for the session." },
                      { step: "7", title: "Track your requests", desc: "Use My Enquiries to see status updates and next steps, and Appointments to manage bookings and payments." },
                    ].map((item) => (
                      <li key={item.step} className="flex gap-3">
                        <span className="w-6 h-6 bg-[#1B2A4A] text-white rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5">{item.step}</span>
                        <div>
                          <p className="text-sm font-semibold text-[#1B2A4A]">{item.title}</p>
                          <p className="text-xs text-[#667085]">{item.desc}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Lawyer Guide */}
                <div className="bg-white rounded-xl border border-[#E5EAF0] p-6">
                  <div className="flex items-center gap-3 mb-4 pb-3 border-b border-[#E5EAF0]">
                    <span className="text-2xl">⚖️</span>
                    <h2 className="text-lg font-bold text-[#1B2A4A]">Lawyer / Professional Flow</h2>
                  </div>
                  <ol className="space-y-3">
                    {[
                      { step: "1", title: "Register and complete your profile", desc: "Create a lawyer/professional account, verify your email, and add your category, credentials, services, fee, availability, and payout bank details." },
                      { step: "2", title: "Submit for verification", desc: "Send your professional verification for review. Only verified profiles appear in the public directory." },
                      { step: "3", title: "Respond to enquiries", desc: "Review new enquiries and booking requests, then accept or decline. Enquiries are free; no lawyer unlock fee is charged." },
                      { step: "4", title: "Prepare accepted consultations", desc: "The client confirms the appointment and pays. Then manage the appointment, generate a meeting link when available or add one manually, and mark the session complete." },
                      { step: "5", title: "Review your wallet", desc: "Track consultation earnings, balances, platform fees owed, and wallet transactions in the dashboard." },
                      { step: "6", title: "Request a payout", desc: "Keep bank details up to date and request a payout from your available balance. A separate 3.9% commission on consultation earnings is deducted at payout." },
                      { step: "7", title: "Use optional services", desc: "Depending on your profile and account, browse client job posts, submit proposals, and manage Fractional GC requests and proposals." },
                    ].map((item) => (
                      <li key={item.step} className="flex gap-3">
                        <span className="w-6 h-6 bg-[#00A6A6] text-white rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5">{item.step}</span>
                        <div>
                          <p className="text-sm font-semibold text-[#1B2A4A]">{item.title}</p>
                          <p className="text-xs text-[#667085]">{item.desc}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Admin Guide */}
                <div className="bg-white rounded-xl border border-[#E5EAF0] p-6">
                  <div className="flex items-center gap-3 mb-4 pb-3 border-b border-[#E5EAF0]">
                    <span className="text-2xl">🛡️</span>
                    <h2 className="text-lg font-bold text-[#1B2A4A]">Admin Flow</h2>
                  </div>
                  <ol className="space-y-3">
                    {[
                      { step: "1", title: "Monitor the dashboard", desc: "Review platform analytics and current activity across users, professionals, consultations, subscriptions, and featured listings." },
                      { step: "2", title: "Review professional verification", desc: "Inspect submitted professional profiles and verification materials, then approve or reject applications." },
                      { step: "3", title: "Manage users and content", desc: "Review user accounts, update account status, manage blog content, and configure available plans and platform settings." },
                      { step: "4", title: "Process payouts", desc: "Review lawyer payout requests and update their processing status from the Payouts section." },
                      { step: "5", title: "Review revenue and analytics", desc: "Use Revenue for platform earnings, fees, and transaction history. The Reports section is currently marked as coming soon." },
                      { step: "6", title: "Manage specialist programs", desc: "Review Pro Bono applications and volunteers, and oversee Fractional GC requests and proposals from their dedicated sections." },
                    ].map((item) => (
                      <li key={item.step} className="flex gap-3">
                        <span className="w-6 h-6 bg-[#5DBB63] text-white rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5">{item.step}</span>
                        <div>
                          <p className="text-sm font-semibold text-[#1B2A4A]">{item.title}</p>
                          <p className="text-xs text-[#667085]">{item.desc}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>

              <div className="rounded-xl border border-[#E5EAF0] bg-white p-5 md:p-6">
                <h2 className="text-lg font-bold text-[#1B2A4A]">Additional platform pathways</h2>
                <div className="mt-4 grid gap-4 md:grid-cols-3">
                  <div className="rounded-lg bg-[#F8FAFC] p-4">
                    <p className="font-semibold text-[#1B2A4A]">Legal jobs</p>
                    <p className="mt-1 text-sm leading-5 text-[#667085]">Clients can post a legal job; lawyers and professionals can submit proposals for the client to review.</p>
                  </div>
                  <div className="rounded-lg bg-[#F8FAFC] p-4">
                    <p className="font-semibold text-[#1B2A4A]">Pro Bono</p>
                    <p className="mt-1 text-sm leading-5 text-[#667085]">Clients can apply for pro bono support, and lawyers can register as volunteers. Admins review applications and volunteer registrations.</p>
                  </div>
                  <div className="rounded-lg bg-[#F8FAFC] p-4">
                    <p className="font-semibold text-[#1B2A4A]">Fractional GC</p>
                    <p className="mt-1 text-sm leading-5 text-[#667085]">Eligible clients can request ongoing legal support; lawyers can respond with proposals for the client to accept or reject.</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {manageLawyer && (<LawyerProfileModal lawyer={manageLawyer} onClose={() => setManageLawyer(null)} onUpdate={async (data) => { console.log("Lawyer profile updated:", data); }} />)}
    </div>
  );
}