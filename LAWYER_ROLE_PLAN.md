# Lawyer Role Feature Implementation Plan

## Overview
This feature implements the Lawyer role in AdvisoryConnect, enabling legal professionals to create profiles, browse job posts, submit proposals, and manage client engagements. Integrated with the platform's three revenue models: subscription SaaS, pay-per-lead, and featured listings.

## 1. Profile Setup

### Required Profile Fields
| Field | Type | Validation | Display |
|-------|------|------------|---------|
| **Bar License/Enrollment Number** | Short text (max 50 chars) | Required, unique | Displayed on verified profile |
| **Practice Areas** | Multi-select dropdown | Required (min 1, max 3) | List on profile card |
| **Years of Experience** | Number (0-50) | Required, min 0 | Displayed as "X+ years experience" |
| **Bio** | Long text (max 500 chars) | Required | Displayed on profile page |
| **Location** | Short text (city, state) | Required (e.g., "Lagos, Nigeria") | Filterable in search |
| **Profile Photo** | Upload (JPG/PNG, max 2MB) | Optional | Circular avatar on all pages |
| **Phone Number** | String (max 20 chars) | Optional | Displayed contact method |
| **Languages** | Multi-select | Optional (English, French, Portuguese, others) | Filterable search |
| **Office Address** | Text area | Optional | Shown on profile if provided |
| **Available Days** | Multi-select | Optional (Mon-Sun) | Availability calendar |
| **Available Hours** | String (e.g., "9:00 AM - 6:00 PM") | Optional | displayed on availability |

### Category-Specific Additional Fields
| Category | Additional Fields |
|----------|-------------------|
| **Lawyer** | SCN (State Counsel Number), Bar Association, Primary Practice Area |
| **Accountant** | License Number, Certifying Body, Specializations (Tax, Audit, etc.) |
| **Tax Consultant** | Tax ID, Certifying Body, Specializations (Corporate Tax, Personal Tax, etc.) |

### Verification System
- **Status**: pending → verified → rejected
- **Badge**: Visible checkmark on profile when verified
- **Requirements**: Bar certificate, ID document, Practice evidence
- **Admin workflow**: Document upload → review → approve/reject
- **Re-verification**: Annual renewal reminder

## 2. Browse/Filter Legal Job Posts

### Search Filters Interface
| Filter | Type | Options |
|--------|------|---------|
| **Practice Area** | Category tabs | Corporate, Family, Property/Real Estate, Employment, Litigation, IP |
| **Location** | Text input + autocomplete | City/region suggestions |
| **Budget Range** | Slider + input | Custom range or predefined buckets |
| **Timeline** | Select dropdown | ASAP, Within 1 Week, 1-2 Weeks, 1 Month, 2+ Months |
| **Experience Level** | Select dropdown | Junior (0-3 yrs), Mid-level (3-7 yrs), Senior (7-15 yrs), Expert (15+ yrs) |
| **Subscription Status** | Badge filter | Basic, Professional, Premium (show appropriate jobs) |

### Job Board Layout
Each job post card displays:
- Job title (truncated with ellipsis)
- Practice area badge (color-coded)
- Location tag
- Budget indicator (₦ range or "Negotiable")
- Timeline badge (ASAP, 1wk, etc.)
- Lawyer count/proposals received badge
- "Submit Proposal" CTA button

### No Results State
When filters produce no matches:
- Illustrated empty state
- Encouraging message: "Try adjusting your filters"
- Quick suggestions to broaden search
- CTA: "Post your first legal job"

## 3. Submit a Proposal on a Job Post

### Proposal Form Fields
| Field | Type | Validation |
|-------|------|------------|
| **Cover Note** | Long text (max 500 chars) | Required, min 50 chars |
| **Proposed Fee** | Currency input | Required, min ₦5,000 |
| **Proposed Structure** | Select | Flat Fee, Hourly, Retainer |
| **Estimated Turnaround** | Select | ASAP, 3-5 Days, 1 Week, 2 Weeks, 1 Month |
| **Relevant Experience** | Text (max 200 chars) | Optional, highlights matching background |
| **Attachments** | File upload (max 2 files, 5MB each) | Optional, supporting docs |

### Proposal Submission Flow
1. Lawyer clicks "Submit Proposal" on job post
2. Form opens with pre-filled lawyer profile data (bio, experience, practice areas)
3. Lawyer fills in proposal-specific fields
4. Preview section shows what lawyer will see
5. Submit proposal
6. System records: proposal created, lawyer notified, job updated with new proposal count
7. Lawyer receives confirmation and notification

