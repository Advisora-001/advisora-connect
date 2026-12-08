"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import api from "@/lib/api";
import LawyerSidebar from "@/components/lawyer/Sidebar";
import { toast } from "sonner";

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export default function LawyerDashboard() {
  const { user, profile, loading, refreshUser } = useAuth();
  const router = useRouter();
  const [leads, setLeads] = useState<any[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [activeSection, setActiveSection] = useState<
    "dashboard" | "enquiries" | "appointments" | "profile" | "payout" | "wallet"
  >("dashboard");
  const [profileForm, setProfileForm] = useState<any>({});
  const [meetingLinkInput, setMeetingLinkInput] = useState("");
  const [showMeetingInput, setShowMeetingInput] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [wallet, setWallet] = useState<any>(null);
  const [payoutAmount, setPayoutAmount] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user || user.role !== "lawyer") { router.push("/login"); return; }
    fetchLeads(); fetchAppointments(); fetchWallet();
    if (profile) setProfileForm(profile);
  }, [user, profile, loading]);

  async function fetchLeads() { try { const data = await api.getLeads(); setLeads(data.leads); } catch {} }
  async function fetchAppointments() { try { const data = await api.getLawyerAppointments(); setAppointments(data.appointments || []); } catch {} }
  async function fetchWallet() { try { const data = await api.getWallet("lawyer"); setWallet(data.wallet); } catch (error) {
    console.error('Failed to fetch lawyer wallet:', error);
    toast.error('Failed to load wallet. Please refresh and try again.');
  } }

  const handleRespond = async (leadId: string, status: "accepted" | "declined") => {
    setLeads(leads.map((l) => (l._id === leadId ? { ...l, responding: true } : l)));
    try { await api.respondToLead(leadId, status); await fetchLeads(); }
    catch (error) {
      console.error('Failed to respond:', error);
      toast.error('Failed to respond to lead. Please try again.');
    }
    setLeads(leads.map((l) => (l._id === leadId ? { ...l, responding: false } : l)));
  };

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    const dataToSave = { ...profileForm };
    if (dataToSave.availableFrom && dataToSave.availableTo) dataToSave.availableHours = `${dataToSave.availableFrom} - ${dataToSave.availableTo}`;
    try { await api.updateLawyerProfile(dataToSave); await refreshUser(); toast.success('Profile updated successfully!'); }
    catch (error) {
      console.error('Failed to update profile:', error);
      toast.error('Failed to update profile. Please try again.');
    }
  };

  const handleGenerateMeeting = async (appointmentId: string) => {
    setActionLoading(appointmentId);
    try { const result = await api.generateMeetingLink(appointmentId);
      if (result.meetingLink) toast.success("Google Meet link generated successfully!");
      else toast.warning(result.message || "Auto-generation unavailable. Please add a link manually.");
      await fetchAppointments();
    }
    catch (error) {
      console.error('Failed to generate meeting link:', error);
      toast.error('Failed to generate meeting link. Please try again.');
    }
    finally { setActionLoading(null); }
  };

  const handleSetMeetingLink = async (appointmentId: string) => {
    if (!meetingLinkInput) return; setActionLoading(appointmentId);
    try { await api.setMeetingLink(appointmentId, meetingLinkInput); setMeetingLinkInput(""); setShowMeetingInput(null); await fetchAppointments(); }
    catch (error) {
      console.error('Failed to set meeting link:', error);
      toast.error('Failed to set meeting link. Please try again.');
    }
    finally { setActionLoading(null); }
  };

  const handleCompleteAppointment = async (appointmentId: string) => {
    if (!confirm("Mark this consultation as completed?")) return; setActionLoading(appointmentId);
    try { await api.completeAppointment(appointmentId); await fetchAppointments(); }
    catch (error) {
      console.error('Failed to complete appointment:', error);
      toast.error('Failed to complete appointment. Please try again.');
    }
    finally { setActionLoading(null); }
  };

  const handleRequestPayout = async () => {
    const amount = Number(payoutAmount);
    if (!amount || amount <= 0) { toast.error("Please enter a valid amount"); return; }
    if (!confirm(`Request a payout of ₦${amount.toLocaleString()}?`)) return;
    setActionLoading("payout");
    try { await api.requestPayout(amount, "lawyer"); setPayoutAmount(""); await fetchWallet(); toast.success("Payout request submitted!"); }
    catch (error) {
      console.error('Failed to request payout:', error);
      toast.error('Failed to request payout. Please try again.');
    }
    finally { setActionLoading(null); }
  };

  if (loading) return <div className="text-center py-20"><div className="animate-spin w-8 h-8 border-2 border-[#1B2A4A] border-t-transparent rounded-full mx-auto"></div></div>;

  if (!user) return null;

  const pendingEnquiries = leads.filter((l: any) => l.status === 'pending');
  const acceptedEnquiries = leads.filter((l: any) => l.status === 'accepted');
  const bookedEnquiries = leads.filter((l: any) => l.status === 'booked');

  return (
    <div className="flex min-h-[calc(100vh-64px)]">
      <LawyerSidebar activeSection={activeSection} onSectionChange={setActiveSection} mobileOpen={sidebarOpen} onMobileClose={() => setSidebarOpen(false)} />
      <main className="flex-1 p-4 md:p-6 lg:p-8 overflow-auto bg-[#F5F7FA]">
        {/* Mobile hamburger */}
        <button className="md:hidden mb-4 p-2 text-[#667085] hover:text-[#1B2A4A] rounded-lg hover:bg-[#EEF2F7]" onClick={() => setSidebarOpen(true)}>
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" /></svg>
        </button>

        {/* Dashboard */}
        {activeSection === 'dashboard' && (
          <div>
            <div className="mb-8"><h1 className="text-2xl font-bold text-[#1B2A4A] tracking-tight">Dashboard</h1><p className="text-[#667085] mt-1">Welcome back, {user.firstName} {user.lastName}</p></div>
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="bg-white rounded-xl border border-[#E5EAF0] p-6"><p className="text-sm font-medium text-[#667085] uppercase tracking-wide">Total Leads</p><p className="text-3xl font-bold text-[#1B2A4A] mt-2">{leads.length}</p></div>
              <div className="bg-white rounded-xl border border-[#E5EAF0] p-6"><p className="text-sm font-medium text-[#667085] uppercase tracking-wide">Pending</p><p className="text-3xl font-bold text-[#F59E0B] mt-2">{pendingEnquiries.length}</p></div>
              <div className="bg-white rounded-xl border border-[#E5EAF0] p-6"><p className="text-sm font-medium text-[#667085] uppercase tracking-wide">Accepted</p><p className="text-3xl font-bold text-[#5DBB63] mt-2">{acceptedEnquiries.length}</p></div>
              <div className="bg-white rounded-xl border border-[#E5EAF0] p-6"><p className="text-sm font-medium text-[#667085] uppercase tracking-wide">Booked</p><p className="text-3xl font-bold text-[#2476B8] mt-2">{bookedEnquiries.length}</p></div>
            </div>
          </div>
        )}

        {/* Enquiries */}
        {activeSection === 'enquiries' && (
          <div>
            <div className="mb-8"><h1 className="text-2xl font-bold text-[#1B2A4A] tracking-tight">Client Enquiries</h1><p className="text-[#667085] mt-1">Manage incoming client enquiries and booking requests</p></div>
            <div className="space-y-4">
              {leads.length === 0 ? (
                <div className="bg-white rounded-xl border border-[#E5EAF0] p-12 text-center">
                  <svg className="w-16 h-16 mx-auto text-[#94A3B8] mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 7v.01" /></svg>
                  <h3 className="text-lg font-semibold text-[#1B2A4A] mb-2">No enquiries yet</h3>
                  <p className="text-[#667085] mb-6">Client enquiries will appear here.</p>
                </div>
              ) : (
                leads.map((lead: any) => (
                  <div key={lead._id} className="bg-white rounded-xl border border-[#E5EAF0] p-5 hover:bg-[#F5F7FA] transition-colors">
                    <div className="mb-3">
                      <p className="font-semibold text-[#1B2A4A]">{lead.enquiryMessage?.substring(0, 100)}{lead.enquiryMessage?.length > 100 ? "..." : ""}</p>
                      <p className="text-sm text-[#667085] mt-1">{new Date(lead.createdAt).toLocaleDateString()} • {lead.clientName}</p>
                      {lead.bookingContext && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          <span className="bg-[#EFF6FF] text-[#1E40AF] px-2 py-1 rounded text-xs">{lead.bookingContext.service?.name}</span>
                          <span className="bg-[#ECFDF5] text-[#166534] px-2 py-1 rounded text-xs">{lead.bookingContext.date}</span>
                          <span className="bg-[#FEF3C7] text-[#92400E] px-2 py-1 rounded text-xs">{lead.bookingContext.timeSlot}</span>
                          <span className="bg-[#F3F4F6] text-[#4B5563] px-2 py-1 rounded text-xs capitalize">{lead.bookingContext.consultationType}</span>
                        </div>
                      )}
                    </div>
                    {lead.status === "pending" && (
                      <>
                        <div className="mb-3 rounded-lg border border-[#5DBB63]/20 bg-[#ECFDF5] p-4">
                          <p className="font-semibold text-[#166534]">Contact Details</p>
                          <p className="mt-2 text-sm text-[#1B2A4A]">📧 {lead.clientEmail}</p>
                          {lead.clientPhone && <p className="text-sm text-[#1B2A4A]">📱 {lead.clientPhone}</p>}
                        </div>
                        <div className="flex gap-3">
                          <button
                            onClick={() => handleRespond(lead._id, "accepted")}
                            disabled={lead.responding || actionLoading === lead._id}
                            className="bg-[#5DBB63] text-white px-4 py-2 rounded-lg hover:bg-[#4CA652] font-semibold text-sm disabled:opacity-50 transition-colors"
                          >
                            {actionLoading === lead._id ? "..." : "Accept"}
                          </button>
                          <button
                            onClick={() => handleRespond(lead._id, "declined")}
                            disabled={lead.responding || actionLoading === lead._id}
                            className="bg-[#EF4444] text-white px-4 py-2 rounded-lg hover:bg-[#DC2626] font-semibold text-sm disabled:opacity-50 transition-colors"
                          >
                            {actionLoading === lead._id ? "..." : "Decline"}
                          </button>
                        </div>
                      </>
                    )}
                    {lead.status === "accepted" && (
                      <div className="mt-3 p-4 bg-[#ECFDF5] rounded-lg border border-[#5DBB63]/20">
                        <p className="font-semibold text-[#166534] mb-2">Contact Details:</p>
                        <p className="text-[#1B2A4A] text-sm">📧 {lead.clientEmail}</p>
                        {lead.clientPhone && <p className="text-[#1B2A4A] text-sm">📱 {lead.clientPhone}</p>}
                      </div>
                    )}
                    {lead.status === "declined" && (
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-[#FEF2F2] text-[#991B1B]">Declined</span>
                    )}
                    {lead.status === "booked" && (
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-[#EFF6FF] text-[#1E40AF]">Booked</span>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Appointments */}
        {activeSection === 'appointments' && (
          <div>
            <div className="mb-8"><h1 className="text-2xl font-bold text-[#1B2A4A] tracking-tight">Appointments</h1><p className="text-[#667085] mt-1">Manage your consultations and meeting links</p></div>
            <div className="space-y-4">
              {appointments.length === 0 ? (
                <div className="bg-white rounded-xl border border-[#E5EAF0] p-12 text-center">
                  <svg className="w-16 h-16 mx-auto text-[#94A3B8] mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                  <h3 className="text-lg font-semibold text-[#1B2A4A] mb-2">No appointments yet</h3>
                  <p className="text-[#667085] mb-6">Your scheduled consultations will appear here.</p>
                </div>
              ) : (
                appointments.map((appt: any) => (
                  <div key={appt._id} className="bg-white rounded-xl border border-[#E5EAF0] p-5 hover:bg-[#F5F7FA] transition-colors">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div>
                        <p className="font-semibold text-[#1B2A4A] capitalize">{appt.consultationType} Consultation</p>
                        <p className="text-sm text-[#667085]">Client: {appt.clientId?.firstName} {appt.clientId?.lastName} ({appt.clientId?.email})</p>
                        <p className="text-sm text-[#667085]">Date: {new Date(appt.date).toLocaleDateString()} at {appt.timeSlot}</p>
                        <p className="text-sm text-[#667085]">Duration: {appt.duration} minutes</p>
                        <p className="text-sm text-[#667085]">Consultation: ₦{appt.consultationFee?.toLocaleString()} · Payout commission: ₦{appt.lawyerPayoutFee?.toLocaleString() || 0}</p>
                        <p className="text-sm font-semibold mt-1 text-[#1B2A4A]">Total: ₦{appt.totalAmount?.toLocaleString()}</p>
                        <div className="flex items-center gap-2 mt-2">
                          <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${appt.paymentStatus === 'paid' ? 'bg-[#ECFDF5] text-[#166534]' : 'bg-[#FEF3C7] text-[#92400E]'}`}>{appt.paymentStatus}</span>
                          <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${appt.status === 'confirmed' ? 'bg-[#EFF6FF] text-[#1E40AF]' : appt.status === 'completed' ? 'bg-[#ECFDF5] text-[#166534]' : appt.status === 'cancelled' ? 'bg-[#FEF2F2] text-[#991B1B]' : 'bg-[#F5F7FA] text-[#667085]'}`}>{appt.status}</span>
                          {appt.completionSource && <span className="text-xs text-[#94A3B8]">via {appt.completionSource}</span>}
                        </div>
                      </div>
                      <div className="flex flex-col gap-2 md:flex-row items-end">
                        {appt.paymentStatus === 'paid' && appt.status !== 'cancelled' && appt.status !== 'completed' && appt.meetingLink && (
                          <a href={appt.meetingLink} target="_blank" rel="noopener noreferrer" className="bg-[#5DBB63] text-white px-4 py-2 rounded-lg hover:bg-[#4CA652] font-semibold text-sm text-center transition-colors">Join Consultation</a>
                        )}
                        {appt.paymentStatus === 'paid' && appt.status !== 'cancelled' && appt.status !== 'completed' && !appt.meetingLink && (
                          <button className="bg-[#00A6A6] text-white px-4 py-2 rounded-lg hover:bg-[#008F8F] font-semibold text-sm transition-colors" onClick={() => handleGenerateMeeting(appt._id)} disabled={actionLoading === appt._id}>{actionLoading === appt._id ? 'Generating...' : 'Generate Meet Link'}</button>
                        )}
                        {appt.paymentStatus === 'paid' && appt.status !== 'cancelled' && appt.status !== 'completed' && !appt.meetingLink && showMeetingInput === appt._id && (
                          <div className="flex gap-2">
                            <input type="text" value={meetingLinkInput} onChange={(e) => setMeetingLinkInput(e.target.value)} placeholder="Paste Meet/Zoom link" className="w-64 px-3 py-2 border border-[#E5EAF0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00A6A6]/20" />
                            <button onClick={() => handleSetMeetingLink(appt._id)} disabled={actionLoading === appt._id} className="bg-[#1B2A4A] text-white px-4 py-2 rounded-lg hover:bg-[#16213A] font-semibold text-sm disabled:opacity-50 transition-colors">Save</button>
                          </div>
                        )}
                        {appt.paymentStatus === 'paid' && appt.status !== 'cancelled' && appt.status !== 'completed' && !appt.meetingLink && !showMeetingInput && (
                          <button onClick={() => setShowMeetingInput(appt._id)} className="border-2 border-[#00A6A6] text-[#00A6A6] px-4 py-2 rounded-lg hover:bg-[#00A6A6] hover:text-white font-semibold text-sm transition-colors">Add Link Manually</button>
                        )}
                        {appt.paymentStatus === 'unpaid' && (
                          <a href={`/payment/checkout?appointmentId=${appt._id}&amount=${appt.totalAmount}`} className="bg-[#F59E0B] text-white px-4 py-2 rounded-lg hover:bg-[#D97706] font-semibold text-sm text-center transition-colors">Complete Payment</a>
                        )}
                        {appt.status === 'confirmed' && appt.paymentStatus === 'paid' && (
                          <button onClick={() => handleCompleteAppointment(appt._id)} disabled={actionLoading === appt._id} className="bg-[#2476B8] text-white px-4 py-2 rounded-lg hover:bg-[#1D6299] font-semibold text-sm disabled:opacity-50 transition-colors">{actionLoading === appt._id ? 'Completing...' : 'Mark Complete'}</button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Profile */}
        {activeSection === 'profile' && (
          <div>
            <div className="mb-8"><h1 className="text-2xl font-bold text-[#1B2A4A] tracking-tight">Profile Settings</h1><p className="text-[#667085] mt-1">Update your professional profile</p></div>
            <form onSubmit={handleProfileUpdate} className="bg-white rounded-xl border border-[#E5EAF0] p-6 max-w-3xl space-y-6">
              <div className="grid md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-medium text-[#1B2A4A] mb-1">Bar Number</label>
                  <input type="text" value={profileForm.barNumber || ""} onChange={(e) => setProfileForm({ ...profileForm, barNumber: e.target.value })} className="w-full px-4 py-2 border border-[#E5EAF0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00A6A6]/20 focus:border-[#00A6A6]" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#1B2A4A] mb-1">State of Call</label>
                  <input type="text" value={profileForm.stateOfCall || ""} onChange={(e) => setProfileForm({ ...profileForm, stateOfCall: e.target.value })} className="w-full px-4 py-2 border border-[#E5EAF0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00A6A6]/20 focus:border-[#00A6A6]" />
                </div>
              </div>
              <div className="grid md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-medium text-[#1B2A4A] mb-1">Year of Call</label>
                  <input type="number" value={profileForm.yearOfCall || ""} onChange={(e) => setProfileForm({ ...profileForm, yearOfCall: parseInt(e.target.value) || 0 })} className="w-full px-4 py-2 border border-[#E5EAF0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00A6A6]/20 focus:border-[#00A6A6]" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#1B2A4A] mb-1">Consultation Fee (₦)</label>
                  <input type="number" value={profileForm.consultationFee || ""} onChange={(e) => setProfileForm({ ...profileForm, consultationFee: parseInt(e.target.value) || 0 })} className="w-full px-4 py-2 border border-[#E5EAF0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00A6A6]/20 focus:border-[#00A6A6]" step="1000" />
                </div>
              </div>
              <div className="grid md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-medium text-[#1B2A4A] mb-1">Practice Areas (comma separated)</label>
                  <input type="text" value={(profileForm.practiceAreas || []).join(', ')} onChange={(e) => setProfileForm({ ...profileForm, practiceAreas: e.target.value.split(',').map((s: string) => s.trim()).filter(Boolean) })} className="w-full px-4 py-2 border border-[#E5EAF0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00A6A6]/20 focus:border-[#00A6A6]" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#1B2A4A] mb-1">Specializations (comma separated)</label>
                  <input type="text" value={(profileForm.specializations || []).join(', ')} onChange={(e) => setProfileForm({ ...profileForm, specializations: e.target.value.split(',').map((s: string) => s.trim()).filter(Boolean) })} className="w-full px-4 py-2 border border-[#E5EAF0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00A6A6]/20 focus:border-[#00A6A6]" />
                </div>
              </div>
              <div className="grid md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-medium text-[#1B2A4A] mb-1">City</label>
                  <input type="text" value={profileForm.city || ""} onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })} className="w-full px-4 py-2 border border-[#E5EAF0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00A6A6]/20 focus:border-[#00A6A6]" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#1B2A4A] mb-1">State</label>
                  <input type="text" value={profileForm.state || ""} onChange={(e) => setProfileForm({ ...profileForm, state: e.target.value })} className="w-full px-4 py-2 border border-[#E5EAF0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00A6A6]/20 focus:border-[#00A6A6]" />
                </div>
              </div>
              <div className="grid md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-medium text-[#1B2A4A] mb-1">Languages (comma separated)</label>
                  <input type="text" value={(profileForm.languages || []).join(', ')} onChange={(e) => setProfileForm({ ...profileForm, languages: e.target.value.split(',').map((s: string) => s.trim()).filter(Boolean) })} className="w-full px-4 py-2 border border-[#E5EAF0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00A6A6]/20 focus:border-[#00A6A6]" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#1B2A4A] mb-1">Years of Experience</label>
                  <input type="number" value={profileForm.yearsOfExperience || ""} onChange={(e) => setProfileForm({ ...profileForm, yearsOfExperience: parseInt(e.target.value) || 0 })} className="w-full px-4 py-2 border border-[#E5EAF0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00A6A6]/20 focus:border-[#00A6A6]" min="0" max="50" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#1B2A4A] mb-1">Bio</label>
                <textarea value={profileForm.bio || ""} onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })} rows={4} className="w-full px-4 py-2 border border-[#E5EAF0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00A6A6]/20 focus:border-[#00A6A6]" placeholder="Tell clients about your experience and expertise..." />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#1B2A4A] mb-1">Office Address</label>
                <input type="text" value={profileForm.officeAddress || ""} onChange={(e) => setProfileForm({ ...profileForm, officeAddress: e.target.value })} className="w-full px-4 py-2 border border-[#E5EAF0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00A6A6]/20 focus:border-[#00A6A6]" />
              </div>
              <div className="grid md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-medium text-[#1B2A4A] mb-1">Available From</label>
                  <select value={profileForm.availableFrom || "9:00 AM"} onChange={(e) => setProfileForm({ ...profileForm, availableFrom: e.target.value })} className="w-full px-4 py-2 border border-[#E5EAF0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00A6A6]/20 focus:border-[#00A6A6]">
                    <option value="8:00 AM">8:00 AM</option>
                    <option value="9:00 AM">9:00 AM</option>
                    <option value="10:00 AM">10:00 AM</option>
                    <option value="11:00 AM">11:00 AM</option>
                    <option value="12:00 PM">12:00 PM</option>
                    <option value="1:00 PM">1:00 PM</option>
                    <option value="2:00 PM">2:00 PM</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#1B2A4A] mb-1">Available To</label>
                  <select value={profileForm.availableTo || "5:00 PM"} onChange={(e) => setProfileForm({ ...profileForm, availableTo: e.target.value })} className="w-full px-4 py-2 border border-[#E5EAF0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00A6A6]/20 focus:border-[#00A6A6]">
                    <option value="12:00 PM">12:00 PM</option>
                    <option value="1:00 PM">1:00 PM</option>
                    <option value="2:00 PM">2:00 PM</option>
                    <option value="3:00 PM">3:00 PM</option>
                    <option value="4:00 PM">4:00 PM</option>
                    <option value="5:00 PM">5:00 PM</option>
                    <option value="6:00 PM">6:00 PM</option>
                    <option value="7:00 PM">7:00 PM</option>
                  </select>
                </div>
              </div>
              <div>
                <p className="block text-sm font-medium text-[#1B2A4A] mb-2">Available Days</p>
                <div className="flex flex-wrap gap-2">
                  {WEEKDAYS.map((day) => {
                    const selectedDays: string[] = profileForm.availableDays || [];
                    const selected = selectedDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setProfileForm({
                          ...profileForm,
                          availableDays: selected
                            ? selectedDays.filter((selectedDay) => selectedDay !== day)
                            : [...selectedDays, day],
                        })}
                        className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${selected ? "bg-[#1B2A4A] text-white" : "bg-[#EEF2F7] text-[#667085] hover:bg-[#E5EAF0]"}`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-[#667085] mt-2">Select the weekdays clients can book. Save changes to apply.</p>
              </div>
              <div className="flex items-center gap-3">
                <input type="checkbox" id="isAvailable" checked={profileForm.isAvailable ?? true} onChange={(e) => setProfileForm({ ...profileForm, isAvailable: e.target.checked })} className="w-5 h-5 text-[#00A6A6] border-[#E5EAF0] rounded focus:ring-2 focus:ring-[#00A6A6]/20" />
                <label htmlFor="isAvailable" className="text-sm font-medium text-[#1B2A4A] cursor-pointer">I am available for new consultations</label>
              </div>
              <button type="submit" disabled={actionLoading === "profile"} className="w-full bg-[#1B2A4A] text-white py-3 rounded-lg hover:bg-[#16213A] font-semibold transition-colors disabled:opacity-50">{actionLoading === "profile" ? "Saving..." : "Save Changes"}</button>
            </form>
          </div>
        )}

        {/* Payout */}
        {activeSection === 'payout' && (
          <div>
            <div className="mb-8"><h1 className="text-2xl font-bold text-[#1B2A4A] tracking-tight">Payout Settings</h1><p className="text-[#667085] mt-1">Add your bank account details to receive payouts for consultations</p></div>
            <form onSubmit={handleProfileUpdate} className="bg-white rounded-xl border border-[#E5EAF0] p-6 max-w-xl space-y-5">
              <div>
                <label className="block text-sm font-medium text-[#1B2A4A] mb-1">Account Name</label>
                <input type="text" value={profileForm.accountName || ""} onChange={(e) => setProfileForm({ ...profileForm, accountName: e.target.value })} className="w-full px-4 py-2 border border-[#E5EAF0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00A6A6]/20 focus:border-[#00A6A6]" placeholder="e.g., John Doe" />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#1B2A4A] mb-1">Account Number</label>
                <input type="text" value={profileForm.accountNumber || ""} onChange={(e) => setProfileForm({ ...profileForm, accountNumber: e.target.value })} className="w-full px-4 py-2 border border-[#E5EAF0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00A6A6]/20 focus:border-[#00A6A6]" placeholder="e.g., 0123456789" maxLength={10} />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#1B2A4A] mb-1">Bank Name</label>
                <input type="text" value={profileForm.bankName || ""} onChange={(e) => setProfileForm({ ...profileForm, bankName: e.target.value })} className="w-full px-4 py-2 border border-[#E5EAF0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00A6A6]/20 focus:border-[#00A6A6]" placeholder="e.g., GTBank, Access Bank, First Bank" />
              </div>
              <button type="submit" disabled={actionLoading === "payout"} className="w-full bg-[#1B2A4A] text-white py-3 rounded-lg hover:bg-[#16213A] font-semibold transition-colors disabled:opacity-50">{actionLoading === "payout" ? "Saving..." : "Save Payout Details"}</button>
            </form>
          </div>
        )}

        {/* Wallet */}
        {activeSection === 'wallet' && (
          <div>
            <div className="mb-8"><h1 className="text-2xl font-bold text-[#1B2A4A] tracking-tight">Wallet</h1><p className="text-[#667085] mt-1">Track your earnings and request payouts</p></div>
            <div className="grid md:grid-cols-3 gap-5 mb-6">
              <div className="bg-white rounded-xl border border-[#E5EAF0] p-6"><p className="text-sm font-medium text-[#667085] uppercase tracking-wide">Balance</p><p className="text-3xl font-bold text-[#1B2A4A] mt-2">₦{wallet?.balance?.toLocaleString() || 0}</p></div>
              <div className="bg-white rounded-xl border border-[#E5EAF0] p-6"><p className="text-sm font-medium text-[#667085] uppercase tracking-wide">Total Earned</p><p className="text-3xl font-bold text-[#5DBB63] mt-2">₦{wallet?.totalEarned?.toLocaleString() || 0}</p></div>
              <div className="bg-white rounded-xl border border-[#E5EAF0] p-6"><p className="text-sm font-medium text-[#667085] uppercase tracking-wide">Pending</p><p className="text-3xl font-bold text-[#F59E0B] mt-2">₦{wallet?.pendingBalance?.toLocaleString() || 0}</p></div>
            </div>
            <div className="bg-white rounded-xl border border-[#E5EAF0] p-6 max-w-lg mb-6">
              <h3 className="font-semibold text-[#1B2A4A] mb-4">Request Payout</h3>
              <p className="text-sm text-[#667085] mb-4">Payouts are processed manually by admin. Ensure your bank details are saved in Payout Settings.</p>
              <div className="flex gap-3">
                <input type="number" value={payoutAmount} onChange={(e) => setPayoutAmount(e.target.value)} placeholder="Amount (₦)" className="w-full px-4 py-2 border border-[#E5EAF0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00A6A6]/20 focus:border-[#00A6A6]" />
                <button onClick={handleRequestPayout} disabled={actionLoading === "payout"} className="bg-[#1B2A4A] text-white px-6 py-2 rounded-lg hover:bg-[#16213A] font-semibold text-sm disabled:opacity-50 transition-colors">{actionLoading === "payout" ? "..." : "Request Payout"}</button>
              </div>
            </div>
            <div className="bg-white rounded-xl border border-[#E5EAF0]">
              <h3 className="p-4 border-b border-[#E5EAF0] font-semibold text-[#1B2A4A]">Transaction History</h3>
              {wallet && wallet.transactions && wallet.transactions.length > 0 ? (
                <div className="divide-y divide-[#E5EAF0]">
                  {[...wallet.transactions].reverse().map((tx: any, i: number) => (
                    <div key={i} className="p-4 flex justify-between items-center">
                      <div>
                        <p className="text-sm font-medium text-[#1B2A4A]">{tx.description}</p>
                        <p className="text-xs text-[#94A3B8]">{new Date(tx.createdAt).toLocaleDateString()} • {tx.type}</p>
                      </div>
                      <p className={`text-sm font-semibold ${tx.type === 'credit' ? 'text-[#5DBB63]' : 'text-[#EF4444]'}`}>{tx.type === 'credit' ? '+' : '-'}₦{tx.amount?.toLocaleString()}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-12 text-center text-[#667085]">No transactions yet.</div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}