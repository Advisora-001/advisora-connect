# AdvisoryConnect Project Audit Report

**Date:** December 1, 2026  
**Project:** Advisora Connect - Legal Services Marketplace  
**Audit Scope:** Full-stack application (Next.js client + Express.js server + MongoDB)

---

## Executive Summary

The AdvisoryConnect project is a comprehensive legal technology platform with two primary user types: **Clients** seeking legal services and **Lawyers/Professionals** offering services. The platform implements a SaaS + Marketplace business model with three revenue streams: tiered subscriptions, pay-per-lead fees, and featured listings.

While the codebase is well-structured and implements most core features, there are **critical issues** that will prevent the application from running properly in production, along with several **architectural inconsistencies** and **missing features**.

---

## 🔴 CRITICAL ISSUES (Blocking)

### 1. Build System Failures

| Component | Issue | Impact |
|-----------|-------|--------|
| **Client (Next.js)** | Missing SWC binary for Linux x64 (`@next/swc-linux-x64-gnu`) | Cannot build for production |
| **Server (TypeScript)** | TypeScript compilation times out (2+ min) | Cannot verify type safety; CI/CD will fail |

**Root Cause:** The client's `package.json` has no explicit SWC dependency, relying on Next.js's fallback which doesn't work in the current environment. The server has complex type dependencies that cause slow compilation.

**Fix Required:**
```json
// client/package.json - add to devDependencies
"@next/swc-linux-x64-gnu": "^16.2.10"
```

---

### 2. Dependency Version Mismatches (Root vs Server)

| Package | Root `package.json` | Server `package.json` | Risk |
|---------|---------------------|----------------------|------|
| `express` | `^5.2.1` | `^4.21.0` | **Breaking API changes** - Express 5 is not stable |
| `mongoose` | `^9.7.4` | `^8.7.0` | Schema/method differences |
| `bcryptjs` | `^3.0.3` | `^2.4.3` | API incompatibility |
| `cloudinary` | `^2.10.0` | `^1.41.3` | Major version - different APIs |
| `jsonwebtoken` | `^9.0.3` | `^9.0.2` | Minor but should align |
| `multer` | `^2.2.0` | `^1.4.5-lts.1` | API breaking changes |
| `nodemailer` | `^9.0.3` | `^6.9.15` | Major version - different APIs |
| `resend` | `^6.17.2` | `^4.0.0` | Major version - different APIs |
| `googleapis` | `^174.0.1` | `^144.0.0` | Significant version gap |

**Impact:** The root `package.json` (used for `npm run install:all`) installs **different versions** than what the server actually uses. This will cause runtime errors in production.

---

### 3. User Role Model Inconsistency

**Server Model** (`server/src/models/User.ts`):
```typescript
role: 'client' | 'lawyer' | 'admin'  // Only 3 roles
```

**Client Type** (`client/src/context/AuthContext.tsx`):
```typescript
role: 'client' | 'lawyer' | 'professional' | 'admin'  // 4 roles
```

**Routes Using 'professional':**
- `professionalRoutes.ts` - uses `authorize('professional')`
- Multiple controllers check for `user?.role !== 'professional'`

**Impact:** Users with role `'professional'` will fail authorization on the server because the User model enum doesn't include it. The server only recognizes `'lawyer'`.

---

### 4. Route/Controller Mismatches

| Route File | Imports From | Actual Controller File |
|------------|-------------|------------------------|
| `lawyerRoutes.ts` | `../controllers/lawyerController` | ✅ Exists |
| `professionalRoutes.ts` | `../controllers/professionalProfileController` | ✅ Exists |
| `professionalRoutes.ts` | `../controllers/lawyerController` (getWallet, requestPayout) | ⚠️ **Cross-import** - uses lawyer controller for professional routes |

**Issue:** `professionalRoutes.ts` imports wallet/payout functions from `lawyerController` but these functions query `LawyerProfile` model, not `ProfessionalProfile`. Professionals using these endpoints will get 404 errors.

---

### 5. Cloudinary Configuration Placeholder Values

**Server `.env`:**
```
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
```

**Impact:** All file uploads (profile photos, verification docs, blog images) will fail in production.

---

### 6. Google Private Key Format Issue

The `.env` file contains a private key with literal `\n` characters:
```
GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQC/UjGv11s/jtvj..."
```

This needs to be actual newlines or properly escaped for Node.js to parse it.

---

## 🟠 HIGH PRIORITY ISSUES

### 7. Duplicate/Legacy Code Paths

The codebase maintains **two parallel systems** for lawyer profiles:

| Feature | Legacy (LawyerProfile) | New (ProfessionalProfile) |
|---------|------------------------|---------------------------|
| Model | `LawyerProfile.ts` | `ProfessionalProfile.ts` |
| Controller | `lawyerController.ts` | `professionalProfileController.ts` |
| Routes | `/api/lawyers/*` | `/api/professionals/*` |
| Search | `getLawyers()` | `getProfessionals()` |
| Verification | Separate flow | Category-based flow |

