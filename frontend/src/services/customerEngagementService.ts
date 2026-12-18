import api from '@/lib/axios'

export type Notification = {
  id: string
  notification_type: 'info' | 'security' | 'support' | 'alert'
  title: string
  body: string
  link: string | null
  read_at: string | null
  created_at: string
}

export type TicketMessage = {
  id: string
  body: string
  is_internal: boolean
  sender_role: 'customer' | 'support' | 'internal'
  created_at: string
}

export type SupportTicket = {
  id: string
  reference: string
  category: string
  subject: string
  status: 'open' | 'awaiting_customer' | 'awaiting_support' | 'resolved' | 'closed'
  priority: 'low' | 'normal' | 'high'
  created_at: string
  updated_at: string
  messages: TicketMessage[]
}

export type AdminSupportTicket = SupportTicket & {
  customer_id: string
  customer_name: string
  customer_email: string
}

export const customerEngagementService = {
  notifications: async (unreadOnly = false) => (await api.get<Notification[]>('/notifications', { params: { unread_only: unreadOnly || undefined } })).data,
  markNotificationRead: async (id: string) => (await api.patch<Notification>(`/notifications/${id}/read`)).data,
  markAllNotificationsRead: async () => (await api.post('/notifications/read-all')).data,
  tickets: async () => (await api.get<SupportTicket[]>('/support/tickets')).data,
  createTicket: async (payload: { category: string; subject: string; message: string; priority: SupportTicket['priority'] }) => (await api.post<SupportTicket>('/support/tickets', payload)).data,
  replyToTicket: async (id: string, body: string) => (await api.post<SupportTicket>(`/support/tickets/${id}/messages`, { body })).data,
  adminTickets: async (query = '', status = '') => (await api.get<AdminSupportTicket[]>('/admin/support/tickets', { params: { query: query || undefined, status: status || undefined } })).data,
  adminTicketMessage: async (id: string, body: string, isInternal: boolean) => (await api.post<AdminSupportTicket>(`/admin/support/tickets/${id}/messages`, { body, is_internal: isInternal })).data,
  updateAdminTicket: async (id: string, payload: { status?: SupportTicket['status']; priority?: SupportTicket['priority'] }) => (await api.patch<AdminSupportTicket>(`/admin/support/tickets/${id}`, payload)).data,
}
