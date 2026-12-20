import { useCallback, useEffect, useState } from 'react'
import {
  ArrowRightIcon, BanknotesIcon, BuildingLibraryIcon,
  CheckCircleIcon, ClipboardDocumentIcon, GlobeAltIcon,
} from '@heroicons/react/24/outline'
import { demoBankingService, type AccountSummary } from '@/services/demoBankingService'

// ── Utilities ─────────────────────────────────────────────────────────────────

const money = (v: string) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(v))

const requestError = (error: unknown) => {
  if (typeof error !== 'object' || error === null || !('response' in error))
    return 'Your request could not be completed. Please try again.'
  const r = (error as { response?: { data?: { detail?: unknown } } }).response
  return typeof r?.data?.detail === 'string' ? r.data.detail : 'Your request could not be completed.'
}

type TransferTab = 'same_bank' | 'ach' | 'wire'

interface AccountOption {
  id: string
  label: string
  balance: string
  identifier: string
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
  label, value, onChange, type = 'text', required = true,
  hint, placeholder,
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
  rows,
  onConfirm,
  onEdit,
  busy,
  success,
  error,
}: {
  rows: [string, string][]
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
  const [step, setStep] = useState<'form' | 'review' | 'done'>('form')
  const [recipientConfirmed, setRecipientConfirmed] = useState('')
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

  const validateAndReview = (e: React.FormEvent) => {
    e.preventDefault(); setError('')
    if (!fromId) { setError('Please select a source account.'); return }
    if (!recipientConfirmed) { setError('Please confirm the recipient account number before proceeding.'); return }
    if (fromId === recipientAccount) { setError('The source and recipient accounts cannot be the same.'); return }
    const src = accounts.find(a => a.id === fromId)
    if (src && Number(amount) > Number(src.balance)) {
      setError(`Amount exceeds the available balance of ${money(src.balance)}.`); return
    }
    setStep('review')
  }

  const submit = async () => {
    setBusy(true); setError('')
    try {
      const t = await demoBankingService.transfer(recipientAccount, amount, memo || 'Same bank transfer', fromId || undefined)
      setSuccess(`Transfer ${t.reference} has been submitted and is under review.`)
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
          ['Recipient Account', recipientAccount],
          ['Recipient Type', recipientType.charAt(0).toUpperCase() + recipientType.slice(1)],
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
      <Field label="Recipient Full Name" value={recipientName} onChange={setRecipientName} placeholder="e.g. John Smith" />
      <div>
        <label className="block text-sm font-medium text-gray-700">
          Recipient Account Number <span className="text-red-600">*</span>
          <div className="mt-1 flex gap-2">
            <input
              required value={recipientAccount}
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
      <Field label="Amount" value={amount} onChange={setAmount} type="number" placeholder="0.00"
        hint={selectedAccount ? `Available: ${money(selectedAccount.balance)}` : undefined} />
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
      const description = `ACH to ${recipientName} at ${bankName}${memo ? ' — ' + memo : ''}`
      const t = await demoBankingService.requestWithdrawal(amount, `ACH · ${acctNum.slice(-4)} · ${bankName}`, fromId || undefined)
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

const TABS: { id: TransferTab; label: string; icon: React.ElementType; description: string }[] = [
  { id: 'same_bank', label: 'Same Bank',    icon: BanknotesIcon,       description: 'Transfer between DBDA accounts' },
  { id: 'ach',       label: 'ACH Transfer', icon: ClipboardDocumentIcon, description: 'Send to external bank accounts' },
  { id: 'wire',      label: 'Wire Transfer', icon: GlobeAltIcon,        description: 'Domestic and international wires' },
]

export default function TransfersPage() {
  const [activeTab, setActiveTab] = useState<TransferTab>('same_bank')
  const [accounts, setAccounts] = useState<AccountSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const ov = await demoBankingService.overview()
      setAccounts(ov.accounts ?? [])
    } catch { setError('Account information could not be loaded.') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { void load() }, [load])

  const accountOptions: AccountOption[] = accounts.map(a => ({
    id: a.account_id,
    label: a.account_type === 'checking' ? 'Checking' : 'Savings',
    balance: a.available_balance,
    identifier: a.account_identifier,
  }))

  if (loading) return (
    <div className="flex min-h-48 items-center justify-center text-gray-500 text-sm">
      Loading accounts…
    </div>
  )

  if (error) return (
    <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">{error}</div>
  )

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[.18em] text-gold-600">Banking</p>
        <h1 className="mt-2 text-2xl font-display font-bold text-brand-950">Transfers</h1>
        <p className="mt-1 text-sm text-gray-600">Select a transfer type to begin.</p>
      </div>

      {/* Disclaimer */}
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
        <BuildingLibraryIcon className="inline h-4 w-4 mr-1" />
        <strong>Demonstration platform.</strong> No real funds are transferred. All transactions are
        simulated account entries only and have no monetary value.
      </div>

      {/* Tab selector */}
      <div className="grid gap-3 sm:grid-cols-3">
        {TABS.map(tab => {
          const Icon = tab.icon
          return (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
              className={`rounded-2xl border p-4 text-left transition ${
                activeTab === tab.id
                  ? 'border-brand-700 bg-brand-50 ring-2 ring-brand-200'
                  : 'border-gray-200 bg-white hover:border-brand-300 hover:bg-brand-50/50'
              }`}>
              <Icon className={`h-5 w-5 ${activeTab === tab.id ? 'text-brand-800' : 'text-gray-500'}`} />
              <p className={`mt-2 text-sm font-bold ${activeTab === tab.id ? 'text-brand-950' : 'text-gray-900'}`}>{tab.label}</p>
              <p className="mt-0.5 text-xs text-gray-500">{tab.description}</p>
            </button>
          )
        })}
      </div>

      {/* Transfer form */}
      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="font-display text-xl font-bold text-brand-950 mb-5">
          {TABS.find(t => t.id === activeTab)?.label}
        </h2>
        {activeTab === 'same_bank' && <SameBankForm key="same" accounts={accountOptions} />}
        {activeTab === 'ach'       && <AchForm      key="ach"  accounts={accountOptions} />}
        {activeTab === 'wire'      && <WireForm     key="wire" accounts={accountOptions} />}
      </div>
    </div>
  )
}
