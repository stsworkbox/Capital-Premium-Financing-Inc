"""
Email utility — uses Python's built-in smtplib (no extra library required).
In development (MAIL_SERVER not configured) emails are logged instead of sent.
"""
import smtplib
import logging
from datetime import datetime
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from app.core.config import settings

logger = logging.getLogger(__name__)

# Placeholder strings that indicate the .env.production file has not been
# filled in with real SMTP credentials.  Any field matching these strings
# is treated the same as an empty/unconfigured field.
_PLACEHOLDER_PREFIXES = (
    "REPLACE_",
    "replace_",
    "your-",
    "YOUR_",
    "example.",
    "smtp.yourprovider",
)


def _is_placeholder(value: str) -> bool:
    """Return True when a config value is still a template placeholder."""
    if not value:
        return True
    return any(value.startswith(p) for p in _PLACEHOLDER_PREFIXES)


def _smtp_configured() -> bool:
    """Return True only when all four SMTP fields look like real values."""
    return (
        not _is_placeholder(settings.MAIL_SERVER)
        and not _is_placeholder(settings.MAIL_USERNAME)
        and not _is_placeholder(settings.MAIL_FROM)
        and bool(settings.MAIL_PASSWORD)
        and not _is_placeholder(settings.MAIL_PASSWORD)
    )


def _send(to_email: str, subject: str, html_body: str, text_body: str) -> None:
    """Low-level send. Falls back to console logging when SMTP is not configured."""
    if not _smtp_configured():
        if settings.ENVIRONMENT.lower() in {"production", "prod"}:
            logger.error(
                "EMAIL NOT SENT to %s — SMTP is not configured. "
                "Set MAIL_SERVER, MAIL_USERNAME, MAIL_FROM and MAIL_PASSWORD "
                "in backend/.env.production with real values (not placeholder strings).",
                to_email,
            )
            raise RuntimeError(
                "SMTP credentials are not configured. "
                "Update MAIL_SERVER, MAIL_USERNAME, MAIL_FROM and MAIL_PASSWORD "
                "in backend/.env.production."
            )
        logger.info(
            "Development: SMTP not configured — email to %s suppressed. "
            "Subject: %s",
            to_email, subject,
        )
        return

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = f"DBDA Enterprises LLC <{settings.MAIL_FROM}>"
    msg["To"] = to_email
    msg["X-Mailer"] = "DBDA Banking Platform"
    msg.attach(MIMEText(text_body, "plain", "utf-8"))
    msg.attach(MIMEText(html_body, "html", "utf-8"))

    try:
        if settings.MAIL_SSL:
            server = smtplib.SMTP_SSL(settings.MAIL_SERVER, settings.MAIL_PORT, timeout=30)
        else:
            server = smtplib.SMTP(settings.MAIL_SERVER, settings.MAIL_PORT, timeout=30)
            if settings.MAIL_TLS:
                server.ehlo()
                server.starttls()
                server.ehlo()
        server.login(settings.MAIL_USERNAME, settings.MAIL_PASSWORD)
        server.sendmail(settings.MAIL_FROM, [to_email], msg.as_string())
        server.quit()
        logger.info("Email sent — to: %s  subject: %s", to_email, subject)
    except smtplib.SMTPAuthenticationError:
        logger.error(
            "SMTP authentication failed for %s — check MAIL_USERNAME and MAIL_PASSWORD.",
            settings.MAIL_SERVER,
        )
        raise
    except smtplib.SMTPConnectError as exc:
        logger.error(
            "SMTP connection failed to %s:%s — %s",
            settings.MAIL_SERVER, settings.MAIL_PORT, exc,
        )
        raise
    except smtplib.SMTPRecipientsRefused as exc:
        logger.error("SMTP recipient refused for %s — %s", to_email, exc)
        raise
    except Exception as exc:
        logger.error(
            "Email to %s failed — server: %s  error: %s",
            to_email, settings.MAIL_SERVER, exc,
        )
        raise


# ─── HTML helpers ─────────────────────────────────────────────────────────────

