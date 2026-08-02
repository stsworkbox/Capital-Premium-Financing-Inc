import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ChatBubbleLeftRightIcon,
  PaperAirplaneIcon,
  ArrowLeftIcon,
} from '@heroicons/react/24/outline'
import { cn } from '@/lib/utils'

// ─── Local types (messages API not yet exposed from backend) ──────────────────
type Direction = 'inbound' | 'outbound'

interface Message {
  id: string
  subject: string
  body: string
  direction: Direction
  read: boolean
  created_at: string
  sender_name: string
}

const INITIAL_MESSAGES: Message[] = [
  {
    id: 'm1',
    subject: 'Welcome to Capital Premium Financing',
    body: 'Welcome! Your account has been created. Your dedicated advisor will reach out shortly to discuss your financing goals. Please complete your profile to get started.',
    direction: 'inbound',
    read: true,
    created_at: new Date(Date.now() - 2 * 86_400_000).toISOString(),
    sender_name: 'Capital Premium Team',
  },
  {
    id: 'm2',
    subject: 'Complete your loan application',
    body: 'Hi there! We noticed you started a loan application. Our team is ready to assist you through the process. Please upload your required documents when you are ready.',
    direction: 'inbound',
    read: false,
    created_at: new Date(Date.now() - 3_600_000).toISOString(),
    sender_name: 'James Fontaine — Underwriting',
  },
]

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const days = Math.floor(diff / 86_400_000)
  if (days > 30) return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  if (days >= 1) return `${days}d ago`
  const hours = Math.floor(diff / 3_600_000)
  if (hours >= 1) return `${hours}h ago`
  return 'Just now'
}

function MessageListItem({
  msg, selected, onClick,
}: {
  msg: Message; selected: boolean; onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'w-full text-left p-4 rounded-xl border transition-all duration-200 hover:border-brand-200',
        selected ? 'border-brand-300 bg-brand-50' : 'border-gray-100 bg-white hover:bg-gray-50',
        !msg.read && 'border-l-4 border-l-brand-700',
      )}
    >
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-brand-600 to-brand-800 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
          {msg.direction === 'inbound' ? msg.sender_name.charAt(0) : 'Y'}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-0.5">
            <p className={cn('text-sm truncate', !msg.read ? 'font-bold text-gray-900' : 'font-medium text-gray-700')}>
              {msg.sender_name}
            </p>
            <span className="text-[10px] text-gray-400 flex-shrink-0">{timeAgo(msg.created_at)}</span>
          </div>
          <p className={cn('text-xs truncate', !msg.read ? 'text-gray-800 font-semibold' : 'text-gray-500')}>
            {msg.subject}
          </p>
          <p className="text-[10px] text-gray-400 mt-0.5 line-clamp-1">{msg.body}</p>
        </div>
        {!msg.read && <span className="w-2 h-2 rounded-full bg-brand-700 flex-shrink-0 mt-1.5" aria-label="Unread" />}
      </div>
    </button>
  )
}

