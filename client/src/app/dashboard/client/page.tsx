'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import api from '@/lib/api';
import ClientSidebar from '@/components/client/Sidebar';
import { toast } from 'sonner';
import { useMyJobPosts } from '@/hooks/useJobPosts';
import { JobCard } from '@/components/JobCard';

export default function ClientDashboard() {
  const { user, loading, refreshUser } = useAuth();
  const router = useRouter();
  const [enquiries, setEnquiries] = useState<any[]>([]);
  const [activeSection, setActiveSection] = useState<
    'dashboard' | 'jobs' | 'enquiries' | 'appointments' | 'profile'
  >('dashboard');
  const [expandedEnquiry, setExpandedEnquiry] = useState<string | null>(null);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [bookingLoading, setBookingLoading] = useState<string | null>(null);
  const [profileForm, setProfileForm] = useState({ firstName: '', lastName: '', phone: '' });
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const { data: myJobsData, isLoading: jobsLoading, refetch: refetchJobs } = useMyJobPosts();

  useEffect(() => {
    if (loading) return;
    if (!user || user.role !== 'client') { router.push('/login'); return; }
    fetchEnquiries();
    fetchAppointments();
    if (user) setProfileForm({ firstName: user.firstName || '', lastName: user.lastName || '', phone: user.phone || '' });
  }, [user, loading]);

  async function fetchEnquiries() { try { const data = await api.getMyEnquiries(); setEnquiries(data.leads); } catch {} }
  async function fetchAppointments() { try { const data = await api.getMyAppointments(); setAppointments(data.appointments || []); } catch {} }

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    try { await api.updateUserProfile(profileForm); await refreshUser(); toast.success('Profile updated successfully!'); }
    catch (err: any) { toast.error('Failed to update profile. Please try again.'); }
  };

  const handleCancelAppointment = async (id: string) => {
    if (!confirm('Are you sure you want to cancel this appointment?')) return;
    try { await api.cancelAppointment(id); fetchAppointments(); fetchEnquiries(); } catch (err: any) { toast.error('Failed to cancel appointment. Please try again.'); }
  };

  const handleRetryPayment = (appointment: any) => {
    router.push('/payment/checkout?appointmentId=' + appointment._id + '&amount=' + (appointment.totalAmount || appointment.consultationFee));
  };

  const handleBookFromAcceptedLead = async (lead: any) => {
    const ctx = lead.bookingContext;
    if (!ctx) { toast.error('This enquiry has no booking details. Please use the booking wizard instead.'); router.push(`/book/${lead.lawyerId?._id}`); return; }
    setBookingLoading(lead._id);
    try {
      const response = await api.bookConsultation(lead._id, { date: ctx.date, timeSlot: ctx.timeSlot, duration: ctx.duration || 30, consultationType: ctx.consultationType || 'video' });
      router.push(`/payment/checkout?appointmentId=${response.appointment._id}&amount=${response.paymentBreakdown.total}`);
    } catch (err: any) { toast.error('Booking failed. Please try again.'); setBookingLoading(null); }
  };

  if (loading) return <div className="text-center py-20"><div className="animate-spin w-8 h-8 border-2 border-[#1B2A4A] border-t-transparent rounded-full mx-auto"></div></div>;

  if (!user) return null;

  const pendingEnquiries = enquiries.filter((e: any) => e.status === 'pending');
  const acceptedEnquiries = enquiries.filter((e: any) => e.status === 'accepted');
  const bookedEnquiries = enquiries.filter((e: any) => e.status === 'booked');

  return (
    <div className="flex min-h-[calc(100vh-64px)]">
      <ClientSidebar activeSection={activeSection} onSectionChange={setActiveSection} mobileOpen={sidebarOpen} onMobileClose={() => setSidebarOpen(false)} />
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
              <div className="bg-white rounded-xl border border-[#E5EAF0] p-6"><p className="text-sm font-medium text-[#667085] uppercase tracking-wide">Total Enquiries</p><p className="text-3xl font-bold text-[#1B2A4A] mt-2">{enquiries.length}</p></div>
              <div className="bg-white rounded-xl border border-[#E5EAF0] p-6"><p className="text-sm font-medium text-[#667085] uppercase tracking-wide">Pending</p><p className="text-3xl font-bold text-[#F59E0B] mt-2">{pendingEnquiries.length}</p></div>
              <div className="bg-white rounded-xl border border-[#E5EAF0] p-6"><p className="text-sm font-medium text-[#667085] uppercase tracking-wide">Accepted</p><p className="text-3xl font-bold text-[#5DBB63] mt-2">{acceptedEnquiries.length}</p></div>
              <div className="bg-white rounded-xl border border-[#E5EAF0] p-6"><p className="text-sm font-medium text-[#667085] uppercase tracking-wide">Booked</p><p className="text-3xl font-bold text-[#2476B8] mt-2">{bookedEnquiries.length}</p></div>
            </div>
          </div>
        )}

        {/* Enquiries */}
        {activeSection === 'enquiries' && (
          <div>
            <div className="mb-8"><h1 className="text-2xl font-bold text-[#1B2A4A] tracking-tight">My Enquiries</h1><p className="text-[#667085] mt-1">Track your legal enquiries and booking requests</p></div>
            {enquiries.length === 0 ? (
              <div className="bg-white rounded-xl border border-[#E5EAF0] p-12 text-center">
                <svg className="w-16 h-16 mx-auto text-[#94A3B8] mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 7v.01" /></svg>
                <h3 className="text-lg font-semibold text-[#1B2A4A] mb-2">No enquiries yet</h3>
                <p className="text-[#667085] mb-6">Start by finding a lawyer for your legal needs.</p>
                <Link href="/professionals" className="inline-flex items-center gap-2 bg-[#1B2A4A] text-white px-6 py-3 rounded-lg hover:bg-[#16213A] font-semibold transition-colors">Browse Lawyers <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3" /></svg></Link>
              </div>
            ) : (
              <div className="space-y-4">
                {enquiries.map((enquiry: any) => (
                  <div key={enquiry._id} className="bg-white rounded-xl border border-[#E5EAF0] p-5 hover:bg-[#F5F7FA] transition-colors">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-semibold text-[#1B2A4A]">{enquiry.bookingContext?.service?.name || 'Legal Enquiry'}</p>
                        <p className="text-sm text-[#667085] mt-1">{new Date(enquiry.createdAt).toLocaleDateString()} • Lawyer: {enquiry.lawyerId?.userId?.firstName} {enquiry.lawyerId?.userId?.lastName}</p>
                        {enquiry.bookingContext && (
                          <div className="mt-2 flex flex-wrap gap-2">
                            <span className="bg-[#EFF6FF] text-[#1E40AF] px-2 py-1 rounded text-xs">{enquiry.bookingContext.service?.name}</span>
                            <span className="bg-[#ECFDF5] text-[#166534] px-2 py-1 rounded text-xs">{enquiry.bookingContext.date}</span>
                            <span className="bg-[#FEF3C7] text-[#92400E] px-2 py-1 rounded text-xs">{enquiry.bookingContext.timeSlot}</span>
                            <span className="bg-[#F3F4F6] text-[#4B5563] px-2 py-1 rounded text-xs capitalize">{enquiry.bookingContext.consultationType}</span>
                          </div>
                        )}
                      </div>
                      <div className="flex gap-2">
                        {enquiry.status === 'pending' && (
                          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-[#FEF3C7] text-[#92400E]">Pending</span>
                        )}
                        {enquiry.status === 'accepted' && (
                          <>
                            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-[#ECFDF5] text-[#166534]">Accepted</span>
                            <a href={`mailto:${enquiry.lawyerId?.userId?.email}`} className="bg-[#1B2A4A] text-white px-4 py-2 rounded-lg hover:bg-[#16213A] font-semibold text-sm transition-colors">Contact Lawyer</a>
                          </>
                        )}
                        {enquiry.status === 'booked' && (
                          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-[#EFF6FF] text-[#1E40AF]">Booked</span>
                        )}
                        {enquiry.status === 'declined' && (
                          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-[#FEF2F2] text-[#991B1B]">Declined</span>
                        )}
                      </div>
                    </div>
                    {enquiry.status === 'accepted' && (
                      <button onClick={() => handleBookFromAcceptedLead(enquiry)} disabled={bookingLoading === enquiry._id} className="mt-4 w-full bg-[#00A6A6] text-white py-2.5 rounded-lg hover:bg-[#008F8F] font-semibold text-sm transition-colors disabled:opacity-50">
                        {bookingLoading === enquiry._id ? 'Booking...' : 'Book Consultation'}
                      </button>
                    )}
                    {enquiry.status === 'booked' && enquiry.paymentStatus === 'paid' && enquiry.bookingContext?.consultationType && (
                      <div className="mt-4 p-4 bg-[#ECFDF5] rounded-lg border border-[#5DBB63]/20">
                        <p className="font-semibold text-[#166534] mb-2">Booking Confirmed</p>
                        <p className="text-sm text-[#1B2A4A]">Your consultation has been booked. A meeting link will be provided by the lawyer.</p>
                      </div>
                    )}
                    {enquiry.status === 'booked' && enquiry.paymentStatus === 'unpaid' && (
                      <a href={`/payment/checkout?appointmentId=${enquiry.bookingContext?.appointmentId || ''}&amount=${enquiry.bookingContext?.totalAmount || enquiry.bookingContext?.consultationFee || ''}`} className="mt-4 inline-block bg-[#F59E0B] text-white px-4 py-2.5 rounded-lg hover:bg-[#D97706] font-semibold text-sm transition-colors">Complete Payment</a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Appointments */}
        {activeSection === 'appointments' && (
          <div>
            <div className="mb-8"><h1 className="text-2xl font-bold text-[#1B2A4A] tracking-tight">My Appointments</h1><p className="text-[#667085] mt-1">Manage your scheduled consultations</p></div>
            {appointments.length === 0 ? (
              <div className="bg-white rounded-xl border border-[#E5EAF0] p-12 text-center">
                <svg className="w-16 h-16 mx-auto text-[#94A3B8] mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                <h3 className="text-lg font-semibold text-[#1B2A4A] mb-2">No appointments yet</h3>
                <p className="text-[#667085] mb-6">Your booked consultations will appear here.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {appointments.map((appt: any) => (
                  <div key={appt._id} className="bg-white rounded-xl border border-[#E5EAF0] p-5 hover:bg-[#F5F7FA] transition-colors">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div>
                        <p className="font-semibold text-[#1B2A4A] capitalize">{appt.consultationType} Consultation</p>
                        <p className="text-sm text-[#667085]">Lawyer: {appt.lawyerId?.userId?.firstName} {appt.lawyerId?.userId?.lastName} ({appt.lawyerId?.userId?.email})</p>
                        <p className="text-sm text-[#667085]">Date: {new Date(appt.date).toLocaleDateString()} at {appt.timeSlot}</p>
                        <p className="text-sm text-[#667085]">Duration: {appt.duration} minutes</p>
                        <p className="text-sm text-[#667085]">Consultation fee: ₦{appt.consultationFee?.toLocaleString()}</p>
                        <p className="text-sm text-[#667085]">Client surcharge (3.9%): ₦{appt.clientSurcharge?.toLocaleString() || 0}</p>
                        <p className="text-sm font-semibold mt-1 text-[#1B2A4A]">Total to Pay: ₦{(appt.totalAmount || appt.consultationFee)?.toLocaleString()}</p>
                        <div className="flex items-center gap-2 mt-2">
                          <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${appt.paymentStatus === 'paid' ? 'bg-[#ECFDF5] text-[#166534]' : 'bg-[#FEF3C7] text-[#92400E]'}`}>{appt.paymentStatus}</span>
                          <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${appt.status === 'confirmed' ? 'bg-[#EFF6FF] text-[#1E40AF]' : appt.status === 'completed' ? 'bg-[#ECFDF5] text-[#166534]' : appt.status === 'cancelled' ? 'bg-[#FEF2F2] text-[#991B1B]' : 'bg-[#F5F7FA] text-[#667085]'}`}>{appt.status}</span>
                        </div>
                      </div>
                      <div className="flex flex-col gap-2 md:flex-row items-end">
                        {appt.paymentStatus === 'paid' && appt.status !== 'cancelled' && appt.status !== 'completed' && appt.meetingLink && (
                          <a href={appt.meetingLink} target="_blank" rel="noopener noreferrer" className="bg-[#5DBB63] text-white px-4 py-2 rounded-lg hover:bg-[#4CA652] font-semibold text-sm text-center transition-colors">Join Consultation</a>
                        )}
                        {appt.paymentStatus === 'paid' && appt.status !== 'cancelled' && appt.status !== 'completed' && !appt.meetingLink && (
                          <button className="bg-[#00A6A6] text-white px-4 py-2 rounded-lg hover:bg-[#008F8F] font-semibold text-sm transition-colors" onClick={() => router.push(`/appointment/${appt._id}`)}>View Details</button>
                        )}
                        {appt.paymentStatus === 'unpaid' && (
                          <a href={`/payment/checkout?appointmentId=${appt._id}&amount=${appt.totalAmount || appt.consultationFee}`} className="bg-[#F59E0B] text-white px-4 py-2 rounded-lg hover:bg-[#D97706] font-semibold text-sm text-center transition-colors">Complete Payment</a>
                        )}
                        {appt.status === 'confirmed' && appt.paymentStatus === 'paid' && !appt.meetingLink && (
                          <button className="border-2 border-[#00A6A6] text-[#00A6A6] px-4 py-2 rounded-lg hover:bg-[#00A6A6] hover:text-white font-semibold text-sm transition-colors">Waiting for Meet Link</button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* My Jobs */}
        {activeSection === 'jobs' && (
          <div>
            <div className="mb-8 flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-bold text-[#1B2A4A] tracking-tight">My Legal Jobs</h1>
                <p className="text-[#667085] mt-1">Manage your posted legal jobs and review proposals</p>
              </div>
              <Link href="/jobs/new" className="bg-[#1B2A4A] text-white px-5 py-2.5 rounded-lg hover:bg-[#16213A] font-semibold text-sm transition-colors">
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                </svg>
                Post New Job
              </Link>
            </div>
            {jobsLoading ? (
              <div className="space-y-4">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="bg-white rounded-xl border border-[#E5EAF0] p-5 animate-pulse space-y-3">
                    <div className="h-5 bg-[#E5EAF0] rounded w-1/3"></div>
                    <div className="h-4 bg-[#E5EAF0] rounded w-full"></div>
                    <div className="h-4 bg-[#E5EAF0] rounded w-2/3"></div>
                  </div>
                ))}
              </div>
            ) : (
              <>
                {myJobsData && myJobsData.length > 0 ? (
                  <div className="space-y-4">
                    {myJobsData.map((job: any) => (
                      <JobCard
                        key={job._id}
                        job={job}
                        onViewProposals={(jobId: string) => router.push(`/dashboard/client/jobs/${jobId}`)}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="bg-white rounded-xl border border-[#E5EAF0] p-12 text-center">
                    <svg className="w-16 h-16 mx-auto text-[#94A3B8] mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                    </svg>
                    <h3 className="text-lg font-semibold text-[#1B2A4A] mb-2">No jobs posted yet</h3>
                    <p className="text-[#667085] mb-6">Post your first legal job to start receiving proposals from verified lawyers.</p>
                    <Link href="/jobs/new" className="inline-flex items-center gap-2 bg-[#1B2A4A] text-white px-6 py-3 rounded-lg hover:bg-[#16213A] font-semibold transition-colors">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                      </svg>
                      Post Your First Legal Job
                    </Link>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Enquiries */}
        {activeSection === 'enquiries' && (
          <div>
            <div className="mb-8"><h1 className="text-2xl font-bold text-[#1B2A4A] tracking-tight">Profile Settings</h1><p className="text-[#667085] mt-1">Update your personal information</p></div>
            <form onSubmit={handleProfileUpdate} className="bg-white rounded-xl border border-[#E5EAF0] p-6 max-w-xl space-y-5">
              <div className="grid md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-medium text-[#1B2A4A] mb-1">First Name</label>
                  <input type="text" value={profileForm.firstName} onChange={(e) => setProfileForm({ ...profileForm, firstName: e.target.value })} className="w-full px-4 py-2 border border-[#E5EAF0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00A6A6]/20 focus:border-[#00A6A6]" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#1B2A4A] mb-1">Last Name</label>
                  <input type="text" value={profileForm.lastName} onChange={(e) => setProfileForm({ ...profileForm, lastName: e.target.value })} className="w-full px-4 py-2 border border-[#E5EAF0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00A6A6]/20 focus:border-[#00A6A6]" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#1B2A4A] mb-1">Phone Number</label>
                <input type="tel" value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} className="w-full px-4 py-2 border border-[#E5EAF0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00A6A6]/20 focus:border-[#00A6A6]" placeholder="e.g., +234 801 234 5678" />
              </div>
              <button type="submit" className="w-full bg-[#1B2A4A] text-white py-3 rounded-lg hover:bg-[#16213A] font-semibold transition-colors">Save Changes</button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}