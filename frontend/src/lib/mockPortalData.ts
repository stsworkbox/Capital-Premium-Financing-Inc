import type {
  LoanApplication,
  PortalDocument,
  Message,
  PortalNotification,
  ActivityItem,
  DashboardStats,
} from '@/types/portal'

// ─── Stats ────────────────────────────────────────────────────────────────────

export const mockStats: DashboardStats = {
  total_applications: 3,
  active_loans: 1,
  total_funded: 85000,
  pending_documents: 2,
  unread_messages: 3,
  unread_notifications: 5,
  profile_completion: 75,
}

// ─── Applications ─────────────────────────────────────────────────────────────

export const mockApplications: LoanApplication[] = [
  {
    id: 'app-001',
    reference: 'CPF-2024-0001',
    category: 'business',
    product_name: 'Business Loan',
    amount: 85000,
    term_months: 36,
    rate: 9.5,
    status: 'funded',
    submitted_at: '2024-01-15T10:00:00Z',
    updated_at: '2024-02-01T14:30:00Z',
    created_at: '2024-01-10T09:00:00Z',
    funded_at: '2024-02-01T14:30:00Z',
    next_step: null,
    progress_pct: 100,
  },
  {
    id: 'app-002',
    reference: 'CPF-2024-0087',
    category: 'personal',
    product_name: 'Personal Loan',
    amount: 25000,
    term_months: 60,
    rate: 11.9,
    status: 'under_review',
    submitted_at: '2024-03-20T11:00:00Z',
    updated_at: '2024-03-22T09:15:00Z',
    created_at: '2024-03-18T08:00:00Z',
    funded_at: null,
    next_step: 'Upload last 3 months bank statements',
    progress_pct: 65,
  },
  {
    id: 'app-003',
    reference: 'CPF-2024-0102',
    category: 'mortgage',
    product_name: 'Mortgage Loan',
    amount: 450000,
    term_months: 360,
    rate: 7.25,
    status: 'draft',
    submitted_at: null,
    updated_at: '2024-03-28T16:45:00Z',
    created_at: '2024-03-28T16:00:00Z',
    funded_at: null,
    next_step: 'Complete application and submit',
    progress_pct: 30,
  },
]

// ─── Documents ────────────────────────────────────────────────────────────────

export const mockDocuments: PortalDocument[] = [
  {
    id: 'doc-001',
    name: 'Government-Issued ID',
    category: 'identity',
    status: 'verified',
    size_kb: 512,
    uploaded_at: '2024-01-12T10:00:00Z',
    required_for: 'All applications',
  },
  {
    id: 'doc-002',
    name: 'Proof of Income (Pay Stubs)',
    category: 'income',
    status: 'verified',
    size_kb: 1024,
    uploaded_at: '2024-01-12T10:05:00Z',
    required_for: 'CPF-2024-0001',
  },
  {
    id: 'doc-003',
    name: 'Business Bank Statements (3 months)',
    category: 'business',
    status: 'pending',
    size_kb: null,
    uploaded_at: null,
    required_for: 'CPF-2024-0087',
  },
  {
    id: 'doc-004',
    name: 'Tax Returns (2 years)',
    category: 'income',
    status: 'pending',
    size_kb: null,
    uploaded_at: null,
    required_for: 'CPF-2024-0087',
  },
  {
    id: 'doc-005',
    name: 'Property Appraisal Report',
    category: 'property',
    status: 'uploaded',
    size_kb: 2048,
    uploaded_at: '2024-03-29T09:00:00Z',
    required_for: 'CPF-2024-0102',
  },
]

// ─── Messages ─────────────────────────────────────────────────────────────────

