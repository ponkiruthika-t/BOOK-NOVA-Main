"""
Cryptographic 6-digit Email OTP service for BookNova Vendor Onboarding, 2FA Login,
and Password Recovery. Never persists or returns plaintext OTP codes.
"""
from datetime import timedelta
import secrets
import smtplib
from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.db import transaction
from django.utils import timezone
from .models import VendorEmailOTP


class VendorOtpError(Exception):
    """Domain error carrying HTTP status and safe user-facing feedback."""

    def __init__(
        self,
        message,
        *,
        status_code=400,
        code='otp_error',
        retry_after=0,
        remaining_attempts=None,
    ):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code
        self.retry_after = retry_after
        self.remaining_attempts = remaining_attempts

    def to_payload(self):
        payload = {
            'detail': self.message,
            'code': self.code,
        }
        if self.retry_after:
            payload['retry_after_seconds'] = self.retry_after
        if self.remaining_attempts is not None:
            payload['remaining_attempts'] = self.remaining_attempts
        return payload


def mask_email(email: str) -> str:
    """Mask local-part and domain safely, e.g. meera@leafandspine.in -> me***a@l***e.in."""
    cleaned = (email or '').strip()
    if '@' not in cleaned:
        return cleaned
    local, domain = cleaned.split('@', 1)
    if len(local) <= 1:
        masked_local = f'{local}***'
    elif len(local) == 2:
        masked_local = f'{local[0]}***'
    else:
        masked_local = f'{local[:2]}***{local[-1]}'

    domain_parts = domain.split('.', 1)
    dom_head = domain_parts[0]
    dom_tail = f'.{domain_parts[1]}' if len(domain_parts) > 1 else ''
    if len(dom_head) <= 2:
        masked_dom = f'{dom_head[0] if dom_head else ""}***{dom_tail}'
    else:
        masked_dom = f'{dom_head[0]}***{dom_head[-1]}{dom_tail}'

    return f'{masked_local}@{masked_dom}'


def generate_numeric_otp(length: int = 6) -> str:
    """Generate a cryptographically random 6-digit OTP using secrets."""
    bound = 10 ** length
    return f'{secrets.randbelow(bound):0{length}d}'


def _purpose_copy(purpose: str):
    if purpose == VendorEmailOTP.PURPOSE_SIGNUP:
        return (
            'Verify Your BookNova Vendor Email',
            'Use the verification code below to confirm your vendor email address and submit your bookstore application for Super Admin review.',
        )
    if purpose == VendorEmailOTP.PURPOSE_LOGIN:
        return (
            'BookNova Vendor Sign-In Verification Code',
            'Enter the 6-digit security code below to complete your two-step Vendor Dashboard sign-in.',
        )
    return (
        'Reset Your BookNova Vendor Password',
        'Use this 6-digit verification code to confirm your password recovery request on BookNova.',
    )


def get_email_delivery_mode() -> str:
    """Return active Django mail delivery mode ('smtp', 'locmem', 'console', or 'custom')."""
    backend = (getattr(settings, 'EMAIL_BACKEND', '') or '').lower()
    if 'smtp' in backend:
        return 'smtp'
    if 'locmem' in backend:
        return 'locmem'
    if 'console' in backend:
        return 'console'
    return 'custom'


