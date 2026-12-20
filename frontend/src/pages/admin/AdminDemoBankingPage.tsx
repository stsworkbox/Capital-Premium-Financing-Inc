import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ArrowPathIcon } from '@heroicons/react/24/outline'
import { demoBankingService, type AdminAccountOpenRequest, type AdminAuditLog, type AdminDepositRequest, type AdminLedgerEntry, type AdminWithdrawal, type DemoAccount } from '@/services/demoBankingService'

type WithdrawalAction = 'resolve_simulated' | 'reject' | 'cancel'
type Draft = { internalNote: string; customerMessage: string }

const money = (value: string) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(value))

/** Format DBDA-DEMO-XXXXXXXXXXXX as XXXX · XXXX · XXXX for display. Raw value preserved for API calls. */
const fmtAcct = (id: string) => {
  const hex = id.startsWith('DBDA-DEMO-') ? id.slice('DBDA-DEMO-'.length) : id
  return hex.match(/.{1,4}/g)?.join(' · ') ?? hex
}

const errorDetail = (error: unknown, fallback: string) => {
  if (typeof error !== 'object' || error === null || !('response' in error)) return fallback
  const response = (error as { response?: { data?: { detail?: unknown } } }).response
  if (typeof response?.data?.detail === 'string') return response.data.detail
  if (Array.isArray(response?.data?.detail)) {
    return (response!.data!.detail as { msg?: string; message?: string }[])
      .map(d => d.msg || d.message || JSON.stringify(d)).join(' ')
  }
  return fallback
}

