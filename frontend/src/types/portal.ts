// ─── Loan Application ─────────────────────────────────────────────────────────

export type ApplicationStatus =
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'approved'
  | 'conditional_approval'
  | 'funded'
  | 'declined'
  | 'withdrawn'

export type LoanCategory =
  | 'personal'
  | 'business'
  | 'mortgage'
  | 'auto'
  | 'bridge'
  | 'hard_money'

export interface LoanApplication {
  id: string
  reference: string
  category: LoanCategory
  product_name: string
  amount: number
  term_months: number
  rate: number
  status: ApplicationStatus
  submitted_at: string | null
  updated_at: string
  created_at: string
  funded_at: string | null
  next_step: string | null
  progress_pct: number
}

// ─── Document ────────────────────────────────────────────────────────────────

export type DocumentStatus = 'pending' | 'uploaded' | 'verified' | 'rejected'
export type DocumentCategory = 'identity' | 'income' | 'property' | 'business' | 'other'

export interface PortalDocument {
  id: string
  name: string
  category: DocumentCategory
  status: DocumentStatus
  size_kb: number | null
  uploaded_at: string | null
  required_for: string
}

// ─── Message ─────────────────────────────────────────────────────────────────

export type MessageDirection = 'inbound' | 'outbound'

export interface Message {
  id: string
  subject: string
  body: string
  direction: MessageDirection
  read: boolean
  created_at: string
  sender_name: string
  sender_avatar: string | null
}

// ─── Notification ─────────────────────────────────────────────────────────────

export type NotificationType = 'info' | 'success' | 'warning' | 'alert'

export interface PortalNotification {
  id: string
  type: NotificationType
  title: string
  body: string
  read: boolean
  created_at: string
  link: string | null
}

// ─── Activity ─────────────────────────────────────────────────────────────────

export type ActivityType =
  | 'application_submitted'
  | 'application_updated'
  | 'document_uploaded'
  | 'message_received'
  | 'status_changed'
  | 'payment_made'
  | 'offer_received'

export interface ActivityItem {
  id: string
  type: ActivityType
  title: string
  description: string
  created_at: string
  link: string | null
}

// ─── Dashboard Stats ──────────────────────────────────────────────────────────

export interface DashboardStats {
  total_applications: number
  active_loans: number
  total_funded: number
  pending_documents: number
  unread_messages: number
  unread_notifications: number
  profile_completion: number
}