_HEADER = (
    '<!DOCTYPE html><html lang="en"><head>'
    '<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    "</head>"
    '<body style="margin:0;padding:0;background:#f1f5f9;font-family:Inter,system-ui,sans-serif;">'
    '<table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:40px 20px;">'
    "<tr><td align=\"center\">"
    '<table width="580" cellpadding="0" cellspacing="0"'
    ' style="background:#ffffff;border-radius:16px;overflow:hidden;'
    'box-shadow:0 4px 32px rgba(30,58,138,0.12);">'
    "<tr>"
    '<td style="background:linear-gradient(135deg,#060e24 0%,#1e3a8a 50%,#1d4ed8 100%);'
    'padding:36px 40px;text-align:center;">'
    '<p style="margin:0;font-size:22px;font-weight:700;color:#ffffff;">DBDA Enterprises LLC</p>'
    '<p style="margin:4px 0 0;font-size:12px;color:#fbbf24;letter-spacing:1px;text-transform:uppercase;">'
    "Financing Inc.</p>"
    "</td></tr>"
)

def _footer() -> str:
    year = datetime.now().year
    return (
        "<tr>"
        '<td style="background:#f8fafc;padding:24px 40px;border-top:1px solid #e2e8f0;text-align:center;">'
        '<p style="margin:0;color:#94a3b8;font-size:12px;">'
        + "© " + str(year) + " DBDA Enterprises LLC &middot; Balances and transactions are simulated and have no monetary value."
        + "</p></td></tr></table></td></tr></table></body></html>"
    )


# ─── Password reset email ─────────────────────────────────────────────────────

def send_password_reset_email(to_email: str, first_name: str, reset_token: str) -> None:
    reset_url = settings.FRONTEND_URL + "/auth/reset-password?token=" + reset_token
    subject = "Reset Your DBDA Enterprises LLC Password"

    text_body = (
        "Hi " + first_name + ",\n\n"
        "We received a request to reset the password for your DBDA Enterprises LLC account.\n\n"
        "Click the link below to set a new password. This link expires in 30 minutes.\n\n"
        + reset_url + "\n\n"
        "If you did not request a password reset, you can safely ignore this email.\n\n"
        "— The DBDA Enterprises LLC Team\n"
    )

    body = (
        '<tr><td style="padding:40px;">'
        '<h1 style="margin:0 0 8px;font-size:24px;color:#0f172a;">Reset Your Password</h1>'
        '<p style="margin:0 0 24px;color:#64748b;font-size:15px;line-height:1.6;">'
        "Hi " + first_name + ",<br><br>"
        "We received a request to reset the password on your account. "
        "Click the button below to create a new password. "
        "This link expires in <strong>30 minutes</strong>."
        "</p>"
        '<div style="text-align:center;margin:32px 0;">'
        '<a href="' + reset_url + '"'
        ' style="display:inline-block;padding:14px 36px;'
        "background:linear-gradient(135deg,#f59e0b,#fbbf24);"
        "color:#0f172a;font-weight:700;font-size:15px;border-radius:12px;"
        'text-decoration:none;box-shadow:0 4px 16px rgba(245,158,11,0.3);">'
        "Reset My Password"
        "</a></div>"
        '<p style="margin:24px 0 0;color:#94a3b8;font-size:13px;line-height:1.6;">'
        "If you did not request this, you can safely ignore this email. "
        "Your password will not change.<br><br>"
        "Or copy this URL into your browser:<br>"
        '<a href="' + reset_url + '" style="color:#1d4ed8;word-break:break-all;">'
        + reset_url + "</a></p>"
        "</td></tr>"
    )

    html_body = _HEADER + body + _footer()
    _send(to_email, subject, html_body, text_body)


# ─── Welcome email ────────────────────────────────────────────────────────────

