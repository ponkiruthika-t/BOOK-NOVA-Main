from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from rest_framework import serializers
from store.models import Vendor
from .models import User, VendorEmailOTP


class UserSerializer(serializers.ModelSerializer):
    """Public account representation returned alongside JWT tokens with role & portal metadata."""

    effective_role = serializers.SerializerMethodField()
    vendor_status = serializers.SerializerMethodField()
    vendor_id = serializers.SerializerMethodField()
    bookstore_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            'id',
            'full_name',
            'email',
            'phone',
            'role',
            'effective_role',
            'email_verified',
            'is_staff',
            'is_superuser',
            'staff_permissions',
            'vendor_status',
            'vendor_id',
            'bookstore_name',
            'date_joined',
        )
        read_only_fields = fields

    def get_effective_role(self, obj):
        if obj.is_superuser or obj.role == User.ROLE_SUPER_ADMIN:
            return User.ROLE_SUPER_ADMIN
        return obj.role

    def _vendor(self, obj):
        return getattr(obj, 'vendor_profile', None)

    def get_vendor_status(self, obj):
        v = self._vendor(obj)
        return v.status if v else None

    def get_vendor_id(self, obj):
        v = self._vendor(obj)
        return v.id if v else None

    def get_bookstore_name(self, obj):
        v = self._vendor(obj)
        return v.bookstore_name if v else None


class RegisterSerializer(serializers.Serializer):
    """Validates BookNova Sign-Up payload matching React RegisterSerializer fields."""

    full_name = serializers.CharField(max_length=150, trim_whitespace=True)
    email = serializers.EmailField(max_length=254)
    password = serializers.CharField(write_only=True, min_length=8, style={'input_type': 'password'})
    password_confirm = serializers.CharField(write_only=True, style={'input_type': 'password'})

    def validate_full_name(self, value):
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise serializers.ValidationError('Full Name must be at least 2 characters.')
        return cleaned

    def validate_email(self, value):
        normalized = value.strip().lower()
        if User.objects.filter(email__iexact=normalized).exists():
            raise serializers.ValidationError('An account with this email address already exists.')
        return normalized

    def validate(self, attrs):
        password = attrs.get('password') or ''
        confirm = attrs.get('password_confirm') or ''

        if password != confirm:
            raise serializers.ValidationError({'password_confirm': 'Passwords do not match.'})

        candidate = User(
            email=attrs.get('email', ''),
            full_name=attrs.get('full_name', ''),
        )
        try:
            validate_password(password, user=candidate)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({'password': list(exc.messages)})

        return attrs

    def create(self, validated_data):
        with transaction.atomic():
            return User.objects.create_user(
                email=validated_data['email'],
                full_name=validated_data['full_name'],
                password=validated_data['password'],
            )


class LoginSerializer(serializers.Serializer):
    """Validates BookNova Login payload using case-insensitive email & password."""

    email = serializers.EmailField(max_length=254)
    password = serializers.CharField(write_only=True, trim_whitespace=False, style={'input_type': 'password'})

    def validate(self, attrs):
        email = (attrs.get('email') or '').strip().lower()
        password = attrs.get('password') or ''

        candidate = User.objects.select_related('vendor_profile').filter(email__iexact=email).first()
        if candidate and candidate.check_password(password):
            vendor = getattr(candidate, 'vendor_profile', None)
            if candidate.role == User.ROLE_VENDOR or vendor is not None:
                raise serializers.ValidationError(
                    {
                        'detail': (
                            'Vendor sign-in requires two-step Email OTP verification. '
                            'Please sign in through Vendor Admin Login.'
                        )
                    }
                )
            if not candidate.is_active:
                raise serializers.ValidationError({'detail': 'This account has been disabled.'})

        user = authenticate(
            request=self.context.get('request'),
            username=candidate.email if candidate else email,
            password=password,
        )
        if not user:
            raise serializers.ValidationError({'detail': 'Invalid email address or password.'})
        if not user.is_active:
            raise serializers.ValidationError({'detail': 'This account has been disabled.'})

        attrs['user'] = user
        return attrs


class PasswordResetRequestSerializer(serializers.Serializer):
    """Validates email field for password recovery instructions."""

    email = serializers.EmailField(max_length=254)

    def validate_email(self, value):
        return value.strip().lower()