export default function AdminDemoBankingPage() {
  const [accounts, setAccounts] = useState<DemoAccount[]>([])
  const [withdrawals, setWithdrawals] = useState<AdminWithdrawal[]>([])
  const [depositRequests, setDepositRequests] = useState<AdminDepositRequest[]>([])
  const [accountOpenRequests, setAccountOpenRequests] = useState<AdminAccountOpenRequest[]>([])
  const [ledger, setLedger] = useState<AdminLedgerEntry[]>([])
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([])
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [error, setError] = useState('')
  const [credit, setCredit] = useState({ accountId: '', amount: '', description: 'Administrator credit' })
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setError('')
    try {
      const [accountRows, withdrawalRows, depositRows, accountOpenRows, ledgerRows, auditRows] = await Promise.all([
        demoBankingService.accounts(query),
        demoBankingService.adminWithdrawals(query, statusFilter),
        demoBankingService.adminDepositRequests(query),
        demoBankingService.adminAccountRequests(query),
        demoBankingService.adminLedger(query),
        demoBankingService.auditLogs(),
      ])
      setAccounts(accountRows)
      setWithdrawals(withdrawalRows)
      setDepositRequests(depositRows)
      setAccountOpenRequests(accountOpenRows)
      setLedger(ledgerRows)
      setAuditLogs(auditRows)
    } catch (loadError: unknown) {
      setError(errorDetail(loadError, 'Administrative records could not be loaded.'))
    }
  }, [query, statusFilter])

  useEffect(() => {
    const timer = window.setTimeout(load, 250)
    return () => window.clearTimeout(timer)
  }, [load])

  const submitCredit = async (event: FormEvent) => {
    event.preventDefault()
    if (!credit.accountId) return
    setBusy(true)
    setError('')
    try {
      await demoBankingService.credit(credit.accountId, credit.amount, credit.description)
      setCredit({ accountId: '', amount: '', description: 'Administrator credit' })
      await load()
    } catch (creditError: unknown) {
      setError(errorDetail(creditError, 'The credit could not be recorded.'))
    } finally {
      setBusy(false)
    }
  }

  const manage = async (id: string, action: WithdrawalAction) => {
    if (!window.confirm(`Apply ${action.replace('_', ' ')} to this withdrawal request?`)) return
    setBusy(true)
    setError('')
    try {
      await demoBankingService.manageWithdrawal(id, action)
      await load()
    } catch (manageError: unknown) {
      setError(errorDetail(manageError, 'Withdrawal update failed.'))
    } finally {
      setBusy(false)
    }
  }

  const setDraft = (id: string, field: keyof Draft, value: string) => {
    setDrafts((current) => {
      const existing = current[id] ?? { internalNote: '', customerMessage: '' }
      return { ...current, [id]: { ...existing, [field]: value } }
    })
  }

  const saveMessage = async (id: string, action: 'add_note' | 'respond') => {
    const draft = drafts[id] ?? { internalNote: '', customerMessage: '' }
    const message = action === 'add_note' ? draft.internalNote.trim() : draft.customerMessage.trim()
    if (!message) {
      setError(action === 'add_note' ? 'Enter an internal note first.' : 'Enter a customer-facing response first.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await demoBankingService.manageWithdrawal(id, action, action === 'add_note' ? message : undefined, action === 'respond' ? message : undefined)
      setDrafts((current) => ({ ...current, [id]: { internalNote: '', customerMessage: '' } }))
      await load()
    } catch (messageError: unknown) {
      setError(errorDetail(messageError, 'Withdrawal message could not be saved.'))
    } finally {
      setBusy(false)
    }
  }

  const reviewDepositRequest = async (id: string, action: 'approve' | 'reject') => {
    const rejectionReason = action === 'reject' ? window.prompt('Provide a customer-visible reason for rejecting this account-credit request:') : undefined
    if (action === 'reject' && !rejectionReason?.trim()) return
    if (!window.confirm(`${action === 'approve' ? 'Approve' : 'Reject'} this account-credit request?`)) return
    setBusy(true); setError('')
    try { await demoBankingService.reviewDepositRequest(id, action, rejectionReason ?? undefined); await load() }
    catch (reviewError: unknown) { setError(errorDetail(reviewError, 'Account-credit request review failed.')) }
    finally { setBusy(false) }
  }

  const reviewAccountOpenRequest = async (id: string, action: 'approve' | 'reject') => {
    const rejectionReason = action === 'reject' ? window.prompt('Provide a customer-visible reason for rejecting this account-opening request:') : undefined
    if (action === 'reject' && !rejectionReason?.trim()) return
    if (!window.confirm(`${action === 'approve' ? 'Approve and provision' : 'Reject'} this account-opening request?`)) return
    setBusy(true); setError('')
    try { await demoBankingService.reviewAccountRequest(id, action, rejectionReason ?? undefined); await load() }
    catch (reviewError: unknown) { setError(errorDetail(reviewError, 'Account-opening request review failed.')) }
    finally { setBusy(false) }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <section className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-amber-950">
        <p className="font-bold">Administrator account controls</p>
        <p className="mt-1 text-sm">Account balances and transaction records are platform entries only and do not represent real financial transactions. Every administrative change is audit logged.</p>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search customer, email, or account number" className="w-full max-w-md rounded-xl border border-gray-300 px-3 py-2.5 text-sm" />
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="rounded-xl border border-gray-300 px-3 py-2.5 text-sm">
          <option value="">All withdrawal statuses</option><option value="on_hold">On hold</option><option value="resolved_simulated">Resolved</option><option value="rejected">Rejected</option><option value="cancelled">Cancelled</option>
        </select>
        <button onClick={load} className="inline-flex items-center gap-2 rounded-xl border border-gray-300 px-3 py-2 text-sm"><ArrowPathIcon className="h-4 w-4" />Refresh</button>
      </div>

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <section className="rounded-2xl border border-gray-200 bg-white p-6">
        <h2 className="font-display text-xl font-bold text-brand-950">Issue account credit</h2>
        <form onSubmit={submitCredit} className="mt-4 grid gap-3 md:grid-cols-3">
          <select required value={credit.accountId} onChange={(event) => setCredit({ ...credit, accountId: event.target.value })} className="rounded-xl border border-gray-300 px-3 py-2.5 text-sm"><option value="">Select customer account</option>{accounts.map((account) => <option key={account.account_id} value={account.account_id}>{account.customer_name} · {account.customer_email} · {account.account_type} · {fmtAcct(account.account_identifier)}</option>)}</select>
          <input required type="number" min="0.01" step="0.01" inputMode="decimal" value={credit.amount} onChange={(event) => setCredit({ ...credit, amount: event.target.value })} placeholder="Credit amount (e.g. 100.00)" className="rounded-xl border border-gray-300 px-3 py-2.5 text-sm" />
          <input required value={credit.description} onChange={(event) => setCredit({ ...credit, description: event.target.value })} placeholder="Administrative reason" className="rounded-xl border border-gray-300 px-3 py-2.5 text-sm" />
          <div className="md:col-span-3"><button disabled={busy} className="rounded-xl bg-brand-950 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Record credit</button></div>
        </form>
      </section>

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
        <div className="border-b border-gray-100 p-5"><h2 className="font-display text-xl font-bold text-brand-950">Account-credit requests</h2><p className="mt-1 text-sm text-gray-500">Review and approve or reject customer account-credit requests. Approval creates one ledger entry and one audit record.</p></div>
        {depositRequests.length === 0 ? <p className="p-6 text-sm text-gray-500">No account-credit requests.</p> : <ul className="divide-y divide-gray-100">{depositRequests.map((request) => <li key={request.id} className="p-5"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="font-semibold text-gray-900">{request.customer_name} · {money(request.amount)} · {request.reference}</p><p className="mt-1 text-sm text-gray-500">{request.customer_email} · {request.account_identifier}</p>{request.description && <p className="mt-2 text-sm text-gray-700">{request.description}</p>}{request.rejection_reason && <p className="mt-2 text-sm text-red-700">{request.rejection_reason}</p>}</div><div className="flex flex-wrap gap-2"><span className="rounded-full bg-gray-100 px-3 py-1.5 text-xs font-semibold text-gray-700">{request.status}</span>{request.status === 'pending' && <><button disabled={busy} onClick={() => reviewDepositRequest(request.id, 'approve')} className="rounded-lg bg-brand-950 px-3 py-2 text-xs font-semibold text-white">Approve credit</button><button disabled={busy} onClick={() => reviewDepositRequest(request.id, 'reject')} className="rounded-lg border border-red-300 px-3 py-2 text-xs font-semibold text-red-700">Reject</button></>}</div></div></li>)}</ul>}
      </section>

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
        <div className="border-b border-gray-100 p-5"><h2 className="font-display text-xl font-bold text-brand-950">Account-opening requests</h2><p className="mt-1 text-sm text-gray-500">Review customer requests to open an additional checking or savings account. Approving provisions the account immediately.</p></div>
        {accountOpenRequests.length === 0 ? <p className="p-6 text-sm text-gray-500">No account-opening requests.</p> : <ul className="divide-y divide-gray-100">{accountOpenRequests.map((request) => <li key={request.id} className="p-5"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="font-semibold text-gray-900">{request.customer_name} · <span className="capitalize">{request.account_type}</span> account · {request.reference}</p><p className="mt-1 text-sm text-gray-500">{request.customer_email}</p>{request.rejection_reason && <p className="mt-2 text-sm text-red-700">{request.rejection_reason}</p>}{request.provisioned_account_id && <p className="mt-2 font-mono text-xs text-emerald-700">Provisioned: {request.provisioned_account_id}</p>}</div><div className="flex flex-wrap gap-2"><span className="rounded-full bg-gray-100 px-3 py-1.5 text-xs font-semibold text-gray-700">{request.status}</span>{request.status === 'pending' && <><button disabled={busy} onClick={() => reviewAccountOpenRequest(request.id, 'approve')} className="rounded-lg bg-brand-950 px-3 py-2 text-xs font-semibold text-white">Approve &amp; provision</button><button disabled={busy} onClick={() => reviewAccountOpenRequest(request.id, 'reject')} className="rounded-lg border border-red-300 px-3 py-2 text-xs font-semibold text-red-700">Reject</button></>}</div></div></li>)}</ul>}
      </section>

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
        <div className="border-b border-gray-100 p-5"><h2 className="font-display text-xl font-bold text-brand-950">Customer accounts</h2></div>
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="bg-gray-50 text-left text-xs uppercase text-gray-500"><tr><th className="p-4">Customer</th><th className="p-4">Type</th><th className="p-4">Account Number</th><th className="p-4">Available</th><th className="p-4">Reserved</th></tr></thead><tbody>{accounts.map((account) => <tr key={account.account_id} className="border-t border-gray-100"><td className="p-4"><p className="font-medium">{account.customer_name}</p><p className="text-xs text-gray-500">{account.customer_email}</p></td><td className="p-4 capitalize">{account.account_type}</td><td className="p-4 font-mono text-xs">{fmtAcct(account.account_identifier)}</td><td className="p-4">{money(account.available_balance)}</td><td className="p-4">{money(account.reserved_balance)}</td></tr>)}</tbody></table></div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
        <div className="border-b border-gray-100 p-5"><h2 className="font-display text-xl font-bold text-brand-950">Ledger review</h2><p className="mt-1 text-sm text-gray-500">Read-only, most recent first. Every balance change has a ledger entry.</p></div>
        {ledger.length === 0 ? <p className="p-6 text-sm text-gray-500">No ledger entries yet.</p> : <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="bg-gray-50 text-left text-xs uppercase text-gray-500"><tr><th className="p-4">Reference</th><th className="p-4">Customer</th><th className="p-4">Activity</th><th className="p-4">Available delta</th></tr></thead><tbody>{ledger.map((entry) => <tr key={entry.reference} className="border-t border-gray-100"><td className="p-4 font-mono text-xs">{entry.reference}</td><td className="p-4"><p>{entry.customer_name}</p><p className="font-mono text-xs text-gray-500">{entry.account_identifier}</p></td><td className="p-4"><p>{entry.entry_type.replace(/_/g, ' ')}</p><p className="text-xs text-gray-500">{entry.description}</p></td><td className={Number(entry.available_delta) >= 0 ? 'p-4 font-semibold text-emerald-700' : 'p-4 font-semibold text-amber-700'}>{Number(entry.available_delta) >= 0 ? '+' : ''}{money(entry.available_delta)}</td></tr>)}</tbody></table></div>}
      </section>

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
        <div className="border-b border-gray-100 p-5"><h2 className="font-display text-xl font-bold text-brand-950">Administrative audit log</h2></div>
        {auditLogs.length === 0 ? <p className="p-6 text-sm text-gray-500">No administrative actions have been recorded.</p> : <ul className="divide-y divide-gray-100">{auditLogs.map((log, index) => <li key={`${log.target_id}-${log.created_at}-${index}`} className="p-4 text-sm"><p className="font-medium text-gray-900">{log.action.replace(/_/g, ' ')}</p><p className="mt-1 font-mono text-xs text-gray-500">{log.target_type} · {log.target_id}</p></li>)}</ul>}
      </section>

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
        <div className="border-b border-gray-100 p-5"><h2 className="font-display text-xl font-bold text-brand-950">Withdrawal management</h2></div>
        {withdrawals.length === 0 ? <p className="p-6 text-sm text-gray-500">No withdrawal requests.</p> : <ul className="divide-y divide-gray-100">{withdrawals.map((withdrawal) => {
          const draft = drafts[withdrawal.id] ?? { internalNote: '', customerMessage: '' }
          return <li key={withdrawal.id} className="p-5"><div className="flex flex-wrap justify-between gap-3"><div><p className="font-semibold">{withdrawal.customer_name} · {withdrawal.reference} · {money(withdrawal.amount)}</p><p className="mt-1 text-sm text-gray-500">{withdrawal.account_identifier} · {withdrawal.status.replace('_', ' ')} · {withdrawal.progress_percent}%</p><p className="mt-2 text-sm text-gray-600">{withdrawal.customer_support_response}</p></div>{withdrawal.status === 'on_hold' && <div className="flex gap-2"><button disabled={busy} onClick={() => manage(withdrawal.id, 'resolve_simulated')} className="rounded-lg bg-brand-950 px-3 py-2 text-xs font-semibold text-white">Resolve</button><button disabled={busy} onClick={() => manage(withdrawal.id, 'reject')} className="rounded-lg border border-red-300 px-3 py-2 text-xs font-semibold text-red-700">Reject</button><button disabled={busy} onClick={() => manage(withdrawal.id, 'cancel')} className="rounded-lg border border-gray-300 px-3 py-2 text-xs font-semibold">Cancel</button></div>}</div><div className="mt-4 grid gap-3 md:grid-cols-2"><div><label className="text-xs font-medium text-gray-700">Internal note (never shown to customer)</label><textarea value={draft.internalNote} onChange={(event) => setDraft(withdrawal.id, 'internalNote', event.target.value)} className="mt-1 min-h-20 w-full rounded-lg border border-gray-300 p-2 text-sm" /><button disabled={busy} onClick={() => saveMessage(withdrawal.id, 'add_note')} className="mt-2 rounded-lg border border-gray-300 px-3 py-2 text-xs font-semibold">Save internal note</button></div><div><label className="text-xs font-medium text-gray-700">Customer-facing support response</label><textarea value={draft.customerMessage} onChange={(event) => setDraft(withdrawal.id, 'customerMessage', event.target.value)} className="mt-1 min-h-20 w-full rounded-lg border border-gray-300 p-2 text-sm" /><button disabled={busy} onClick={() => saveMessage(withdrawal.id, 'respond')} className="mt-2 rounded-lg border border-brand-300 px-3 py-2 text-xs font-semibold text-brand-950">Send support response</button></div></div>{withdrawal.internal_notes.length > 0 && <p className="mt-3 rounded-lg bg-gray-50 p-3 text-xs text-gray-600">Internal notes: {withdrawal.internal_notes.join(' · ')}</p>}</li>
        })}</ul>}
      </section>
    </div>
  )
}
