"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import api from "@/lib/api";

function LeadUnlockPaymentCallback() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, loading } = useAuth();
  const handled = useRef(false);
  const [error, setError] = useState("");

  const leadId = searchParams.get("leadId");
  const reference = searchParams.get("reference") || searchParams.get("trxref");

  useEffect(() => {
    if (loading || handled.current) return;

    if (!user) {
      router.replace("/login");
      return;
    }

    if (!leadId || !reference) {
      setError("The payment callback is missing its enquiry or transaction reference.");
      return;
    }

    handled.current = true;
    api.verifyLeadUnlockPayment(leadId, reference)
      .then(() => {
        const dashboard = user.role === "lawyer" ? "/dashboard/lawyer" : "/dashboard/professional";
        router.replace(`${dashboard}?section=enquiries`);
      })
      .catch((verificationError: Error) => {
        setError(verificationError.message || "We couldn't verify this payment. Please contact support if you were charged.");
      });
  }, [leadId, loading, reference, router, user]);

  return (
    <main className="min-h-[60vh] flex items-center justify-center p-6">
      <div className="max-w-md rounded-xl border border-[#E5EAF0] bg-white p-8 text-center shadow-sm">
        {error ? (
          <>
            <h1 className="text-xl font-semibold text-[#1B2A4A]">Payment not confirmed</h1>
            <p className="mt-3 text-sm text-[#667085]">{error}</p>
            <Link
              href={user?.role === "lawyer" ? "/dashboard/lawyer?section=enquiries" : "/dashboard/professional?section=enquiries"}
              className="mt-6 inline-block rounded-lg bg-[#1B2A4A] px-5 py-3 text-sm font-semibold text-white"
            >
              Return to enquiries
            </Link>
          </>
        ) : (
          <>
            <h1 className="text-xl font-semibold text-[#1B2A4A]">Confirming your payment</h1>
            <p className="mt-3 text-sm text-[#667085]">Please wait while we verify the transaction with Paystack.</p>
          </>
        )}
      </div>
    </main>
  );
}

export default function LeadUnlockPaymentPage() {
  return (
    <Suspense fallback={<main className="min-h-[60vh] flex items-center justify-center">Loading payment status…</main>}>
      <LeadUnlockPaymentCallback />
    </Suspense>
  );
}
