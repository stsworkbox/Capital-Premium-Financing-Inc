"""Transactional support-ticket and notification workflows.

These workflows are local customer-support records. They never initiate or
confirm a financial transaction.
"""
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.models.customer_engagement import (
    AccountNotification, NotificationType, SupportTicket, SupportTicketMessage,
    SupportTicketStatus,
)
from app.models.demo_banking import AdminAuditLog
from app.models.user import User
from app.schemas.customer_engagement import (
    SupportTicketAdminMessageCreate, SupportTicketAdminUpdate, SupportTicketCreate,
    SupportTicketMessageCreate,
)


def _now() -> datetime:
    return datetime.now(timezone.utc)


class CustomerEngagementService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list_notifications(self, user: User, unread_only: bool = False, limit: int = 100) -> list[AccountNotification]:
        stmt = select(AccountNotification).where(AccountNotification.user_id == user.id)
        if unread_only:
            stmt = stmt.where(AccountNotification.read_at.is_(None))
        return self.db.execute(stmt.order_by(AccountNotification.created_at.desc()).limit(limit)).scalars().all()

    def mark_notification_read(self, user: User, notification_id: str) -> AccountNotification:
        notification = self.db.execute(
            select(AccountNotification).where(
                AccountNotification.id == notification_id,
                AccountNotification.user_id == user.id,
            )
        ).scalar_one_or_none()
        if not notification:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found.")
        if notification.read_at is None:
            notification.read_at = _now()
            self.db.commit()
            self.db.refresh(notification)
        return notification

    def mark_all_notifications_read(self, user: User) -> int:
        result = self.db.execute(
            update(AccountNotification)
            .where(AccountNotification.user_id == user.id, AccountNotification.read_at.is_(None))
            .values(read_at=_now())
        )
        self.db.commit()
        return int(result.rowcount or 0)

    def list_customer_tickets(self, user: User) -> list[dict]:
        tickets = self.db.execute(
            select(SupportTicket).where(SupportTicket.user_id == user.id).order_by(SupportTicket.updated_at.desc())
        ).scalars().all()
        return [self._ticket_response(ticket, include_internal=False) for ticket in tickets]

    def get_customer_ticket(self, user: User, ticket_id: str) -> dict:
        return self._ticket_response(self._customer_ticket(user, ticket_id), include_internal=False)

    def create_ticket(self, user: User, data: SupportTicketCreate) -> dict:
        ticket = SupportTicket(
            user_id=user.id,
            category=data.category,
            subject=data.subject,
            priority=data.priority,
            status=SupportTicketStatus.awaiting_support,
        )
        self.db.add(ticket)
        self.db.flush()
        self.db.add(SupportTicketMessage(ticket_id=ticket.id, sender_user_id=user.id, body=data.message, is_internal=False))
        self._notify(user.id, NotificationType.support, "Support ticket received", f"Your support ticket {ticket.reference} was received and is awaiting support review.", "/portal/support")
        self.db.commit()
        self.db.refresh(ticket)
        return self._ticket_response(ticket, include_internal=False)

    def add_customer_message(self, user: User, ticket_id: str, data: SupportTicketMessageCreate) -> dict:
        ticket = self._customer_ticket(user, ticket_id)
        if ticket.status in {SupportTicketStatus.resolved, SupportTicketStatus.closed}:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This support ticket is closed to customer replies.")
        self.db.add(SupportTicketMessage(ticket_id=ticket.id, sender_user_id=user.id, body=data.body, is_internal=False))
        ticket.status = SupportTicketStatus.awaiting_support
        ticket.updated_at = _now()
        self.db.commit()
        self.db.refresh(ticket)
        return self._ticket_response(ticket, include_internal=False)

    def list_admin_tickets(self, status_filter: SupportTicketStatus | None, query: str | None, limit: int) -> list[dict]:
        stmt = select(SupportTicket, User).join(User, User.id == SupportTicket.user_id).order_by(SupportTicket.updated_at.desc()).limit(limit)
        if status_filter:
            stmt = stmt.where(SupportTicket.status == status_filter)
        if query and query.strip():
            term = f"%{query.strip().lower()}%"
            stmt = stmt.where(
                func.lower(SupportTicket.reference).like(term)
                | func.lower(SupportTicket.subject).like(term)
                | func.lower(User.email).like(term)
            )
        return [self._admin_ticket_response(ticket, customer) for ticket, customer in self.db.execute(stmt).all()]

    def get_admin_ticket(self, ticket_id: str) -> dict:
        ticket, customer = self._admin_ticket(ticket_id)
        return self._admin_ticket_response(ticket, customer)

    def add_admin_message(self, admin: User, ticket_id: str, data: SupportTicketAdminMessageCreate) -> dict:
        ticket, customer = self._admin_ticket(ticket_id)
        self.db.add(SupportTicketMessage(ticket_id=ticket.id, sender_user_id=admin.id, body=data.body, is_internal=data.is_internal))
        if not data.is_internal:
            ticket.status = SupportTicketStatus.awaiting_customer
            self._notify(customer.id, NotificationType.support, "New support response", f"Support replied to ticket {ticket.reference}.", "/portal/support")
        ticket.updated_at = _now()
        self._audit(admin, "support_ticket_message_created", ticket.id, {"internal": data.is_internal})
        self.db.commit()
        self.db.refresh(ticket)
        return self._admin_ticket_response(ticket, customer)

    def update_admin_ticket(self, admin: User, ticket_id: str, data: SupportTicketAdminUpdate) -> dict:
        ticket, customer = self._admin_ticket(ticket_id)
        changes: dict[str, str] = {}
        if data.status is not None and data.status != ticket.status:
            ticket.status = data.status
            changes["status"] = data.status.value
        if data.priority is not None and data.priority != ticket.priority:
            ticket.priority = data.priority
            changes["priority"] = data.priority.value
        if changes:
            ticket.updated_at = _now()
            self._notify(customer.id, NotificationType.support, "Support ticket updated", f"Ticket {ticket.reference} was updated by support.", "/portal/support")
            self._audit(admin, "support_ticket_updated", ticket.id, changes)
            self.db.commit()
            self.db.refresh(ticket)
        return self._admin_ticket_response(ticket, customer)

    def _customer_ticket(self, user: User, ticket_id: str) -> SupportTicket:
        ticket = self.db.execute(
            select(SupportTicket).where(SupportTicket.id == ticket_id, SupportTicket.user_id == user.id)
        ).scalar_one_or_none()
        if not ticket:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Support ticket not found.")
        return ticket

    def _admin_ticket(self, ticket_id: str) -> tuple[SupportTicket, User]:
        row = self.db.execute(
            select(SupportTicket, User).join(User, User.id == SupportTicket.user_id).where(SupportTicket.id == ticket_id)
        ).one_or_none()
        if not row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Support ticket not found.")
        return row

    def _ticket_response(self, ticket: SupportTicket, *, include_internal: bool) -> dict:
        stmt = select(SupportTicketMessage).where(SupportTicketMessage.ticket_id == ticket.id)
        if not include_internal:
            stmt = stmt.where(SupportTicketMessage.is_internal.is_(False))
        messages = self.db.execute(stmt.order_by(SupportTicketMessage.created_at.asc())).scalars().all()
        return {
            "id": ticket.id,
            "reference": ticket.reference,
            "category": ticket.category,
            "subject": ticket.subject,
            "status": ticket.status,
            "priority": ticket.priority,
            "created_at": ticket.created_at,
            "updated_at": ticket.updated_at,
            "messages": [self._message_response(ticket, message) for message in messages],
        }

    def _admin_ticket_response(self, ticket: SupportTicket, customer: User) -> dict:
        return {
            **self._ticket_response(ticket, include_internal=True),
            "customer_id": customer.id,
            "customer_name": f"{customer.first_name} {customer.last_name}",
            "customer_email": customer.email,
        }

    @staticmethod
    def _message_response(ticket: SupportTicket, message: SupportTicketMessage) -> dict:
        return {
            "id": message.id,
            "body": message.body,
            "is_internal": message.is_internal,
            "sender_role": "internal" if message.is_internal else "customer" if message.sender_user_id == ticket.user_id else "support",
            "created_at": message.created_at,
        }

    def _notify(self, user_id: str, notification_type: NotificationType, title: str, body: str, link: str | None) -> None:
        self.db.add(AccountNotification(user_id=user_id, notification_type=notification_type, title=title, body=body, link=link))

    def _audit(self, admin: User, action: str, ticket_id: str, context: dict) -> None:
        self.db.add(AdminAuditLog(administrator_id=admin.id, action=action, target_type="support_ticket", target_id=ticket_id, context=context))
