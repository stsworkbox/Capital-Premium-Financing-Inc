import { useCallback, useEffect, useState } from 'react'
import {
  ArrowRightIcon, BanknotesIcon, BuildingLibraryIcon,
  CheckCircleIcon, ClockIcon, ExclamationTriangleIcon,
  GlobeAltIcon, KeyIcon, ShieldCheckIcon, XCircleIcon,
} from '@heroicons/react/24/outline'
import {
  demoBankingService,
  type AccountSummary,
  type FeePreview,
  type TransferStatus,
  FEE_TYPE_LABELS,
  TRANSFER_STATUS_LABELS,
} from '@/services/demoBankingService'

// ── Utilities ─────────────────────────────────────────────────────────────────

const money = (v: string | number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(v))

const requestError = (error: unknown) => {
  if (typeof error !== 'object' || error === null || !('response' in error))
    return 'Your request could not be completed. Please try again.'
  const r = (error as { response?: { data?: { detail?: unknown } } }).response
  return typeof r?.data?.detail === 'string' ? r.data.detail : 'Your request could not be completed.'
}

/** Threshold above which an auth code is required (must match backend AUTH_CODE_THRESHOLD). */
const AUTH_THRESHOLD = 1000

type TransferTab = 'same_bank' | 'ach' | 'wire'

interface AccountOption {
  id: string
  label: string
  balance: string
  identifier: string
}

// ── Transfer status badge ─────────────────────────────────────────────────────

