import api from '@/lib/axios'
import type { ApplicationDetail, ApplicationSummary } from './loanService'

export interface AdminStats {
  total_users: number
  total_applications: number
  submitted: number
  under_review: number
  approved: number
  funded: number
  declined: number
}

export interface AdminUser {
  id: string
  email: string
  first_name: string
  last_name: string
  phone: string | null
  role: string
  email_verified: boolean
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface PatchPayload {
  status?: string
  admin_notes?: string
  decline_reason?: string
}

export type OnboardingReviewStatus = 'new_submission' | 'pending_review' | 'information_required' | 'under_review' | 'approved_for_demonstration' | 'rejected'

export interface AdminOnboardingDocument {
  id: string
  document_type: string
  original_name: string
  content_type: string
  size_bytes: number
  status: string
  created_at: string
}

export interface AdminOnboardingCustomer {
  user_id: string
  email: string
  first_name: string
  last_name: string
  phone: string | null
  reviewed_by_administrator_id: string | null
  reviewed_at: string | null
  internal_review_note: string | null
  created_at: string
  updated_at: string
  profile: {
    middle_name: string | null
    date_of_birth: string
    residence_country: string
    nationality: string | null
    address_line1: string
    city: string
    state_region: string
    postal_code: string
    address_country: string
    employment_status: string
    occupation: string
    employer_name: string | null
    monthly_income_range: string
    income_source_category: string
    preferred_account_type: string
    display_currency: string
    email_notifications: boolean
    onboarding_status: OnboardingReviewStatus
    sample_document_status: string
    customer_status_message: string | null
    documents: AdminOnboardingDocument[]
    updated_at: string
    billing_address_line1: string | null
    billing_address_line2: string | null
    billing_city: string | null
    billing_state_region: string | null
    billing_postal_code: string | null
    billing_country: string | null
  }
}

export const adminService = {
  async getStats(): Promise<AdminStats> {
    const r = await api.get<AdminStats>('/admin/stats')
    return r.data
  },

  async listApplications(params?: {
    skip?: number; limit?: number; status?: string
  }): Promise<ApplicationSummary[]> {
    const r = await api.get<ApplicationSummary[]>('/admin/applications', { params })
    return r.data
  },

  async getApplication(id: string): Promise<ApplicationDetail> {
    const r = await api.get<ApplicationDetail>(`/admin/applications/${id}`)
    return r.data
  },

  async patchApplication(id: string, data: PatchPayload): Promise<ApplicationDetail> {
    const r = await api.patch<ApplicationDetail>(`/admin/applications/${id}`, data)
    return r.data
  },

  async listUsers(params?: {
    skip?: number; limit?: number; role?: string; is_active?: boolean
  }): Promise<AdminUser[]> {
    const r = await api.get<AdminUser[]>('/admin/users', { params })
    return r.data
  },

  async getUser(id: string): Promise<AdminUser> {
    const r = await api.get<AdminUser>(`/admin/users/${id}`)
    return r.data
  },

  async deactivateUser(id: string): Promise<void> {
    await api.delete(`/admin/users/${id}`)
  },

  async setUserStatus(id: string, is_active: boolean): Promise<AdminUser> {
    const r = await api.patch<AdminUser>(`/admin/users/${id}/status`, { is_active })
    return r.data
  },

  async listOnboardingCustomers(params?: { query?: string; status?: OnboardingReviewStatus; limit?: number }): Promise<AdminOnboardingCustomer[]> {
    return (await api.get<AdminOnboardingCustomer[]>('/admin/onboarding/customers', { params })).data
  },

  async reviewOnboardingCustomer(userId: string, data: { onboarding_status: OnboardingReviewStatus; customer_status_message?: string; internal_review_note?: string }): Promise<AdminOnboardingCustomer> {
    return (await api.patch<AdminOnboardingCustomer>(`/admin/onboarding/customers/${userId}`, data)).data
  },

  async downloadOnboardingDocument(item: AdminOnboardingDocument): Promise<void> {
    const response = await api.get(`/admin/onboarding/sample-documents/${item.id}/download`, { responseType: 'blob' })
    const url = URL.createObjectURL(response.data)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = item.original_name
    anchor.click()
    URL.revokeObjectURL(url)
  },

  exportCsv(applications: ApplicationSummary[]): void {
    const headers = ['Reference','Category','Amount','Status','First Name','Last Name','Submitted','Created']
    const rows = applications.map(a => [
      a.reference,
      a.loan_category ?? '',
      a.loan_amount ?? '',
      a.status,
      a.first_name ?? '',
      a.last_name ?? '',
      a.submitted_at ? new Date(a.submitted_at).toLocaleDateString() : '',
      new Date(a.created_at).toLocaleDateString(),
    ])
    const csv = [headers, ...rows].map(r => r.map(v => `"${v}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href = url; a.download = `applications-${Date.now()}.csv`; a.click()
    URL.revokeObjectURL(url)
  },
}