export default function MessagesPage() {
  const [messages, setMessages] = useState<Message[]>(INITIAL_MESSAGES)
  const [selected, setSelected] = useState<Message | null>(INITIAL_MESSAGES[1])
  const [reply, setReply] = useState('')
  const [mobileView, setMobileView] = useState<'list' | 'detail'>('list')

  const unread = messages.filter((m) => !m.read).length

  const handleSelect = (msg: Message) => {
    // Mark as read when opened
    setMessages((prev) => prev.map((m) => m.id === msg.id ? { ...m, read: true } : m))
    setSelected({ ...msg, read: true })
    setMobileView('detail')
  }

  const handleSend = () => {
    if (!reply.trim() || !selected) return
    const outMsg: Message = {
      id: `m-${Date.now()}`,
      subject: `Re: ${selected.subject}`,
      body: reply.trim(),
      direction: 'outbound',
      read: true,
      created_at: new Date().toISOString(),
      sender_name: 'You',
    }
    setMessages((prev) => [...prev, outMsg])
    setReply('')
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="max-w-screen-xl"
    >
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-display font-bold text-gray-900">Messages</h2>
          <p className="text-gray-500 text-sm mt-1">
            {unread > 0 ? `${unread} unread message${unread > 1 ? 's' : ''}` : 'All messages read'}
          </p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-premium overflow-hidden">
        <div className="flex h-[calc(100vh-280px)] min-h-[500px]">

          {/* Message list */}
          <div className={cn(
            'w-full md:w-80 lg:w-96 flex-shrink-0 border-r border-gray-100 flex flex-col',
            mobileView === 'detail' && 'hidden md:flex',
          )}>
            <div className="p-4 border-b border-gray-100">
              <p className="text-sm font-bold text-gray-900">Inbox</p>
              <p className="text-xs text-gray-400">{messages.length} messages</p>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {messages.map((msg) => (
                <MessageListItem
                  key={msg.id}
                  msg={msg}
                  selected={selected?.id === msg.id}
                  onClick={() => handleSelect(msg)}
                />
              ))}
            </div>
          </div>

          {/* Message detail */}
          <div className={cn(
            'flex-1 flex flex-col min-w-0',
            mobileView === 'list' && 'hidden md:flex',
          )}>
            {selected ? (
              <>
                <div className="p-5 border-b border-gray-100 flex items-start gap-3">
                  <button
                    className="md:hidden p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 flex-shrink-0"
                    onClick={() => setMobileView('list')}
                    aria-label="Back to messages"
                  >
                    <ArrowLeftIcon className="h-4 w-4" />
                  </button>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-gray-900 text-base leading-tight">{selected.subject}</h3>
                    <p className="text-sm text-gray-500 mt-0.5">
                      {selected.direction === 'inbound' ? `From: ${selected.sender_name}` : 'Sent by you'}
                      <span className="mx-2">·</span>
                      {new Date(selected.created_at).toLocaleDateString('en-US', {
                        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
                      })}
                    </p>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-6">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={selected.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <div className={cn(
                        'max-w-2xl rounded-2xl p-5',
                        selected.direction === 'inbound'
                          ? 'bg-gray-50 border border-gray-200 mr-auto'
                          : 'bg-brand-700 text-white ml-auto',
                      )}>
                        <div className="flex items-center gap-2.5 mb-3">
                          <div className={cn(
                            'w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0',
                            selected.direction === 'inbound' ? 'bg-brand-100 text-brand-700' : 'bg-white/20 text-white',
                          )}>
                            {selected.direction === 'inbound' ? selected.sender_name.charAt(0) : 'Y'}
                          </div>
                          <div>
                            <p className={cn('text-xs font-semibold', selected.direction === 'outbound' && 'text-white/90')}>
                              {selected.direction === 'inbound' ? selected.sender_name : 'You'}
                            </p>
                            <p className={cn('text-[10px]', selected.direction === 'inbound' ? 'text-gray-400' : 'text-white/60')}>
                              {timeAgo(selected.created_at)}
                            </p>
                          </div>
                        </div>
                        <p className={cn('text-sm leading-relaxed whitespace-pre-wrap', selected.direction === 'outbound' && 'text-white')}>
                          {selected.body}
                        </p>
                      </div>
                    </motion.div>
                  </AnimatePresence>
                </div>

                <div className="p-4 border-t border-gray-100">
                  <div className="flex gap-3 items-end">
                    <textarea
                      value={reply}
                      onChange={(e) => setReply(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter' && e.ctrlKey) handleSend() }}
                      placeholder="Type your reply… (Ctrl+Enter to send)"
                      rows={2}
                      className="flex-1 resize-none px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent"
                    />
                    <button
                      onClick={handleSend}
                      disabled={!reply.trim()}
                      className="p-3 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-40 disabled:cursor-not-allowed text-white transition-colors flex-shrink-0"
                      aria-label="Send reply"
                    >
                      <PaperAirplaneIcon className="h-5 w-5" />
                    </button>
                  </div>
                  <p className="text-xs text-gray-400 mt-1.5">Press Ctrl+Enter to send quickly</p>
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-10">
                <ChatBubbleLeftRightIcon className="h-14 w-14 text-gray-200 mb-4" />
                <p className="font-semibold text-gray-400">Select a message to read it</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  )
}
