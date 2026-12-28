import api from '@/lib/axios'

// ── Ledger ─────────────────────────────────────────────────────────────────────
export type LedgerEntry = {
  reference: string
  entry_type: LedgerEntryType
  amount: string
  available_delta: string
  reserved_delta: string
  description: string
  created_at: string
}

/** All ledger entry types — mirrors backend LedgerEntryType enum. */
export type LedgerEntryType =
  | 'admin_credit'
  | 'transfer_debit'
  | 'transfer_credit'
  | 'fee_debit'
  | 'withdrawal_reservation'
  | 'withdrawal_release'
  | 'withdrawal_simulated_completion'

export const LEDGER_ENTRY_LABELS: Record<LedgerEntryType, string> = {
  admin_credit:                    'Credit',
  transfer_debit:                  'Transfer Sent',
  transfer_credit:                 'Transfer Received',
  fee_debit:                       'Fee',
  withdrawal_reservation:          'Withdrawal Reserved',
  withdrawal_release:              'Withdrawal Released',
  withdrawal_simulated_completion: 'Withdrawal Completed',
}

// ── Transfers ──────────────────────────────────────────────────────────────────
/** Transfer lifecycle status — mirrors backend TransferStatus enum. */
export type TransferStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled'

export const TRANSFER_STATUS_LABELS: Record<TransferStatus, string> = {
  pending:    'Pending',
  processing: 'Processing',
  completed:  'Completed',
  failed:     'Failed',
  cancelled:  'Cancelled',
}

export type AppliedFee = {
  fee_type: string
  description: string
  amount: string
}

export type FeePreview = {
  fee_type: string
  description: string
  amount: string
  is_flat: boolean
}

export type TransferFeePreview = {
  transfer_amount: string
  fees: FeePreview[]
  total_fees: string
  total_required: string
}

export type DemoTransfer = {
  reference: string
  direction: 'sent' | 'received'
  amount: string
  description: string
  counterparty_account_identifier: string | null
  // Transaction progression
  status: TransferStatus
  failure_reason: string | null
  // Balance snapshot — sender view only
  sender_opening_balance: string | null
  sender_closing_balance: string | null
  total_fees_charged: string
  applied_fees: AppliedFee[]
  created_at: string
}

// ── Auth codes ─────────────────────────────────────────────────────────────────
export type AuthCodeRequestResponse = {
  transfer_id: string
  delivery_channel: string
  expires_in_seconds: number
  max_attempts: number
  message: string
}

export type AuthCodeVerifyResponse = {
  transfer_id: string
  verified: boolean
  message: string
}

// ── Withdrawals ────────────────────────────────────────────────────────────────
export type WithdrawalEvent = {
  event_type: string
  progress_percent: number | null
  customer_message: string | null
  created_at: string
}

export type Withdrawal = {
  id: string
  reference: string
  amount: string
  destination_label: string
  status: 'on_hold' | 'resolved_simulated' | 'rejected' | 'cancelled'
  progress_percent: number
  customer_support_response: string | null
  created_at: string
  updated_at: string
  events: WithdrawalEvent[]
}

// ── Accounts ───────────────────────────────────────────────────────────────────
export type TransferRecipient = { account_identifier: string; display_name: string }

export type AdminLedgerEntry = LedgerEntry & {
  account_identifier: string
  account_type: string
  customer_name: string
}

export type AdminAuditLog = {
  action: string
  target_type: string
  target_id: string
  context: Record<string, unknown>
  created_at: string
}

/** Per-account summary returned inside DemoOverview.accounts */
export type AccountSummary = {
  account_id: string
  account_type: 'checking' | 'savings'
  account_identifier: string
  account_number: string
  available_balance: string
  reserved_balance: string
  total_simulated_credits: string
}

export type DemoOverview = {
  mode: 'demonstration'
  disclaimer: string
  accounts: AccountSummary[]
  account_identifier: string
  available_balance: string
  reserved_balance: string
  total_simulated_credits: string
  withdrawal_request_count: number
  recent_ledger_entries: LedgerEntry[]
  recent_withdrawals: Withdrawal[]
  recent_transfers: DemoTransfer[]
}

