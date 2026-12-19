from datetime import timedelta
from django.contrib.auth.hashers import check_password, make_password
from django.contrib.auth.models import (
    AbstractBaseUser,
    BaseUserManager,
    PermissionsMixin,
)
from django.db import models
from django.utils import timezone


class ReaderUserManager(BaseUserManager):
    """Custom manager using lowercase email as the unique login identifier."""

    def create_user(self, email, full_name='', password=None, **extra_fields):
        if not email:
            raise ValueError('An email address is required.')

        normalized_email = self.normalize_email(email).strip().lower()
        clean_name = (full_name or '').strip()

        user = self.model(
            email=normalized_email,
            full_name=clean_name,
            **extra_fields,
        )
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_superuser(self, email, full_name='Admin Reader', password=None, **extra_fields):
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        extra_fields.setdefault('is_active', True)

        if extra_fields.get('is_staff') is not True:
            raise ValueError('Superuser must have is_staff=True.')
        if extra_fields.get('is_superuser') is not True:
            raise ValueError('Superuser must have is_superuser=True.')

        return self.create_user(email=email, full_name=full_name, password=password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin):
    """Email-based BookNova account supporting customer, vendor, staff, and super-admin roles."""

    ROLE_CUSTOMER = 'customer'
    ROLE_VENDOR = 'vendor'
    ROLE_STAFF = 'staff'
    ROLE_SUPER_ADMIN = 'super_admin'

    ROLE_CHOICES = [
        (ROLE_CUSTOMER, 'Customer'),
        (ROLE_VENDOR, 'Vendor'),
        (ROLE_STAFF, 'Admin Staff'),
        (ROLE_SUPER_ADMIN, 'Super Admin'),
    ]

    email = models.EmailField(max_length=254, unique=True)
    full_name = models.CharField(max_length=150)
    phone = models.CharField(max_length=30, blank=True)
    role = models.CharField(max_length=24, choices=ROLE_CHOICES, default=ROLE_CUSTOMER)
    staff_permissions = models.JSONField(default=list, blank=True)
    email_verified = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    date_joined = models.DateTimeField(default=timezone.now)

    objects = ReaderUserManager()

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['full_name']

    class Meta:
        ordering = ['-date_joined']

    def __str__(self):
        return f'{self.full_name} <{self.email}>'


class OAuthState(models.Model):
    """Single-use cryptographic OAuth state record immune to cross-origin cookie limits."""

    nonce = models.CharField(max_length=128, unique=True)
    frontend_origin = models.URLField(max_length=255)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    consumed = models.BooleanField(default=False)

    @classmethod
    def default_expiry(cls):
        return timezone.now() + timedelta(minutes=10)


class OAuthLoginCode(models.Model):
    """Short-lived single-use code exchanged for SimpleJWT access/refresh tokens via POST."""

    code = models.CharField(max_length=128, unique=True)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='oauth_codes')
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    consumed = models.BooleanField(default=False)

    @classmethod
    def default_expiry(cls):
        return timezone.now() + timedelta(minutes=2)


class VendorEmailOTP(models.Model):
    """Cryptographically hashed, single-use Email OTP record for vendor signup, 2FA login, and recovery."""

    PURPOSE_SIGNUP = 'signup'
    PURPOSE_LOGIN = 'login'
    PURPOSE_PASSWORD_RESET = 'password_reset'
    PURPOSE_CHOICES = [
        (PURPOSE_SIGNUP, 'Vendor Signup'),
        (PURPOSE_LOGIN, 'Vendor Login'),
        (PURPOSE_PASSWORD_RESET, 'Password Reset'),
    ]

    user = models.ForeignKey(
        User,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name='vendor_email_otps',
    )
    email = models.EmailField(max_length=254, db_index=True)
    purpose = models.CharField(max_length=24, choices=PURPOSE_CHOICES, db_index=True)
    otp_hash = models.CharField(max_length=128)
    challenge_token = models.CharField(max_length=96, unique=True, db_index=True)
    reset_token = models.CharField(max_length=96, blank=True, db_index=True)

    expires_at = models.DateTimeField()
    resend_available_at = models.DateTimeField()
    is_verified = models.BooleanField(default=False)
    verified_at = models.DateTimeField(null=True, blank=True)
    is_invalidated = models.BooleanField(default=False)
    failed_attempts = models.PositiveSmallIntegerField(default=0)
    max_attempts = models.PositiveSmallIntegerField(default=5)
    consumed = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['email', 'purpose', '-created_at']),
        ]

    def __str__(self):
        return f'{self.email} [{self.purpose}] verified={self.is_verified}'

    def set_otp(self, raw_otp: str):
        self.otp_hash = make_password(str(raw_otp).strip())

    def check_otp(self, raw_otp: str) -> bool:
        return bool(raw_otp) and check_password(str(raw_otp).strip(), self.otp_hash)

    def is_expired(self) -> bool:
        return timezone.now() >= self.expires_at


