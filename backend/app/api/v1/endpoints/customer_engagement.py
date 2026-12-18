"""Authenticated notifications and customer-support ticket APIs."""
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_active_user, require_admin
from app.database.base import get_db
from app.models.customer_engagement import SupportTicketStatus
from app.models.user import User
from app.schemas.customer_engagement import (
    AdminSupportTicketResponse, NotificationResponse, SupportTicketAdminMessageCreate,
    SupportTicketAdminUpdate, SupportTicketCreate, SupportTicketMessageCreate,
    SupportTicketResponse,
)
from app.schemas.user import MessageResponse
from app.services.customer_engagement_service import CustomerEngagementService

notifications_router = APIRouter(prefix="/notifications", tags=["Notifications"])
support_router = APIRouter(prefix="/support", tags=["Customer Support"])
admin_support_router = APIRouter(prefix="/admin/support", tags=["Admin Support"])


@notifications_router.get("", response_model=list[NotificationResponse])
def list_notifications(
    unread_only: bool = False,
    limit: Annotated[int, Query(ge=1, le=200)] = 100,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    return CustomerEngagementService(db).list_notifications(current_user, unread_only, limit)


@notifications_router.patch("/{notification_id}/read", response_model=NotificationResponse)
def mark_notification_read(notification_id: str, current_user: User = Depends(get_current_active_user), db: Session = Depends(get_db)):
    return CustomerEngagementService(db).mark_notification_read(current_user, notification_id)


@notifications_router.post("/read-all", response_model=MessageResponse)
def mark_all_notifications_read(current_user: User = Depends(get_current_active_user), db: Session = Depends(get_db)):
    updated = CustomerEngagementService(db).mark_all_notifications_read(current_user)
    return MessageResponse(message=f"Marked {updated} notification(s) as read.")


@support_router.get("/tickets", response_model=list[SupportTicketResponse])
def list_my_tickets(current_user: User = Depends(get_current_active_user), db: Session = Depends(get_db)):
    return CustomerEngagementService(db).list_customer_tickets(current_user)


@support_router.post("/tickets", response_model=SupportTicketResponse, status_code=status.HTTP_201_CREATED)
def create_ticket(data: SupportTicketCreate, current_user: User = Depends(get_current_active_user), db: Session = Depends(get_db)):
    return CustomerEngagementService(db).create_ticket(current_user, data)


@support_router.get("/tickets/{ticket_id}", response_model=SupportTicketResponse)
def get_ticket(ticket_id: str, current_user: User = Depends(get_current_active_user), db: Session = Depends(get_db)):
    return CustomerEngagementService(db).get_customer_ticket(current_user, ticket_id)


@support_router.post("/tickets/{ticket_id}/messages", response_model=SupportTicketResponse)
def add_ticket_message(ticket_id: str, data: SupportTicketMessageCreate, current_user: User = Depends(get_current_active_user), db: Session = Depends(get_db)):
    return CustomerEngagementService(db).add_customer_message(current_user, ticket_id, data)


@admin_support_router.get("/tickets", response_model=list[AdminSupportTicketResponse])
def list_admin_tickets(
    status_filter: SupportTicketStatus | None = Query(default=None, alias="status"),
    query: str | None = Query(default=None, max_length=255),
    limit: Annotated[int, Query(ge=1, le=200)] = 100,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return CustomerEngagementService(db).list_admin_tickets(status_filter, query, limit)


@admin_support_router.get("/tickets/{ticket_id}", response_model=AdminSupportTicketResponse)
def get_admin_ticket(ticket_id: str, _: User = Depends(require_admin), db: Session = Depends(get_db)):
    return CustomerEngagementService(db).get_admin_ticket(ticket_id)


@admin_support_router.post("/tickets/{ticket_id}/messages", response_model=AdminSupportTicketResponse)
def add_admin_ticket_message(ticket_id: str, data: SupportTicketAdminMessageCreate, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    return CustomerEngagementService(db).add_admin_message(admin, ticket_id, data)


@admin_support_router.patch("/tickets/{ticket_id}", response_model=AdminSupportTicketResponse)
def update_admin_ticket(ticket_id: str, data: SupportTicketAdminUpdate, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    return CustomerEngagementService(db).update_admin_ticket(admin, ticket_id, data)