export type DepositRequest = {
  id: string
  reference: string
  amount: string
  description: string | null
  status: 'pending' | 'approved' | 'rejected'
  rejection_reason: string | null
  credit_reference: string | null
  created_at: string
  reviewed_at: string | null
}

export type AdminDepositRequest = DepositRequest & {
  requester_id: string
  customer_name: string
  customer_email: string
  account_identifier: string
  account_type: string
}

export type DemoAccount = {
  account_id: string
  customer_id: string
  customer_name: string
  customer_email: string
  account_type: string
  account_identifier: string
  available_balance: string
  reserved_balance: string
  created_at: string
}

export type AdminWithdrawal = Withdrawal & {
  requester_id: string
  account_identifier: string
  account_type: string
  customer_name: string
  internal_notes: string[]
}

export type AccountOpenRequest = {
  id: string
  account_type: 'checking' | 'savings'
  reference: string
  status: 'pending' | 'approved' | 'rejected'
  rejection_reason: string | null
  created_at: string
  reviewed_at: string | null
}

export type AdminAccountOpenRequest = AccountOpenRequest & {
  user_id: string
  customer_name: string
  customer_email: string
  provisioned_account_id: string | null
}

// ── Fee configuration ──────────────────────────────────────────────────────────
export type FeeType = 'COT' | 'TAX' | 'IMF' | 'DEM' | 'ATC'

export const FEE_TYPE_LABELS: Record<FeeType, string> = {
  COT: 'Cost of Transfer (COT)',
  TAX: 'Tax',
  IMF: 'IMF Charge',
  DEM: 'Demurrage',
  ATC: 'Authentication (ATC)',
}

export type FeeConfiguration = {
  id: string
  account_id: string
  fee_type: FeeType
  is_flat: boolean
  fee_amount: string
  description: string
  is_enabled: boolean
  created_at: string
}

