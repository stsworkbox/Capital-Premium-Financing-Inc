import { useEffect, useState } from 'react'
import { ChatBubbleLeftRightIcon, PlusIcon } from '@heroicons/react/24/outline'
import { customerEngagementService, type SupportTicket } from '@/services/customerEngagementService'

const statusLabel = (value: string) => value.split('_').join(' ')
const date = (value: string) => new Date(value).toLocaleString()

export default function SupportPage() {
  const [tickets, setTickets] = useState<SupportTicket[]>([])
  const [selected, setSelected] = useState<SupportTicket | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState({ category: 'Account access', subject: '', message: '', priority: 'normal' as SupportTicket['priority'] })
  const [reply, setReply] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = async () => {
    try {
      const rows = await customerEngagementService.tickets()
      setTickets(rows)
      setSelected((current) => current ? rows.find((ticket) => ticket.id === current.id) ?? null : rows[0] ?? null)
    } catch { setError('Support tickets could not be loaded.') }
  }
  useEffect(() => { void load() }, [])

  const create = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError('')
    try { const ticket = await customerEngagementService.createTicket(form); setShowCreate(false); setForm({ category: 'Account access', subject: '', message: '', priority: 'normal' }); await load(); setSelected(ticket) }
    catch { setError('The support ticket could not be created. Check the required fields and try again.') }
    finally { setBusy(false) }
  }
  const sendReply = async () => {
    if (!selected || !reply.trim()) return
    setBusy(true); setError('')
    try { const ticket = await customerEngagementService.replyToTicket(selected.id, reply); setReply(''); setSelected(ticket); setTickets((items) => items.map((item) => item.id === ticket.id ? ticket : item)) }
    catch { setError('This ticket cannot accept a reply at this time.') }
    finally { setBusy(false) }
  }

  return <div className="mx-auto max-w-6xl space-y-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-2xl font-display font-bold text-gray-900">Customer Support</h2><p className="mt-1 text-sm text-gray-500">Secure messages for your DBDA Online Banking account. Do not send passwords or sensitive financial information.</p></div><button onClick={() => setShowCreate(true)} className="inline-flex items-center gap-2 rounded-xl bg-brand-950 px-4 py-2.5 text-sm font-semibold text-white"><PlusIcon className="h-4 w-4" />New support ticket</button></div>{error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}{showCreate && <form onSubmit={create} className="grid gap-3 rounded-2xl border border-gray-200 bg-white p-5 md:grid-cols-2"><select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} className="rounded-xl border border-gray-300 p-2.5 text-sm"><option>Account access</option><option>Security</option><option>Account activity</option><option>Technical issue</option><option>Other</option></select><select value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value as SupportTicket['priority'] })} className="rounded-xl border border-gray-300 p-2.5 text-sm"><option value="low">Low priority</option><option value="normal">Normal priority</option><option value="high">High priority</option></select><input required minLength={3} value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} placeholder="Subject" className="rounded-xl border border-gray-300 p-2.5 text-sm md:col-span-2"/><textarea required minLength={3} value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} placeholder="Describe the issue without sharing passwords or private keys." className="min-h-28 rounded-xl border border-gray-300 p-2.5 text-sm md:col-span-2"/><div className="flex gap-2 md:col-span-2"><button disabled={busy} className="rounded-xl bg-brand-950 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Submit ticket</button><button type="button" onClick={() => setShowCreate(false)} className="rounded-xl border border-gray-300 px-4 py-2.5 text-sm">Cancel</button></div></form>}<div className="grid gap-6 lg:grid-cols-[21rem,1fr]"><section className="overflow-hidden rounded-2xl border border-gray-200 bg-white"><div className="border-b border-gray-100 p-4 text-sm font-semibold">Your tickets</div>{tickets.length === 0 ? <p className="p-6 text-sm text-gray-500">No support tickets yet.</p> : <ul className="divide-y divide-gray-100">{tickets.map((ticket) => <li key={ticket.id}><button onClick={() => setSelected(ticket)} className={`w-full p-4 text-left text-sm ${selected?.id === ticket.id ? 'bg-brand-50' : 'hover:bg-gray-50'}`}><p className="font-semibold text-gray-900">{ticket.subject}</p><p className="mt-1 text-xs text-gray-500">{ticket.reference} · {statusLabel(ticket.status)}</p></button></li>)}</ul>}</section><section className="min-h-96 rounded-2xl border border-gray-200 bg-white">{selected ? <><div className="border-b border-gray-100 p-5"><h3 className="font-display text-lg font-bold">{selected.subject}</h3><p className="mt-1 text-xs text-gray-500">{selected.reference} · {statusLabel(selected.status)} · {selected.priority} priority</p></div><div className="space-y-3 p-5">{selected.messages.map((message) => <article key={message.id} className={`max-w-2xl rounded-xl p-4 text-sm ${message.sender_role === 'customer' ? 'ml-auto bg-brand-950 text-white' : 'bg-gray-50 text-gray-800'}`}><p className="text-xs font-semibold opacity-70">{message.sender_role === 'customer' ? 'You' : 'Support'} · {date(message.created_at)}</p><p className="mt-1 whitespace-pre-wrap">{message.body}</p></article>)}</div>{!['resolved', 'closed'].includes(selected.status) && <div className="border-t border-gray-100 p-4"><textarea value={reply} onChange={(event) => setReply(event.target.value)} placeholder="Reply securely — do not send passwords or private keys." className="min-h-20 w-full rounded-xl border border-gray-300 p-3 text-sm"/><button disabled={busy || !reply.trim()} onClick={sendReply} className="mt-2 rounded-xl bg-brand-950 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Send reply</button></div>}</> : <div className="flex min-h-96 flex-col items-center justify-center p-8 text-center text-gray-500"><ChatBubbleLeftRightIcon className="h-12 w-12 text-gray-300"/><p className="mt-3 text-sm">Select a ticket or create a new support request.</p></div>}</section></div></div>
}
