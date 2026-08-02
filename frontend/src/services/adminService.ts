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
