import api from '@/lib/axios'
import type { WizardFormData } from '@/types/application'

// ─── Types matching backend schemas ──────────────────────────────────────────

export interface ApplicationSummary {
  id: string
  reference: string
  user_id: string
  status: string
  loan_category: string | null
  loan_amount: string | null
  first_name: string | null
  last_name: string | null
  created_at: string
  updated_at: string
  submitted_at: string | null
}

export interface ApplicationDetail extends ApplicationSummary {
  address_line1: string | null
  city: string | null
  state: string | null
  zip_code: string | null
  employer_name: string | null
  occupation: string | null
  employment_type: string | null
  monthly_gross_income: string | null
  annual_income: string | null
  income_source: string | null
  loan_purpose: string | null
  repayment_term: string | null
  additional_notes: string | null
  bank_name: string | null
  account_holder: string | null
  account_number_last4: string | null
  account_type: string | null
  id_type: string | null
  id_country_issue: string | null
  id_expiry_date: string | null
  references_data: Record<string, unknown> | null
  consents: Record<string, unknown> | null
  agreements: Record<string, unknown> | null
  documents_metadata: Record<string, unknown> | null
  admin_notes: string | null
  decline_reason: string | null
  decided_at: string | null
  funded_at: string | null
}

export interface SaveDraftPayload {
  application_id?: string | null
  step1?: Record<string, unknown> | null
  step2?: Record<string, unknown> | null
  step3?: Record<string, unknown> | null
  step4?: Record<string, unknown> | null
  step5?: Record<string, unknown> | null
  step6?: Record<string, unknown> | null
  step7?: Record<string, unknown> | null
  step8?: Record<string, unknown> | null
  step9?: Record<string, unknown> | null
  step10?: Record<string, unknown> | null
  step11?: Record<string, unknown> | null
}

export interface UploadResult {
  file_key: string
  original_name: string
  size: number
  content_type: string
  url: string
}

// ─── Build step payload from WizardFormData ───────────────────────────────────

export function wizardToPayload(
  formData: WizardFormData,
  applicationId: string | null = null,
): SaveDraftPayload {
  // Cast each step through `unknown` to satisfy TypeScript — the backend
  // accepts any JSON object matching the wizard step shapes.
  const s = (v: unknown) => v as Record<string, unknown>
  return {
    application_id: applicationId ?? undefined,
    step1:  s(formData.step1),
    step2:  s(formData.step2),
    step3:  s(formData.step3),
    step4:  s(formData.step4),
    step5:  s(formData.step5),
    step6:  s(formData.step6),
    step7:  s(formData.step7),
    step8:  s(formData.step8),
    step9:  s(formData.step9),
    step10: s(formData.step10),
    step11: {} as Record<string, unknown>,
  }
}

// ─── Service ──────────────────────────────────────────────────────────────────

export const loanService = {
  async saveDraft(payload: SaveDraftPayload): Promise<ApplicationDetail> {
    const response = await api.post<ApplicationDetail>('/loan/save-draft', payload)
    return response.data
  },

  async submitApplication(applicationId: string): Promise<ApplicationDetail> {
    const response = await api.post<ApplicationDetail>('/loan/submit', {
      application_id: applicationId,
    })
    return response.data
  },

  async deleteDraft(id: string): Promise<void> {
    await api.delete(`/loan/${id}`)
  },

  async getMyApplications(): Promise<ApplicationSummary[]> {
    const response = await api.get<ApplicationSummary[]>('/loan/my-applications')
    return response.data
  },

  async getApplication(id: string): Promise<ApplicationDetail> {
    const response = await api.get<ApplicationDetail>(`/loan/${id}`)
    return response.data
  },

  async uploadDocument(file: File, docType: string): Promise<UploadResult> {
    const form = new FormData()
    form.append('file', file)
    form.append('doc_type', docType)
    const response = await api.post<UploadResult>('/loan/upload', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return response.data
  },
}
