// ─── Auth Types ──────────────────────────────────────────────────────────────

export interface User {
  id: string
  email: string
  first_name: string
  last_name: string
  phone?: string
  role: string
  is_active: boolean
  is_verified: boolean       // frontend alias; backend sends email_verified
  email_verified: boolean    // actual backend field name
  created_at: string
  updated_at: string
}

export interface AuthTokens {
  access_token: string
  refresh_token: string
  token_type: string
}

export interface LoginRequest {
  email: string
  password: string
  remember_me?: boolean
}

export interface RegisterRequest {
  first_name: string
  last_name: string
  email: string
  phone?: string
  password: string
  confirm_password: string
  onboarding?: OnboardingProfileInput
}

export interface OnboardingProfileInput {
  middle_name?: string
  date_of_birth: string
  residence_country: string
  nationality?: string
  address_line1: string
  city: string
  state_region: string
  postal_code: string
  address_country: string
  employment_status: string
  occupation: string
  employer_name?: string
  monthly_income_range: string
  income_source_category: string
  preferred_account_type: 'everyday' | 'savings' | 'both'
  display_currency: 'USD' | 'CAD' | 'EUR' | 'GBP'
  email_notifications: boolean
  // Billing address (optional — may differ from residential address)
  billing_address_line1?: string
  billing_address_line2?: string
  billing_city?: string
  billing_state_region?: string
  billing_postal_code?: string
  billing_country?: string
  accepted_terms: boolean
  accepted_privacy: boolean
}

export interface OnboardingDocument {
  id: string
  document_type: string
  original_name: string
  content_type: string
  size_bytes: number
  status: string
  created_at: string
}

export interface OnboardingProfile extends Omit<OnboardingProfileInput, 'accepted_terms' | 'accepted_privacy'> {
  onboarding_status: string
  sample_document_status: string
  customer_status_message: string | null
  documents: OnboardingDocument[]
  updated_at: string
}

export interface ForgotPasswordRequest {
  email: string
}

export interface ResetPasswordRequest {
  token: string
  new_password: string
  confirm_password: string
}

export interface ChangePasswordRequest {
  current_password: string
  new_password: string
  confirm_password: string
}

export interface UpdateProfileRequest {
  first_name: string
  last_name: string
  phone?: string
}

// ─── API Types ────────────────────────────────────────────────────────────────

export interface ApiResponse<T = unknown> {
  data: T
  message: string
  success: boolean
}

export interface ApiError {
  detail: string | { msg: string; type: string }[]
  status_code?: number
}

// ─── Loan Types ────────────────────────────────────────────────────────────────

export type LoanCategory =
  | 'personal'
  | 'business'
  | 'mortgage'
  | 'auto'
  | 'bridge'
  | 'hard_money'

export interface LoanProduct {
  id: string
  category: LoanCategory
  name: string
  min_amount: number
  max_amount: number
  min_term_months: number
  max_term_months: number
  min_rate: number
  max_rate: number
  description: string
  features: string[]
}