class VendorRegisterSerializer(serializers.Serializer):
    """Validates BookNova Vendor registration before issuing Email OTP."""

    full_name = serializers.CharField(max_length=150, trim_whitespace=True)
    business_name = serializers.CharField(max_length=200, trim_whitespace=True)
    email = serializers.EmailField(max_length=254)
    phone = serializers.CharField(max_length=30, trim_whitespace=True)
    password = serializers.CharField(write_only=True, min_length=8, style={'input_type': 'password'})
    password_confirm = serializers.CharField(write_only=True, style={'input_type': 'password'})

    def validate_full_name(self, value):
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise serializers.ValidationError('Full Name must be at least 2 characters.')
        return cleaned

    def validate_business_name(self, value):
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise serializers.ValidationError('Business Name must be at least 2 characters.')
        return cleaned

    def validate_phone(self, value):
        digits = ''.join(ch for ch in value if ch.isdigit())
        if len(digits) < 10:
            raise serializers.ValidationError('Enter a valid 10-digit phone number.')
        return value.strip()

    def validate_email(self, value):
        normalized = value.strip().lower()
        existing = User.objects.filter(email__iexact=normalized).first()
        if existing:
            vendor_profile = getattr(existing, 'vendor_profile', None)
            is_unverified_vendor = (
                existing.role == User.ROLE_VENDOR
                and not existing.email_verified
                and (not vendor_profile or not vendor_profile.email_verified)
            )
            if not is_unverified_vendor:
                raise serializers.ValidationError(
                    'An account with this email address is already registered.'
                )
        return normalized

    def validate(self, attrs):
        password = attrs.get('password') or ''
        confirm = attrs.get('password_confirm') or ''
        if password != confirm:
            raise serializers.ValidationError({'password_confirm': 'Passwords do not match.'})

        candidate = User(
            email=attrs.get('email', ''),
            full_name=attrs.get('full_name', ''),
        )
        try:
            validate_password(password, user=candidate)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({'password': list(exc.messages)})

        return attrs

    def create_or_update_pending_vendor(self):
        data = self.validated_data
        email = data['email']
        with transaction.atomic():
            existing = User.objects.filter(email__iexact=email).first()
            if existing:
                existing.full_name = data['full_name']
                existing.phone = data['phone']
                existing.role = User.ROLE_VENDOR
                existing.email_verified = False
                existing.is_active = False
                existing.set_password(data['password'])
                existing.save()
                user = existing
            else:
                user = User.objects.create_user(
                    email=email,
                    full_name=data['full_name'],
                    phone=data['phone'],
                    role=User.ROLE_VENDOR,
                    email_verified=False,
                    is_active=False,
                    password=data['password'],
                )

            Vendor.objects.update_or_create(
                user=user,
                defaults={
                    'bookstore_name': data['business_name'],
                    'owner_name': data['full_name'],
                    'email': email,
                    'email_verified': False,
                    'mobile_number': data['phone'],
                    'business_address': 'Pending Onboarding Address',
                    'city': 'Bengaluru',
                    'state': 'Karnataka',
                    'pincode': '000000',
                    'status': Vendor.STATUS_NEW,
                },
            )
            return user


