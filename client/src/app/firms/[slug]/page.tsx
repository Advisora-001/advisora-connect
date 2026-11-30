"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useFirm } from "@/hooks";
import { Skeleton } from "@/components/ui/Skeleton";
import { Button, Badge, Card, CardHeader, CardTitle, CardContent } from "@/components/ui";
import { showToast } from "@/components/ui/Toaster";
import api from "@/lib/api";
import { formatPrice } from "@/hooks/useFirms";

function FirmSkeleton() {
  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="animate-pulse space-y-8">
          <div className="h-8 bg-[#E5EAF0] rounded w-3/4 mx-auto max-w-md" />
          <div className="grid lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-4">
              <div className="h-12 bg-[#E5EAF0] rounded w-1/2" />
              <div className="h-6 bg-[#E5EAF0] rounded w-3/4" />
              <div className="h-6 bg-[#E5EAF0] rounded w-1/2" />
            </div>
            <div className="h-48 bg-[#E5EAF0] rounded" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function FirmPublicProfilePage() {
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;
  const [activeTab, setActiveTab] = useState<"overview" | "team" | "services">("overview");

  const { data: firm, isLoading, error, refetch } = useFirm(slug, !!slug);

  if (isLoading) {
    return <FirmSkeleton />;
  }

  if (error || !firm) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-[#F5F7FA]">
        <div className="text-center px-4">
          <h1 className="text-2xl font-bold text-[#1B2A4A] mb-2">Firm Not Found</h1>
          <p className="text-[#667085] mb-6">The firm you're looking for doesn't exist or has been removed.</p>
          <Link href="/professionals" className="text-[#00A6A6] font-semibold hover:underline">
            Browse All Firms →
          </Link>
        </div>
      </div>
    );
  }

  const memberCount = firm.members?.filter(m => m.status === 'active').length || 0;
  const monthlyCost = firm.plan
    ? formatPrice(firm.plan.firmPrice.amount + Math.max(0, memberCount - firm.plan.includedSeats) * firm.plan.additionalSeatPrice.amount)
    : 'N/A';

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      {/* Hero Section */}
      <section className="bg-white border-b border-[#E5EAF0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid lg:grid-cols-3 gap-8 items-start">
            <div className="lg:col-span-2">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-16 h-16 bg-[#1B2A4A] rounded-xl flex items-center justify-center text-white text-2xl font-bold flex-shrink-0">
                  {firm.logo ? (
                    <img src={firm.logo} alt={firm.name} className="w-full h-full object-cover rounded-xl" />
                  ) : (
                    firm.name.split(' ').map(w => w[0]).join('').substring(0, 2)
                  )}
                </div>
                <div>
                  <h1 className="text-3xl lg:text-4xl font-bold text-[#1B2A4A] tracking-tight">{firm.name}</h1>
                  <p className="text-[#667085] mt-1">{firm.address?.city}, {firm.address?.state} • {memberCount} lawyer{memberCount !== 1 ? 's' : ''}</p>
                </div>
              </div>

              {firm.description && (
                <p className="text-[#667085] text-lg mb-6 max-w-2xl">{firm.description}</p>
              )}

              <div className="flex flex-wrap gap-3 mb-6">
                {firm.plan && (
                  <>
                    <Badge variant="info" size="md" className="px-3 py-1.5">
                      {firm.plan.name}
                    </Badge>
                    <Badge variant="success" size="md" className="px-3 py-1.5">
                      {memberCount} / {firm.plan.includedSeats + Math.max(0, memberCount - firm.plan.includedSeats)} seats
                    </Badge>
                    <Badge variant="default" size="md" className="px-3 py-1.5">
                      {monthlyCost}/mo
                    </Badge>
                  </>
                )}
                {firm.website && (
                  <Badge variant="outline" size="md" className="px-3 py-1.5">
                    <a href={firm.website.startsWith('http') ? firm.website : `https://${firm.website}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1">
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 3h5.25A2.25 2.25 0 0121 5.25v13.5A2.25 2.25 0 0118.75 21H5.25A2.25 2.25 0 013 18.75V5.25A2.25 2.25 0 015.25 3H10.5m-10.5 11.25h10.5a2.25 2.25 0 002.25-2.25V6.75m-19.5 0l12-3.5m-12 3.5v3.5a2.25 2.25 0 002.25 2.25h13.5A2.25 2.25 0 0021 13.5V6.75m-19.5 0l12-3.5" />
                      </svg>
                      Website
                    </a>
                  </Badge>
                )}
              </div>

              <div className="flex items-center gap-4 text-sm text-[#667085]">
                <span>📍 {firm.address?.street || ''}, {firm.address?.city}, {firm.address?.state}</span>
                {firm.contactEmail && <span>✉️ {firm.contactEmail}</span>}
                {firm.contactPhone && <span>📞 {firm.contactPhone}</span>}
              </div>
            </div>

            {/* Contact CTA */}
            <div className="lg:col-span-1">
              <Card className="h-fit sticky top-24">
                <CardHeader className="pb-3">
                  <CardTitle className="text-xl">Contact This Firm</CardTitle>
                  <p className="text-sm text-[#667085]">Send an enquiry to this firm</p>
                </CardHeader>
                <CardContent>
                  <Button className="w-full bg-[#00A6A6] text-white py-3 rounded-lg hover:bg-[#008F8F] transition-colors font-semibold text-lg mb-3" onClick={() => router.push(`/contact?firm=${firm.slug}`)}>
                    Send Enquiry
                  </Button>
                  <Button variant="outline" className="w-full py-3 rounded-lg" onClick={() => router.push(`/book?firm=${firm.slug}`)}>
                    Book Consultation
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* Tabs */}
      <section className="bg-white border-b border-[#E5EAF0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="flex gap-8" aria-label="Firm sections">
            {[
              { id: 'overview', label: 'Overview', icon: '📋' },
              { id: 'team', label: 'Team', icon: '👥' },
              { id: 'services', label: 'Services', icon: '⚖️' },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 py-4 px-1 border-b-2 transition-colors text-sm font-medium ${
                  activeTab === tab.id
                    ? 'border-[#00A6A6] text-[#00A6A6]'
                    : 'border-transparent text-[#667085] hover:text-[#1B2A4A] hover:border-[#E5EAF0]'
                }`}
              >
                <span>{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            ))}
          </nav>
        </div>
      </section>

      {/* Tab Content */}
      <section className="py-12 bg-[#F5F7FA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {activeTab === 'overview' && (
            <div className="space-y-8">
              {/* About */}
              <Card>
                <CardHeader>
                  <CardTitle>About {firm.name}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-[#667085] leading-relaxed whitespace-pre-line">
                    {firm.description || 'No description provided.'}
                  </p>
                  <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="p-4 bg-[#F5F7FA] rounded-lg">
                      <p className="text-xs text-[#94A3B8] uppercase tracking-wide">Founded</p>
                      <p className="font-semibold text-[#1B2A4A]">2024</p>
                    </div>
                    <div className="p-4 bg-[#F5F7FA] rounded-lg">
                      <p className="text-xs text-[#94A3B8] uppercase tracking-wide">Team Size</p>
                      <p className="font-semibold text-[#1B2A4A]">{memberCount} Lawyer{memberCount !== 1 ? 's' : ''}</p>
                    </div>
                    <div className="p-4 bg-[#F5F7FA] rounded-lg">
                      <p className="text-xs text-[#94A3B8] uppercase tracking-wide">Location</p>
                      <p className="font-semibold text-[#1B2A4A]">{firm.address?.city}, {firm.address?.state}</p>
                    </div>
                    <div className="p-4 bg-[#F5F7FA] rounded-lg">
                      <p className="text-xs text-[#94A3B8] uppercase tracking-wide">Status</p>
                      <p className="font-semibold text-[#1B2A4A] capitalize">{firm.status}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Practice Areas */}
              <Card>
                <CardHeader>
                  <CardTitle>Areas of Expertise</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {firm.members?.flatMap((m: any) => m.professionalProfile?.practiceAreas || []).filter(Boolean).slice(0, 20).map((area: string, i: number) => (
                      <Badge key={i} variant="outline" size="sm">{area}</Badge>
                    )) || <p className="text-[#94A3B8]">No practice areas listed</p>}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {activeTab === 'team' && (
            <div>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>Team Members ({memberCount})</CardTitle>
                </CardHeader>
                <CardContent>
                  {firm.members?.filter(m => m.status === 'active').length === 0 ? (
                    <div className="text-center py-12 text-[#667085]">
                      <p>No team members yet.</p>
                    </div>
                  ) : (
                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
                      {firm.members?.filter(m => m.status === 'active').map((member) => (
                        <div key={member._id} className="bg-white border border-[#E5EAF0] rounded-xl p-5 hover:shadow-md transition-shadow">
                          <div className="flex items-start gap-4">
                            <div className="w-12 h-12 bg-[#1B2A4A] rounded-full flex items-center justify-center text-white font-bold flex-shrink-0">
                              {member.user?.firstName?.[0]}{member.user?.lastName?.[0]}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <h4 className="font-semibold text-[#1B2A4A] truncate">
                                  {member.user?.firstName} {member.user?.lastName}
                                </h4>
                                <Badge variant={getRoleVariant(member.role)} size="xs">
                                  {member.role}
                                </Badge>
                                <Badge variant={getStatusVariant(member.status)} size="xs">
                                  {member.status}
                                </Badge>
                              </div>
                              {member.professionalProfile && (
                                <p className="text-sm text-[#667085] mt-1">
                                  {member.professionalProfile.specialization || 'Lawyer'}
                                </p>
                              )}
                              <p className="text-xs text-[#94A3B8] mt-1">
                                {member.professionalProfile?.city}, {member.professionalProfile?.state}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {activeTab === 'services' && (
            <div>
              <Card>
                <CardHeader>
                  <CardTitle>Legal Services Offered</CardTitle>
                  <p className="text-sm text-[#667085] mt-1">Services provided by team members</p>
                </CardHeader>
                <CardContent>
                  {firm.members?.length === 0 ? (
                    <div className="text-center py-12 text-[#667085]">
                      <p>No team members to show services.</p>
                    </div>
                  ) : (
                    <div className="space-y-5">
                      {firm.members?.filter(m => m.status === 'active').map((member) => (
                        <div key={member._id} className="bg-white border border-[#E5EAF0] rounded-xl p-5">
                          <div className="flex items-center gap-3 mb-3">
                            <div className="w-10 h-10 bg-[#1B2A4A] rounded-full flex items-center justify-center text-white font-bold">
                              {member.user?.firstName?.[0]}{member.user?.lastName?.[0]}
                            </div>
                            <div>
                              <h4 className="font-semibold text-[#1B2A4A]">{member.user?.firstName} {member.user?.lastName}</h4>
                              <p className="text-sm text-[#667085]">{member.professionalProfile?.specialization || 'Lawyer'}</p>
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {member.professionalProfile?.practiceAreas?.slice(0, 8).map((area, i) => (
                              <Badge key={i} variant="outline" size="sm">{area}</Badge>
                            )) || <span className="text-[#94A3B8] text-sm">No practice areas listed</span>}
                          </div>
                          {member.professionalProfile?.consultationFee && (
                            <p className="text-sm text-[#00A6A6] font-semibold mt-3">
                              Consultation: {formatPrice(member.professionalProfile.consultationFee)}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function getRoleVariant(role: string) {
  switch (role) {
    case 'owner': return 'success';
    case 'admin': return 'info';
    default: return 'default';
  }
}

function getStatusVariant(status: string) {
  switch (status) {
    case 'active': return 'success';
    case 'invited': return 'warning';
    default: return 'danger';
  }
}