**Problems:**
- `getLawyers` in `lawyerController.ts` merges both sources with complex deduplication logic (lines 65-157)
- Client redirects `/lawyers` → `/professionals?category=legal` but both endpoints exist
- Onboarding wizard (`OnboardingWizard.tsx`) uses `api.updateProfessionalProfile` but submits verification using old category key logic
- Featured listings only work for legacy profiles (`featuredListing` field exists on `ProfessionalProfile` but not used in search sorting)

---

### 8. Missing Featured Listing Integration for Professionals

**Search Sorting** (`lawyerController.ts:150-155`):
```typescript
allLawyers.sort((a, b) => {
  const aFeatured = a.featuredListing?.isActive ? 1 : 0;  // Only legacy has this
  const bFeatured = b.featuredListing?.isActive ? 1 : 0;
  ...
});
```

**ProfessionalProfile Model** has `featuredListing` field but:
- `professionalProfileController.getProfessionals()` sorts by `featuredListing.isActive` (line 40) ✅
- But `lawyerController.getLawyers()` only checks legacy profiles for featured status
- No unified search that properly handles featured for both types

---

### 9. Subscription Plan System Not Seeded

**Models Exist:**
- `Plan.ts` - defines subscription tiers
- `Subscription.ts` - user subscriptions
- `PlatformFeePolicy.ts` - fee configuration

**Missing:** No seed script to create default plans (Basic, Professional, Premium). The `getEffectivePlan()` utility falls back to a 'basic' plan that may not exist in DB.

---

### 10. Lead/Enquiry Flow Confusion

**Multiple Lead Creation Paths:**
1. `/api/leads` - Direct client enquiry (`leadController.createLead`)
2. `/api/leads/book-request` - Booking with payment (`leadController.createBookingRequest`)
3. `/api/jobs/:jobId/proposals/:proposalId/accept` - Creates lead when proposal accepted (`jobPostController.acceptProposal`)

**Issues:**
- `LEAD_FEE_AMOUNT` defined in both `jobPostController.ts` (5000) and as env var (10000 in root .env.example)
- Lead payment routes (`leadPaymentRoutes.ts`) exist but unclear which lead types they apply to
- Client's `OnboardingWizard` creates a booking request with `lawyerId: ''` - will fail

---

### 11. Onboarding Wizard Bugs

**Client Onboarding** (`OnboardingWizard.tsx:175-190`):
```typescript
await api.createBookingRequest({
  lawyerId: '',  // Empty string - will cause validation error
  service: { name: 'Legal Consultation', duration: 30, price: 0, type: 'video' },
  ...
});
```

**Lawyer Onboarding** (`OnboardingWizard.tsx:566-580`):
```typescript
const categoryDoc = await api.getProfessionals({ category: 'legal' });
const legalCategoryKey = categoryDoc.professionals?.[0]?.category?.key || 'legal';
// This fetches professionals, not categories - wrong API call
await api.submitProfessionalVerification({ category: legalCategoryKey, ... });
```

---

### 12. TypeScript Type Safety Gaps

**Client API Types** (`client/src/lib/api.ts`) uses `any` extensively:
- `updateProfessionalProfile(data: unknown)` - no validation
- `submitProfessionalVerification(data: {...})` - inline type, not reusable
- Many methods return `unknown` for profile data

**Missing:** Shared types package or API contract validation between client/server.

---

## 🟡 MEDIUM PRIORITY ISSUES

### 13. Inconsistent API Response Formats

Some endpoints return `{ data }`, others return `{ message, data }`, others return raw data:
```typescript
// lawyerController.getLawyers: { count, lawyers }
// professionalProfileController.getProfessionals: { count, professionals }
// authController.login: { _id, email, firstName, lastName, role, avatar, accessToken, refreshToken }
// authController.register: { message, _id, email, firstName, lastName, role, emailNote }
```

---

### 14. Missing Error Boundaries & Loading States

**Client Components:**
- No React Error Boundaries
- `ProfessionalsPage` uses `Suspense` but no error boundary
- Dashboard pages lack consistent loading/error states

---

### 15. Incomplete Admin Dashboard

**Admin Routes Exist But:**
- `adminRoutes.ts` only has 52 lines - minimal implementation
- `adminController.ts` has basic user/analytics but missing:
  - Plan management UI
  - Featured listing approval
  - Professional verification review UI
  - Revenue/payout management
  - Content moderation (blog, legal docs)

---

### 16. Webhook Handling Incomplete

**Routes:** `/api/webhooks` (Paystack, Google Calendar)
**Controller:** `webhookController.ts` (23KB - large)
**Issues:**
- No webhook signature verification visible in routes
- Paystack webhook handler needs to update subscription status
- No retry/dead-letter queue for failed webhooks

