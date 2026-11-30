# Public Discovery Pages Implementation Plan

## Overview
This plan covers the public-facing pages of AdvisoryConnect that serve as the entry point for both clients and lawyers. These pages explain the marketplace value proposition, showcase available legal jobs, and provide clear calls-to-action for user acquisition.

## 1. Landing Page

### Hero Section
- **Headline**: "Find the right legal expertise for your needs"
- **Subheadline**: "A trusted marketplace connecting individuals and businesses with verified lawyers and legal professionals across Africa"
- **Primary CTA**: "Post a Legal Job" (links to job creation flow)
- **Secondary CTA**: "Join as a Lawyer" (links to lawyer registration flow)

### How It Works Section (3-step visual)
1. **Describe your legal need** - Fill out a simple form describing your legal issue
2. **Receive lawyer proposals** - Verified lawyers submit proposals with fees and turnaround times
3. **Hire and collaborate** - Chat, schedule consultations, and engage your chosen lawyer

### Featured Lawyers/Professionals Section
- Grid of 3-4 verified professional cards
- Each card shows: Name, Practice Area, Location, Verification Badge, Rating
- "View All Professionals" link to professionals page
- Clickable to individual profile pages

### Trust Indicators
- "1000+ verified professionals"
- "Operating in 15+ African countries"
- "₦X billion in legal matters facilitated"
- SSL/security badges

### CTAs Placement
- Sticky header with both primary CTAs visible
- Hero section primary buttons
- "How it works" section
- Footer navigation links

## 2. Job Board Feed (Public Job Board)

### Anonymized Job Preview Layout
Each job post card in the public feed displays:
- **Job title** (truncated, no client-identifying info)
- **Practice area badge** (color-coded: Corporate, Family, etc.)
- **Location** (city/region only, no specific addresses)
- **Budget indicator** (₦ range or "Negotiable" - hides exact amounts)
- **Timeline badge** (ASAP, 1 Week, etc.)
- **"Submit Proposal" CTA button** (visible only to logged-in users)

### What's HIDDEN (Privacy Protections)
- Client name and contact information
- Company/organization name (unless publicly disclosed)
- Specific case details or sensitive information
- Client reviews or ratings
- Direct contact details until proposal accepted

### What's VISIBLE (Appropriate Anonymized Info)
- Practice area/category
- General location (city/state)
- Fee structure type (Flat Fee, Hourly, Retainer - without amount)
- Timeline urgency
- Professional categories needed
- Job type (consultation, document review, representation)

### Job Card Actions
- **Logged-out**: "Learn More" → prompts to register/login
- **Logged-in**: "Submit Proposal" → opens proposal form (pre-filled with user data)
- **Hover**: Show brief modal with slightly more info (still anonymized)

### Job Board Pagination/Load More
- Infinite scroll or "Load More" button
- Filter options at top: Practice Area, Location, Timeline
- Sort by: Most Recent, Most Budget, Best Matching

## 3. Professional Directory (/professionals)

### Search & Filter Interface
- **Practice Area tabs** (active filters shown)
- **Location search** with autocomplete
- **Experience level** slider
- **Subscription status** badge filter
- **Clear all filters** button

### Professional Card Grid
Each professional card displays:
- **Profile photo** (circular, default if none uploaded)
- **Name** and **Title** (e.g., "Senior Corporate Lawyer")
- **Practice area badges** (chips, max 3 displayed)
- **Location tag** (city, country)
- **Verification badge** (checkmark if verified)
- **Rating and review count** (e.g., "4.8 (23 reviews)")
- **Years of experience** (e.g., "7+ years")
- **"Book Consultation" CTA** (if available)

### Filtering & Refinement
- Live filtering as user selects options
- "Reset all" to clear searches
- "Top rated" and "Recently verified" quick filters
- Mobile-friendly collapsible filter panel

