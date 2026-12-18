import { useEffect, useMemo, useState } from 'react'
import { BellIcon, CheckIcon, InformationCircleIcon, ShieldCheckIcon } from '@heroicons/react/24/outline'
import { useNavigate } from 'react-router-dom'
import { customerEngagementService, type Notification } from '@/services/customerEngagementService'

const icon = (type: Notification['notification_type']) => type === 'security' ? <ShieldCheckIcon className="h-5 w-5 text-red-600" /> : <InformationCircleIcon className="h-5 w-5 text-brand-700" />

export default function NotificationsPage() {
  const [items, setItems] = useState<Notification[]>([])
  const [filter, setFilter] = useState<'all' | 'unread'>('all')
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const load = async () => { try { setItems(await customerEngagementService.notifications()); setError('') } catch { setError('Notifications could not be loaded.') } }
  useEffect(() => { void load() }, [])
  const unread = useMemo(() => items.filter((item) => !item.read_at), [items])
  const visible = filter === 'unread' ? unread : items
  const markRead = async (id: string) => { try { const updated = await customerEngagementService.markNotificationRead(id); setItems((current) => current.map((item) => item.id === id ? updated : item)) } catch { setError('Notification could not be updated.') } }
  const markAll = async () => { try { await customerEngagementService.markAllNotificationsRead(); await load() } catch { setError('Notifications could not be updated.') } }
  return <div className="mx-auto max-w-3xl space-y-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-2xl font-display font-bold text-gray-900">Notifications</h2><p className="mt-1 text-sm text-gray-500">Security, support, and account updates.</p></div>{unread.length > 0 && <button onClick={markAll} className="inline-flex items-center gap-1 rounded-xl border border-gray-300 px-3 py-2 text-sm font-semibold"><CheckIcon className="h-4 w-4"/>Mark all read</button>}</div>{error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}<div className="flex gap-2"><button onClick={() => setFilter('all')} className={`rounded-lg px-3 py-2 text-sm ${filter === 'all' ? 'bg-brand-950 text-white' : 'bg-gray-100'}`}>All</button><button onClick={() => setFilter('unread')} className={`rounded-lg px-3 py-2 text-sm ${filter === 'unread' ? 'bg-brand-950 text-white' : 'bg-gray-100'}`}>Unread ({unread.length})</button></div>{visible.length === 0 ? <div className="rounded-2xl border border-gray-200 bg-white p-12 text-center text-sm text-gray-500"><BellIcon className="mx-auto h-10 w-10 text-gray-300"/> <p className="mt-3">No notifications to display.</p></div> : <ul className="space-y-3">{visible.map((item) => <li key={item.id} className={`rounded-2xl border p-4 ${item.read_at ? 'border-gray-200 bg-white' : 'border-brand-200 bg-brand-50'}`}><div className="flex gap-3">{icon(item.notification_type)}<div className="min-w-0 flex-1"><p className="font-semibold text-gray-900">{item.title}</p><p className="mt-1 text-sm text-gray-600">{item.body}</p><p className="mt-2 text-xs text-gray-400">{new Date(item.created_at).toLocaleString()}</p><div className="mt-3 flex gap-3">{item.link && <button onClick={() => navigate(item.link!)} className="text-sm font-semibold text-brand-700">View details</button>}{!item.read_at && <button onClick={() => markRead(item.id)} className="text-sm text-gray-600">Mark read</button>}</div></div></div></li>)}</ul>}</div>
}