def send_vendor_otp_email(
    *,
    email: str,
    raw_otp: str,
    purpose: str,
    recipient_name: str = '',
    store_name: str = '',
    expiry_minutes: int = 5,
):
    """Send branded BookNova OTP verification email via configured SMTP backend."""
    delivery_mode = get_email_delivery_mode()
    if delivery_mode == 'smtp':
        host = (getattr(settings, 'EMAIL_HOST', '') or '').strip().lower()
        user = (getattr(settings, 'EMAIL_HOST_USER', '') or '').strip()
        password = (getattr(settings, 'EMAIL_HOST_PASSWORD', '') or '').strip()
        if host and host not in ('localhost', '127.0.0.1') and (not user or not password):
            raise VendorOtpError(
                'SMTP credentials (EMAIL_HOST_USER and EMAIL_HOST_PASSWORD) are missing in backend/.env.',
                status_code=503,
                code='smtp_credentials_missing',
            )

    subject_line, intro_copy = _purpose_copy(purpose)
    greeting = f'Hello {recipient_name},' if recipient_name else 'Hello,'
    store_line = f'Bookstore: {store_name}\n' if store_name else ''

    text_body = (
        f'{greeting}\n\n'
        f'{store_line}'
        f'{intro_copy}\n\n'
        f'Your BookNova 6-digit OTP: {raw_otp}\n\n'
        f'This code expires in {expiry_minutes} minutes and can only be used once.\n'
        f'If you did not request this code, please ignore this message.\n\n'
        f'— BookNova Marketplace Security'
    )

    html_body = (
        '<div style="font-family:Inter,Arial,sans-serif;background:#f4f8f5;padding:28px;">'
        '<div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #d9e5dc;border-radius:14px;overflow:hidden;">'
        '<div style="background:#173226;color:#ffffff;padding:18px 24px;">'
        '<strong style="letter-spacing:0.12em;font-size:16px;">BOOKNOVA</strong>'
        '</div>'
        '<div style="padding:26px 24px;color:#17241c;">'
        f'<p style="margin:0 0 12px;font-size:15px;">{greeting}</p>'
        + (f'<p style="margin:0 0 10px;font-size:13px;color:#485a4f;">Bookstore: <strong>{store_name}</strong></p>' if store_name else '')
        + f'<p style="margin:0 0 20px;font-size:14px;line-height:1.55;color:#2f3e34;">{intro_copy}</p>'
        '<div style="background:#eef5ef;border:1px solid #c9decb;border-radius:10px;padding:16px;text-align:center;margin:0 0 20px;">'
        f'<span style="font-size:30px;font-weight:700;letter-spacing:0.28em;color:#173226;">{raw_otp}</span>'
        '</div>'
        f'<p style="margin:0;font-size:12px;color:#5c6b61;">Expires in {expiry_minutes} minutes. Do not share this code with anyone.</p>'
        '</div></div></div>'
    )

    msg = EmailMultiAlternatives(
        subject=subject_line,
        body=text_body,
        from_email=getattr(settings, 'DEFAULT_FROM_EMAIL', 'BookNova <no-reply@booknova.in>'),
        to=[email],
    )
    msg.attach_alternative(html_body, 'text/html')

    try:
        msg.send(fail_silently=False)
    except (smtplib.SMTPException, OSError, TimeoutError) as exc:
        raise VendorOtpError(
            'Unable to send the verification email right now. Please check SMTP configuration and try again.',
            status_code=503,
            code='email_delivery_failed',
        ) from exc


def issue_vendor_otp(
    *,
    user,
    email: str,
    purpose: str,
    recipient_name: str = '',
    store_name: str = '',
    enforce_cooldown: bool = True,
):
    """Invalidate earlier OTPs for (email, purpose), hash a new 6-digit OTP, and deliver by email."""
    normalized_email = (email or '').strip().lower()
    now = timezone.now()

    expiry_seconds = getattr(settings, 'VENDOR_OTP_EXPIRY_SECONDS', 300)
    cooldown_seconds = getattr(settings, 'VENDOR_OTP_RESEND_COOLDOWN_SECONDS', 45)
    max_attempts = getattr(settings, 'VENDOR_OTP_MAX_ATTEMPTS', 5)
    max_per_hour = getattr(settings, 'VENDOR_OTP_MAX_PER_HOUR', 10)

    # Hourly abuse rate limiting
    hourly_count = VendorEmailOTP.objects.filter(
        email__iexact=normalized_email,
        purpose=purpose,
        created_at__gte=now - timedelta(hours=1),
    ).count()
    if hourly_count >= max_per_hour:
        raise VendorOtpError(
            'Too many OTP requests in the past hour. Please wait before trying again.',
            status_code=429,
            code='rate_limited',
            retry_after=60,
        )

    # Enforce resend cooldown window (30-60s)
    if enforce_cooldown:
        latest_active = (
            VendorEmailOTP.objects.filter(
                email__iexact=normalized_email,
                purpose=purpose,
                is_invalidated=False,
                consumed=False,
                resend_available_at__gt=now,
            )
            .order_by('-created_at')
            .first()
        )
        if latest_active:
            wait_secs = max(1, int((latest_active.resend_available_at - now).total_seconds()))
            raise VendorOtpError(
                f'Please wait {wait_secs} seconds before requesting a new OTP.',
                status_code=429,
                code='resend_cooldown',
                retry_after=wait_secs,
            )

    raw_otp = generate_numeric_otp(6)
    challenge_token = secrets.token_urlsafe(32)

    with transaction.atomic():
        # Invalidate every prior unconsumed OTP for this email & purpose
        VendorEmailOTP.objects.filter(
            email__iexact=normalized_email,
            purpose=purpose,
            consumed=False,
            is_invalidated=False,
        ).update(is_invalidated=True)

        record = VendorEmailOTP(
            user=user,
            email=normalized_email,
            purpose=purpose,
            challenge_token=challenge_token,
            expires_at=now + timedelta(seconds=expiry_seconds),
            resend_available_at=now + timedelta(seconds=cooldown_seconds),
            max_attempts=max_attempts,
        )
        record.set_otp(raw_otp)
        record.save()

        # Inside atomic block so email delivery failure rolls back the new OTP cleanly
        send_vendor_otp_email(
            email=normalized_email,
            raw_otp=raw_otp,
            purpose=purpose,
            recipient_name=recipient_name or (getattr(user, 'full_name', '') if user else ''),
            store_name=store_name,
            expiry_minutes=max(1, round(expiry_seconds / 60)),
        )

    delivery_mode = get_email_delivery_mode()
    return {
        'record': record,
        'masked_email': mask_email(normalized_email),
        'challenge_token': challenge_token,
        'expires_in_seconds': expiry_seconds,
        'resend_cooldown_seconds': cooldown_seconds,
        'delivery_mode': delivery_mode,
        'smtp_configured': delivery_mode != 'console',
    }


