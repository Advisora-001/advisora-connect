"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Button, Input, Card, CardHeader, CardTitle, CardContent, Badge } from "@/components/ui";
import { showToast } from "@/components/ui/Toaster";
import api from "@/lib/api";

function FirmInvitationContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get('token');

  const [loading, setLoading] = useState(true);
  const [invitation, setInvitation] = useState<any>(null);
  const [accepting, setAccepting] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isNewUser, setIsNewUser] = useState(false);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }

    // Verify invitation token
    api.get(`/firms/invitations/verify?token=${token}`)
      .then((response: any) => {
        setInvitation(response.invitation);
        setLoading(false);
      })
      .catch(() => {
        showToast.error('Invalid or expired invitation');
        setLoading(false);
      });
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA]">
        <div className="animate-spin w-10 h-10 border-2 border-[#1B2A4A] border-t-transparent rounded-full"></div>
      </div>
    );
  }

  if (!invitation) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA]">
        <Card className="max-w-md mx-4">
          <CardHeader className="text-center">
            <div className="w-16 h-16 bg-[#EF4444]/10 text-[#EF4444] rounded-full flex items-center justify-center mx-auto mb-4 text-2xl">
              ⚠️
            </div>
            <CardTitle>Invalid Invitation</CardTitle>
            <p className="text-[#667085]">This invitation link is invalid or has expired.</p>
          </CardHeader>
          <CardContent>
            <Button className="w-full" onClick={() => router.push('/login')}>
              Go to Login
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const handleAccept = async () => {
    if (!token) return;
    setAccepting(true);
    try {
      if (isNewUser) {
        // Register new user then accept
        await api.post('/auth/register', {
          firstName: '', // Will need to add fields
          lastName: '',
          email,
          password,
          role: 'lawyer',
          termsAccepted: true,
          policiesAccepted: true,
        });
      }
      await api.post('/firms/invitations/accept', { token });
      showToast.success('Invitation accepted! Welcome to the firm.');
      router.push('/dashboard/professional?section=firms');
    } catch (error: any) {
      showToast.error(error.response?.data?.message || 'Failed to accept invitation');
    } finally {
      setAccepting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA] py-12 px-4">
      <Card className="max-w-md w-full mx-4">
        <CardHeader className="text-center">
          <div className="w-16 h-16 bg-[#00A6A6]/10 text-[#00A6A6] rounded-full flex items-center justify-center mx-auto mb-4 text-2xl font-bold">
            🏢
          </div>
          <CardTitle>Firm Invitation</CardTitle>
          <p className="text-[#667085] mt-1">
            You've been invited to join <strong>{invitation.firm?.name || 'a firm'}</strong> as a <strong>{invitation.role}</strong>
          </p>
        </CardHeader>
        <CardContent className="space-y-5">
          {invitation.firm && (
            <div className="p-4 bg-[#F5F7FA] rounded-lg border border-[#E5EAF0]">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-[#1B2A4A] rounded-lg flex items-center justify-center text-white font-bold">
                  {invitation.firm.name.split(' ').map((w: string) => w[0]).join('').substring(0, 2)}
                </div>
                <div>
                  <p className="font-semibold text-[#1B2A4A]">{invitation.firm.name}</p>
                  <p className="text-sm text-[#667085}">{invitation.firm.city}, {invitation.firm.state}</p>
                  <Badge variant="info" size="sm" className="mt-1">{invitation.role}</Badge>
                </div>
              </div>
            </div>
          )}

          <div className="p-4 bg-[#EFF6FF] border border-[#00A6A6]/30 rounded-lg">
            <p className="text-sm text-[#1E40AF]">
              This invitation expires on <strong>{invitation.inviteExpires ? new Date(invitation.inviteExpires).toLocaleDateString() : 'in 7 days'}</strong>.
            </p>
          </div>

          {invitation.userExists ? (
            <Button className="w-full bg-[#00A6A6] text-white py-3 rounded-lg hover:bg-[#008F8F] transition-colors font-semibold" onClick={handleAccept} disabled={accepting}>
              {accepting ? 'Accepting...' : 'Accept Invitation'}
            </Button>
          ) : (
            <div className="space-y-4">
              <p className="text-center text-sm text-[#667085]">Create an account to accept this invitation</p>
              <Input label="Email" value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="your@email.com" required />
              <Input label="Password" value={password} onChange={(e) => setPassword(e.target.value)} type="password" placeholder="Create password" required />
              <Input label="Confirm Password" type="password" placeholder="Confirm password" required />
              <Button className="w-full bg-[#00A6A6] text-white py-3 rounded-lg hover:bg-[#008F8F] transition-colors font-semibold" onClick={() => { setIsNewUser(true); handleAccept(); }} disabled={accepting}>
                {accepting ? 'Creating Account & Accepting...' : 'Create Account & Accept'}
              </Button>
            </div>
          )}

          <p className="text-center text-xs text-[#94A3B8]">
            By accepting, you agree to the firm's terms and the Advisora Connect platform policies.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export default function FirmInvitationPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA]">
        <div className="animate-spin w-10 h-10 border-2 border-[#1B2A4A] border-t-transparent rounded-full"></div>
      </div>
    }>
      <FirmInvitationContent />
    </Suspense>
  );
}