"""Validated request and response contracts for support and notifications."""
from datetime import datetime

from pydantic import BaseModel, Field, field_validator

from app.models.customer_engagement import NotificationType, SupportTicketPriority, SupportTicketStatus


def _trim(value: str) -> str:
    value = value.strip()
    if not value:
        raise ValueError("Value cannot be blank.")
    return value


class NotificationResponse(BaseModel):
    id: str
    notification_type: NotificationType
    title: str
    body: str
    link: str | None
    read_at: datetime | None
    created_at: datetime

    model_config = {"from_attributes": True}


class SupportTicketCreate(BaseModel):
    category: str = Field(min_length=2, max_length=80)
    subject: str = Field(min_length=3, max_length=200)
    message: str = Field(min_length=3, max_length=5000)
    priority: SupportTicketPriority = SupportTicketPriority.normal

    _clean_category = field_validator("category")(_trim)
    _clean_subject = field_validator("subject")(_trim)
    _clean_message = field_validator("message")(_trim)


class SupportTicketMessageCreate(BaseModel):
    body: str = Field(min_length=3, max_length=5000)

    _clean_body = field_validator("body")(_trim)


class SupportTicketAdminMessageCreate(SupportTicketMessageCreate):
    is_internal: bool = False


class SupportTicketAdminUpdate(BaseModel):
    status: SupportTicketStatus | None = None
    priority: SupportTicketPriority | None = None


class SupportTicketMessageResponse(BaseModel):
    id: str
    body: str
    is_internal: bool = False
    sender_role: str
    created_at: datetime


class SupportTicketResponse(BaseModel):
    id: str
    reference: str
    category: str
    subject: str
    status: SupportTicketStatus
    priority: SupportTicketPriority
    created_at: datetime
    updated_at: datetime
    messages: list[SupportTicketMessageResponse]


class AdminSupportTicketResponse(SupportTicketResponse):
    customer_id: str
    customer_name: str
    customer_email: str