class VendorLoginSerializer(serializers.Serializer):
    """Validates vendor credentials and account approval/active state before 2FA Email OTP."""

    email = serializers.EmailField(max_length=254)
    password = serializers.CharField(write_only=True, trim_whitespace=False, style={'input_type': 'password'})

    def validate(self, attrs):
        email = (attrs.get('email') or '').strip().lower()
        password = attrs.get('password') or ''

        candidate = User.objects.select_related('vendor_profile').filter(email__iexact=email).first()
        if not candidate or not candidate.check_password(password):
            raise serializers.ValidationError(
                {'detail': 'Invalid vendor email address or password.'}
            )

        vendor = getattr(candidate, 'vendor_profile', None)
        if candidate.role != User.ROLE_VENDOR or vendor is None:
            raise serializers.ValidationError(
                {'detail': 'No Vendor Admin bookstore profile matches these credentials.'}
            )

        if not candidate.email_verified or not vendor.email_verified:
            raise serializers.ValidationError(
                {
                    'detail': 'Please verify your email address before signing in.',
                    'status_code': 'email_unverified',
                }
            )

        if vendor.status in (Vendor.STATUS_NEW, Vendor.STATUS_PENDING):
            raise serializers.ValidationError(
                {
                    'detail': (
                        f'Your vendor application for “{vendor.bookstore_name}” is '
                        'Pending Approval from the BookNova Super Admin.'
                    ),
                    'status_code': 'pending_approval',
                }
            )

        if vendor.status == Vendor.STATUS_REJECTED:
            reason = vendor.rejection_reason or 'Review criteria were not met.'
            raise serializers.ValidationError(
                {
                    'detail': f'Vendor application rejected: {reason}',
                    'status_code': 'vendor_rejected',
                }
            )

        if vendor.status == Vendor.STATUS_SUSPENDED:
            raise serializers.ValidationError(
                {
                    'detail': 'Your vendor account has been suspended by BookNova Super Admin.',
                    'status_code': 'vendor_suspended',
                }
            )

        if not candidate.is_active or vendor.status not in (Vendor.STATUS_APPROVED, Vendor.STATUS_ACTIVE):
            raise serializers.ValidationError(
                {
                    'detail': 'Your vendor account is not currently active.',
                    'status_code': 'vendor_inactive',
                }
            )

        attrs['user'] = candidate
        attrs['vendor'] = vendor
        return attrs


class VendorOtpVerifySerializer(serializers.Serializer):
    """Validates email + 6-digit OTP submission."""

    email = serializers.EmailField(max_length=254)
    otp = serializers.CharField(max_length=12, trim_whitespace=True)
    challenge_token = serializers.CharField(
        max_length=128, required=False, allow_blank=True, default=''
    )

    def validate_email(self, value):
        return value.strip().lower()


class VendorOtpResendSerializer(serializers.Serializer):
    """Validates OTP resend requests across signup, login, and password recovery."""

    email = serializers.EmailField(max_length=254)
    purpose = serializers.ChoiceField(
        choices=[
            VendorEmailOTP.PURPOSE_SIGNUP,
            VendorEmailOTP.PURPOSE_LOGIN,
            VendorEmailOTP.PURPOSE_PASSWORD_RESET,
        ]
    )
    challenge_token = serializers.CharField(
        max_length=128, required=False, allow_blank=True, default=''
    )

    def validate_email(self, value):
        return value.strip().lower()


class VendorForgotPasswordSendSerializer(serializers.Serializer):
    """Validates email for vendor password recovery OTP dispatch."""

    email = serializers.EmailField(max_length=254)

    def validate_email(self, value):
        return value.strip().lower()


class VendorPasswordResetConfirmSerializer(serializers.Serializer):
    """Validates password reset completion using a verified OTP reset_token."""

    email = serializers.EmailField(max_length=254)
    reset_token = serializers.CharField(max_length=128, trim_whitespace=True)
    new_password = serializers.CharField(write_only=True, min_length=8, style={'input_type': 'password'})
    confirm_password = serializers.CharField(write_only=True, style={'input_type': 'password'})

    def validate_email(self, value):
        return value.strip().lower()

    def validate(self, attrs):
        new_pass = attrs.get('new_password') or ''
        confirm_pass = attrs.get('confirm_password') or ''
        if new_pass != confirm_pass:
            raise serializers.ValidationError({'confirm_password': 'Passwords do not match.'})

        otp_record = VendorEmailOTP.objects.select_related('user').filter(
            email__iexact=attrs['email'],
            purpose=VendorEmailOTP.PURPOSE_PASSWORD_RESET,
            reset_token=attrs['reset_token'],
            is_verified=True,
            consumed=False,
            is_invalidated=False,
        ).first()

        if not otp_record:
            raise serializers.ValidationError(
                {'detail': 'Invalid or already used password reset verification session.'}
            )
        if otp_record.is_expired():
            otp_record.is_invalidated = True
            otp_record.save(update_fields=['is_invalidated'])
            raise serializers.ValidationError(
                {'detail': 'Your password reset OTP session has expired. Please start again.'}
            )

        target_user = otp_record.user or User.objects.filter(email__iexact=attrs['email']).first()
        if not target_user:
            raise serializers.ValidationError({'detail': 'Vendor account not found.'})

        try:
            validate_password(new_pass, user=target_user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({'new_password': list(exc.messages)})

        attrs['otp_record'] = otp_record
        attrs['user'] = target_user
        return attrs