---

### 17. Search/Filter Limitations

**Current Filters:**
- Practice area (exact match only)
- Location (city regex)
- State (exact)
- Availability (boolean)

**Missing:**
- Full-text search on bio/specialization
- Rating range filter
- Price range filter
- Distance/geolocation search
- Language filter
- Consultation type filter (video/audio/in-person)

---

### 18. Notification System Basic

**Model:** `Notification.ts` (minimal)
**Controller:** `notificationController.ts` (basic create/get)
**Missing:**
- Real-time notifications (WebSocket/SSE)
- Email/push notification preferences
- Notification templates
- Batch/marketing notifications

---

## 🟢 LOW PRIORITY / TECHNICAL DEBT

### 19. Code Organization Issues

- **Duplicate utilities:** `engagementController.ts` and `engagementController_full.ts` (both exist)
- **Large files:** `api.ts` (1900+ lines), `lawyerController.ts` (600+ lines), `fractionalController.ts` (30KB)
- **Inconsistent naming:** `getLawyers` vs `getProfessionals`, `updateProfile` (multiple controllers)

---

### 20. Missing Tests

- No unit tests found
- No integration tests
- No E2E tests
- No API contract tests

---

### 21. Documentation Gaps

- `README.md` is minimal (2.6KB)
- No API documentation (OpenAPI/Swagger)
- No deployment guide
- No contribution guide
- Architecture decision records missing

---

### 22. Security Concerns

| Area | Issue |
|------|-------|
| **JWT Secrets** | Fallback secrets in code (`'fallback_secret'`, `'fallback_refresh_secret'`) |
| **CORS** | `callback(null, true)` for any `.vercel.app` origin - too permissive |
| **Rate Limiting** | Not implemented on auth endpoints |
| **Input Validation** | Some endpoints skip `express-validator` |
| **File Upload** | No file type/size validation on multer config |
| **Password Reset** | Token in URL (GET `/verify-email/:token`) - logs in server logs |

---

### 23. Performance Concerns

- **N+1 Queries:** `getLawyers` populates userId for each lawyer, then `getProfessionalById` does separate queries
- **No Pagination Limits:** Some endpoints allow unlimited `.limit()` 
- **No Caching:** No Redis/cache layer for frequent reads (categories, plans, lawyers)
- **Large Payloads:** `getProfessionalById` returns full profile with all nested data

---

## 📋 RECOMMENDED ACTION PLAN

### Phase 1: Critical Fixes (Week 1)
1. ✅ Fix dependency version alignment (root vs server package.json)
2. ✅ Add missing SWC binary to client
3. ✅ Fix User role enum to include `'professional'`
4. ✅ Fix Cloudinary credentials
5. ✅ Fix Google private key format
6. ✅ Fix professionalRoutes wallet/payout to use ProfessionalProfile
7. ✅ Seed default subscription plans

### Phase 2: Architecture Cleanup (Week 2)
1. ✅ Consolidate LawyerProfile → ProfessionalProfile (single source of truth)
2. ✅ Unify search endpoints (`/api/professionals` as canonical)
3. ✅ Fix featured listing for both profile types
4. ✅ Standardize API response formats
5. ✅ Fix onboarding wizard bugs

### Phase 3: Feature Completion (Week 3)
1. ✅ Complete admin dashboard
2. ✅ Implement webhook signature verification
3. ✅ Add rate limiting
4. ✅ Improve search/filter capabilities
5. ✅ Add notification preferences

### Phase 4: Quality & Operations (Week 4)
1. ✅ Add TypeScript strict mode compliance
2. ✅ Set up CI/CD with type checking
3. ✅ Add basic test suite
4. ✅ Create API documentation
5. ✅ Write deployment guide

---

## 📊 Metrics Summary

| Category | Count |
|----------|-------|
| Critical (Blocking) | 6 |
| High Priority | 6 |
| Medium Priority | 6 |
| Low Priority / Tech Debt | 5 |
| **Total Issues** | **23** |

---

## 🎯 Key Architectural Decision Needed

**Should the platform maintain dual profile systems (LawyerProfile + ProfessionalProfile) or consolidate to ProfessionalProfile only?**

**Recommendation:** Consolidate to **ProfessionalProfile only** with category='legal' for lawyers. This eliminates:
- Complex merge/deduplication logic in `getLawyers`
- Duplicate controllers/routes
- Inconsistent feature availability (featured listings, wallet, etc.)
- Confusion for new developers

The migration path:
1. Add migration script to copy LawyerProfile data to ProfessionalProfile
2. Update all controllers to use ProfessionalProfile
3. Deprecate `/api/lawyers` routes (keep for backward compatibility with redirects)
4. Update client to use only `/api/professionals`

---

*Report generated by automated codebase analysis. Run `npm run build` in both client and server to verify fixes.*