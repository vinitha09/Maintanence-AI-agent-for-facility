import json
import os
import smtplib
import urllib.error
import urllib.request
from email.message import EmailMessage


class EmailConfigurationError(RuntimeError):
    pass


class EmailDeliveryError(RuntimeError):
    pass


BREVO_API_URL = "https://api.brevo.com/v3/smtp/email"


def _send_email_with_brevo(
    api_key: str, recipient: str, subject: str, body: str
) -> None:
    sender = os.getenv("BREVO_SENDER_EMAIL") or os.getenv("SMTP_FROM")
    if not sender:
        raise EmailConfigurationError(
            "BREVO_SENDER_EMAIL must be configured to send email with Brevo."
        )
    sender_name = os.getenv("BREVO_SENDER_NAME", "Maintenance AI")

    payload = json.dumps(
        {
            "sender": {"name": sender_name, "email": sender},
            "to": [{"email": recipient}],
            "subject": subject,
            "textContent": body,
        }
    ).encode("utf-8")
    request = urllib.request.Request(
        BREVO_API_URL,
        data=payload,
        headers={
            "accept": "application/json",
            "api-key": api_key,
            "content-type": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=15) as response:
            response.read()
    except (OSError, urllib.error.URLError) as error:
        raise EmailDeliveryError(
            "Brevo could not deliver the email."
        ) from error


def _send_email_with_smtp(recipient: str, subject: str, body: str) -> None:
    host = os.getenv("SMTP_HOST")
    sender = os.getenv("SMTP_FROM")
    if not host or not sender:
        raise EmailConfigurationError(
            "SMTP_HOST and SMTP_FROM must be configured to send email."
        )

    try:
        port = int(os.getenv("SMTP_PORT", "587"))
    except ValueError as error:
        raise EmailConfigurationError("SMTP_PORT must be a valid port number.") from error
    username = os.getenv("SMTP_USERNAME")
    password = os.getenv("SMTP_PASSWORD")
    use_ssl = os.getenv("SMTP_USE_SSL", "false").lower() == "true"
    use_starttls = os.getenv("SMTP_STARTTLS", "true").lower() == "true"

    message = EmailMessage()
    message["From"] = sender
    message["To"] = recipient
    message["Subject"] = subject
    message.set_content(body)

    smtp_class = smtplib.SMTP_SSL if use_ssl else smtplib.SMTP
    try:
        with smtp_class(host, port, timeout=15) as smtp:
            if use_starttls and not use_ssl:
                smtp.starttls()
            if username:
                smtp.login(username, password or "")
            smtp.send_message(message)
    except (OSError, smtplib.SMTPException) as error:
        raise EmailDeliveryError("The configured SMTP server could not deliver email.") from error


def send_email(recipient: str, subject: str, body: str) -> None:
    """Send email through Brevo's HTTPS API when configured.

    Hosts such as Railway block outbound SMTP on their free plans, so the
    Brevo API is preferred whenever BREVO_API_KEY is set. SMTP remains as a
    fallback for local development and hosts that allow it.
    """
    brevo_api_key = os.getenv("BREVO_API_KEY")
    if brevo_api_key:
        _send_email_with_brevo(brevo_api_key, recipient, subject, body)
        return
    _send_email_with_smtp(recipient, subject, body)