def send_welcome_email(to_email: str, first_name: str, verification_url: str | None = None) -> None:
    login_url = settings.FRONTEND_URL + "/auth/login"
    subject = "Welcome to DBDA Enterprises LLC"

    # ── Plain-text body ───────────────────────────────────────────────────────
    text_body = (
        "Hi " + first_name + ",\n\n"
        "Welcome to DBDA Enterprises LLC! Your account has been created successfully.\n\n"
    )
    if verification_url:
        text_body += (
            "IMPORTANT: Please verify your email address by clicking the link below.\n"
            "This link expires in 72 hours.\n\n"
            + verification_url + "\n\n"
        )
    text_body += (
        "Sign in and explore our loan products:\n"
        + login_url + "\n\n"
        "Support contact information is pending owner confirmation.\n\n"
        "— The DBDA Enterprises LLC Team\n"
    )

    # ── Verification button section (only when URL provided) ──────────────────
    verify_section = ""
    if verification_url:
        verify_section = (
            '<div style="background:#fffbeb;border:1px solid #fde68a;border-radius:12px;'
            'padding:20px;margin:24px 0;text-align:center;">'
            '<p style="margin:0 0 8px;font-weight:700;color:#92400e;font-size:15px;">'
            "Verify Your Email Address</p>"
            '<p style="margin:0 0 16px;color:#b45309;font-size:13px;line-height:1.5;">'
            "Please verify your email to unlock all features. This link expires in 72 hours."
            "</p>"
            '<a href="' + verification_url + '"'
            ' style="display:inline-block;padding:12px 32px;'
            "background:linear-gradient(135deg,#1e3a8a,#1d4ed8);"
            "color:#ffffff;font-weight:700;font-size:14px;border-radius:10px;"
            'text-decoration:none;box-shadow:0 4px 12px rgba(30,58,138,0.3);">'
            "Verify My Email</a>"
            '<p style="margin:12px 0 0;color:#94a3b8;font-size:11px;">'
            "Or copy: "
            '<a href="' + verification_url + '" style="color:#1d4ed8;word-break:break-all;font-size:11px;">'
            + verification_url + "</a></p>"
            "</div>"
        )

    # ── HTML body ─────────────────────────────────────────────────────────────
    body = (
        '<tr><td style="padding:40px;">'
        '<h1 style="margin:0 0 8px;font-size:24px;color:#0f172a;">Welcome, '
        + first_name + "!</h1>"
        '<p style="margin:0 0 24px;color:#64748b;font-size:15px;line-height:1.6;">'
        "Your DBDA Enterprises LLC account is ready. We're excited to help you "
        "access fast, flexible private lending tailored to your goals."
        "</p>"
        + verify_section +
        '<div style="background:#f8fafc;border-radius:12px;padding:20px;margin:24px 0;'
        'border:1px solid #e2e8f0;">'
        '<p style="margin:0 0 12px;font-weight:600;color:#0f172a;font-size:14px;">What you can do now:</p>'
        '<ul style="margin:0;padding-left:20px;color:#64748b;font-size:14px;line-height:1.8;">'
        "<li>Browse our 6 loan product categories</li>"
        "<li>Submit a loan application in under 10 minutes</li>"
        "<li>Track your application status in real time</li>"
        "<li>Chat with your dedicated lending advisor</li>"
        "</ul></div>"
        '<div style="text-align:center;margin:32px 0;">'
        '<a href="' + login_url + '"'
        ' style="display:inline-block;padding:14px 36px;'
        "background:linear-gradient(135deg,#f59e0b,#fbbf24);"
        'color:#0f172a;font-weight:700;font-size:15px;border-radius:12px;text-decoration:none;">'
        "Go to My Dashboard</a></div>"
        "</td></tr>"
    )

    html_body = _HEADER + body + _footer()
    _send(to_email, subject, html_body, text_body)


