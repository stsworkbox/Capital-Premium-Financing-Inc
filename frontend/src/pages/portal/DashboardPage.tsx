import { useCallback, useEffect, useState } from 'react'
import {
  ArrowPathIcon, BanknotesIcon, ChartBarSquareIcon,
  CheckCircleIcon, ClockIcon, EnvelopeIcon, ExclamationTriangleIcon,
  IdentificationIcon, LockClosedIcon, PlusCircleIcon, ShieldCheckIcon,
  XCircleIcon, XMarkIcon,
} from '@heroicons/react/24/outline'
import { Link } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import {
  demoBankingService,
  type AccountSummary,
  type DemoOverview,
  type DemoTransfer,
  type Withdrawal,
  LEDGER_ENTRY_LABELS,
  TRANSFER_STATUS_LABELS,
  type LedgerEntryType,
  type TransferStatus,
} from '@/services/demoBankingService'
import { onboardingService } from '@/services/onboardingService'
import { authService } from '@/services/authService'
import type { OnboardingProfile } from '@/types'

// ── Utilities ─────────────────────────────────────────────────────────────────

const money = (value: string) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(value))

const requestError = (error: unknown) => {
  if (typeof error !== 'object' || error === null || !('response' in error))
    return 'Your request could not be completed.'
  const response = (error as { response?: { data?: { detail?: unknown } } }).response
  return typeof response?.data?.detail === 'string'
    ? response.data.detail
    : 'Your request could not be completed.'
}

// ── Shared account-selector component ────────────────────────────────────────

/**
 * Renders nothing when there is only one account (the caller pre-selects it).
 * Renders a labeled <select> when the customer holds two or more accounts,
 * showing the account type, truncated identifier, and available balance.
 */
function AccountSelector({
  accounts,
  selectedId,
  onChange,
  label = 'Pay from account',
}: {
  accounts: AccountSummary[]
  selectedId: string
  onChange: (id: string) => void
  label?: string
}) {
  if (accounts.length <= 1) return null
  const selected = accounts.find(a => a.account_id === selectedId)
  return (
    <div className="sm:col-span-2">
      <label className="block text-sm font-medium text-gray-700">
        {label}
        <select
          value={selectedId}
          onChange={e => onChange(e.target.value)}
          className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm"
        >
          <option value="">— select account —</option>
          {accounts.map(a => (
            <option key={a.account_id} value={a.account_id}>
              {a.account_type.charAt(0).toUpperCase() + a.account_type.slice(1)} ·{' '}
              {a.account_identifier} · available {money(a.available_balance)}
            </option>
          ))}
        </select>
      </label>
      {selected && (
        <p className="mt-1 text-xs text-gray-500">
          <LockClosedIcon className="inline h-3.5 w-3.5 mr-0.5" />
          Available: <span className="font-semibold text-gray-700">{money(selected.available_balance)}</span>
          {Number(selected.reserved_balance) > 0 && (
            <> · Reserved: <span className="font-semibold text-amber-700">{money(selected.reserved_balance)}</span></>
          )}
        </p>
      )}
    </div>
  )
}

/** Returns the pre-selected account ID: the single account's ID, or '' when
 *  there are multiple (forces the user to choose). */
function defaultAccountId(accounts: AccountSummary[]): string {
  return accounts.length === 1 ? accounts[0].account_id : ''
}

// ── Banner sub-components ─────────────────────────────────────────────────────

function WelcomeBanner({ name, onDismiss }: { name: string; onDismiss: () => void }) {
  return (
    <div className="relative rounded-2xl border border-gold-300/60 bg-gradient-to-r from-brand-950 to-brand-800 p-6 text-white shadow-premium">
      <button
        onClick={onDismiss}
        aria-label="Dismiss welcome message"
        className="absolute right-4 top-4 rounded-lg p-1 text-white/50 hover:bg-white/10 hover:text-white transition-colors"
      >
        <XMarkIcon className="h-5 w-5" />
      </button>
      <div className="flex items-start gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-gold-400/30 bg-gold-500/15">
          <ShieldCheckIcon className="h-7 w-7 text-gold-300" />
        </div>
        <div>
          <h2 className="text-xl font-display font-bold">Welcome to DBDA Online Banking, {name}!</h2>
          <p className="mt-1 text-sm leading-relaxed text-white/75">
            We're pleased to welcome you. Your account is ready for the next step —
            complete your profile and submit the required information for administrator review.
          </p>
          <Link
            to="/portal/onboarding"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-gold-500 px-4 py-2 text-sm font-bold text-brand-950 hover:bg-gold-400 transition-colors"
          >
            Complete your profile
          </Link>
        </div>
      </div>
    </div>
  )
}

