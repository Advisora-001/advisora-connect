import re

with open('api.ts', 'r') as f:
    content = f.read()

# Add import for Engagement type
content = content.replace(
    'import type { LawyerListItem } from "@/types/api";',
    'import type { LawyerListItem, Engagement } from "@/types/api";'
)

# Update getLawyerEngagements return type
content = content.replace(
    'return this.request<{ engagements: Array<unknown>; pagination: { page: number; limit: number; total: number; pages: number } }>(url);',
    'return this.request<{ engagements: Array<Engagement>; pagination: { page: number; limit: number; total: number; pages: number } }>(url);'
)

# Update getClientEngagements return type (same as above, already replaced)

# Update getEngagement return type
content = content.replace(
    'return this.request<{ engagement: unknown }>(`/engagements/${id}`);',
    'return this.request<{ engagement: Engagement }>(`/engagements/${id}`);'
)

# Update addHourEntry return type
old = "return this.request<{ message: string; engagement: unknown }>('/engagements/"
new = "return this.request<{ message: string; engagement: Engagement }>('/engagements/"
content = content.replace(old, new)

# Update addMeeting return type
content = content.replace(old, new)

# Update updateEngagementStatus return type - need different pattern
old2 = "return this.request<{ message: string; engagement: unknown }>('/engagements/"
content = content.replace(old2, new)

# Update renewEngagement return type
content = content.replace(old2, new)

# Update getAdminEngagements return type
content = content.replace(
    'return this.request<{ engagements: Array<unknown>; pagination: { page: number; limit: number; total: number; pages: number } }>(url);',
    'return this.request<{ engagements: Array<Engagement>; pagination: { page: number; limit: number; total: number; pages: number } }>(url);'
)

# Update getAdminEngagement return type
content = content.replace(
    'return this.request<{ engagement: unknown }>(`/engagements/admin/${id}`);',
    'return this.request<{ engagement: Engagement }>(`/engagements/admin/${id}`);'
)

# Update updateAdminEngagement return type
old3 = "return this.request<{ message: string; engagement: unknown }>('/engagements/admin/"
new3 = "return this.request<{ message: string; engagement: Engagement }>('/engagements/admin/"
content = content.replace(old3, new3)

with open('api.ts', 'w') as f:
    f.write(content)
print('Updated API types!')