def verify_vendor_otp(
    *,
    email: str,
    purpose: str,
    raw_otp: str,
    challenge_token: str = '',
    consume_on_verify: bool = True,
):
    """Validate OTP securely against hashed value, expiry, invalidation, and attempt limit."""
    normalized_email = (email or '').strip().lower()
    cleaned_otp = ''.join(ch for ch in str(raw_otp or '') if ch.isdigit())

    if len(cleaned_otp) != 6:
        raise VendorOtpError(
            'Enter the full 6-digit numeric OTP code.',
            status_code=400,
            code='invalid_format',
        )

    qs = VendorEmailOTP.objects.select_related('user').filter(
        email__iexact=normalized_email,
        purpose=purpose,
    )
    if challenge_token:
        record = qs.filter(challenge_token=challenge_token).first()
    else:
        record = qs.filter(is_invalidated=False, consumed=False).order_by('-created_at').first()

    if not record:
        raise VendorOtpError(
            'No active verification session found. Please request a new OTP.',
            status_code=400,
            code='otp_not_found',
        )

    if record.consumed:
        raise VendorOtpError(
            'This OTP has already been used. Please request a new verification code.',
            status_code=400,
            code='otp_already_used',
        )

    if record.is_invalidated:
        raise VendorOtpError(
            'This OTP is no longer valid because a newer code was sent or attempts were exceeded.',
            status_code=400,
            code='otp_invalidated',
        )

    if record.is_expired():
        record.is_invalidated = True
        record.save(update_fields=['is_invalidated'])
        raise VendorOtpError(
            'Your verification code has expired after 5 minutes. Please request a new OTP.',
            status_code=400,
            code='otp_expired',
        )

    if record.failed_attempts >= record.max_attempts:
        record.is_invalidated = True
        record.save(update_fields=['is_invalidated'])
        raise VendorOtpError(
            'Maximum incorrect OTP attempts reached. Please request a new OTP.',
            status_code=429,
            code='max_attempts_exceeded',
            remaining_attempts=0,
        )

    if not record.check_otp(cleaned_otp):
        record.failed_attempts += 1
        fields = ['failed_attempts']
        remaining = max(0, record.max_attempts - record.failed_attempts)
        if remaining == 0:
            record.is_invalidated = True
            fields.append('is_invalidated')
            record.save(update_fields=fields)
            raise VendorOtpError(
                'Maximum incorrect OTP attempts (5) reached. Request a new OTP to continue.',
                status_code=429,
                code='max_attempts_exceeded',
                remaining_attempts=0,
            )
        record.save(update_fields=fields)
        raise VendorOtpError(
            f'Incorrect verification code. {remaining} attempt{"s" if remaining != 1 else ""} remaining.',
            status_code=400,
            code='invalid_otp',
            remaining_attempts=remaining,
        )

    record.is_verified = True
    record.verified_at = timezone.now()
    update_fields = ['is_verified', 'verified_at']

    if consume_on_verify:
        record.consumed = True
        record.is_invalidated = True
        update_fields.extend(['consumed', 'is_invalidated'])
    else:
        record.reset_token = secrets.token_urlsafe(32)
        update_fields.append('reset_token')

    record.save(update_fields=update_fields)
    return record