export const mockMessages: Message[] = [
  {
    id: 'msg-001',
    subject: 'Your loan application has been approved!',
    body: 'Congratulations! We are pleased to inform you that your Business Loan application (CPF-2024-0001) has been approved. Funds will be deposited within 1-2 business days.',
    direction: 'inbound',
    read: true,
    created_at: '2024-02-01T14:30:00Z',
    sender_name: 'James Fontaine — Underwriting',
    sender_avatar: null,
  },
  {
    id: 'msg-002',
    subject: 'Additional documents required for CPF-2024-0087',
    body: 'To continue processing your Personal Loan application, we need you to upload your last 3 months of bank statements. Please log into your portal and navigate to Documents to upload them.',
    direction: 'inbound',
    read: false,
    created_at: '2024-03-22T09:15:00Z',
    sender_name: 'Patricia Kim — Risk Officer',
    sender_avatar: null,
  },
  {
    id: 'msg-003',
    subject: 'Question about my mortgage application',
    body: 'Hi, I wanted to follow up on my mortgage application CPF-2024-0102. Could you let me know what the next steps are?',
    direction: 'outbound',
    read: true,
    created_at: '2024-03-29T10:00:00Z',
    sender_name: 'You',
    sender_avatar: null,
  },
  {
    id: 'msg-004',
    subject: 'Welcome to DBDA Enterprises LLC',
    body: 'Welcome! Your account has been created. Your dedicated advisor Richard Aldridge will reach out shortly to discuss your financing goals.',
    direction: 'inbound',
    read: false,
    created_at: '2024-01-10T09:30:00Z',
    sender_name: 'DBDA Enterprises LLC Team',
    sender_avatar: null,
  },
  {
    id: 'msg-005',
    subject: 'Rate lock confirmation — CPF-2024-0102',
    body: 'Your interest rate of 7.25% has been locked for 60 days on your mortgage application. Please complete your application to secure this rate.',
    direction: 'inbound',
    read: false,
    created_at: '2024-03-30T11:00:00Z',
    sender_name: 'James Fontaine — Underwriting',
    sender_avatar: null,
  },
]

// ─── Notifications ────────────────────────────────────────────────────────────

export const mockNotifications: PortalNotification[] = [
  {
    id: 'notif-001',
    type: 'success',
    title: 'Loan Funded',
    body: 'Your Business Loan (CPF-2024-0001) of $85,000 has been funded.',
    read: true,
    created_at: '2024-02-01T14:30:00Z',
    link: '/portal/applications',
  },
  {
    id: 'notif-002',
    type: 'warning',
    title: 'Documents Required',
    body: '2 documents are pending for your Personal Loan application.',
    read: false,
    created_at: '2024-03-22T09:15:00Z',
    link: '/portal/documents',
  },
  {
    id: 'notif-003',
    type: 'info',
    title: 'Rate Lock Active',
    body: 'Your mortgage rate of 7.25% is locked for 60 days.',
    read: false,
    created_at: '2024-03-30T11:00:00Z',
    link: '/portal/applications',
  },
  {
    id: 'notif-004',
    type: 'alert',
    title: 'Profile Incomplete',
    body: 'Complete your profile to increase your approval chances.',
    read: false,
    created_at: '2024-03-28T08:00:00Z',
    link: '/portal/profile',
  },
  {
    id: 'notif-005',
    type: 'info',
    title: 'New Message',
    body: 'You have 3 unread messages from your lending team.',
    read: false,
    created_at: '2024-03-30T12:00:00Z',
    link: '/portal/messages',
  },
]

// ─── Activity ─────────────────────────────────────────────────────────────────

export const mockActivity: ActivityItem[] = [
  {
    id: 'act-001',
    type: 'status_changed',
    title: 'Application Funded',
    description: 'Business Loan CPF-2024-0001 has been funded — $85,000 deposited.',
    created_at: '2024-02-01T14:30:00Z',
    link: '/portal/applications',
  },
  {
    id: 'act-002',
    type: 'message_received',
    title: 'New Message',
    description: 'Rate lock confirmation received for mortgage application.',
    created_at: '2024-03-30T11:00:00Z',
    link: '/portal/messages',
  },
  {
    id: 'act-003',
    type: 'document_uploaded',
    title: 'Document Uploaded',
    description: 'Property Appraisal Report uploaded for CPF-2024-0102.',
    created_at: '2024-03-29T09:00:00Z',
    link: '/portal/documents',
  },
  {
    id: 'act-004',
    type: 'application_submitted',
    title: 'Application Submitted',
    description: 'Personal Loan application CPF-2024-0087 submitted for review.',
    created_at: '2024-03-20T11:00:00Z',
    link: '/portal/applications',
  },
  {
    id: 'act-005',
    type: 'application_submitted',
    title: 'Draft Saved',
    description: 'Mortgage application CPF-2024-0102 saved as draft.',
    created_at: '2024-03-28T16:45:00Z',
    link: '/portal/applications',
  },
]
