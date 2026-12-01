# Critical Fixes Checklist - AdvisoryConnect

## 🔴 Must Fix Before Deployment

### 1. Dependency Alignment
- [ ] Update root `package.json` to match server `package.json` versions exactly
- [ ] Key packages to align:
  - `express`: Use `^4.21.0` (not 5.x)
  - `mongoose`: Use `^8.7.0` (not 9.x)
  - `bcryptjs`: Use `^2.4.3` (not 3.x)
  - `cloudinary`: Use `^1.41.3` (not 2.x)
  - `multer`: Use `^1.4.5-lts.1` (not 2.x)
  - `nodemailer`: Use `^6.9.15` (not 9.x)
  - `resend`: Use `^4.0.0` (not 6.x)
  - `googleapis`: Use `^144.0.0` (not 174.x)
- [ ] Run `npm run install:all` after changes

### 2. Client Build Fix
- [ ] Add to `client/package.json` devDependencies:
  ```json
  "@next/swc-linux-x64-gnu": "^16.2.10"
  ```
- [ ] Run `cd client && npm install`
- [ ] Verify `npm run build` works

### 3. User Role Model Fix
- [ ] Update `server/src/models/User.ts`:
  ```typescript
  role: {
    type: String,
    enum: ['client', 'lawyer', 'professional', 'admin'],  // Add 'professional'
    default: 'client',
  }
  ```
- [ ] Run migration to update existing users if needed

### 4. Professional Routes Wallet/Payout Fix
- [ ] Create new wallet/payout functions in `professionalProfileController.ts` that use `ProfessionalProfile` model
- [ ] Update `professionalRoutes.ts` to import from correct controller
- [ ] Remove cross-import from `lawyerController`

### 5. Environment Configuration
- [ ] Set real Cloudinary credentials in `server/.env`:
  ```
  CLOUDINARY_CLOUD_NAME=your_actual_cloud_name
  CLOUDINARY_API_KEY=your_actual_api_key
  CLOUDINARY_API_SECRET=your_actual_api_secret
  ```
- [ ] Fix Google private key format (replace literal `\n` with actual newlines)

### 6. Seed Subscription Plans
- [ ] Create seed script for default plans (Basic, Professional, Premium)
- [ ] Run `npm run seed:plans` (create this script)

### 7. Fix Onboarding Wizard Bugs
- [ ] Client onboarding: Remove empty `lawyerId: ''` or make it optional
- [ ] Lawyer onboarding: Fix category lookup to use `/api/categories` not `/api/professionals`

---

## 🟠 High Priority (Week 1-2)

### 8. Consolidate Profile Systems
- [ ] Create migration script: `LawyerProfile` → `ProfessionalProfile` (category='legal')
- [ ] Update `lawyerController.getLawyers()` to use only `ProfessionalProfile`
- [ ] Deprecate `/api/lawyers` routes (add redirect to `/api/professionals?category=legal`)
- [ ] Update client to use only `/api/professionals` endpoints

### 9. Featured Listing Unification
- [ ] Ensure `ProfessionalProfile.featuredListing` is used in all search sorts
- [ ] Add featured listing purchase flow for professionals
- [ ] Update admin to manage featured listings for both types

### 10. Standardize API Responses
- [ ] Create response wrapper utility
- [ ] Apply consistent format: `{ success: boolean, data?: T, message?: string, error?: string }`
- [ ] Update all controllers

### 11. Add Rate Limiting
- [ ] Install `express-rate-limit`
- [ ] Apply to auth endpoints (`/api/auth/*`)
- [ ] Apply to lead creation endpoints

### 12. Webhook Security
- [ ] Add Paystack webhook signature verification
- [ ] Add Google Calendar webhook verification
- [ ] Implement retry logic with exponential backoff

---

## 🟡 Medium Priority (Week 2-3)

### 13. Admin Dashboard Completion
- [ ] Plan management UI
- [ ] Professional verification review
- [ ] Featured listing management
- [ ] Revenue/payout dashboard
- [ ] Content moderation

### 14. Search Improvements
- [ ] Full-text search index on bio/specialization
- [ ] Rating range filter
- [ ] Price range filter
- [ ] Language filter
- [ ] Consultation type filter

### 15. Notification Enhancements
- [ ] Real-time (Socket.io or SSE)
- [ ] Email preferences
- [ ] Push notification support
- [ ] Notification templates

### 16. TypeScript Strict Compliance
- [ ] Enable `strict: true` in server tsconfig
- [ ] Fix all `any` types in client `api.ts`
- [ ] Create shared types package

---

## 🟢 Nice to Have (Week 3-4)

### 17. Testing Setup
- [ ] Unit tests for utilities (entitlements, jwt, validation)
- [ ] Integration tests for auth flow
- [ ] E2E tests for critical user journeys

### 18. Documentation
- [ ] OpenAPI/Swagger spec
- [ ] Deployment guide (Vercel + Render/Railway)
- [ ] Contribution guide
- [ ] Architecture decision records

### 19. Performance
- [ ] Add Redis caching for categories/plans/lawyers
- [ ] Implement pagination limits
- [ ] Add database indexes for common queries

### 20. Security Hardening
- [ ] Remove fallback JWT secrets
- [ ] Tighten CORS origins
- [ ] Add file upload validation
- [ ] Move password reset token to POST body

---

## Quick Verification Commands

```bash
# 1. Check dependency alignment
diff <(cd /path/to/AdvisoryConnect && cat package.json | jq -r '.dependencies | to_entries[] | "\(.key)=\(.value)"' | sort) \
     <(cd /path/to/AdvisoryConnect/server && cat package.json | jq -r '.dependencies | to_entries[] | "\(.key)=\(.value)"' | sort)

# 2. Test client build
cd client && npm run build

# 3. Test server type check
cd server && npx tsc --noEmit

# 4. Verify User model includes 'professional'
grep -A2 "enum.*role" server/src/models/User.ts

# 5. Check professional routes imports
grep "lawyerController" server/src/routes/professionalRoutes.ts
```

---

## Priority Order for Maximum Impact

1. **Dependency alignment** - fixes build and runtime errors
2. **User role enum** - fixes authorization for professionals
3. **Professional routes wallet fix** - fixes payout for professionals
4. **Client build fix** - enables production deployment
5. **Environment config** - enables file uploads
6. **Seed plans** - enables subscription system
7. **Onboarding fixes** - enables new user flow
8. **Profile consolidation** - reduces technical debt long-term