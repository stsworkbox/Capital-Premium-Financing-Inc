import api from '@/lib/axios'

export type LedgerEntry = { reference: string; entry_type: string; amount: string; available_delta: string; reserved_delta: string; description: string; created_at: string }
export type WithdrawalEvent = { event_type: string; progress_percent: number | null; customer_message: string | null; created_at: string }
export type Withdrawal = { id: string; reference: string; amount: string; destination_label: string; status: 'on_hold' | 'resolved_simulated' | 'rejected' | 'cancelled'; progress_percent: number; customer_support_response: string | null; created_at: string; updated_at: string; events: WithdrawalEvent[] }
export type DemoTransfer = { reference: string; direction: 'sent' | 'received'; amount: string; description: string; counterparty_account_identifier: string | null; created_at: string }
export type TransferRecipient = { account_identifier: string; display_name: string }
export type AdminLedgerEntry = LedgerEntry & { account_identifier: string; account_type: string; customer_name: string }
export type AdminAuditLog = { action: string; target_type: string; target_id: string; context: Record<string, unknown>; created_at: string }

/** Per-account summary returned inside DemoOverview.accounts */
export type AccountSummary = {
  account_id: string
  account_type: 'checking' | 'savings'
  account_identifier: string
  available_balance: string
  reserved_balance: string
  total_simulated_credits: string
}

export type DemoOverview = {
  mode: 'demonstration'
  disclaimer: string
  /** Multi-account list — one entry per owned account. */
  accounts: AccountSummary[]
  /** Primary / only account — backward-compat flat fields. */
  account_identifier: string
  available_balance: string
  reserved_balance: string
  total_simulated_credits: string
  withdrawal_request_count: number
  recent_ledger_entries: LedgerEntry[]
  recent_withdrawals: Withdrawal[]
  recent_transfers: DemoTransfer[]
}

export type DepositRequest = { id: string; reference: string; amount: string; description: string | null; status: 'pending' | 'approved' | 'rejected'; rejection_reason: string | null; credit_reference: string | null; created_at: string; reviewed_at: string | null }
export type AdminDepositRequest = DepositRequest & { requester_id: string; customer_name: string; customer_email: string; account_identifier: string; account_type: string }
export type DemoAccount = { account_id: string; customer_id: string; customer_name: string; customer_email: string; account_type: string; account_identifier: string; available_balance: string; reserved_balance: string; created_at: string }
export type AdminWithdrawal = Withdrawal & { requester_id: string; account_identifier: string; account_type: string; customer_name: string; internal_notes: string[] }

/** Customer request to open an additional account. */
export type AccountOpenRequest = {
  id: string
  account_type: 'checking' | 'savings'
  reference: string
  status: 'pending' | 'approved' | 'rejected'
  rejection_reason: string | null
  created_at: string
  reviewed_at: string | null
}

/** Admin view of an account-opening request. */
export type AdminAccountOpenRequest = AccountOpenRequest & {
  user_id: string
  customer_name: string
  customer_email: string
  provisioned_account_id: string | null
}

export const demoBankingService = {
  overview: async () => (await api.get<DemoOverview>('/demo/overview')).data,
  depositRequests: async () => (await api.get<DepositRequest[]>('/demo/deposit-requests')).data,
  createDepositRequest: async (amount: string, description?: string, accountId?: string) => (await api.post<DepositRequest>('/demo/deposit-requests', { amount, description: description || null, idempotency_key: crypto.randomUUID(), account_id: accountId || null })).data,
  withdrawals: async () => (await api.get<Withdrawal[]>('/demo/withdrawal-requests')).data,
  requestWithdrawal: async (amount: string, destination_label: string, accountId?: string) => (await api.post<Withdrawal>('/demo/withdrawal-requests', { amount, destination_label, idempotency_key: crypto.randomUUID(), account_id: accountId || null })).data,
  confirmRecipient: async (accountIdentifier: string) => (await api.get<TransferRecipient>(`/demo/transfer-recipients/${encodeURIComponent(accountIdentifier.trim().toUpperCase())}`)).data,
  transfers: async () => (await api.get<DemoTransfer[]>('/demo/transfers')).data,
  transfer: async (recipient_account_identifier: string, amount: string, description: string, accountId?: string) => (await api.post<DemoTransfer>('/demo/transfers', { recipient_account_identifier, amount, description, idempotency_key: crypto.randomUUID(), account_id: accountId || null })).data,

  // ── Open-another-account requests (customer) ────────────────────────────
  accountRequests: async () => (await api.get<AccountOpenRequest[]>('/demo/account-requests')).data,
  requestOpenAccount: async (account_type: 'checking' | 'savings') => (await api.post<AccountOpenRequest>('/demo/account-requests', { account_type, idempotency_key: crypto.randomUUID() })).data,

  // ── Admin endpoints ──────────────────────────────────────────────────────
  accounts: async (query = '') => (await api.get<DemoAccount[]>('/demo/admin/accounts', { params: { query, limit: 100 } })).data,
  credit: async (accountId: string, amount: string, description: string) => (await api.post(`/demo/admin/accounts/${accountId}/credits`, { amount, description, idempotency_key: crypto.randomUUID() })).data,
  adminDepositRequests: async (query = '', status = '') => (await api.get<AdminDepositRequest[]>('/demo/admin/deposit-requests', { params: { query, status: status || undefined, limit: 100 } })).data,
  reviewDepositRequest: async (id: string, action: 'approve' | 'reject', rejection_reason?: string) => (await api.patch<AdminDepositRequest>(`/demo/admin/deposit-requests/${id}`, { action, rejection_reason })).data,
  adminWithdrawals: async (query = '', status = '') => (await api.get<AdminWithdrawal[]>('/demo/admin/withdrawal-requests', { params: { query, status: status || undefined, limit: 100 } })).data,
  manageWithdrawal: async (id: string, action: 'add_note' | 'respond' | 'resolve_simulated' | 'reject' | 'cancel', internal_note?: string, customer_message?: string) => (await api.patch<AdminWithdrawal>(`/demo/admin/withdrawal-requests/${id}`, { action, internal_note, customer_message })).data,
  adminLedger: async (query = '') => (await api.get<AdminLedgerEntry[]>('/demo/admin/ledger', { params: { query, limit: 100 } })).data,
  auditLogs: async () => (await api.get<AdminAuditLog[]>('/demo/admin/audit-logs', { params: { limit: 100 } })).data,
  adminAccountRequests: async (query = '', status = '') => (await api.get<AdminAccountOpenRequest[]>('/demo/admin/account-requests', { params: { query, status: status || undefined, limit: 100 } })).data,
  reviewAccountRequest: async (id: string, action: 'approve' | 'reject', rejection_reason?: string) => (await api.patch<AdminAccountOpenRequest>(`/demo/admin/account-requests/${id}`, { action, rejection_reason })).data,
}