function EmailVerificationBanner({ onResent }: { onResent: () => void }) {
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  const resend = async () => {
    try {
      setBusy(true)
      setError('')
      await authService.resendVerification()
      setSent(true)
      onResent()
    } catch (caught: unknown) {
      setError(requestError(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5">
      <div className="flex items-start gap-3">
        <EnvelopeIcon className="h-6 w-6 mt-0.5 shrink-0 text-amber-700" />
        <div className="flex-1 min-w-0">
          <h3 className="font-bold text-amber-800">Verify your email address</h3>
          <p className="mt-1 text-sm text-amber-700">
            Please verify your email address to secure your account and complete registration.
            Check your inbox for the verification link.
          </p>
          {sent ? (
            <p className="mt-3 text-sm font-semibold text-emerald-700">
              <CheckCircleIcon className="inline h-4 w-4 mr-1" />
              Verification email sent — please check your inbox.
            </p>
          ) : (
            <button
              onClick={resend}
              disabled={busy}
              className="mt-3 rounded-xl border border-amber-400 bg-white px-4 py-2 text-sm font-semibold text-amber-800 hover:bg-amber-50 transition-colors disabled:opacity-50"
            >
              {busy ? 'Sending…' : 'Resend verification email'}
            </button>
          )}
          {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
        </div>
      </div>
    </div>
  )
}

function OnboardingStatusBanner({
  profile,
}: {
  profile: OnboardingProfile | null
  loading: boolean
}) {
  if (!profile) return null
  const st = profile.onboarding_status
  if (st === 'approved_for_demonstration') return null

  type Cfg = {
    icon: React.ElementType
    bg: string
    border: string
    text: string
    title: string
    msg: string
    link?: string
    linkLabel?: string
  }

  const configs: Record<string, Cfg> = {
    new_submission: {
      icon: ClockIcon, bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-800',
      title: 'Profile received — awaiting review',
      msg: 'Your profile has been received and is awaiting administrator review.',
    },
    pending_review: {
      icon: ClockIcon, bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-800',
      title: 'Profile under administrator review',
      msg: 'Your profile is in the administrator review queue.',
    },
    information_required: {
      icon: ExclamationTriangleIcon, bg: 'bg-orange-50', border: 'border-orange-200', text: 'text-orange-800',
      title: 'Additional information required',
      msg: profile.customer_status_message || 'The administrator requires additional information from you.',
      link: '/portal/onboarding', linkLabel: 'View profile',
    },
    under_review: {
      icon: ClockIcon, bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-800',
      title: 'Profile under review',
      msg: 'An administrator is currently reviewing your profile.',
    },
    rejected: {
      icon: XCircleIcon, bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-800',
      title: 'Profile not approved',
      msg: profile.customer_status_message || 'Your profile was not approved. Please contact support.',
      link: '/contact', linkLabel: 'Contact support',
    },
  }

  const knownStatuses = Object.keys(configs).concat(['approved_for_demonstration'])
  if (!knownStatuses.includes(st)) {
    return (
      <div className="rounded-2xl border border-brand-200 bg-brand-50 p-5">
        <div className="flex items-start gap-3">
          <IdentificationIcon className="h-6 w-6 mt-0.5 shrink-0 text-brand-700" />
          <div>
            <h3 className="font-bold text-brand-950">Complete your profile</h3>
            <p className="mt-1 text-sm text-gray-600">
              Complete your profile information to begin the administrator review process.
            </p>
            <Link
              to="/portal/onboarding"
              className="mt-3 inline-block rounded-xl bg-brand-950 px-4 py-2 text-sm font-bold text-white"
            >
              Go to onboarding
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const cfg = configs[st]
  if (!cfg) return null
  const Icon = cfg.icon
  return (
    <div className={`rounded-2xl border p-5 ${cfg.bg} ${cfg.border}`}>
      <div className="flex items-start gap-3">
        <Icon className={`h-6 w-6 mt-0.5 shrink-0 ${cfg.text}`} />
        <div>
          <h3 className={`font-bold ${cfg.text}`}>{cfg.title}</h3>
          <p className={`mt-1 text-sm leading-relaxed ${cfg.text}`}>{cfg.msg}</p>
          {cfg.link && (
            <Link
              to={cfg.link}
              className={`mt-3 inline-block rounded-xl border px-3 py-1.5 text-sm font-semibold ${cfg.text} border-current hover:bg-white/50 transition-colors`}
            >
              {cfg.linkLabel}
            </Link>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Account number formatting ─────────────────────────────────────────────────

/** Format a 12-digit account number as XXXX XXXX XXXX for display. */
function formatAccountNumber(accountNumber: string): string {
  // If we receive the old hex identifier (legacy), strip the prefix and display as-is.
  if (accountNumber.startsWith('DBDA-DEMO-')) {
    const hex = accountNumber.slice('DBDA-DEMO-'.length)
    return hex.match(/.{1,4}/g)?.join(' · ') ?? hex
  }
  // 12-digit numeric: group as XXXX XXXX XXXX
  const digits = accountNumber.replace(/\D/g, '')
  return digits.match(/.{1,4}/g)?.join(' ') ?? accountNumber
}

// ── Professional Account Cards ────────────────────────────────────────────────

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false)
  const copy = () => {
    void navigator.clipboard.writeText(value).then(() => {
      setCopied(true); setTimeout(() => setCopied(false), 1800)
    })
  }
  return (
    <button onClick={copy} title="Copy to clipboard"
      className="ml-2 inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2 py-0.5 text-[11px] font-semibold text-gray-500 hover:border-brand-400 hover:text-brand-700 transition-colors">
      {copied
        ? <><CheckCircleIcon className="h-3 w-3 text-emerald-600" />Copied</>
        : <><IdentificationIcon className="h-3 w-3" />Copy</>}
    </button>
  )
}

/** Demonstration routing reference — not a real ABA routing number.
 *  Displayed solely as a platform reference for demonstration purposes. */
const DEMO_ROUTING_REFERENCE = '000000000'

const CHECKING_FEATURES = [
  { label: 'Everyday account management', desc: 'Organise regular income, bills and daily purchases from one central account.' },
  { label: 'Transaction history', desc: 'Review incoming and outgoing payment records with clear reference numbers.' },
  { label: 'Activity monitoring', desc: 'Stay informed about every movement on your account in real time.' },
  { label: 'Transfer requests', desc: 'Send funds between accounts or to other registered customers on the platform.' },
  { label: 'Account security', desc: 'Secure access to your account details and customer support.' },
]

const SAVINGS_FEATURES = [
  { label: 'Personal savings organisation', desc: 'Keep money set aside for future needs separate from everyday spending.' },
  { label: 'Goal-based saving', desc: 'Build toward short-term and long-term financial goals at your own pace.' },
  { label: 'Balance monitoring', desc: 'Track your savings balance and review deposit and withdrawal records.' },
  { label: 'Activity history', desc: 'A clear record of every savings transaction for financial planning.' },
  { label: 'Financial planning support', desc: 'Use your savings account as a foundation for consistent budgeting habits.' },
]

function AccountCard({
  acct,
  holderName,
}: {
  acct: AccountSummary
  holderName: string
}) {
  const isChecking = acct.account_type === 'checking'
  const features = isChecking ? CHECKING_FEATURES : SAVINGS_FEATURES

  return (
    <article className={`overflow-hidden rounded-2xl shadow-sm border ${isChecking ? 'border-brand-200' : 'border-emerald-200'}`}>

      {/* Card header */}
      <div className={`p-6 ${isChecking
        ? 'bg-gradient-to-br from-brand-950 via-brand-900 to-brand-800'
        : 'bg-gradient-to-br from-emerald-900 via-emerald-800 to-teal-800'
      } text-white`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${isChecking ? 'bg-gold-500/20 border border-gold-400/30' : 'bg-white/15 border border-white/20'}`}>
                {isChecking
                  ? <BanknotesIcon className="h-5 w-5 text-gold-300" />
                  : <ChartBarSquareIcon className="h-5 w-5 text-emerald-200" />}
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-white/60">DBDA Enterprises LLC</p>
                <h3 className="text-lg font-display font-bold leading-tight">
                  {isChecking ? 'Personal Checking Account' : 'Personal Savings Account'}
                </h3>
              </div>
            </div>
            <p className="mt-2 text-sm text-white/75 leading-relaxed max-w-sm">
              {isChecking
                ? 'A convenient everyday account designed to help you manage regular banking activities, organise your finances and monitor your account activity.'
                : 'An account designed to help you organise money set aside for future needs, financial goals and planned expenses.'}
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white">
            Active
          </span>
        </div>

        {/* Balance display */}
        <div className="mt-5 flex flex-wrap items-end gap-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-white/50">Available Balance</p>
            <p className="mt-1 text-3xl font-bold font-display">{money(acct.available_balance)}</p>
          </div>
          {Number(acct.reserved_balance) > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-white/50">Reserved</p>
              <p className="mt-1 text-xl font-semibold text-amber-300">{money(acct.reserved_balance)}</p>
            </div>
          )}
        </div>
      </div>

      {/* Account details */}
      <div className="bg-white p-6">
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-gray-400">Account Holder</dt>
            <dd className="mt-1 text-sm font-semibold text-gray-900">{holderName}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-gray-400">Account Type</dt>
            <dd className="mt-1 text-sm font-semibold text-gray-900 capitalize">{acct.account_type}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-gray-400">Status</dt>
            <dd className="mt-1">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Active
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-gray-400">Account Number</dt>
            <dd className="mt-1 flex items-center font-mono text-sm font-medium text-gray-900 flex-wrap gap-1">
              {formatAccountNumber(acct.account_number || acct.account_identifier)}
              <CopyButton value={acct.account_number || acct.account_identifier} />
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-gray-400">Routing Reference</dt>
            <dd className="mt-1 font-mono text-sm font-medium text-gray-900 flex items-center flex-wrap gap-1">
              {DEMO_ROUTING_REFERENCE}
            </dd>
            <p className="mt-0.5 text-[10px] text-gray-400">Demonstration reference only — not a real ABA routing number</p>
          </div>
        </dl>
      </div>

      {/* Account features */}
      <div className={`border-t p-6 ${isChecking ? 'bg-brand-50/40 border-brand-100' : 'bg-emerald-50/40 border-emerald-100'}`}>
        <h4 className="text-sm font-bold text-gray-900 mb-4">
          {isChecking ? 'Checking Account Features' : 'Savings Account Features'}
        </h4>
        <ul className="grid gap-3 sm:grid-cols-2">
          {features.map(f => (
            <li key={f.label} className="flex items-start gap-2.5">
              <CheckCircleIcon className={`h-4 w-4 mt-0.5 shrink-0 ${isChecking ? 'text-brand-700' : 'text-emerald-700'}`} />
              <div>
                <p className="text-sm font-semibold text-gray-800">{f.label}</p>
                <p className="text-xs text-gray-500 leading-relaxed">{f.desc}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      {/* Account description */}
      <div className="border-t border-gray-100 bg-white p-6">
        <h4 className="text-sm font-bold text-gray-900 mb-2">
          {isChecking ? 'About Checking Accounts' : 'About Savings Accounts'}
        </h4>
        <p className="text-sm text-gray-600 leading-relaxed">
          {isChecking
            ? 'A checking account is designed for everyday use. It allows you to manage regular income such as salary payments, make routine payments and track your day-to-day financial activity. Unlike a savings account, the checking account is optimised for frequent transactions and is the right account for recurring expenses, subscriptions and regular financial management.'
            : 'A savings account is designed to hold money you intend to set aside rather than spend immediately. It is well suited to building reserves for planned expenses, emergencies or longer-term financial goals. Unlike a checking account, the savings account is best used for consistent deposits over time rather than high-frequency transactions.'}
        </p>
      </div>
    </article>
  )
}

function AccountsSection({
  accounts,
  holderName,
}: {
  accounts: AccountSummary[]
  holderName: string
}) {
  if (accounts.length === 0) return null

  const hasChecking = accounts.some(a => a.account_type === 'checking')
  const hasSavings = accounts.some(a => a.account_type === 'savings')

  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.18em] text-gold-600">Your accounts</p>
          <h2 className="mt-1 font-display text-2xl font-bold text-brand-950">
            {accounts.length === 1 ? 'Account Overview' : 'Checking & Savings'}
          </h2>
        </div>
      </div>

      {/* One card per account */}
      <div className="grid gap-6 xl:grid-cols-2">
        {accounts.map(acct => (
          <AccountCard key={acct.account_id} acct={acct} holderName={holderName} />
        ))}
      </div>

      {/* Comparison section — only when customer has both */}
      {hasChecking && hasSavings && (
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
          <div className="border-b border-gray-100 bg-gray-50 px-6 py-4">
            <h3 className="font-display text-lg font-bold text-brand-950">Checking vs Savings</h3>
            <p className="mt-0.5 text-sm text-gray-500">A guide to using each account for the right purpose.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="p-4 text-left text-xs font-bold uppercase tracking-wide text-gray-500 w-1/3">Feature</th>
                  <th className="p-4 text-left text-xs font-bold uppercase tracking-wide text-brand-800 w-1/3">
                    <span className="inline-flex items-center gap-1.5">
                      <BanknotesIcon className="h-3.5 w-3.5" />Checking
                    </span>
                  </th>
                  <th className="p-4 text-left text-xs font-bold uppercase tracking-wide text-emerald-800 w-1/3">
                    <span className="inline-flex items-center gap-1.5">
                      <ChartBarSquareIcon className="h-3.5 w-3.5" />Savings
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {[
                  ['Primary purpose', 'Everyday financial management', 'Setting money aside for future goals'],
                  ['Typical usage', 'Salary, bills, regular payments', 'Reserves, planned expenses, goal-building'],
                  ['Transaction activity', 'Frequent and ongoing', 'Periodic deposits and withdrawals'],
                  ['Money management', 'Day-to-day spending and budgeting', 'Medium and long-term financial planning'],
                  ['Best suited for', 'Regular financial activities and monitoring', 'Building financial reserves over time'],
                  ['Transfer requests', 'Supported', 'Supported'],
                ].map(([feature, checking, savings]) => (
                  <tr key={feature} className="hover:bg-gray-50/50 transition-colors">
                    <td className="p-4 font-medium text-gray-700">{feature}</td>
                    <td className="p-4 text-gray-600">{checking}</td>
                    <td className="p-4 text-gray-600">{savings}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-gray-100 bg-gray-50 px-6 py-4">
            <p className="text-xs text-gray-500 leading-relaxed">
              Both accounts are held within your DBDA Enterprises LLC profile. You can hold one Checking and one Savings account. Use your Checking account for regular income and spending, and your Savings account to build reserves you do not need immediate access to.
            </p>
          </div>
        </div>
      )}
    </section>
  )
}

function Card({
  icon: Icon,
  label,
  value,
  mono = false,
  dark = false,
}: {
  icon: typeof BanknotesIcon
  label: string
  value: string
  mono?: boolean
  dark?: boolean
}) {
  return (
    <article
      className={
        dark
          ? 'rounded-2xl bg-brand-950 p-6 text-white shadow-premium'
          : 'rounded-2xl border border-gray-200 bg-white p-6 shadow-sm'
      }
    >
      <div className={dark ? 'flex items-center gap-2 text-gold-300' : 'flex items-center gap-2 text-brand-700'}>
        <Icon className="h-5 w-5" />
        <p className="text-xs font-semibold uppercase tracking-wider">{label}</p>
      </div>
      <p
        className={`mt-4 ${mono ? 'break-all font-mono text-sm' : 'text-2xl'} font-bold ${
          dark ? 'text-white' : 'text-gray-900'
        }`}
      >
        {value}
      </p>
    </article>
  )
}

// ── Transfer form ─────────────────────────────────────────────────────────────

function TransferForm({
  accounts,
  onComplete,
}: {
  accounts: AccountSummary[]
  onComplete: () => void
}) {
  const [accountId, setAccountId] = useState(() => defaultAccountId(accounts))
  const [recipient, setRecipient] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Keep accountId in sync when the accounts list changes (e.g. after first
  // load — initially accounts may be [] then populated by the overview fetch).
  useEffect(() => {
    if (accountId === '' && accounts.length === 1) {
      setAccountId(accounts[0].account_id)
    }
  }, [accounts, accountId])

  const selectedAccount = accounts.find(a => a.account_id === accountId) ?? null

  const confirmRecipient = async () => {
    setConfirmation('')
    setError('')
    if (!recipient.trim()) return
    try {
      const result = await demoBankingService.confirmRecipient(recipient)
      setRecipient(result.account_identifier)
      setConfirmation(`Recipient confirmed: ${result.display_name}`)
    } catch (err: unknown) {
      setError(requestError(err))
    }
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    setSuccess('')

    // Client-side balance guard.
    if (selectedAccount && Number(amount) > Number(selectedAccount.available_balance)) {
      setError(
        `Transfer amount exceeds the available balance of ${money(selectedAccount.available_balance)} in the selected account.`,
      )
      return
    }
    // Multi-account customers must select an account.
    if (accounts.length > 1 && !accountId) {
      setError('Please select the account you want to transfer from.')
      return
    }

    setBusy(true)
    try {
      const transfer = await demoBankingService.transfer(
        recipient,
        amount,
        description,
        accountId || undefined,
      )
      setSuccess(`Transfer ${transfer.reference} completed.`)
      setAmount('')
      setDescription('')
      onComplete()
    } catch (err: unknown) {
      setError(requestError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
      <h2 className="font-display text-xl font-bold text-brand-950">Make a transfer</h2>
      <p className="mt-1 text-sm text-gray-500">
        Move an eligible amount between registered accounts within the platform.
      </p>
      <form onSubmit={submit} className="mt-5 grid gap-3 sm:grid-cols-2">
        {/* Account selector — hidden for single-account customers */}
        <AccountSelector
          accounts={accounts}
          selectedId={accountId}
          onChange={id => { setAccountId(id); setError('') }}
          label="Transfer from"
        />

        <label className="text-sm font-medium text-gray-700">
          Recipient account number
          <input
            required
            value={recipient}
            onBlur={confirmRecipient}
            onChange={e => { setRecipient(e.target.value); setConfirmation('') }}
            placeholder="DBDA-…"
            className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2.5"
          />
        </label>

        <label className="text-sm font-medium text-gray-700">
          Amount
          <input
            required
            inputMode="decimal"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            placeholder="0.00"
            className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2.5"
          />
        </label>

        <label className="sm:col-span-2 text-sm font-medium text-gray-700">
          Description
          <input
            required
            value={description}
            onChange={e => setDescription(e.target.value)}
            placeholder="Transfer description"
            className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2.5"
          />
        </label>

        <div className="sm:col-span-2">
          <button
            disabled={busy || !confirmation || (accounts.length > 1 && !accountId)}
            className="btn-primary disabled:opacity-50"
          >
            {busy ? 'Sending…' : 'Confirm transfer'}
          </button>
        </div>
      </form>

      {confirmation && <p className="mt-3 text-sm text-emerald-700">{confirmation}</p>}
      {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
      {success && <p className="mt-3 text-sm text-emerald-700">{success}</p>}
    </section>
  )
}

// ── Withdrawal form ───────────────────────────────────────────────────────────

function WithdrawalForm({
  accounts,
  onComplete,
}: {
  accounts: AccountSummary[]
  onComplete: () => void
}) {
  const [accountId, setAccountId] = useState(() => defaultAccountId(accounts))
  const [amount, setAmount] = useState('')
  const [destination, setDestination] = useState('Account destination')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    if (accountId === '' && accounts.length === 1) {
      setAccountId(accounts[0].account_id)
    }
  }, [accounts, accountId])

  const selectedAccount = accounts.find(a => a.account_id === accountId) ?? null

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    setSuccess('')

    if (selectedAccount && Number(amount) > Number(selectedAccount.available_balance)) {
      setError(
        `Withdrawal amount exceeds the available balance of ${money(selectedAccount.available_balance)} in the selected account.`,
      )
      return
    }
    if (accounts.length > 1 && !accountId) {
      setError('Please select the account you want to withdraw from.')
      return
    }

    setBusy(true)
    try {
      const record = await demoBankingService.requestWithdrawal(
        amount,
        destination,
        accountId || undefined,
      )
      setSuccess(`Request ${record.reference} is held for review.`)
      setAmount('')
      onComplete()
    } catch (err: unknown) {
      setError(requestError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
      <h2 className="font-display text-xl font-bold text-brand-950">Withdrawal request</h2>
      <p className="mt-1 text-sm text-gray-500">
        Requests are held for administrator review before any record is added.
      </p>
      <form onSubmit={submit} className="mt-5 grid gap-3 sm:grid-cols-2">
        {/* Account selector — hidden for single-account customers */}
        <AccountSelector
          accounts={accounts}
          selectedId={accountId}
          onChange={id => { setAccountId(id); setError('') }}
          label="Withdraw from"
        />

        <label className="text-sm font-medium text-gray-700">
          Amount
          <input
            required
            inputMode="decimal"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            placeholder="0.00"
            className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2.5"
          />
        </label>

        <label className="text-sm font-medium text-gray-700">
          Destination details
          <input
            required
            value={destination}
            onChange={e => setDestination(e.target.value)}
            className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2.5"
          />
        </label>

        <div className="sm:col-span-2">
          <button
            disabled={busy || (accounts.length > 1 && !accountId)}
            className="btn-primary disabled:opacity-50"
          >
            {busy ? 'Submitting…' : 'Request Withdrawal'}
          </button>
        </div>
      </form>

      {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
      {success && <p className="mt-3 text-sm text-emerald-700">{success}</p>}
    </section>
  )
}

// ── Deposit-request form ──────────────────────────────────────────────────────

function DepositRequestForm({
  accounts,
  onComplete,
}: {
  accounts: AccountSummary[]
  onComplete: () => void
}) {
  const [accountId, setAccountId] = useState(() => defaultAccountId(accounts))
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [showForm, setShowForm] = useState(false)

  useEffect(() => {
    if (accountId === '' && accounts.length === 1) {
      setAccountId(accounts[0].account_id)
    }
  }, [accounts, accountId])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    setSuccess('')
    if (accounts.length > 1 && !accountId) {
      setError('Please select the account you want to request a credit for.')
      return
    }
    setBusy(true)
    try {
      const req = await demoBankingService.createDepositRequest(
        amount,
        description || undefined,
        accountId || undefined,
      )
      setSuccess(`Request ${req.reference} submitted — pending administrator approval.`)
      setAmount('')
      setDescription('')
      setShowForm(false)
      onComplete()
    } catch (err: unknown) {
      setError(requestError(err))
    } finally {
      setBusy(false)
    }
  }

  if (!showForm) {
    return (
      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="font-display text-xl font-bold text-brand-950">Account Credit Request</h2>
        <p className="mt-1 text-sm text-gray-500">
          Ask an administrator to issue an account credit.
        </p>
        {success && (
          <p className="mt-3 text-sm font-semibold text-emerald-700">
            <CheckCircleIcon className="inline h-4 w-4 mr-1" />{success}
          </p>
        )}
        <button
          onClick={() => setShowForm(true)}
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-brand-950 px-4 py-2.5 text-sm font-bold text-white"
        >
          <PlusCircleIcon className="h-4 w-4" />
          New credit request
        </button>
      </section>
    )
  }

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
      <h2 className="font-display text-xl font-bold text-brand-950">Request a credit</h2>
      <p className="mt-1 text-sm text-gray-500">
        Your request is submitted for administrator review. No funds are added until approved.
      </p>
      <form onSubmit={submit} className="mt-5 grid gap-3 sm:grid-cols-2">
        <AccountSelector
          accounts={accounts}
          selectedId={accountId}
          onChange={id => { setAccountId(id); setError('') }}
          label="Credit to account"
        />

        <label className="text-sm font-medium text-gray-700">
          Amount
          <input
            required
            inputMode="decimal"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            placeholder="0.00"
            className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2.5"
          />
        </label>

        <label className="text-sm font-medium text-gray-700">
          Description (optional)
          <input
            value={description}
            onChange={e => setDescription(e.target.value)}
            placeholder="Reason for request"
            className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2.5"
          />
        </label>

        <div className="sm:col-span-2 flex gap-3">
          <button
            disabled={busy || (accounts.length > 1 && !accountId)}
            className="btn-primary disabled:opacity-50"
          >
            {busy ? 'Submitting…' : 'Submit request'}
          </button>
          <button
            type="button"
            onClick={() => { setShowForm(false); setError('') }}
            className="rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>
        </div>
      </form>

      {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
    </section>
  )
}

// ── History panels ────────────────────────────────────────────────────────────

function Withdrawals({ items }: { items: Withdrawal[] }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
      <div className="border-b border-gray-100 p-5">
        <h2 className="font-display text-xl font-bold text-brand-950">Withdrawal history</h2>
      </div>
      {items.length === 0 ? (
        <p className="p-6 text-sm text-gray-500">No withdrawal requests yet.</p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {items.map(item => (
            <li key={item.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-gray-900">
                    {item.reference} · {money(item.amount)}
                  </p>
                  <p className="mt-1 text-sm text-gray-500">{item.destination_label}</p>
                </div>
                <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
                  {item.status.replace('_', ' ')} · {item.progress_percent}%
                </span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-100">
                <div className="h-full bg-amber-500" style={{ width: `${item.progress_percent}%` }} />
              </div>
              {item.customer_support_response && (
                <p className="mt-2 text-sm text-gray-600">{item.customer_support_response}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Transfers({ items }: { items: DemoTransfer[] }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
      <div className="border-b border-gray-100 p-5">
        <h2 className="font-display text-xl font-bold text-brand-950">Transfer history</h2>
      </div>
      {items.length === 0 ? (
        <p className="p-6 text-sm text-gray-500">No transfers yet.</p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {items.map(item => {
            const statusLabel = TRANSFER_STATUS_LABELS[item.status as TransferStatus] ?? item.status
            const statusColor: Record<string, string> = {
              completed:  'bg-emerald-100 text-emerald-800',
              pending:    'bg-amber-100 text-amber-800',
              processing: 'bg-blue-100 text-blue-800',
              failed:     'bg-red-100 text-red-800',
              cancelled:  'bg-gray-100 text-gray-600',
            }
            const badge = statusColor[item.status] ?? statusColor.pending
            return (
              <li key={item.reference} className="p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-gray-900">
                        {item.direction === 'sent' ? 'Sent' : 'Received'}
                      </span>
                      <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-bold ${badge}`}>
                        {statusLabel}
                      </span>
                    </div>
                    <p className="mt-0.5 text-sm text-gray-600 truncate">{item.description}</p>
                    <p className="mt-0.5 font-mono text-xs text-gray-400">
                      {item.reference}
                      {item.counterparty_account_identifier
                        ? ` · ${item.counterparty_account_identifier}`
                        : ''}
                    </p>
                    {/* Balance snapshot — sender view only */}
                    {item.direction === 'sent' &&
                      item.sender_opening_balance != null &&
                      item.sender_closing_balance != null && (
                        <p className="mt-0.5 text-xs text-gray-400">
                          Balance: {money(item.sender_opening_balance)} → {money(item.sender_closing_balance)}
                          {Number(item.total_fees_charged) > 0 && (
                            <> · Fees: {money(item.total_fees_charged)}</>
                          )}
                        </p>
                      )}
                  </div>
                  <span className={`font-semibold shrink-0 ${
                    item.direction === 'sent' ? 'text-amber-700' : 'text-emerald-700'
                  }`}>
                    {item.direction === 'sent' ? '−' : '+'}
                    {money(item.amount)}
                  </span>
                </div>
                {/* Applied fees breakdown */}
                {item.applied_fees && item.applied_fees.length > 0 && (
                  <dl className="mt-2 space-y-0.5 rounded-lg bg-orange-50 border border-orange-100 px-3 py-2">
                    {item.applied_fees.map(f => (
                      <div key={f.fee_type} className="flex justify-between text-xs text-orange-800">
                        <dt>{f.fee_type} — {f.description}</dt>
                        <dd className="font-semibold">{money(f.amount)}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

// ── Multi-account cards ───────────────────────────────────────────────────────

/** Prompts a single-account customer to request a second account type. */
function OpenAdditionalAccountPrompt({
  accounts,
  onRequested,
}: {
  accounts: AccountSummary[]
  onRequested: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const hasChecking = accounts.some(a => a.account_type === 'checking')
  const hasSavings = accounts.some(a => a.account_type === 'savings')
  if (hasChecking && hasSavings) return null

  const missing: 'checking' | 'savings' = hasChecking ? 'savings' : 'checking'
  const label = missing === 'savings' ? 'Savings' : 'Checking'

  const request = async () => {
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await demoBankingService.requestOpenAccount(missing)
      setSuccess(
        `Your request to open a ${label} account has been submitted for administrator review.`,
      )
      onRequested()
    } catch (err: unknown) {
      setError(requestError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="rounded-2xl border border-brand-200 bg-brand-50 p-5">
      <div className="flex items-start gap-3">
        <PlusCircleIcon className="h-6 w-6 mt-0.5 shrink-0 text-brand-700" />
        <div className="flex-1">
          <h3 className="font-bold text-brand-950">Open a {label} account</h3>
          <p className="mt-1 text-sm text-gray-600">
            Request a {label.toLowerCase()} account to separate your funds. An administrator will
            review and provision it.
          </p>
          {success ? (
            <p className="mt-3 text-sm font-semibold text-emerald-700">
              <CheckCircleIcon className="inline h-4 w-4 mr-1" />
              {success}
            </p>
          ) : (
            <button
              onClick={request}
              disabled={busy}
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-brand-950 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
            >
              <PlusCircleIcon className="h-4 w-4" />
              {busy ? 'Submitting…' : `Request ${label} account`}
            </button>
          )}
          {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
        </div>
      </div>
    </section>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────

const WELCOME_KEY = 'dbda_welcome_dismissed'

export default function DashboardPage() {
  const { user, refreshUser } = useAuth()
  const [overview, setOverview] = useState<DemoOverview | null>(null)
  const [onboardingProfile, setOnboardingProfile] = useState<OnboardingProfile | null>(null)
  const [onboardingLoading, setOnboardingLoading] = useState(true)
  const [pageError, setPageError] = useState(false)
  const [showWelcome, setShowWelcome] = useState(false)

  useEffect(() => {
    const dismissed = sessionStorage.getItem(WELCOME_KEY)
    if (!dismissed) setShowWelcome(true)
  }, [])

  const dismissWelcome = () => {
    sessionStorage.setItem(WELCOME_KEY, '1')
    setShowWelcome(false)
  }

  const load = useCallback(() => {
    setPageError(false)
    demoBankingService.overview().then(setOverview).catch(() => setPageError(true))
    setOnboardingLoading(true)
    onboardingService
      .getProfile()
      .then(setOnboardingProfile)
      .catch(() => setOnboardingProfile(null))
      .finally(() => setOnboardingLoading(false))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const firstName = user?.first_name ?? 'there'
  const fullName = user ? `${user.first_name} ${user.last_name}` : ''
  const emailVerified = user?.email_verified ?? false

  // Show welcome banner only when no profile has been submitted yet
  const hasSubmittedProfile = onboardingProfile !== null
  const profileApproved = onboardingProfile?.onboarding_status === 'approved_for_demonstration'

  const accounts: AccountSummary[] = overview?.accounts ?? []

  if (pageError) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-900">
        <ExclamationTriangleIcon className="h-6 w-6" />
        <p className="mt-2 font-semibold">Your account activity could not be loaded.</p>
        <button onClick={load} className="mt-3 text-sm font-semibold underline">
          Try again
        </button>
      </div>
    )
  }

  if (!overview) {
    return (
      <div className="flex min-h-48 items-center justify-center text-gray-500">
        <ArrowPathIcon className="mr-2 h-5 w-5 animate-spin" />
        Loading your account…
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">

      {showWelcome && !hasSubmittedProfile && <WelcomeBanner name={firstName} onDismiss={dismissWelcome} />}

      {/* Application status when already submitted — replaces WelcomeBanner */}
      {!onboardingLoading && hasSubmittedProfile && !profileApproved && (
        <OnboardingStatusBanner profile={onboardingProfile} loading={onboardingLoading} />
      )}

      {!emailVerified && <EmailVerificationBanner onResent={() => refreshUser()} />}

      {!onboardingLoading && !hasSubmittedProfile && (
        <OnboardingStatusBanner profile={onboardingProfile} loading={onboardingLoading} />
      )}

      {/* Summary cards — primary/flat fields (backward compat for single-account) */}
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card icon={BanknotesIcon} label="Available balance" value={money(overview.available_balance)} dark />
        <Card icon={LockClosedIcon} label="Reserved balance" value={money(overview.reserved_balance)} />
        <Card icon={ChartBarSquareIcon} label="Total credits" value={money(overview.total_simulated_credits)} />
        <Card icon={IdentificationIcon} label="Account number" value={formatAccountNumber(overview.accounts[0]?.account_number || overview.account_identifier)} mono />
      </section>

      {/* Professional checking & savings account cards with details and comparison */}
      <AccountsSection accounts={accounts} holderName={fullName} />

      {/* Prompt to open an additional account (shown when customer has only 1) */}
      <OpenAdditionalAccountPrompt accounts={accounts} onRequested={load} />

      {/* Transaction forms — all three receive the accounts list */}
      <div className="grid gap-6 lg:grid-cols-2">
        <TransferForm accounts={accounts} onComplete={load} />
        <WithdrawalForm accounts={accounts} onComplete={load} />
      </div>

      {/* Deposit request form — full width */}
      <DepositRequestForm accounts={accounts} onComplete={load} />

      {/* Activity and history */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
          <div className="border-b border-gray-100 p-5">
            <h2 className="font-display text-xl font-bold text-brand-950">Recent activity</h2>
            <p className="mt-0.5 text-xs text-gray-400">
              Balance shown derives from actual ledger entries.
            </p>
          </div>
          {overview.recent_ledger_entries.length === 0 ? (
            <p className="p-6 text-sm text-gray-500">No account activity yet.</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {overview.recent_ledger_entries.map(item => {
                const delta = Number(item.available_delta)
                const isFee = item.entry_type === 'fee_debit'
                const isDebit = delta < 0
                const label = LEDGER_ENTRY_LABELS[item.entry_type as LedgerEntryType] ?? item.entry_type
                return (
                  <li key={item.reference} className="flex items-start justify-between gap-4 p-5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-xs font-bold rounded-full px-2 py-0.5 ${
                          isFee
                            ? 'bg-orange-100 text-orange-800'
                            : isDebit
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}>
                          {label}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-medium text-gray-900 truncate">{item.description}</p>
                      <p className="mt-0.5 font-mono text-xs text-gray-400">{item.reference}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className={`font-semibold ${
                        isFee
                          ? 'text-orange-700'
                          : isDebit
                          ? 'text-amber-700'
                          : 'text-emerald-700'
                      }`}>
                        {delta >= 0 ? '+' : ''}{money(item.available_delta)}
                      </span>
                      <p className="text-xs text-gray-400">{new Date(item.created_at).toLocaleDateString()}</p>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <Withdrawals items={overview.recent_withdrawals} />
      </div>

      <Transfers items={overview.recent_transfers} />
    </div>
  )
}
