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
}

export interface ForgotPasswordRequest {
  email: string
}

export interface ResetPasswordRequest {
  token: string
  password: string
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