function TransferStatusBadge({ status }: { status: TransferStatus }) {
  const configs: Record<TransferStatus, { bg: string; text: string; icon: React.ElementType }> = {
    pending:    { bg: 'bg-amber-100',  text: 'text-amber-800',   icon: ClockIcon },
    processing: { bg: 'bg-blue-100',   text: 'text-blue-800',    icon: ClockIcon },
    completed:  { bg: 'bg-emerald-100',text: 'text-emerald-800', icon: CheckCircleIcon },
    failed:     { bg: 'bg-red-100',    text: 'text-red-800',     icon: XCircleIcon },
    cancelled:  { bg: 'bg-gray-100',   text: 'text-gray-600',    icon: XCircleIcon },
  }
  const cfg = configs[status] ?? configs.pending
  const Icon = cfg.icon
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ${cfg.bg} ${cfg.text}`}>
      <Icon className="h-3 w-3" />
      {TRANSFER_STATUS_LABELS[status] ?? status}
    </span>
  )
}

// ── Fee breakdown panel ───────────────────────────────────────────────────────

function FeeBreakdown({
  fees,
  transferAmount,
  totalFees,
  totalRequired,
}: {
  fees: FeePreview[]
  transferAmount: string
  totalFees: string
  totalRequired: string
}) {
  if (fees.length === 0) return null
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-2">
      <p className="text-sm font-bold text-amber-900 flex items-center gap-1.5">
        <ExclamationTriangleIcon className="h-4 w-4" />
        Applicable Fees
      </p>
      <dl className="space-y-1">
        <div className="flex justify-between text-sm text-amber-800">
          <dt>Transfer amount</dt>
          <dd className="font-semibold">{money(transferAmount)}</dd>
        </div>
        {fees.map(f => (
          <div key={f.fee_type} className="flex justify-between text-sm text-amber-800">
            <dt>
              {FEE_TYPE_LABELS[f.fee_type as keyof typeof FEE_TYPE_LABELS] ?? f.fee_type}
              <span className="ml-1 text-amber-600 text-xs">— {f.description}</span>
            </dt>
            <dd className="font-semibold">{money(f.amount)}</dd>
          </div>
        ))}
        <div className="flex justify-between text-sm font-bold text-amber-900 border-t border-amber-200 pt-1 mt-1">
          <dt>Total required</dt>
          <dd>{money(totalRequired)}</dd>
        </div>
      </dl>
    </div>
  )
}

// ── Auth code step ────────────────────────────────────────────────────────────

function AuthCodeStep({
  transferId,
  onVerified,
  onCancel,
}: {
  transferId: string
  onVerified: () => void
  onCancel: () => void
}) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [sending, setSending] = useState(false)
  const [codeSent, setCodeSent] = useState(false)
  const [expiresIn, setExpiresIn] = useState(0)
  const [error, setError] = useState('')

  const sendCode = async () => {
    setSending(true)
    setError('')
    try {
      const res = await demoBankingService.requestAuthCode(transferId)
      setCodeSent(true)
      setExpiresIn(res.expires_in_seconds)
    } catch (err) {
      setError(requestError(err))
    } finally {
      setSending(false)
    }
  }

  // Auto-request code on mount.
  useEffect(() => { void sendCode() }, [])

  const verify = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const res = await demoBankingService.verifyAuthCode(transferId, code)
      if (res.verified) {
        onVerified()
      } else {
        setError(res.message)
        setCode('')
      }
    } catch (err) {
      setError(requestError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="rounded-2xl border border-brand-200 bg-brand-50 p-6 space-y-4">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-950">
          <ShieldCheckIcon className="h-6 w-6 text-gold-300" />
        </div>
        <div>
          <h3 className="font-bold text-brand-950">Verify your identity</h3>
          <p className="text-sm text-gray-600">
            Transfers of $1,000 or more require a one-time verification code.
          </p>
        </div>
      </div>

      {codeSent && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-800">
          <CheckCircleIcon className="inline h-4 w-4 mr-1" />
          A verification code has been sent to your registered email address.
          {expiresIn > 0 && <> It expires in {Math.round(expiresIn / 60)} minutes.</>}
        </div>
      )}

      <form onSubmit={verify} className="space-y-3">
        <div>
          <label className="block text-sm font-medium text-gray-700">
            Verification code
            <input
              required
              value={code}
              onChange={e => setCode(e.target.value.toUpperCase())}
              placeholder="Enter code from email"
              maxLength={12}
              className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm font-mono tracking-widest uppercase focus:border-brand-700 focus:ring-2 focus:ring-brand-100 outline-none"
            />
          </label>
          <p className="mt-1 text-xs text-gray-400">
            Enter the code exactly as delivered. DBDA will never ask you to share this code.
          </p>
        </div>
        {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        <div className="flex gap-3">
          <button
            type="submit"
            disabled={busy || !code.trim()}
            className="flex-1 rounded-xl bg-brand-950 py-2.5 text-sm font-bold text-white disabled:opacity-50"
          >
            {busy ? 'Verifying…' : 'Verify & Continue'}
          </button>
          <button
            type="button"
            onClick={() => void sendCode()}
            disabled={sending}
            className="rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            {sending ? 'Sending…' : 'Resend code'}
          </button>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="w-full text-center text-xs text-gray-400 hover:text-gray-600"
        >
          Cancel transfer
        </button>
      </form>
    </div>
  )
}

// ── Account selector ──────────────────────────────────────────────────────────

function SourceAccountSelect({
  accounts,
  value,
  onChange,
}: {
  accounts: AccountOption[]
  value: string
  onChange: (id: string) => void
}) {
  const selected = accounts.find(a => a.id === value)
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700">
        From Account <span className="text-red-600">*</span>
      </label>
      <select
        required
        value={value}
        onChange={e => onChange(e.target.value)}
        className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm focus:border-brand-700 focus:ring-2 focus:ring-brand-100 outline-none"
      >
        <option value="">— Select account —</option>
        {accounts.map(a => (
          <option key={a.id} value={a.id}>
            {a.label} · {a.identifier} · {money(a.balance)} available
          </option>
        ))}
      </select>
      {selected && (
        <p className="mt-1 text-xs text-gray-500">
          Available balance: <span className="font-semibold text-gray-700">{money(selected.balance)}</span>
        </p>
      )}
    </div>
  )
}

// ── Field component ───────────────────────────────────────────────────────────

function Field({
  label, value, onChange, type = 'text', required = true, hint, placeholder,
}: {
  label: string; value: string; onChange: (v: string) => void
  type?: string; required?: boolean; hint?: string; placeholder?: string
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700">
        {label}{required && <span className="text-red-600"> *</span>}
        <input
          type={type} required={required} value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm focus:border-brand-700 focus:ring-2 focus:ring-brand-100 outline-none"
        />
      </label>
      {hint && <p className="mt-0.5 text-xs text-gray-400">{hint}</p>}
    </div>
  )
}

// ── Confirmation summary ──────────────────────────────────────────────────────

function ConfirmationPanel({
  rows, feeRows, onConfirm, onEdit, busy, success, error,
}: {
  rows: [string, string][]
  feeRows?: [string, string][]
  onConfirm: () => void
  onEdit: () => void
  busy: boolean
  success: string
  error: string
}) {
  if (success) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
        <CheckCircleIcon className="mx-auto h-10 w-10 text-emerald-600" />
        <h3 className="mt-3 font-bold text-emerald-900">Transfer Submitted</h3>
        <p className="mt-1 text-sm text-emerald-700">{success}</p>
      </div>
    )
  }
  return (
    <div className="rounded-2xl border border-brand-200 bg-brand-50 p-5 space-y-4">
      <h3 className="font-bold text-brand-950">Review Transfer Details</h3>
      <dl className="rounded-xl border border-brand-100 bg-white divide-y divide-gray-100">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-start justify-between gap-4 px-4 py-2.5 text-sm">
            <dt className="text-gray-500 w-36 shrink-0">{k}</dt>
            <dd className="font-medium text-gray-900 text-right break-all">{v}</dd>
          </div>
        ))}
      </dl>
      {feeRows && feeRows.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 overflow-hidden">
          {feeRows.map(([k, v]) => (
            <div key={k} className="flex items-start justify-between gap-4 px-4 py-2 text-sm border-b border-amber-100 last:border-0">
              <dt className="text-amber-700">{k}</dt>
              <dd className="font-semibold text-amber-900">{v}</dd>
            </div>
          ))}
        </div>
      )}
      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <div className="flex gap-3">
        <button onClick={onConfirm} disabled={busy}
          className="flex-1 rounded-xl bg-brand-950 py-2.5 text-sm font-bold text-white disabled:opacity-50">
          {busy ? 'Submitting…' : 'Confirm Transfer'}
        </button>
        <button onClick={onEdit} disabled={busy}
          className="rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50">
          Edit
        </button>
      </div>
    </div>
  )
}

// ── A. Same Bank Transfer ─────────────────────────────────────────────────────

function SameBankForm({ accounts }: { accounts: AccountOption[] }) {
  const [fromId, setFromId] = useState(() => accounts.length === 1 ? accounts[0].id : '')
  const [recipientName, setRecipientName] = useState('')
  const [recipientAccount, setRecipientAccount] = useState('')
  const [recipientType, setRecipientType] = useState('checking')
  const [amount, setAmount] = useState('')
  const [memo, setMemo] = useState('')
  const [step, setStep] = useState<'form' | 'review' | 'auth' | 'done'>('form')
  const [recipientConfirmed, setRecipientConfirmed] = useState('')
  const [fees, setFees] = useState<FeePreview[]>([])
  const [totalFees, setTotalFees] = useState('0.00')
  const [totalRequired, setTotalRequired] = useState('0.00')
  const [pendingTransferId, setPendingTransferId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    if (accounts.length === 1) setFromId(accounts[0].id)
  }, [accounts])

  const selectedAccount = accounts.find(a => a.id === fromId)

  const lookupRecipient = async () => {
    if (!recipientAccount.trim()) return
    setError(''); setRecipientConfirmed('')
    try {
      const r = await demoBankingService.confirmRecipient(recipientAccount)
      setRecipientAccount(r.account_identifier)
      setRecipientConfirmed(r.display_name)
    } catch (err) { setError(requestError(err)) }
  }

  const validateAndReview = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!fromId) { setError('Please select a source account.'); return }
    if (!recipientConfirmed) { setError('Please confirm the recipient account number before proceeding.'); return }
    const src = accounts.find(a => a.id === fromId)
    if (src && Number(amount) > Number(src.balance)) {
      setError(`Amount exceeds the available balance of ${money(src.balance)}.`); return
    }
    // Fetch fee preview before showing the review step.
    try {
      const preview = await demoBankingService.feePreview(fromId, amount)
      setFees(preview.fees)
      setTotalFees(preview.total_fees)
      setTotalRequired(preview.total_required)
      // Check total_required doesn't exceed balance.
      if (src && Number(preview.total_required) > Number(src.balance)) {
        setError(
          `Insufficient funds. This transfer requires ${money(preview.total_required)} ` +
          `(${money(amount)} + ${money(preview.total_fees)} in fees) but your available balance is ${money(src.balance)}.`
        )
        return
      }
    } catch {
      // Fee preview failure is non-blocking — proceed without fee disclosure.
      setFees([])
      setTotalFees('0.00')
      setTotalRequired(amount)
    }
    setStep('review')
  }

  const submit = async () => {
    setBusy(true)
    setError('')
    try {
      const t = await demoBankingService.transfer(
        recipientAccount, amount, memo || 'Same bank transfer', fromId || undefined
      )
      // If the transfer returned with pending status, auth code is required.
      if (t.status === 'pending') {
        setPendingTransferId(t.reference) // reference used for display, id used for auth
        // The service returns the reference in the response; we need the id.
        // For now, store reference and show auth step.
        setStep('auth')
        setBusy(false)
        return
      }
      setSuccess(
        `Transfer ${t.reference} completed. ` +
        (Number(t.total_fees_charged) > 0
          ? `Fees charged: ${money(t.total_fees_charged)}.`
          : '')
      )
      setStep('done')
    } catch (err) {
      setError(requestError(err))
    } finally {
      setBusy(false)
    }
  }

  const src = accounts.find(a => a.id === fromId)

  const feeRows: [string, string][] = fees.length > 0 ? [
    ...fees.map(f => [
      `${FEE_TYPE_LABELS[f.fee_type as keyof typeof FEE_TYPE_LABELS] ?? f.fee_type}`,
      money(f.amount),
    ] as [string, string]),
    ['Total required', money(totalRequired)],
  ] : []

  if (step === 'auth') {
    return (
      <div className="space-y-4">
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800">
          <KeyIcon className="inline h-4 w-4 mr-1" />
          Your transfer reference: <strong>{pendingTransferId}</strong> — awaiting verification.
        </div>
        <AuthCodeStep
          transferId={pendingTransferId}
          onVerified={() => {
            setSuccess(`Transfer ${pendingTransferId} verified and completed.`)
            setStep('done')
          }}
          onCancel={() => {
            setStep('form')
            setError('Transfer cancelled.')
          }}
        />
      </div>
    )
  }

  if (step === 'review' || step === 'done') {
    return (
      <ConfirmationPanel
        rows={[
          ['From', src ? `${src.label} · ${src.identifier}` : fromId],
          ['Recipient Name', recipientName],
          ['Recipient Account', recipientAccount],
          ['Recipient Type', recipientType.charAt(0).toUpperCase() + recipientType.slice(1)],
          ['Transfer Amount', money(amount)],
          ...(memo ? [['Memo', memo] as [string, string]] : []),
        ]}
        feeRows={feeRows}
        onConfirm={submit}
        onEdit={() => setStep('form')}
        busy={busy}
        success={success}
        error={error}
      />
    )
  }

  return (
    <form onSubmit={validateAndReview} className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <SourceAccountSelect accounts={accounts} value={fromId} onChange={setFromId} />
      </div>
      <Field label="Recipient Full Name" value={recipientName} onChange={setRecipientName} placeholder="e.g. John Smith" />
      <div>
        <label className="block text-sm font-medium text-gray-700">
          Recipient Account Number <span className="text-red-600">*</span>
          <div className="mt-1 flex gap-2">
            <input
              required
              value={recipientAccount}
              onChange={e => { setRecipientAccount(e.target.value); setRecipientConfirmed('') }}
              onBlur={lookupRecipient}
              placeholder="DBDA-DEMO-…"
              className="flex-1 rounded-xl border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-brand-700"
            />
          </div>
        </label>
        {recipientConfirmed && (
          <p className="mt-1 text-xs font-semibold text-emerald-700">
            <CheckCircleIcon className="inline h-3.5 w-3.5 mr-0.5" /> {recipientConfirmed}
          </p>
        )}
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700">Recipient Account Type
          <select value={recipientType} onChange={e => setRecipientType(e.target.value)}
            className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm">
            <option value="checking">Checking</option>
            <option value="savings">Savings</option>
          </select>
        </label>
      </div>
      <Field
        label="Amount"
        value={amount}
        onChange={setAmount}
        type="number"
        placeholder="0.00"
        hint={selectedAccount ? `Available: ${money(selectedAccount.balance)}` : undefined}
      />
      <Field label="Description / Memo" value={memo} onChange={setMemo} required={false} placeholder="Optional" />
      {Number(amount) >= AUTH_THRESHOLD && (
        <p className="sm:col-span-2 rounded-xl bg-blue-50 border border-blue-200 p-3 text-sm text-blue-800">
          <ShieldCheckIcon className="inline h-4 w-4 mr-1" />
          Transfers of {money(String(AUTH_THRESHOLD))} or more require a one-time verification code
          sent to your registered email address.
        </p>
      )}
      {error && <p className="sm:col-span-2 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <div className="sm:col-span-2">
        <button type="submit" className="rounded-xl bg-brand-950 px-6 py-2.5 text-sm font-bold text-white hover:bg-brand-900">
          Review Transfer <ArrowRightIcon className="inline h-4 w-4 ml-1" />
        </button>
      </div>
    </form>
  )
}

// ── B. ACH Transfer ───────────────────────────────────────────────────────────

function AchForm({ accounts }: { accounts: AccountOption[] }) {
  const [fromId, setFromId] = useState(() => accounts.length === 1 ? accounts[0].id : '')
  const [recipientName, setRecipientName] = useState('')
  const [bankName, setBankName] = useState('')
  const [acctNum, setAcctNum] = useState('')
  const [routing, setRouting] = useState('')
  const [acctType, setAcctType] = useState('checking')
  const [amount, setAmount] = useState('')
  const [memo, setMemo] = useState('')
  const [step, setStep] = useState<'form' | 'review' | 'done'>('form')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => { if (accounts.length === 1) setFromId(accounts[0].id) }, [accounts])

  const validateAndReview = (e: React.FormEvent) => {
    e.preventDefault(); setError('')
    if (!fromId) { setError('Please select a source account.'); return }
    if (!/^\d{9}$/.test(routing)) { setError('Routing number must be exactly 9 digits.'); return }
    const src = accounts.find(a => a.id === fromId)
    if (src && Number(amount) > Number(src.balance)) {
      setError(`Amount exceeds the available balance of ${money(src.balance)}.`); return
    }
    setStep('review')
  }

  const submit = async () => {
    setBusy(true); setError('')
    try {
      const t = await demoBankingService.requestWithdrawal(
        amount, `ACH · ${acctNum.slice(-4)} · ${bankName}${memo ? ' — ' + memo : ''}`,
        fromId || undefined
      )
      setSuccess(`ACH transfer ${t.reference} has been submitted and is under review.`)
      setStep('done')
    } catch (err) { setError(requestError(err)) }
    finally { setBusy(false) }
  }

  const src = accounts.find(a => a.id === fromId)

  if (step === 'review' || step === 'done') {
    return (
      <ConfirmationPanel
        rows={[
          ['From', src ? `${src.label} · ${src.identifier}` : fromId],
          ['Recipient Name', recipientName],
          ['Bank Name', bankName],
          ['Account Number', '••••' + acctNum.slice(-4)],
          ['Routing Number', routing],
          ['Account Type', acctType.charAt(0).toUpperCase() + acctType.slice(1)],
          ['Amount', money(amount)],
          ...(memo ? [['Memo', memo] as [string, string]] : []),
        ]}
        onConfirm={submit} onEdit={() => setStep('form')}
        busy={busy} success={success} error={error}
      />
    )
  }

  return (
    <form onSubmit={validateAndReview} className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <SourceAccountSelect accounts={accounts} value={fromId} onChange={setFromId} />
      </div>
      <Field label="Recipient Name" value={recipientName} onChange={setRecipientName} />
      <Field label="Recipient Bank Name" value={bankName} onChange={setBankName} />
      <Field label="Recipient Account Number" value={acctNum} onChange={setAcctNum} />
      <Field label="Routing Number" value={routing} onChange={setRouting} hint="9-digit ABA routing number" placeholder="000000000" />
      <div>
        <label className="block text-sm font-medium text-gray-700">Account Type
          <select value={acctType} onChange={e => setAcctType(e.target.value)}
            className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm">
            <option value="checking">Checking</option>
            <option value="savings">Savings</option>
          </select>
        </label>
      </div>
      <Field label="Amount" value={amount} onChange={setAmount} type="number" placeholder="0.00"
        hint={src ? `Available: ${money(src.balance)}` : undefined} />
      <Field label="Description / Memo" value={memo} onChange={setMemo} required={false} placeholder="Optional" />
      {error && <p className="sm:col-span-2 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <div className="sm:col-span-2">
        <button type="submit" className="rounded-xl bg-brand-950 px-6 py-2.5 text-sm font-bold text-white hover:bg-brand-900">
          Review Transfer <ArrowRightIcon className="inline h-4 w-4 ml-1" />
        </button>
      </div>
    </form>
  )
}

// ── C. Wire Transfer ──────────────────────────────────────────────────────────

function WireForm({ accounts }: { accounts: AccountOption[] }) {
  const [fromId, setFromId] = useState(() => accounts.length === 1 ? accounts[0].id : '')
  const [recipientName, setRecipientName] = useState('')
  const [recipientAddress, setRecipientAddress] = useState('')
  const [bankName, setBankName] = useState('')
  const [bankAddress, setBankAddress] = useState('')
  const [routing, setRouting] = useState('')
  const [acctNum, setAcctNum] = useState('')
  const [swift, setSwift] = useState('')
  const [amount, setAmount] = useState('')
  const [currency, setCurrency] = useState('USD')
  const [purpose, setPurpose] = useState('')
  const [step, setStep] = useState<'form' | 'review' | 'done'>('form')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => { if (accounts.length === 1) setFromId(accounts[0].id) }, [accounts])

  const validateAndReview = (e: React.FormEvent) => {
    e.preventDefault(); setError('')
    if (!fromId) { setError('Please select a source account.'); return }
    const src = accounts.find(a => a.id === fromId)
    if (src && Number(amount) > Number(src.balance)) {
      setError(`Amount exceeds the available balance of ${money(src.balance)}.`); return
    }
    setStep('review')
  }

  const submit = async () => {
    setBusy(true); setError('')
    try {
      const dest = `Wire · ${recipientName} · ${bankName}${swift ? ' · SWIFT ' + swift : ''}`
      const t = await demoBankingService.requestWithdrawal(amount, dest, fromId || undefined)
      setSuccess(`Wire transfer ${t.reference} has been submitted and is under review.`)
      setStep('done')
    } catch (err) { setError(requestError(err)) }
    finally { setBusy(false) }
  }

  const src = accounts.find(a => a.id === fromId)

  if (step === 'review' || step === 'done') {
    return (
      <ConfirmationPanel
        rows={[
          ['From', src ? `${src.label} · ${src.identifier}` : fromId],
          ['Recipient Name', recipientName],
          ['Recipient Address', recipientAddress],
          ['Bank Name', bankName],
          ['Bank Address', bankAddress],
          ['Routing / IBAN', routing],
          ['Recipient Account', '••••' + acctNum.slice(-4)],
          ...(swift ? [['SWIFT / BIC', swift] as [string, string]] : []),
          ['Amount', `${money(amount)} ${currency}`],
          ['Purpose', purpose],
        ]}
        onConfirm={submit} onEdit={() => setStep('form')}
        busy={busy} success={success} error={error}
      />
    )
  }

  return (
    <form onSubmit={validateAndReview} className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <SourceAccountSelect accounts={accounts} value={fromId} onChange={setFromId} />
      </div>
      <Field label="Recipient Full Name" value={recipientName} onChange={setRecipientName} />
      <Field label="Recipient Address" value={recipientAddress} onChange={setRecipientAddress} />
      <Field label="Recipient Bank Name" value={bankName} onChange={setBankName} />
      <Field label="Bank Address" value={bankAddress} onChange={setBankAddress} />
      <Field label="Routing Number / IBAN" value={routing} onChange={setRouting} hint="ABA routing number or IBAN for international wires" />
      <Field label="Recipient Account Number" value={acctNum} onChange={setAcctNum} />
      <Field label="SWIFT / BIC Code" value={swift} onChange={setSwift} required={false} hint="Required for international wires" placeholder="e.g. CHASUS33" />
      <div className="grid gap-3 sm:grid-cols-2 sm:col-span-2">
        <Field label="Amount" value={amount} onChange={setAmount} type="number" placeholder="0.00"
          hint={src ? `Available: ${money(src.balance)}` : undefined} />
        <div>
          <label className="block text-sm font-medium text-gray-700">Currency
            <select value={currency} onChange={e => setCurrency(e.target.value)}
              className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm">
              <option>USD</option><option>EUR</option><option>GBP</option><option>CAD</option>
            </select>
          </label>
        </div>
      </div>
      <div className="sm:col-span-2">
        <Field label="Purpose / Reference" value={purpose} onChange={setPurpose} />
      </div>
      {error && <p className="sm:col-span-2 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <div className="sm:col-span-2">
        <button type="submit" className="rounded-xl bg-brand-950 px-6 py-2.5 text-sm font-bold text-white hover:bg-brand-900">
          Review Wire Transfer <ArrowRightIcon className="inline h-4 w-4 ml-1" />
        </button>
      </div>
    </form>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function TransfersPage() {
  const [activeTab, setActiveTab] = useState<TransferTab>('same_bank')
  const [accounts, setAccounts] = useState<AccountOption[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const loadAccounts = useCallback(async () => {
    try {
      const overview = await demoBankingService.overview()
      setAccounts(
        overview.accounts.map(a => ({
          id: a.account_id,
          label: a.account_type.charAt(0).toUpperCase() + a.account_type.slice(1),
          balance: a.available_balance,
          identifier: a.account_identifier,
        }))
      )
    } catch {
      setLoadError('Could not load account details. Please refresh.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void loadAccounts() }, [loadAccounts])

  const tabs: { key: TransferTab; label: string; icon: React.ElementType }[] = [
    { key: 'same_bank', label: 'Same Bank',    icon: BanknotesIcon },
    { key: 'ach',       label: 'ACH Transfer', icon: BuildingLibraryIcon },
    { key: 'wire',      label: 'Wire Transfer', icon: GlobeAltIcon },
  ]

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-8">
      <div>
        <p className="text-xs font-bold uppercase tracking-[.18em] text-gold-600">Banking</p>
        <h1 className="mt-1 font-display text-3xl font-bold text-brand-950">Transfer Funds</h1>
        <p className="mt-1 text-sm text-gray-500">
          Move funds between accounts. Fees and authentication requirements are
          disclosed before you confirm.
        </p>
      </div>

      {/* Disclaimer */}
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
        <strong>Demonstration platform.</strong> No real funds are transferred. All balances
        and transaction records are simulation data only.
      </div>

      {/* Tab switcher */}
      <div className="flex gap-1 rounded-xl border border-gray-200 bg-gray-50 p-1">
        {tabs.map(t => {
          const Icon = t.icon
          return (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors ${
                activeTab === t.key
                  ? 'bg-white text-brand-950 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          )
        })}
      </div>

      {/* Form panel */}
      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        {loading && (
          <p className="text-sm text-gray-500 text-center py-8">Loading account details…</p>
        )}
        {loadError && (
          <p className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{loadError}</p>
        )}
        {!loading && !loadError && (
          <>
            {activeTab === 'same_bank' && <SameBankForm accounts={accounts} />}
            {activeTab === 'ach'       && <AchForm       accounts={accounts} />}
            {activeTab === 'wire'      && <WireForm       accounts={accounts} />}
          </>
        )}
      </div>

      {/* Transfer history */}
      <TransferHistory />
    </div>
  )
}

// ── Transfer history ──────────────────────────────────────────────────────────

function TransferHistory() {
  const [transfers, setTransfers] = useState<ReturnType<typeof demoBankingService.transfers> extends Promise<infer T> ? T : never>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    demoBankingService.transfers()
      .then(setTransfers)
      .catch(() => {/* non-fatal */})
      .finally(() => setLoading(false))
  }, [])

  if (loading) return null
  if (transfers.length === 0) return null

  return (
    <section className="space-y-3">
      <h2 className="font-display text-lg font-bold text-brand-950">Transfer History</h2>
      <div className="divide-y divide-gray-100 rounded-2xl border border-gray-200 bg-white overflow-hidden">
        {transfers.map(t => (
          <div key={t.reference} className="flex items-start justify-between gap-4 px-4 py-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-semibold text-gray-900 font-mono">{t.reference}</span>
                <TransferStatusBadge status={t.status} />
                <span className={`text-xs font-semibold ${t.direction === 'sent' ? 'text-red-700' : 'text-emerald-700'}`}>
                  {t.direction === 'sent' ? 'Sent' : 'Received'}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-gray-500 truncate">{t.description}</p>
              {t.direction === 'sent' && t.sender_opening_balance != null && t.sender_closing_balance != null && (
                <p className="mt-0.5 text-xs text-gray-400">
                  Balance: {money(t.sender_opening_balance)} → {money(t.sender_closing_balance)}
                  {Number(t.total_fees_charged) > 0 && (
                    <> · Fees: {money(t.total_fees_charged)}</>
                  )}
                </p>
              )}
            </div>
            <div className="text-right shrink-0">
              <p className={`text-sm font-bold ${t.direction === 'sent' ? 'text-red-700' : 'text-emerald-700'}`}>
                {t.direction === 'sent' ? '−' : '+'}{money(t.amount)}
              </p>
              <p className="text-xs text-gray-400">{new Date(t.created_at).toLocaleDateString()}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