### Proposal Review (From Lawyer Dashboard)
- Lawyer can view status of all submitted proposals
- **Statuses**: pending, under-review, accepted, declined, expired
- **Edit proposal**: Allowed before lawyer responds
- **Withdraw proposal**: Before lawyer accepts/responds
- **Message client**: Direct communication channel

## 4. Dashboard: Track Submitted Proposals & Active Engagements

### Dashboard Layout (Left Sidebar Navigation)
| Section | Description |
|---------|-------------|
| **Overview** | Total proposals, acceptance rate, active engagements |
| **Submitted Proposals** | List of all proposals with status badges |
| **Active Engagements** | Currently hired clients/jobs |
| **Inbox** | Messages from clients on proposals |
| **Payments** | Lead fees received, pending, invoices |
| **Profile** | Edit profile, verification status, subscription tier |

### Submitted Proposals List
For each proposal:
- Job title and client name (truncated)
- Proposed fee and structure
- Submission date and status badge
- Client response (pending/accepted/declined)
- Action buttons: Edit, Withdraw, Message Client

### Active Engagements Section
When lawyer hires a client:
- **Engagement card** shows:
  - Client name and job title
  - Engagement start date
  - Consultation schedule
  - Payment status (lead fee paid, ongoing)
  - Messaging shortcut
  - Option to mark engagement complete

### Payment Tracking
- **Lead fee status**: unpaid → paid → failed
- **Payment history** with dates and references
- **Invoice generation** for records
- **Platform fee breakdown**: Lawyer receives amount minus platform percentage

### Notification Center
- New proposal received
- Client accepted/rejected proposal
- Client messaged
- Lead fee payment received/failed
- Verification status changes
- Subscription renewal reminder

## 5. Technical Implementation

### API Endpoints
| Endpoint | Method | Description |
|----------|--------|-------------|
| `POST /api/professionals` | Create/update professional profile |
| `GET /api/professionals/:id` | Get professional profile |
| `GET /api/professionals` | List professionals with filters |
| `POST /api/jobs` | Create new legal job post |
| `GET /api/jobs` | List job posts with filters |
| `GET /api/jobs/:id` | Get job details |
| `POST /api/proposals` | Submit proposal on job |
| `GET /api/proposals` | List proposals (my proposals, job proposals) |
| `PUT /api/proposals/:id` | Update proposal (edit, withdraw) |
| `PUT /api/proposals/:id/status` | Change proposal status |
| `POST /api/proposals/:id/messages` | Send message on proposal |
| `GET /api/proposals/:id/messages` | Get message thread |
| `PUT /api/professionals/:id/verification` | Update verification status |

### Database Schema Extensions
- **ProfessionalProfile**: Extended with category, verification fields (already exists)
- **JobPost**: Add clientId, acceptance tracking
- **Proposal**: lawyerId, jobId, proposedFee, proposedStructure, turnaroundTime, coverNote, status, leadFeePaid
- **User**: Subscription tier, professional role, onboarding status

### Frontend Components
- `ProfessionalProfileForm.tsx` - Profile creation/editing with category-specific fields
- `JobCard.tsx` - Job post card with filters
- `ProposalForm.tsx` - Proposal submission form
- `LawyerDashboard.tsx` - Main dashboard with all sections
- `ProposalList.tsx` - List of submitted proposals with status
- `EngagementOverview.tsx` - Active engagements summary
- `VerificationBadge.tsx` - Visual verification status indicator

### State Management
- React Query for professional data and job listings
- Form state with React Hook Form + Zod (category-specific schemas)
- Status tracking with WebSocket for real-time proposal updates
- Context provider for user role and subscription tier

### Integration Points
- **Subscription tier**: Controls how many proposals lawyer can submit/month
- **Verification status**: Verified lawyers get priority in search, can submit proposals
- **Pay-per-lead**: Lead fee auto-calculated and tracked per proposal
- **Featured listings**: Lawyers can purchase visibility on job board
- **Calendar integration**: Available hours sync with booking system

## 6. Success Metrics
- Average time from profile completion to first proposal: < 48 hours
- Proposal acceptance rate by verified lawyers: > 40%
- Lawyer response rate to client messages: > 80% within 24h
- Subscription conversion rate (Basic → Professional): > 25%
- Featured listing click-through rate: > 15%

## 7. Quick Implementation Checklist
- [ ] Build ProfessionalProfile form with category-specific fields
- [ ] Implement verification status flow (upload → review → approve)
- [ ] Create job search and filter components
- [ ] Build proposal submission form and flow
- [ ] Design lawyer dashboard layout and components
- [ ] Implement proposal status tracking and messaging
- [ ] Add payment/lead fee tracking for proposals
- [ ] Create verification badge component
- [ ] Test: create profile → search jobs → submit proposal → receive acceptance
- [ ] Verify subscription tier limits on proposal submissions