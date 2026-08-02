import type { LoanCategory } from './portal'

// ─── Step 1 — Loan Type Selection ────────────────────────────────────────────

export interface Step1Data {
  loan_category: LoanCategory | ''
}

// ─── Step 2 — Personal Information ───────────────────────────────────────────

export type Gender = 'male' | 'female' | 'non_binary' | 'prefer_not_to_say'
export type MaritalStatus = 'single' | 'married' | 'divorced' | 'widowed' | 'separated'

export interface Step2Data {
  first_name: string
  last_name: string
  middle_name: string
  date_of_birth: string
  gender: Gender | ''
  marital_status: MaritalStatus | ''
  nationality: string
  ssn: string
}

// ─── Step 3 — Address ─────────────────────────────────────────────────────────

export type HomeOwnership = 'own' | 'rent' | 'family' | 'other'
export type LengthOfStay =
  | 'less_than_1'
  | '1_to_3'
  | '3_to_5'
  | '5_to_10'
  | 'more_than_10'

export interface Step3Data {
  address_line1: string
  address_line2: string
  city: string
  state: string
  zip_code: string
  length_of_stay: LengthOfStay | ''
  home_ownership: HomeOwnership | ''
}

// ─── Step 4 — Employment ─────────────────────────────────────────────────────

export type EmploymentType =
  | 'full_time'
  | 'part_time'
  | 'self_employed'
  | 'contract'
  | 'retired'
  | 'unemployed'
  | 'student'

export type EmploymentLength =
  | 'less_than_1'
  | '1_to_2'
  | '2_to_5'
  | '5_to_10'
  | 'more_than_10'

export interface Step4Data {
  employer_name: string
  occupation: string
  employment_type: EmploymentType | ''
  employment_length: EmploymentLength | ''
  employer_address: string
  employer_phone: string
}

// ─── Step 5 — Income ─────────────────────────────────────────────────────────

export type IncomeSource =
  | 'employment'
  | 'self_employment'
  | 'rental'
  | 'investments'
  | 'pension'
  | 'benefits'
  | 'other'

export type PayFrequency =
  | 'weekly'
  | 'bi_weekly'
  | 'semi_monthly'
  | 'monthly'
  | 'annually'

export interface Step5Data {
  monthly_gross_income: string
  secondary_income: string
  income_source: IncomeSource | ''
  pay_frequency: PayFrequency | ''
  annual_income: string
  pay_schedule: string
  next_pay_date: string
  direct_deposit: 'yes' | 'no' | ''
}

// ─── Step 6 — Loan Details ────────────────────────────────────────────────────

export type LoanPurpose =
  | 'debt_consolidation'
  | 'home_improvement'
  | 'medical'
  | 'vehicle'
  | 'business_expansion'
  | 'real_estate'
  | 'education'
  | 'wedding'
  | 'vacation'
  | 'emergency'
  | 'other'

export type RepaymentTerm =
  | '6'
  | '12'
  | '24'
  | '36'
  | '48'
  | '60'
  | '84'
  | '120'
  | '180'
  | '240'
  | '360'

export interface Step6Data {
  loan_category: LoanCategory | ''
  loan_amount: string
  loan_purpose: LoanPurpose | ''
  repayment_term: RepaymentTerm | ''
  preferred_payment_date: string
  applied_before: 'yes' | 'no' | ''
  additional_notes: string
}

// ─── Step 7 — Banking ────────────────────────────────────────────────────────

export type AccountType = 'checking' | 'savings' | 'money_market' | 'business'
export type PaymentMethod = 'ach' | 'check' | 'wire' | 'debit_card'

export interface Step7Data {
  bank_name: string
  account_holder: string
  account_number: string
  routing_number: string
  account_type: AccountType | ''
  direct_deposit: 'yes' | 'no' | ''
  banking_since: string
  preferred_payment_method: PaymentMethod | ''
}

// ─── Step 8 — References ─────────────────────────────────────────────────────

export type ReferenceRelationship =
  | 'family'
  | 'friend'
  | 'colleague'
  | 'employer'
  | 'neighbor'
  | 'other'

export interface PersonalReference {
  full_name: string
  relationship: ReferenceRelationship | ''
  phone: string
  email: string
  address: string
}

export interface Step8Data {
  reference1: PersonalReference
  reference2: PersonalReference
}

// ─── Step 9 — Identity Verification ──────────────────────────────────────────

export type GovIdType = 'drivers_license' | 'passport' | 'national_id' | 'state_id'

export interface Step9Data {
  id_type: GovIdType | ''
  id_number: string
  issue_date: string
  expiry_date: string
  country_of_issue: string
  ssn_optional: string
  confirm_correct: boolean
  authorize_verify: boolean
  consent_electronic: boolean
  esig_full_name: string
  esig_date: string
}

// ─── Step 10 — Supporting Documents ──────────────────────────────────────────

export interface UploadedFile {
  name: string
  size: number
  type: string
  uploaded_at: string
}

export interface Step10Data {
  government_id:       UploadedFile | null
  proof_of_income:     UploadedFile | null
  bank_statement:      UploadedFile | null
  proof_of_address:    UploadedFile | null
  employment_letter:   UploadedFile | null
  additional_document: UploadedFile | null
}

// ─── Full wizard form data ────────────────────────────────────────────────────

export interface WizardFormData {
  step1: Step1Data
  step2: Step2Data
  step3: Step3Data
  step4: Step4Data
  step5: Step5Data
  step6: Step6Data
  step7: Step7Data
  step8: Step8Data
  step9: Step9Data
  step10: Step10Data
}

export const TOTAL_STEPS = 12

export const initialFormData: WizardFormData = {
  step1: { loan_category: '' },
  step2: {
    first_name: '',
    last_name: '',
    middle_name: '',
    date_of_birth: '',
    gender: '',
    marital_status: '',
    nationality: '',
    ssn: '',
  },
  step3: {
    address_line1: '',
    address_line2: '',
    city: '',
    state: '',
    zip_code: '',
    length_of_stay: '',
    home_ownership: '',
  },
  step4: {
    employer_name: '',
    occupation: '',
    employment_type: '',
    employment_length: '',
    employer_address: '',
    employer_phone: '',
  },
  step5: {
    monthly_gross_income: '',
    secondary_income: '',
    income_source: '',
    pay_frequency: '',
    annual_income: '',
    pay_schedule: '',
    next_pay_date: '',
    direct_deposit: '',
  },
  step6: {
    loan_category: '',
    loan_amount: '',
    loan_purpose: '',
    repayment_term: '',
    preferred_payment_date: '',
    applied_before: '',
    additional_notes: '',
  },
  step7: {
    bank_name: '',
    account_holder: '',
    account_number: '',
    routing_number: '',
    account_type: '',
    direct_deposit: '',
    banking_since: '',
    preferred_payment_method: '',
  },
  step8: {
    reference1: {
      full_name: '',
      relationship: '',
      phone: '',
      email: '',
      address: '',
    },
    reference2: {
      full_name: '',
      relationship: '',
      phone: '',
      email: '',
      address: '',
    },
  },
  step9: {
    id_type: '',
    id_number: '',
    issue_date: '',
    expiry_date: '',
    country_of_issue: '',
    ssn_optional: '',
    confirm_correct: false,
    authorize_verify: false,
    consent_electronic: false,
    esig_full_name: '',
    esig_date: '',
  },
  step10: {
    government_id:       null,
    proof_of_income:     null,
    bank_statement:      null,
    proof_of_address:    null,
    employment_letter:   null,
    additional_document: null,
  },
}
