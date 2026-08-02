"""
Email utility — uses Python's built-in smtplib (no extra library required).
In development (MAIL_SERVER not configured) emails are printed to the log instead.
"""
import smtplib
import logging
from datetime import datetime
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from app.core.config import settings

logger = logging.getLogger(__name__)


def _send(to_email: str, subject: str, html_body: str, text_body: str) -> None:
    """Low-level send.  Falls back to console logging when SMTP is not configured."""
    if not settings.MAIL_SERVER or not settings.MAIL_USERNAME:
        logger.info("─── [DEV EMAIL] ────────────────────────────────────")
        logger.info("To      : %s", to_email)
        logger.info("Subject : %s", subject)
        logger.info("Body    :\n%s", text_body)
        logger.info("────────────────────────────────────────────────────")
        return

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = settings.MAIL_FROM
    msg["To"] = to_email
    msg.attach(MIMEText(text_body, "plain"))
    msg.attach(MIMEText(html_body, "html"))

    try:
        if settings.MAIL_SSL:
            server = smtplib.SMTP_SSL(settings.MAIL_SERVER, settings.MAIL_PORT)
        else:
            server = smtplib.SMTP(settings.MAIL_SERVER, settings.MAIL_PORT)
            if settings.MAIL_TLS:
                server.starttls()
        server.login(settings.MAIL_USERNAME, settings.MAIL_PASSWORD)
        server.sendmail(settings.MAIL_FROM, to_email, msg.as_string())
        server.quit()
        logger.info("Email sent to %s", to_email)
    except Exception as exc:
        logger.error("Failed to send email to %s: %s", to_email, exc)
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
    '<p style="margin:0;font-size:22px;font-weight:700;color:#ffffff;">Capital Premium Financing</p>'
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
        + "© " + str(year) + " Capital Premium Financing Inc. &middot; Licensed Private Lender &middot; NMLS #123456"
        + "</p></td></tr></table></td></tr></table></body></html>"
    )


# ─── Password reset email ─────────────────────────────────────────────────────

def send_password_reset_email(to_email: str, first_name: str, reset_token: str) -> None:
    reset_url = settings.FRONTEND_URL + "/auth/reset-password?token=" + reset_token
    subject = "Reset Your Capital Premium Financing Password"

    text_body = (
        "Hi " + first_name + ",\n\n"
        "We received a request to reset the password for your Capital Premium Financing account.\n\n"
        "Click the link below to set a new password. This link expires in 30 minutes.\n\n"
        + reset_url + "\n\n"
        "If you did not request a password reset, you can safely ignore this email.\n\n"
        "— The Capital Premium Financing Team\n"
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
    subject = "Welcome to Capital Premium Financing"

    # ── Plain-text body ───────────────────────────────────────────────────────
    text_body = (
        "Hi " + first_name + ",\n\n"
        "Welcome to Capital Premium Financing! Your account has been created successfully.\n\n"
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
        "Questions? Reach us at info@capitalpremium.com or +1 (800) 555-0100.\n\n"
        "— The Capital Premium Financing Team\n"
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
        "Your Capital Premium Financing account is ready. We're excited to help you "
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
    """Convenience wrapper — builds the verification URL then calls send_welcome_email."""
    verification_url = settings.FRONTEND_URL + "/auth/verify-email?token=" + token
    send_welcome_email(to_email, first_name, verification_url=verification_url)