// ── Service ────────────────────────────────────────────────────────────────────
export const demoBankingService = {
  // Overview
  overview: async () =>
    (await api.get<DemoOverview>('/demo/overview')).data,

  // Deposit requests
  depositRequests: async () =>
    (await api.get<DepositRequest[]>('/demo/deposit-requests')).data,
  createDepositRequest: async (amount: string, description?: string, accountId?: string) =>
    (await api.post<DepositRequest>('/demo/deposit-requests', {
      amount,
      description: description || null,
      idempotency_key: crypto.randomUUID(),
      account_id: accountId || null,
    })).data,

  // Withdrawals
  withdrawals: async () =>
    (await api.get<Withdrawal[]>('/demo/withdrawal-requests')).data,
  requestWithdrawal: async (amount: string, destination_label: string, accountId?: string) =>
    (await api.post<Withdrawal>('/demo/withdrawal-requests', {
      amount,
      destination_label,
      idempotency_key: crypto.randomUUID(),
      account_id: accountId || null,
    })).data,

  // Recipient confirmation
  confirmRecipient: async (accountIdentifier: string) =>
    (await api.get<TransferRecipient>(
      `/demo/transfer-recipients/${encodeURIComponent(accountIdentifier.trim().toUpperCase())}`
    )).data,

  // Transfers
  transfers: async () =>
    (await api.get<DemoTransfer[]>('/demo/transfers')).data,
  transfer: async (
    recipient_account_identifier: string,
    amount: string,
    description: string,
    accountId?: string,
  ) =>
    (await api.post<DemoTransfer>('/demo/transfers', {
      recipient_account_identifier,
      amount,
      description,
      idempotency_key: crypto.randomUUID(),
      account_id: accountId || null,
    })).data,

  // ── Fee preview ────────────────────────────────────────────────────────────
  /**
   * Fetch the fees that would apply to a proposed transfer before the customer
   * confirms. Returns empty fees[] when no fees are configured for the account.
   */
  feePreview: async (accountId: string, amount: string): Promise<TransferFeePreview> =>
    (await api.get<TransferFeePreview>('/demo/fee-preview', {
      params: { account_id: accountId, amount },
    })).data,

  // ── Authentication codes ────────────────────────────────────────────────────
  /**
   * Request a one-time authentication code for a pending transfer.
   * The code is delivered to the account holder's email — never returned here.
   */
  requestAuthCode: async (transferId: string): Promise<AuthCodeRequestResponse> =>
    (await api.post<AuthCodeRequestResponse>('/demo/transfers/auth-code/request', {
      transfer_id: transferId,
    })).data,

  /**
   * Submit the code entered by the account holder for server-side verification.
   * Returns verified=true on success, verified=false with a generic message on failure.
   */
  verifyAuthCode: async (transferId: string, code: string): Promise<AuthCodeVerifyResponse> =>
    (await api.post<AuthCodeVerifyResponse>('/demo/transfers/auth-code/verify', {
      transfer_id: transferId,
      code,
    })).data,

  // ── Open-another-account requests (customer) ───────────────────────────────
  accountRequests: async () =>
    (await api.get<AccountOpenRequest[]>('/demo/account-requests')).data,
  requestOpenAccount: async (account_type: 'checking' | 'savings') =>
    (await api.post<AccountOpenRequest>('/demo/account-requests', {
      account_type,
      idempotency_key: crypto.randomUUID(),
    })).data,

  // ── Admin endpoints ────────────────────────────────────────────────────────
  accounts: async (query = '') =>
    (await api.get<DemoAccount[]>('/demo/admin/accounts', {
      params: { query, limit: 100 },
    })).data,
  credit: async (accountId: string, amount: string, description: string) =>
    (await api.post(`/demo/admin/accounts/${accountId}/credits`, {
      amount,
      description,
      idempotency_key: crypto.randomUUID(),
    })).data,
  adminDepositRequests: async (query = '', status = '') =>
    (await api.get<AdminDepositRequest[]>('/demo/admin/deposit-requests', {
      params: { query, status: status || undefined, limit: 100 },
    })).data,
  reviewDepositRequest: async (id: string, action: 'approve' | 'reject', rejection_reason?: string) =>
    (await api.patch<AdminDepositRequest>(`/demo/admin/deposit-requests/${id}`, {
      action,
      rejection_reason,
    })).data,
  adminWithdrawals: async (query = '', status = '') =>
    (await api.get<AdminWithdrawal[]>('/demo/admin/withdrawal-requests', {
      params: { query, status: status || undefined, limit: 100 },
    })).data,
  manageWithdrawal: async (
    id: string,
    action: 'add_note' | 'respond' | 'resolve_simulated' | 'reject' | 'cancel',
    internal_note?: string,
    customer_message?: string,
  ) =>
    (await api.patch<AdminWithdrawal>(`/demo/admin/withdrawal-requests/${id}`, {
      action,
      internal_note,
      customer_message,
    })).data,
  adminLedger: async (query = '') =>
    (await api.get<AdminLedgerEntry[]>('/demo/admin/ledger', {
      params: { query, limit: 100 },
    })).data,
  auditLogs: async () =>
    (await api.get<AdminAuditLog[]>('/demo/admin/audit-logs', {
      params: { limit: 100 },
    })).data,
  adminAccountRequests: async (query = '', status = '') =>
    (await api.get<AdminAccountOpenRequest[]>('/demo/admin/account-requests', {
      params: { query, status: status || undefined, limit: 100 },
    })).data,
  reviewAccountRequest: async (id: string, action: 'approve' | 'reject', rejection_reason?: string) =>
    (await api.patch<AdminAccountOpenRequest>(`/demo/admin/account-requests/${id}`, {
      action,
      rejection_reason,
    })).data,

  // ── Fee configuration admin ────────────────────────────────────────────────
  listAccountFees: async (accountId: string) =>
    (await api.get<FeeConfiguration[]>(`/demo/admin/accounts/${accountId}/fees`)).data,
  createAccountFee: async (
    accountId: string,
    fee_type: FeeType,
    is_flat: boolean,
    fee_amount: string,
    description: string,
    is_enabled = true,
  ) =>
    (await api.post<FeeConfiguration>(`/demo/admin/accounts/${accountId}/fees`, {
      fee_type,
      is_flat,
      fee_amount,
      description,
      is_enabled,
    })).data,
  updateFeeConfiguration: async (configId: string, is_enabled: boolean) =>
    (await api.patch<FeeConfiguration>(`/demo/admin/fees/${configId}`, {
      is_enabled,
    })).data,
}