### No Results State
- State: "No professionals match your search"
- Suggestions: "Try broadening your practice area selection"
- CTA: "Post a legal job" or "Register as a lawyer"

### Sorting Options
- Default: Best match (combines relevance + verification + rating)
- Options: Most recently verified, Highest rated, Lowest fee (if displayed), A-Z name

## 4. Professional Profile Page (/professionals/[id])

### Profile Header
- Large profile photo
- Name and professional title
- **Verification badge** (prominent, green checkmark if verified)
- **Subscription tier badge** (Basic/Professional/Premium color coding)
- "Book Consultation" or "Send Inquiry" button

### Profile Sections
| Section | Content |
|---------|---------|
| **Bio** | Professional summary (max 300 words) |
| **Practice Areas** | Chip tags with clickable filter |
| **Experience** | Years in practice, notable cases/achievements (anonymized) |
| **Education** | Law school, LL.M, certifications (visible if public) |
| **Service Areas** | Cities/regions where available |
| **Consultation Modes** | Video, audio, in-person icons |
| **Languages** | Language chips |
| **Availability** | "Available" / "Currently unavailable" status |

### Action Buttons
- **Primary**: "Book Consultation" (if availability open) or "Send Inquiry"
- **Secondary**: "Add to favorites" (heart icon, requires login)
- **Tertiary**: "Contact via phone" (if phone listed and public)

### Testimonials/Reviews (if any)
- Displayed as client testimonial cards
- Only shown for verified professionals with reviews
- Anonymous: "Client in Lagos" without full details

### Below Fold
- **Available jobs**: Any active job posts this professional is responding to (anonymized)
- **Recent engagements** (optional)
- **CPD/learning badges** (continuous professional development)
- **Download CV/Resume** (if uploaded and public)

## 5. Post a Legal Job CTA Flow

### Landing Page "Post a Legal Job" Click
1. Redirect to `/legal-job/new` or `(auth)/register` with role selection
2. If not logged in: Show login/register modals
3. If logged in as client: Open job creation form
4. If logged in as lawyer: Show "You're a lawyer" CTA instead

### Job Creation Form (Client-facing)
Same fields as the internal client Legal Job Post form (see CLIENT_LEGAL_JOB_POST_PLAN.md):
- Title, Practice Area, Location, Description
- Fee Structure, Budget Range, Timeline/Urgency
- Client category tracking