def send_welcome_email_with_verification(
    to_email: str, first_name: str, token: str
) -> None:
    """Send a professional DBDA Enterprises LLC email verification email."""
    verification_url = settings.FRONTEND_URL + "/auth/verify-email?token=" + token
    subject = "Verify Your Email Address | DBDA Enterprises LLC"

    text_body = (
        "Dear " + first_name + ",\n\n"
        "Thank you for registering with DBDA Enterprises LLC.\n\n"
        "Please verify your email address by visiting the link below to complete your email verification.\n\n"
        + verification_url + "\n\n"
        "This link expires in 72 hours. If you did not initiate this registration, "
        "you may disregard this message.\n\n"
        "Regards,\n"
        "DBDA Enterprises LLC Customer Services\n"
    )

    html_body = (
        _HEADER
        + '<tr><td style="padding:40px;">'
        '<h1 style="margin:0 0 8px;font-size:22px;color:#0f172a;font-weight:700;">Verify Your Email Address</h1>'
        '<p style="margin:0 0 20px;color:#475569;font-size:15px;line-height:1.7;">'
        "Dear " + first_name + ","
        "</p>"
        '<p style="margin:0 0 20px;color:#475569;font-size:15px;line-height:1.7;">'
        "Thank you for registering with DBDA Enterprises LLC."
        "</p>"
        '<p style="margin:0 0 20px;color:#475569;font-size:15px;line-height:1.7;">'
        "Please verify your email address by selecting the button below to complete your email verification."
        "</p>"
        '<div style="text-align:center;margin:36px 0;">'
        '<a href="' + verification_url + '"'
        ' style="display:inline-block;padding:14px 40px;'
        "background:linear-gradient(135deg,#060e24,#1e3a8a);"
        "color:#ffffff;font-weight:700;font-size:15px;border-radius:12px;"
        'text-decoration:none;box-shadow:0 4px 16px rgba(6,14,36,0.3);letter-spacing:0.3px;">'
        "Verify Email Address"
        "</a></div>"
        '<p style="margin:0 0 8px;color:#94a3b8;font-size:13px;line-height:1.6;">'
        "If you did not initiate this registration, you may disregard this message."
        "</p>"
        '<p style="margin:0;color:#94a3b8;font-size:12px;">Link expires in 72 hours. '
        "Or copy: "
        '<a href="' + verification_url + '" style="color:#1d4ed8;word-break:break-all;font-size:12px;">'
        + verification_url + "</a></p>"
        '<div style="margin-top:36px;padding-top:24px;border-top:1px solid #e2e8f0;">'
        '<p style="margin:0;color:#475569;font-size:14px;">Regards,</p>'
        '<p style="margin:4px 0 0;font-weight:600;color:#0f172a;font-size:14px;">DBDA Enterprises LLC Customer Services</p>'
        "</div>"
        "</td></tr>"
        + _footer()
    )

    _send(to_email, subject, html_body, text_body)


def send_transfer_auth_code_email(
    email: str,
    first_name: str,
    code: str,
    transfer_reference: str,
    expires_minutes: int,
) -> None:
    """Deliver a transfer authentication code to the account holder's email."""
    subject = "Your DBDA Transfer Verification Code"
    text_body = (
        f"Hello {first_name},\n\n"
        f"Your verification code for transfer {transfer_reference} is:\n\n"
        f"    {code}\n\n"
        f"This code expires in {expires_minutes} minutes.\n\n"
        f"If you did not request this transfer, please contact support immediately.\n\n"
        f"This code is for your use only. DBDA will never ask you to share it.\n\n"
        f"DBDA Enterprises LLC\n"
        f"This is a demonstration platform. No real funds are transferred."
    )
    html_body = f"""
<html><body style="font-family:sans-serif;color:#1a1a2e;max-width:520px;margin:auto">
<h2 style="color:#1a1a2e">Transfer Verification Code</h2>
<p>Hello <strong>{first_name}</strong>,</p>
<p>Your verification code for transfer <strong>{transfer_reference}</strong> is:</p>
<div style="font-size:2rem;font-weight:bold;letter-spacing:.25rem;background:#f0f4ff;
     border:1px solid #c7d2fe;border-radius:8px;padding:16px 24px;display:inline-block;
     margin:16px 0">{code}</div>
<p>This code expires in <strong>{expires_minutes} minutes</strong>.</p>
<p style="color:#b91c1c;font-size:.9rem">
  If you did not request this transfer, contact support immediately.<br>
  DBDA will <strong>never</strong> ask you to share this code.
</p>
<hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0">
<p style="font-size:.8rem;color:#6b7280">
  DBDA Enterprises LLC — Demonstration platform. No real funds are transferred.
</p>
</body></html>
"""
    _send(email, subject, html_body, text_body)
