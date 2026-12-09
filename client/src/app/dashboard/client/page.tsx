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
import { Badge } from '@/components/ui/Badge';

const CLIENT_ENQUIRY_FILTERS = [
  { value: 'all', label: 'All enquiries' },
  { value: 'pending', label: 'Pending' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'booked', label: 'Booked' },
  { value: 'declined', label: 'Declined' },
] as const;

const CLIENT_ENQUIRY_STATUS_STYLES = {
  pending: { label: 'Awaiting response', variant: 'warning' as const },
  accepted: { label: 'Accepted', variant: 'success' as const },
  booked: { label: 'Booked', variant: 'info' as const },
  declined: { label: 'Declined', variant: 'danger' as const },
};

export default function ClientDashboard() {
  const { user, loading, refreshUser } = useAuth();
  const router = useRouter();
  const [enquiries, setEnquiries] = useState<any[]>([]);
  const [enquiriesLoading, setEnquiriesLoading] = useState(true);
  const [enquiriesError, setEnquiriesError] = useState(false);
  const [enquiryFilter, setEnquiryFilter] = useState<(typeof CLIENT_ENQUIRY_FILTERS)[number]['value']>('all');
  const [enquirySearch, setEnquirySearch] = useState('');
  const [activeSection, setActiveSection] = useState<
    'dashboard' | 'jobs' | 'enquiries' | 'appointments' | 'profile'
  >('dashboard');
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

  async function fetchEnquiries() {
    setEnquiriesLoading(true);
    setEnquiriesError(false);
    try {
      const data = await api.getMyEnquiries();
      setEnquiries(data.leads || []);
    } catch {
      setEnquiriesError(true);
    } finally {
      setEnquiriesLoading(false);
    }
  }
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
  const declinedEnquiries = enquiries.filter((e: any) => e.status === 'declined');
  const enquiryCounts = {
    all: enquiries.length,
    pending: pendingEnquiries.length,
    accepted: acceptedEnquiries.length,
    booked: bookedEnquiries.length,
    declined: declinedEnquiries.length,
  };
  const normalizedEnquirySearch = enquirySearch.trim().toLowerCase();
  const visibleEnquiries = enquiries
    .filter((enquiry: any) => enquiryFilter === 'all' || enquiry.status === enquiryFilter)
    .filter((enquiry: any) => {
      if (!normalizedEnquirySearch) return true;
      const lawyerName = `${enquiry.lawyerId?.userId?.firstName || ''} ${enquiry.lawyerId?.userId?.lastName || ''}`;
      return `${lawyerName} ${enquiry.enquiryMessage || ''} ${enquiry.bookingContext?.service?.name || ''}`
        .toLowerCase()
        .includes(normalizedEnquirySearch);
    })
    .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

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
          <div className="space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-[#1B2A4A]">My Enquiries</h1>
                <p className="mt-1 text-[#667085]">Track messages and booking requests sent to lawyers.</p>
              </div>
              <button
                type="button"
                onClick={fetchEnquiries}
                disabled={enquiriesLoading}
                className="inline-flex items-center justify-center rounded-lg border border-[#D0D5DD] bg-white px-4 py-2.5 text-sm font-semibold text-[#344054] transition hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <svg className={`mr-2 h-4 w-4 ${enquiriesLoading ? 'animate-spin' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M20 7v5h-5M4 17v-5h5m10.2-2A7.5 7.5 0 006.4 6.4L4 9m16 6-2.4 2.6A7.5 7.5 0 014.8 14" />
                </svg>
                {enquiriesLoading ? 'Refreshing…' : 'Refresh'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                { label: 'Total enquiries', count: enquiryCounts.all, color: 'text-[#1B2A4A]', icon: '✉' },
                { label: 'Pending', count: enquiryCounts.pending, color: 'text-[#B45309]', icon: '◷' },
                { label: 'Accepted', count: enquiryCounts.accepted, color: 'text-[#15803D]', icon: '✓' },
                { label: 'Booked', count: enquiryCounts.booked, color: 'text-[#1D4ED8]', icon: '▣' },
              ].map((item) => (
                <div key={item.label} className="rounded-xl border border-[#E5EAF0] bg-white p-4 shadow-sm sm:p-5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-[#667085]">{item.label}</p>
                      <p className={`mt-2 text-2xl font-bold ${item.color}`}>{item.count}</p>
                    </div>
                    <span className={`flex h-10 w-10 items-center justify-center rounded-xl bg-[#F5F7FA] text-lg ${item.color}`} aria-hidden="true">
                      {item.icon}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="overflow-hidden rounded-xl border border-[#E5EAF0] bg-white shadow-sm">
              <div className="border-b border-[#E5EAF0] p-4 sm:p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="relative w-full lg:max-w-sm">
                    <label className="sr-only" htmlFor="client-enquiry-search">Search enquiries</label>
                    <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#98A2B3]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
                      <circle cx="11" cy="11" r="7" />
                      <path strokeLinecap="round" d="m16 16 4 4" />
                    </svg>
                    <input
                      id="client-enquiry-search"
                      type="search"
                      value={enquirySearch}
                      onChange={(event) => setEnquirySearch(event.target.value)}
                      placeholder="Search lawyer, service or message"
                      className="w-full rounded-lg border border-[#E5EAF0] bg-white py-2.5 pl-10 pr-3 text-sm text-[#1B2A4A] outline-none transition focus:border-[#00A6A6] focus:ring-2 focus:ring-[#00A6A6]/15"
                    />
                  </div>
                  <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter enquiries by status">
                    {CLIENT_ENQUIRY_FILTERS.map((filter) => (
                      <button
                        key={filter.value}
                        type="button"
                        aria-pressed={enquiryFilter === filter.value}
                        onClick={() => setEnquiryFilter(filter.value)}
                        className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-2 text-sm font-medium transition ${
                          enquiryFilter === filter.value
                            ? 'bg-[#1B2A4A] text-white shadow-sm'
                            : 'bg-[#F5F7FA] text-[#667085] hover:bg-[#EEF2F7] hover:text-[#1B2A4A]'
                        }`}
                      >
                        {filter.label}
                        <span className={`rounded-full px-1.5 py-0.5 text-xs ${
                          enquiryFilter === filter.value ? 'bg-white/15 text-white' : 'bg-white text-[#667085]'
                        }`}>
                          {enquiryCounts[filter.value]}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {enquiriesError ? (
                <div className="px-6 py-14 text-center" role="alert">
                  <p className="font-semibold text-[#1B2A4A]">We couldn’t load your enquiries.</p>
                  <p className="mt-1 text-sm text-[#667085]">Check your connection and try again.</p>
                  <button
                    type="button"
                    onClick={fetchEnquiries}
                    disabled={enquiriesLoading}
                    className="mt-4 rounded-lg bg-[#1B2A4A] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#16213A] disabled:opacity-60"
                  >
                    Try again
                  </button>
                </div>
              ) : enquiriesLoading ? (
                <div className="space-y-4 p-4 sm:p-5" aria-label="Loading enquiries">
                  {[...Array(3)].map((_, index) => (
                    <div key={index} className="animate-pulse rounded-xl border border-[#E5EAF0] p-5">
                      <div className="h-4 w-1/3 rounded bg-[#E5EAF0]" />
                      <div className="mt-3 h-3 w-1/4 rounded bg-[#EEF2F7]" />
                      <div className="mt-5 h-3 w-full rounded bg-[#EEF2F7]" />
                      <div className="mt-2 h-3 w-2/3 rounded bg-[#EEF2F7]" />
                    </div>
                  ))}
                </div>
              ) : enquiries.length === 0 ? (
                <div className="px-6 py-16 text-center">
                  <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#EEF2F7] text-[#667085]" aria-hidden="true">
                    <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 6.75A2.25 2.25 0 015.25 4.5h13.5A2.25 2.25 0 0121 6.75v10.5a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 17.25V6.75Zm0 .75 7.76 5.17a2.25 2.25 0 002.48 0L21 7.5" />
                    </svg>
                  </span>
                  <h2 className="mt-4 font-semibold text-[#1B2A4A]">No enquiries yet</h2>
                  <p className="mt-1 text-sm text-[#667085]">Start by finding a lawyer for your legal needs.</p>
                  <Link href="/professionals" className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#1B2A4A] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#16213A]">
                    Browse lawyers
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
                    </svg>
                  </Link>
                </div>
              ) : visibleEnquiries.length === 0 ? (
                <div className="px-6 py-16 text-center">
                  <h2 className="font-semibold text-[#1B2A4A]">No matching enquiries</h2>
                  <p className="mt-1 text-sm text-[#667085]">Try another status or search term.</p>
                  <button
                    type="button"
                    className="mt-3 text-sm font-semibold text-[#008F8F] hover:underline"
                    onClick={() => {
                      setEnquiryFilter('all');
                      setEnquirySearch('');
                    }}
                  >
                    Clear filters
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-[#E5EAF0]" aria-live="polite">
                  {visibleEnquiries.map((enquiry: any) => {
                    const status = CLIENT_ENQUIRY_STATUS_STYLES[enquiry.status as keyof typeof CLIENT_ENQUIRY_STATUS_STYLES];
                    const lawyerName = `${enquiry.lawyerId?.userId?.firstName || ''} ${enquiry.lawyerId?.userId?.lastName || ''}`.trim() || 'Lawyer';
                    const createdAt = new Date(enquiry.createdAt);
                    const createdAtLabel = Number.isNaN(createdAt.getTime())
                      ? 'Date unavailable'
                      : createdAt.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

                    return (
                      <article key={enquiry._id} className="p-4 transition-colors hover:bg-[#FAFBFC] sm:p-6">
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h2 className="font-semibold text-[#1B2A4A]">
                                {enquiry.bookingContext?.service?.name || 'Legal enquiry'}
                              </h2>
                              <Badge variant={status?.variant ?? 'outline'} size="sm" dot>
                                {status?.label ?? enquiry.status}
                              </Badge>
                            </div>
                            <p className="mt-1 text-sm text-[#667085]">
                              Lawyer: {lawyerName} <span aria-hidden="true">·</span> {createdAtLabel}
                            </p>
                          </div>
                          {enquiry.status === 'accepted' && enquiry.lawyerId?.userId?.email && (
                            <a
                              href={`mailto:${enquiry.lawyerId.userId.email}`}
                              className="inline-flex shrink-0 items-center justify-center rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-sm font-semibold text-[#344054] transition hover:bg-[#F8FAFC]"
                            >
                              Contact lawyer
                            </a>
                          )}
                        </div>

                        {enquiry.enquiryMessage && (
                          <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-6 text-[#344054]">
                            {enquiry.enquiryMessage}
                          </p>
                        )}

                        {enquiry.bookingContext && (
                          <div className="mt-4 rounded-lg border border-[#E5EAF0] bg-[#F8FAFC] p-3 sm:p-4">
                            <p className="text-xs font-semibold uppercase tracking-wide text-[#667085]">Booking request</p>
                            <div className="mt-2 flex flex-wrap gap-2">
                              {enquiry.bookingContext.date && <Badge variant="outline" size="sm">{enquiry.bookingContext.date}</Badge>}
                              {enquiry.bookingContext.timeSlot && <Badge variant="outline" size="sm">{enquiry.bookingContext.timeSlot}</Badge>}
                              {enquiry.bookingContext.consultationType && (
                                <Badge variant="info" size="sm" className="capitalize">{enquiry.bookingContext.consultationType}</Badge>
                              )}
                            </div>
                          </div>
                        )}

                        {enquiry.status === 'accepted' && (
                          <div className="mt-4 flex flex-col gap-3 border-t border-[#EEF2F7] pt-4 sm:flex-row sm:items-center sm:justify-between">
                            <p className="text-sm text-[#667085]">The lawyer accepted your enquiry. Continue to book your consultation.</p>
                            <button
                              type="button"
                              onClick={() => handleBookFromAcceptedLead(enquiry)}
                              disabled={bookingLoading === enquiry._id}
                              className="inline-flex items-center justify-center rounded-lg bg-[#00A6A6] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#008F8F] disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              {bookingLoading === enquiry._id ? 'Preparing booking…' : 'Book consultation'}
                            </button>
                          </div>
                        )}

                        {enquiry.status === 'booked' && enquiry.paymentStatus === 'paid' && (
                          <div className="mt-4 rounded-lg border border-[#5DBB63]/20 bg-[#ECFDF5] p-4">
                            <p className="font-semibold text-[#166534]">Booking confirmed</p>
                            <p className="mt-1 text-sm text-[#1B2A4A]">Your consultation is booked. The lawyer will provide a meeting link.</p>
                          </div>
                        )}
                        {enquiry.status === 'booked' && enquiry.paymentStatus === 'unpaid' && (
                          <a
                            href={`/payment/checkout?appointmentId=${enquiry.bookingContext?.appointmentId || ''}&amount=${enquiry.bookingContext?.totalAmount || enquiry.bookingContext?.consultationFee || ''}`}
                            className="mt-4 inline-flex items-center justify-center rounded-lg bg-[#F59E0B] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#D97706]"
                          >
                            Complete payment
                          </a>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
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

        {/* Profile */}
        {activeSection === 'profile' && (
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