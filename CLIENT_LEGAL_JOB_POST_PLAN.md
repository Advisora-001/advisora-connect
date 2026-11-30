# Client Legal Job Post Feature Implementation Plan

## Overview
This feature enables clients to post legal job requests that lawyers can respond to with proposals. The system supports the full lifecycle from job creation to hiring, integrated with the pay-per-lead revenue model.

## 1. Form Fields (Legal Job Post Creation)

### Core Fields
| Field | Type | Validation | Required |
|-------|------|------------|----------|
| **Title** | Short text (max 100 chars) | Required, min 3 chars | Yes |
| **Practice Area** | Select dropdown | Corporate, Family, Property/Real Estate, Employment, Litigation, IP | Yes |
| **Location/Jurisdiction** | Short text (max 100 chars) | Required (e.g., "Lagos, Nigeria") | Yes |
| **Description** | Long text (max 2000 chars) | Required | Yes |
| **Fee Structure** | Select dropdown | Flat Fee, Hourly, Retainer | Yes |
| **Budget Range** | Custom text or range | Required (format: "₦50,000 - ₦200,000" or "From ₦X") | Yes |
| **Timeline/Urgency** | Select dropdown | ASAP, Within 1 Week, 1-2 Weeks, 1 Month, 2+ Months | Yes |

### Additional Context Fields
- **Client Category**: Internal tracking (Individual, Small Business, Enterprise)
- **Urgency Level**: Low, Medium, High (visual priority indicator)
- **Preferred Contact Method**: Email, Phone, Platform Messaging

## 2. Dashboard: Active Job Posts

### Job Card Layout
Each job post in the client dashboard displays:
- Job title and practice area badge
- Location and timeline indicator
- Status badge: Active, Proposals Received, Hired, Closed
- Number of proposals received
- Last activity timestamp
- Action buttons: View Proposals, Message Lawyers, Extend Deadline, Close Job

### Status States
| Status | Description | Available Actions |
|--------|-------------|-------------------|
| **Active** | Job is live, accepting proposals | View proposals, message lawyers, extend deadline |
| **Proposals Received** | Lawyers have submitted proposals | Review proposals, accept/decline, message lawyers |
| **Hired** | Client has selected a lawyer | View engagement details, message lawyer, close job |
| **Closed** | Job completed or abandoned | View history, no actions available |

### Job Details Page
When clicking "View Proposals" on a job card:
- **Proposal list** with lawyer name, firm, proposed fee, estimated turnaround, cover note excerpt
- **Filter/sort**: By fee (low/high), by turnaround (fast/slow), by rating
- **Search**: Find specific lawyers by name or firm
- **Action per proposal**: Accept, Decline, Request Revision, Message Lawyer

## 3. Reviewing & Messaging Applicants

### Proposal Review Interface
For each proposal, the client sees:
- Lawyer profile badge (verification status, rating, review count)
- Proposed fee and payment structure
- Estimated turnaround time
- Cover note (full text)
- Lawyer's relevant practice areas and experience
- Option to: Accept Proposal, Decline Proposal, Request Revision

### Messaging System
- **In-platform messaging** between client and selected lawyer
- **Message history** stored per job post
- **Notification alerts** when lawyer responds
- **Attachment support** for documents (up to 5MB)
- **Message templates** for common responses (e.g., "Thank you for your proposal")

### Communication Flow
1. Client messages lawyer via "Contact" button on proposal
2. Lawyer receives notification and can respond
3. Both parties can continue conversation within platform
4. Messages visible only to client and selected lawyer (private)
5. Conversation history exported when job marked as "Hired"

## 4. Marking Job as "Hired" or "Closed"

### Mark as Hired Flow
1. Client selects a proposal to accept
2. System prompts: "Confirm hiring [Lawyer Name]?"
3. Client confirms engagement details
4. Job status changes to "Hired"
5. Lawyer's profile updates with "Active Engagement" badge
6. Client redirected to engagement dashboard
7. Payment flow initiated (if pay-per-lead model active)

### Mark as Closed Flow
1. Client navigates to job details
2. Clicks "Close Job" 
3. System prompts: "Reason for closing?" (select from: Client found lawyer elsewhere, Scope changed, No longer needed, Duplicate post, Other)
4. Client selects reason
5. Job status changes to "Closed"
6. Job removed from active listings but accessible in "Closed Jobs" archive
7. All messaging disabled for closed job

### Post-Hiring Actions
- **Engagement dashboard** opens with:
  - Lawyer contact details
  - Messaging interface
  - Document sharing capability
  - Appointment scheduling (if consultation booked)
  - Payment tracking (lead fee status)
  - Review/rating option after engagement completes

## 5. Technical Implementation

### API Endpoints
| Endpoint | Method | Description |
|----------|--------|-------------|
| `POST /api/jobs` | Create new legal job post |
| `GET /api/jobs` | List client's active job posts |
| `GET /api/jobs/:id` | Get specific job details |
| `PUT /api/jobs/:id` | Update job status/fields |
| `POST /api/jobs/:id/proposals` | Submit proposal on job |
| `GET /api/jobs/:id/proposals` | List proposals for job |
| `PUT /api/jobs/:id/proposals/:proposalId` | Accept/decline proposal |
| `POST /api/jobs/:id/messages` | Send message to lawyer |
| `GET /api/jobs/:id/messages` | Retrieve message history |

### Database Schema Changes
- **JobPost model**: title, practiceArea, location, description, feeStructure, budgetRange, timelineUrgency, clientId, status, createdAt, updatedAt
- **Proposal model**: lawyerId, jobId, proposedFee, proposedStructure, turnaroundTime, coverNote, status, createdAt
- **JobMessage model**: jobId, senderId, receiverId, content, createdAt, readStatus

### Frontend Components
- `LegalJobForm.tsx` - Form for creating job posts
- `JobCard.tsx` - Card displaying job in dashboard
- `JobDetailsPage.tsx` - Full job view with proposals
- `ProposalCard.tsx` - Individual proposal with accept/decline actions
- `JobMessageThread.tsx` - Messaging interface
- `HireConfirmation.tsx` - Confirmation after hiring

### State Management
- React Query for job data fetching and caching
- Form state with React Hook Form + Zod validation
- Status tracking with context provider

### Integration Points
- **Pay-per-lead**: When job marked as "Hired", lead fee automatically recorded
- **Subscription tier**: Basic users can post X jobs/month, Premium/unlimited
- **Verification**: Only verified lawyers can submit proposals on client jobs
- **Notifications**: Email + in-app notifications for new proposals

## 6. Success Metrics
- Average time from job post to hiring: < 7 days
- Proposal acceptance rate: > 30%
- Lawyer response rate within 24h: > 80%
- Client satisfaction score after hiring: > 4/5

## 7. Quick Implementation Checklist
- [ ] Create JobPost model and API routes
- [ ] Build LegalJobForm component with validation
- [ ] Implement JobCard and dashboard list
- [ ] Build Proposal submission flow
- [ ] Create message thread component
- [ ] Implement Hired/Closed status transitions
- [ ] Add pay-per-lead trigger on hire
- [ ] Design notification system for new proposals
- [ ] Test end-to-end flow: create job → receive proposal → hire lawyer