### Form Validation & Guidance
- Inline validation on all fields
- Tooltips explaining each field (?" icons)
- Real-time preview of how job will appear on job board
- "This will be visible to verified lawyers on the platform"

### Success State
- Job posted confirmation: "Your legal job is now live!"
- Estimated visibility: "Visible to 500+ verified lawyers in 24 hours"
- Next steps: "Track proposals in your dashboard"
- Analytics: "View your active jobs anytime"

## 6. Join as a Lawyer CTA Flow

### Landing Page "Join as a Lawyer" Click
1. Redirect to `/lawyer-register` or `(auth)/register` with professional role pre-selected
2. If not logged in: Show login/register modals with professional sign-up CTAs
3. If logged in as lawyer: "Update your profile" CTA
4. If logged in as client: "Switch to lawyer mode" option

### Lawyer Registration Form
Fields organized by professional category:

**For Lawyers:**
- Bar License/Enrollment Number (required)
- Practice Areas (multi-select)
- Years of Experience
- Bio (max 500 chars)
- Profile Photo Upload
- Location (city, state)
- Languages
- Available hours/days
- Services offered (video, audio, in-person)

**For Accountants:**
- License Number (required)
- Certifying Body (required)
- Specializations (multiselect)
- Years of Experience
- Bio
- Profile Photo
- Location
- Languages

**For Tax Consultants:**
- Tax ID (required)
- Certifying Body (required)
- Specializations (multiselect)
- Years of Experience
- Bio
- Profile Photo
- Location
- Languages

### Registration Wizard (3 steps)
1. **Account type**: Lawyer / Accountant / Tax Consultant
2. **Professional details**: License, bio, location, languages
3. **Profile setup**: Photo, availability, service types

### Success State
- "Almost ready! Your application is under review"
- Expected timeline: "Verification within 24-48 hours"
- What happens next: "We'll verify your documents and email you"
- Quick link: "Complete profile now" (optional, can finish later)
- Dashboard access: "Log in to your lawyer dashboard"

### Verification Notification Workflow
- Email/SMS notification when verification complete
- "Welcome to AdvisoryConnect - You're now verified!" badge on profile
- Ability to start submitting proposals immediately
- Onboarding tutorial for new lawyers

## 7. Technical Implementation

### API Endpoints
| Endpoint | Method | Description |
|----------|--------|-------------|
| `GET /api/` | Root | Landing page data (featured professionals, recent jobs) |
| `GET /api/jobs/public` | Public job listing | Anonymized job posts for job board |
| `GET /api/professionals/public` | Public professional listing | Searchable directory |
| `GET /api/professionals/:id` | Professional detail | Full profile page |
| `POST /api/register` | User registration | With professional role selection |
| `GET /api/faq` | FAQ data | Landing page frequently asked questions |

### Frontend Pages/ Routes
| Route | Component | Description |
|-------|-----------|-------------|
| `/` | LandingPage | Main marketing page with CTAs |
| `/legal-job/new` | CreateJobForm | Post new legal job (client) |
| `/professionals` | ProfessionalsPage | Public lawyer directory with filters |
| `/professionals/:id` | ProfessionalProfilePage | Individual lawyer profile |
| `/lawyer-register` | LawyerRegister | Lawyer registration wizard |
| `/how-it-works` | HowItWorks | 3-step process explanation |

### Database Enhancements
- **JobPost**: Add `isPublic` boolean (defaults true for new jobs), `anonymizedTitle`, `budgetRangeMask`
- **ProfessionalProfile**: Add `isPublicProfile` boolean, `showContactInfo` flag
- **User**: Add `onboardingStatus`, `roleOnboardingComplete`
- **Subscription**: Track trial periods, conversion from trial to paid

### Design System Requirements
- **Hero section**: Full-width background with gradient or image
- **Job card**: Consistent grid layout, responsive (3 columns desktop, 2 tablet, 1 mobile)
- **Professional card**: Same grid system, verification badge prominence
- **CTA buttons**: Primary (colored), secondary (outlined), tertiary (text link)
- **Mobile-first**: All pages responsive, hamburger menu for navigation
- **Accessibility**: Focus states, alt text for images, proper heading hierarchy

### Integration Points
- **Authentication**: All protected routes require login; public pages unauthenticated-accessible
- **Subscription tier**: Free users get 3 job posts/month, Premium/unlimited
- **Verification**: Only verified lawyers appear with full profile; pending verification shows "pending" badge
- **Pay-per-lead**: Job posts trigger lead tracking; proposals auto-record fees
- **Notifications**: Email on new job post, proposal, or lawyer registration

## 8. Success Metrics
- Landing page conversion rate (CTA clicks): > 5%
- Job board visit-to-signup rate: > 10%
- Professional directory search-to-contact rate: > 15%
- "Join as Lawyer" completion rate (registration → verification): > 40%
- Time from landing page to first action: < 3 minutes

## 9. Quick Implementation Checklist
- [ ] Build landing page with hero, how-it-works, CTAs
- [ ] Create public job board API and component
- [ ] Build professional directory with search/filter
- [ ] Design professional profile page template
- [ ] Implement lawyer registration wizard (3 steps)
- [ ] Create anonymization logic for public job/posts
- [ ] Add registration flow from landing page CTAs
- [ ] Implement SEO metadata for all public pages
- [ ] Test: landing → job creation → job board visibility
- [ ] Test: landing → lawyer reg → verification workflow
- [ ] Add analytics tracking for all CTA clicks and conversions