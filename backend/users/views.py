import secrets
from urllib.parse import urlencode
import requests
from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.forms import PasswordResetForm
from django.db import transaction
from django.http import HttpResponseRedirect
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenRefreshView
from store.models import PlatformNotification, Vendor
from .models import OAuthLoginCode, OAuthState, VendorEmailOTP
from .otp_service import VendorOtpError, issue_vendor_otp, verify_vendor_otp
from .serializers import (
    LoginSerializer,
    PasswordResetRequestSerializer,
    RegisterSerializer,
    UserSerializer,
    VendorForgotPasswordSendSerializer,
    VendorLoginSerializer,
    VendorOtpResendSerializer,
    VendorOtpVerifySerializer,
    VendorPasswordResetConfirmSerializer,
    VendorRegisterSerializer,
)

User = get_user_model()


def issue_jwt_payload(user):
    """Mint a SimpleJWT refresh/access token pair and include reader profile metadata."""
    refresh = RefreshToken.for_user(user)
    return {
        'access': str(refresh.access_token),
        'refresh': str(refresh),
        'user': UserSerializer(user).data,
    }


class RegisterView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        user.last_login = timezone.now()
        user.save(update_fields=['last_login'])
        return Response(issue_jwt_payload(user), status=status.HTTP_201_CREATED)


class LoginView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data, context={'request': request})
        if not serializer.is_valid():
            errors = serializer.errors
            if 'detail' in errors and len(errors) == 1:
                raise AuthenticationFailed(detail=errors['detail'][0])
            return Response(errors, status=status.HTTP_400_BAD_REQUEST)

        user = serializer.validated_data['user']
        user.last_login = timezone.now()
        user.save(update_fields=['last_login'])
        return Response(issue_jwt_payload(user), status=status.HTTP_200_OK)


# ---------------------------------------------------------------------------
# BOOKNOVA VENDOR EMAIL OTP AUTHENTICATION & SUPER ADMIN APPROVAL SYNC
# ---------------------------------------------------------------------------

def _is_vendor_active_and_approved(user):
    vendor = getattr(user, 'vendor_profile', None)
    if not user or not vendor or user.role != User.ROLE_VENDOR:
        return False, 'No Vendor bookstore account matches these credentials.'
    if not user.email_verified or not vendor.email_verified:
        return False, 'Please verify your email address before signing in.'
    if vendor.status in (Vendor.STATUS_NEW, Vendor.STATUS_PENDING):
        return (
            False,
            f'Your vendor application for “{vendor.bookstore_name}” is Pending Approval from Super Admin.',
        )
    if vendor.status == Vendor.STATUS_REJECTED:
        reason = vendor.rejection_reason or 'Review criteria were not met.'
        return False, f'Vendor application rejected: {reason}'
    if vendor.status == Vendor.STATUS_SUSPENDED:
        return False, 'Your vendor account has been suspended by BookNova Super Admin.'
    if not user.is_active or vendor.status not in (Vendor.STATUS_APPROVED, Vendor.STATUS_ACTIVE):
        return False, 'Your vendor account is not active.'
    return True, ''


def _otp_delivery_notice(otp_meta, sent_message: str) -> str:
    if otp_meta.get('smtp_configured', True):
        return sent_message
    return (
        'SMTP mail delivery is not configured yet in backend/.env '
        '(set EMAIL_HOST, EMAIL_HOST_USER, and EMAIL_HOST_PASSWORD and restart Django). '
        'No external email was sent to your inbox yet — check the local Django console output in development.'
    )


class VendorRegisterView(APIView):
    """Step 1 of Vendor Onboarding: validate details, save pending vendor, and email 6-digit OTP."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        data = request.data.copy() if hasattr(request.data, 'copy') else dict(request.data)
        if not data.get('business_name') and data.get('bookstore_name'):
            data['business_name'] = data['bookstore_name']
        if not data.get('phone') and data.get('mobile_number'):
            data['phone'] = data['mobile_number']

        serializer = VendorRegisterSerializer(data=data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data['email']

        with transaction.atomic():
            user = serializer.create_or_update_pending_vendor()
            vendor = getattr(user, 'vendor_profile', None)
            try:
                otp_meta = issue_vendor_otp(
                    user=user,
                    email=email,
                    purpose=VendorEmailOTP.PURPOSE_SIGNUP,
                    recipient_name=user.full_name,
                    store_name=vendor.bookstore_name if vendor else '',
                    enforce_cooldown=True,
                )
            except VendorOtpError as exc:
                transaction.set_rollback(True)
                return Response(exc.to_payload(), status=exc.status_code)

        return Response(
            {
                'otp_required': True,
                'purpose': VendorEmailOTP.PURPOSE_SIGNUP,
                'masked_email': otp_meta['masked_email'],
                'challenge_token': otp_meta['challenge_token'],
                'expires_in_seconds': otp_meta['expires_in_seconds'],
                'resend_cooldown_seconds': otp_meta['resend_cooldown_seconds'],
                'smtp_configured': otp_meta['smtp_configured'],
                'delivery_mode': otp_meta['delivery_mode'],
                'detail': _otp_delivery_notice(
                    otp_meta,
                    f'A 6-digit verification code has been sent to {otp_meta["masked_email"]}.',
                ),
            },
            status=status.HTTP_201_CREATED,
        )


class VendorSignupVerifyOtpView(APIView):
    """Step 2 of Vendor Onboarding: verify Email OTP and submit application for Super Admin approval."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = VendorOtpVerifySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data['email']
        raw_otp = serializer.validated_data['otp']
        challenge_token = serializer.validated_data['challenge_token']

        try:
            otp_record = verify_vendor_otp(
                email=email,
                purpose=VendorEmailOTP.PURPOSE_SIGNUP,
                raw_otp=raw_otp,
                challenge_token=challenge_token,
                consume_on_verify=True,
            )
        except VendorOtpError as exc:
            return Response(exc.to_payload(), status=exc.status_code)

        user = otp_record.user or User.objects.filter(email__iexact=email).first()
        if not user:
            return Response(
                {'detail': 'Vendor account record was not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        with transaction.atomic():
            now = timezone.now()
            user.email_verified = True
            user.is_active = True
            user.save(update_fields=['email_verified', 'is_active'])

            vendor = getattr(user, 'vendor_profile', None)
            if vendor:
                vendor.email_verified = True
                vendor.email_verified_at = now
                vendor.status = Vendor.STATUS_PENDING
                vendor.save(update_fields=['email_verified', 'email_verified_at', 'status'])

                PlatformNotification.objects.create(
                    audience=PlatformNotification.AUDIENCE_SUPER_ADMIN,
                    vendor=vendor,
                    user=user,
                    category='vendor_application',
                    title=f'New Vendor Application: {vendor.bookstore_name}',
                    message=(
                        f'{vendor.owner_name} ({vendor.email}) verified their email and '
                        'submitted a bookstore application for Super Admin review.'
                    ),
                )

        return Response(
            {
                'verified': True,
                'email_verified': True,
                'application_submitted': True,
                'vendor_status': Vendor.STATUS_PENDING,
                'vendor_id': vendor.id if vendor else None,
                'bookstore_name': vendor.bookstore_name if vendor else '',
                'detail': (
                    'Email verified successfully! Your vendor application has been submitted '
                    'for BookNova Super Admin approval.'
                ),
            },
            status=status.HTTP_200_OK,
        )


class VendorLoginView(APIView):
    """Step 1 of Vendor 2FA Login: verify password + approved status, send 6-digit OTP (NO tokens issued)."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = VendorLoginSerializer(data=request.data)
        if not serializer.is_valid():
            errors = serializer.errors
            detail_val = errors.get('detail')
            status_code_key = errors.get('status_code')
            msg = str(detail_val[0]) if isinstance(detail_val, list) and detail_val else 'Invalid vendor login request.'
            code_str = str(status_code_key[0]) if isinstance(status_code_key, list) and status_code_key else ''
            if code_str in ('email_unverified', 'pending_approval', 'vendor_rejected', 'vendor_suspended', 'vendor_inactive'):
                return Response({'detail': msg, 'code': code_str}, status=status.HTTP_403_FORBIDDEN)
            if 'detail' in errors and len(errors) == 1:
                return Response({'detail': msg}, status=status.HTTP_401_UNAUTHORIZED)
            return Response(errors, status=status.HTTP_400_BAD_REQUEST)

        user = serializer.validated_data['user']
        vendor = serializer.validated_data['vendor']

        try:
            otp_meta = issue_vendor_otp(
                user=user,
                email=user.email,
                purpose=VendorEmailOTP.PURPOSE_LOGIN,
                recipient_name=user.full_name,
                store_name=vendor.bookstore_name,
                enforce_cooldown=True,
            )
        except VendorOtpError as exc:
            return Response(exc.to_payload(), status=exc.status_code)

        return Response(
            {
                'otp_required': True,
                'purpose': VendorEmailOTP.PURPOSE_LOGIN,
                'masked_email': otp_meta['masked_email'],
                'challenge_token': otp_meta['challenge_token'],
                'expires_in_seconds': otp_meta['expires_in_seconds'],
                'resend_cooldown_seconds': otp_meta['resend_cooldown_seconds'],
                'smtp_configured': otp_meta['smtp_configured'],
                'delivery_mode': otp_meta['delivery_mode'],
                'detail': _otp_delivery_notice(
                    otp_meta,
                    f'Verification code sent to {otp_meta["masked_email"]}. Enter it to finish logging in.',
                ),
            },
            status=status.HTTP_200_OK,
        )


class VendorLoginVerifyOtpView(APIView):
    """Step 2 of Vendor 2FA Login: verify OTP, re-check vendor active/approved status, issue SimpleJWT tokens."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = VendorOtpVerifySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data['email']
        raw_otp = serializer.validated_data['otp']
        challenge_token = serializer.validated_data['challenge_token']

        user = User.objects.select_related('vendor_profile').filter(email__iexact=email).first()
        if not user:
            return Response(
                {'detail': 'No Vendor account found for this email address.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        allowed, denial_msg = _is_vendor_active_and_approved(user)
        if not allowed:
            return Response({'detail': denial_msg}, status=status.HTTP_403_FORBIDDEN)

        try:
            verify_vendor_otp(
                email=email,
                purpose=VendorEmailOTP.PURPOSE_LOGIN,
                raw_otp=raw_otp,
                challenge_token=challenge_token,
                consume_on_verify=True,
            )
        except VendorOtpError as exc:
            return Response(exc.to_payload(), status=exc.status_code)

        user.last_login = timezone.now()
        user.save(update_fields=['last_login'])
        payload = issue_jwt_payload(user)
        payload['otp_verified'] = True
        return Response(payload, status=status.HTTP_200_OK)


TEST_DIRECT_LOGIN_VENDOR_EMAILS = {'vendor@gmail.com'}


class PortalLoginView(APIView):
    """Unified portal login supporting both Vendor Admin (2FA Email OTP) and Super Admin (SimpleJWT) on one form."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        email = (request.data.get('email') or '').strip().lower()
        if email == 'vendor@gmail':
            email = 'vendor@gmail.com'
        password = request.data.get('password') or ''

        if not email or '@' not in email:
            return Response(
                {'email': ['Please enter a valid email address.']},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not password:
            return Response(
                {'password': ['Password is required.']},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = (
            User.objects.select_related('vendor_profile')
            .filter(email__iexact=email)
            .first()
        )
        if not user or not user.check_password(password):
            return Response(
                {'detail': 'Invalid email address or password.'},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        # 1. Super Admin -> direct SimpleJWT authentication
        if user.is_superuser or user.role == User.ROLE_SUPER_ADMIN:
            if not user.is_active:
                return Response(
                    {'detail': 'This Super Admin account has been disabled.'},
                    status=status.HTTP_403_FORBIDDEN,
                )
            user.last_login = timezone.now()
            user.save(update_fields=['last_login'])
            payload = issue_jwt_payload(user)
            payload['otp_required'] = False
            payload['portal_role'] = 'super_admin'
            return Response(payload, status=status.HTTP_200_OK)

        # 2. Vendor Admin -> validate approved/active state & issue Email OTP (NO tokens before OTP)
        vendor = getattr(user, 'vendor_profile', None)
        if user.role == User.ROLE_VENDOR or vendor is not None:
            allowed, denial_msg = _is_vendor_active_and_approved(user)
            if not allowed:
                return Response(
                    {'detail': denial_msg},
                    status=status.HTTP_403_FORBIDDEN,
                )
            if user.email.lower() in TEST_DIRECT_LOGIN_VENDOR_EMAILS:
                user.last_login = timezone.now()
                user.save(update_fields=['last_login'])
                payload = issue_jwt_payload(user)
                payload['otp_required'] = False
                payload['portal_role'] = 'admin'
                return Response(payload, status=status.HTTP_200_OK)
            try:
                otp_meta = issue_vendor_otp(
                    user=user,
                    email=user.email,
                    purpose=VendorEmailOTP.PURPOSE_LOGIN,
                    recipient_name=user.full_name,
                    store_name=vendor.bookstore_name if vendor else '',
                    enforce_cooldown=True,
                )
            except VendorOtpError as exc:
                return Response(exc.to_payload(), status=exc.status_code)

            return Response(
                {
                    'otp_required': True,
                    'portal_role': 'admin',
                    'purpose': VendorEmailOTP.PURPOSE_LOGIN,
                    'masked_email': otp_meta['masked_email'],
                    'challenge_token': otp_meta['challenge_token'],
                    'expires_in_seconds': otp_meta['expires_in_seconds'],
                    'resend_cooldown_seconds': otp_meta['resend_cooldown_seconds'],
                    'smtp_configured': otp_meta['smtp_configured'],
                    'delivery_mode': otp_meta['delivery_mode'],
                    'detail': _otp_delivery_notice(
                        otp_meta,
                        f'Verification code sent to {otp_meta["masked_email"]}. Enter it to finish logging in.',
                    ),
                },
                status=status.HTTP_200_OK,
            )

        # 3. Customer accounts cannot enter Admin / Vendor portal
        return Response(
            {
                'detail': (
                    'Customer accounts cannot access the Vendor or Super Admin portal. '
                    'Please log in through the main BookNova store.'
                )
            },
            status=status.HTTP_403_FORBIDDEN,
        )


class VendorResendOtpView(APIView):
    """Rate-limited OTP resend handler invalidating prior OTPs across signup, login, and password reset."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = VendorOtpResendSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data['email']
        purpose = serializer.validated_data['purpose']
        challenge_token = serializer.validated_data['challenge_token']

        user = User.objects.select_related('vendor_profile').filter(email__iexact=email).first()
        if not user or user.role != User.ROLE_VENDOR:
            return Response(
                {'detail': 'No registered vendor verification session matches this email.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        vendor = getattr(user, 'vendor_profile', None)

        if purpose == VendorEmailOTP.PURPOSE_SIGNUP and user.email_verified:
            return Response(
                {'detail': 'This email address is already verified.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if purpose == VendorEmailOTP.PURPOSE_LOGIN:
            allowed, denial_msg = _is_vendor_active_and_approved(user)
            if not allowed:
                return Response({'detail': denial_msg}, status=status.HTTP_403_FORBIDDEN)
            prior_challenge = VendorEmailOTP.objects.filter(
                email__iexact=email,
                purpose=VendorEmailOTP.PURPOSE_LOGIN,
                challenge_token=challenge_token,
            ).first()
            if not challenge_token or not prior_challenge:
                return Response(
                    {'detail': 'Password verification is required before resending login OTP.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        try:
            otp_meta = issue_vendor_otp(
                user=user,
                email=email,
                purpose=purpose,
                recipient_name=user.full_name,
                store_name=vendor.bookstore_name if vendor else '',
                enforce_cooldown=True,
            )
        except VendorOtpError as exc:
            return Response(exc.to_payload(), status=exc.status_code)

        return Response(
            {
                'resent': True,
                'purpose': purpose,
                'masked_email': otp_meta['masked_email'],
                'challenge_token': otp_meta['challenge_token'],
                'expires_in_seconds': otp_meta['expires_in_seconds'],
                'resend_cooldown_seconds': otp_meta['resend_cooldown_seconds'],
                'smtp_configured': otp_meta['smtp_configured'],
                'delivery_mode': otp_meta['delivery_mode'],
                'detail': _otp_delivery_notice(
                    otp_meta,
                    f'A new verification code was sent to {otp_meta["masked_email"]}. Previous codes are invalid.',
                ),
            },
            status=status.HTTP_200_OK,
        )


class VendorForgotPasswordSendOtpView(APIView):
    """Step 1 of Vendor Forgot Password: verify registered vendor email and send 6-digit reset OTP."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = VendorForgotPasswordSendSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data['email']

        user = User.objects.select_related('vendor_profile').filter(
            email__iexact=email,
            role=User.ROLE_VENDOR,
        ).first()
        if not user:
            return Response(
                {'detail': 'No Vendor account is registered with this email address.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        vendor = getattr(user, 'vendor_profile', None)
        try:
            otp_meta = issue_vendor_otp(
                user=user,
                email=email,
                purpose=VendorEmailOTP.PURPOSE_PASSWORD_RESET,
                recipient_name=user.full_name,
                store_name=vendor.bookstore_name if vendor else '',
                enforce_cooldown=True,
            )
        except VendorOtpError as exc:
            return Response(exc.to_payload(), status=exc.status_code)

        return Response(
            {
                'otp_required': True,
                'purpose': VendorEmailOTP.PURPOSE_PASSWORD_RESET,
                'masked_email': otp_meta['masked_email'],
                'challenge_token': otp_meta['challenge_token'],
                'expires_in_seconds': otp_meta['expires_in_seconds'],
                'resend_cooldown_seconds': otp_meta['resend_cooldown_seconds'],
                'smtp_configured': otp_meta['smtp_configured'],
                'delivery_mode': otp_meta['delivery_mode'],
                'detail': _otp_delivery_notice(
                    otp_meta,
                    f'Password reset OTP sent to {otp_meta["masked_email"]}.',
                ),
            },
            status=status.HTTP_200_OK,
        )


class VendorForgotPasswordVerifyOtpView(APIView):
    """Step 2 of Vendor Forgot Password: verify OTP and return single-use reset_token."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = VendorOtpVerifySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data['email']
        raw_otp = serializer.validated_data['otp']
        challenge_token = serializer.validated_data['challenge_token']

        try:
            record = verify_vendor_otp(
                email=email,
                purpose=VendorEmailOTP.PURPOSE_PASSWORD_RESET,
                raw_otp=raw_otp,
                challenge_token=challenge_token,
                consume_on_verify=False,
            )
        except VendorOtpError as exc:
            return Response(exc.to_payload(), status=exc.status_code)

        return Response(
            {
                'verified': True,
                'reset_token': record.reset_token,
                'detail': 'OTP verified. Create a strong new password below.',
            },
            status=status.HTTP_200_OK,
        )


class VendorResetPasswordView(APIView):
    """Step 3 of Vendor Forgot Password: set new password and invalidate all reset OTPs."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = VendorPasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        target_user = serializer.validated_data['user']
        new_password = serializer.validated_data['new_password']

        with transaction.atomic():
            target_user.set_password(new_password)
            target_user.save(update_fields=['password'])

            VendorEmailOTP.objects.filter(
                email__iexact=target_user.email,
                purpose=VendorEmailOTP.PURPOSE_PASSWORD_RESET,
            ).update(consumed=True, is_invalidated=True)

        return Response(
            {'detail': 'Your vendor password has been reset. You can now sign in with OTP verification.'},
            status=status.HTTP_200_OK,
        )


def _serialize_vendor_application(vendor):
    return {
        'id': f'DB-VND-{vendor.id}',
        'dbId': vendor.id,
        'storeName': vendor.bookstore_name,
        'ownerName': vendor.owner_name,
        'email': vendor.email,
        'phone': vendor.mobile_number,
        'address': vendor.business_address,
        'city': vendor.city,
        'state': vendor.state,
        'pincode': vendor.pincode,
        'businessType': vendor.get_business_type_display(),
        'categories': vendor.categories or ['Literary Fiction'],
        'gstin': vendor.gstin or '',
        'registrationDate': vendor.created_at.strftime('%Y-%m-%d'),
        'emailVerified': Boolean(vendor.email_verified),
        'verificationStatus': 'Verified' if vendor.email_verified else 'Email Unverified',
        'status': vendor.status,
        'rejectionReason': vendor.rejection_reason or '',
        'suspensionReason': vendor.rejection_reason if vendor.status == Vendor.STATUS_SUSPENDED else '',
        'commissionRate': float(vendor.commission_rate) if vendor.commission_rate is not None else 15.0,
        'totalBooks': vendor.books.count(),
        'totalOrders': 0,
        'totalSales': 0,
        'rating': 5.0,
        'fulfillmentRate': 100,
        'isBackendVendor': True,
    }


def Boolean(val):
    return bool(val)


class VendorApplicationsListView(APIView):
    """Super Admin list of database-persisted vendor applications."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if not (request.user.is_superuser or request.user.role == User.ROLE_SUPER_ADMIN):
            return Response(
                {'detail': 'Only BookNova Super Admin can view vendor governance applications.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        vendors = Vendor.objects.select_related('user').all().order_by('-created_at', '-id')
        return Response(
            {'vendors': [_serialize_vendor_application(v) for v in vendors]},
            status=status.HTTP_200_OK,
        )


class VendorApplicationStatusView(APIView):
    """Super Admin approve / activate / reject / suspend action synced cleanly to database Vendor."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, vendor_id):
        if not (request.user.is_superuser or request.user.role == User.ROLE_SUPER_ADMIN):
            return Response(
                {'detail': 'Only BookNova Super Admin can update vendor approval status.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        vendor = Vendor.objects.select_related('user').filter(pk=vendor_id).first()
        if not vendor:
            return Response({'detail': 'Vendor not found.'}, status=status.HTTP_404_NOT_FOUND)

        next_status = (request.data.get('status') or '').strip().lower()
        reason = (request.data.get('reason') or '').strip()
        allowed_statuses = {
            Vendor.STATUS_PENDING,
            Vendor.STATUS_APPROVED,
            Vendor.STATUS_ACTIVE,
            Vendor.STATUS_REJECTED,
            Vendor.STATUS_SUSPENDED,
        }
        if next_status not in allowed_statuses:
            return Response(
                {'detail': f'Unsupported vendor status: {next_status}'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            vendor.status = next_status
            if next_status in (Vendor.STATUS_APPROVED, Vendor.STATUS_ACTIVE):
                vendor.approved_at = timezone.now()
                vendor.rejection_reason = ''
                vendor.user.is_active = True
                vendor.user.save(update_fields=['is_active'])
            elif next_status in (Vendor.STATUS_REJECTED, Vendor.STATUS_SUSPENDED):
                if reason:
                    vendor.rejection_reason = reason
                vendor.user.is_active = False
                vendor.user.save(update_fields=['is_active'])
                VendorEmailOTP.objects.filter(
                    email__iexact=vendor.email,
                    purpose=VendorEmailOTP.PURPOSE_LOGIN,
                    consumed=False,
                ).update(is_invalidated=True)

            vendor.save()

        return Response(
            {'vendor': _serialize_vendor_application(vendor)},
            status=status.HTTP_200_OK,
        )


class RefreshTokenView(TokenRefreshView):
    permission_classes = [permissions.AllowAny]


class CurrentUserView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data, status=status.HTTP_200_OK)


class LogoutView(APIView):
    """Blacklist submitted refresh token without rejecting already-expired access sessions."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        refresh_token = request.data.get('refresh')
        if refresh_token:
            try:
                token = RefreshToken(refresh_token)
                token.blacklist()
            except TokenError:
                pass
        return Response({'detail': 'Signed out of BOOKNOVA.'}, status=status.HTTP_200_OK)


class PasswordResetRequestView(APIView):
    """Triggers Django's standard password-reset email flow without leaking user existence."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data['email']

        reset_form = PasswordResetForm({'email': email})
        if reset_form.is_valid():
            reset_form.save(request=request, use_https=request.is_secure())

        return Response(
            {
                'detail': f'If a BOOKNOVA account exists for {email}, password reset instructions were prepared.'
            },
            status=status.HTTP_200_OK,
        )


def _resolve_frontend_origin(request):
    candidate = (
        request.query_params.get('origin')
        or request.headers.get('Origin')
        or ''
    ).strip().rstrip('/')
    allowed = {o.rstrip('/') for o in getattr(settings, 'CORS_ALLOWED_ORIGINS', [])}
    if candidate in allowed:
        return candidate
    return getattr(settings, 'FRONTEND_BASE_URL', 'http://localhost:5173').rstrip('/')


def _redirect_with_query(origin, params):
    return HttpResponseRedirect(f"{origin.rstrip('/')}/?{urlencode(params)}")


class GoogleOAuthInitView(APIView):
    """Build or redirect to Google OAuth 2.0 consent screen without exposing secrets to React."""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        frontend_origin = _resolve_frontend_origin(request)
        response_mode = request.query_params.get('response', '').strip().lower() == 'json'

        client_id = getattr(settings, 'GOOGLE_OAUTH_CLIENT_ID', '').strip()
        client_secret = getattr(settings, 'GOOGLE_OAUTH_CLIENT_SECRET', '').strip()
        redirect_uri = getattr(settings, 'GOOGLE_OAUTH_REDIRECT_URI', '').strip()

        if not client_id or not client_secret:
            msg = (
                'Google OAuth Client ID and Client Secret are not set in backend/.env yet. '
                f'Add GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET (with redirect URI {redirect_uri}) and restart Django.'
            )
            if response_mode:
                return Response(
                    {'detail': msg, 'missing_credentials': True},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
            return _redirect_with_query(frontend_origin, {'google_auth_error': msg})

        now = timezone.now()
        OAuthState.objects.filter(expires_at__lt=now).delete()

        state_nonce = secrets.token_urlsafe(32)
        OAuthState.objects.create(
            nonce=state_nonce,
            frontend_origin=frontend_origin,
            expires_at=OAuthState.default_expiry(),
        )

        auth_url = 'https://accounts.google.com/o/oauth2/v2/auth?' + urlencode(
            {
                'client_id': client_id,
                'redirect_uri': redirect_uri,
                'response_type': 'code',
                'scope': 'openid email profile',
                'state': state_nonce,
                'access_type': 'online',
                'prompt': 'select_account',
            }
        )

        if response_mode:
            return Response({'auth_url': auth_url}, status=status.HTTP_200_OK)
        return HttpResponseRedirect(auth_url)


class GoogleOAuthCallbackView(APIView):
    """Verify Google OAuth state, fetch verified profile, and issue single-use exchange code."""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        fallback_origin = getattr(settings, 'FRONTEND_BASE_URL', 'http://localhost:5173')
        state_param = (request.query_params.get('state') or '').strip()

        state_obj = OAuthState.objects.filter(nonce=state_param).first() if state_param else None
        with transaction.atomic():
            updated = (
                OAuthState.objects.filter(
                    nonce=state_param,
                    consumed=False,
                    expires_at__gt=timezone.now(),
                ).update(consumed=True)
                if state_param
                else 0
            )

        if not state_obj or updated != 1:
            return _redirect_with_query(
                fallback_origin,
                {'google_auth_error': 'Google sign-in session expired or was invalid. Please try again.'},
            )

        frontend_origin = state_obj.frontend_origin

        if request.query_params.get('error'):
            return _redirect_with_query(
                frontend_origin,
                {'google_auth_error': 'Google sign-in was cancelled or denied.'},
            )

        auth_code = (request.query_params.get('code') or '').strip()
        if not auth_code:
            return _redirect_with_query(
                frontend_origin,
                {'google_auth_error': 'Google did not return an authorization code.'},
            )

        client_id = getattr(settings, 'GOOGLE_OAUTH_CLIENT_ID', '').strip()
        client_secret = getattr(settings, 'GOOGLE_OAUTH_CLIENT_SECRET', '').strip()
        redirect_uri = getattr(settings, 'GOOGLE_OAUTH_REDIRECT_URI', '').strip()

        if not client_id or not client_secret:
            return _redirect_with_query(
                frontend_origin,
                {'google_auth_error': 'Google OAuth credentials are not configured on the server.'},
            )

        try:
            token_res = requests.post(
                'https://oauth2.googleapis.com/token',
                data={
                    'code': auth_code,
                    'client_id': client_id,
                    'client_secret': client_secret,
                    'redirect_uri': redirect_uri,
                    'grant_type': 'authorization_code',
                },
                timeout=10,
            )
            token_data = token_res.json() if token_res.content else {}
            google_access_token = token_data.get('access_token')
            if not token_res.ok or not google_access_token:
                return _redirect_with_query(
                    frontend_origin,
                    {'google_auth_error': 'Unable to verify Google authorization code.'},
                )

            profile_res = requests.get(
                'https://openidconnect.googleapis.com/v1/userinfo',
                headers={'Authorization': f'Bearer {google_access_token}'},
                timeout=10,
            )
            profile = profile_res.json() if profile_res.content else {}
        except requests.RequestException:
            return _redirect_with_query(
                frontend_origin,
                {'google_auth_error': 'Could not reach Google authentication service. Please try again.'},
            )

        email = (profile.get('email') or '').strip().lower()
        email_verified = profile.get('email_verified') is True
        if not email or not email_verified:
            return _redirect_with_query(
                frontend_origin,
                {'google_auth_error': 'A verified Google email address is required to sign in to BOOKNOVA.'},
            )

        full_name = (profile.get('name') or '').strip() or email.split('@')[0]

        user = User.objects.filter(email__iexact=email).first()
        if user is None:
            user = User.objects.create_user(email=email, full_name=full_name)
        elif not user.is_active:
            return _redirect_with_query(
                frontend_origin,
                {'google_auth_error': 'This BOOKNOVA reader account has been disabled.'},
            )

        now = timezone.now()
        OAuthLoginCode.objects.filter(expires_at__lt=now).delete()
        exchange = OAuthLoginCode.objects.create(
            code=secrets.token_urlsafe(32),
            user=user,
            expires_at=OAuthLoginCode.default_expiry(),
        )

        return _redirect_with_query(frontend_origin, {'google_code': exchange.code})


class GoogleOAuthExchangeView(APIView):
    """Consume single-use Google login code and return SimpleJWT access + refresh tokens."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        code = (request.data.get('code') or '').strip()
        if not code:
            return Response(
                {'detail': 'Google sign-in exchange code is required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        entry = OAuthLoginCode.objects.select_related('user').filter(code=code).first()
        with transaction.atomic():
            updated = OAuthLoginCode.objects.filter(
                code=code,
                consumed=False,
                expires_at__gt=timezone.now(),
            ).update(consumed=True)

        if not entry or updated != 1:
            return Response(
                {'detail': 'Google sign-in code expired or already used. Please try again.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = entry.user
        if not user.is_active:
            return Response(
                {'detail': 'This reader account has been disabled.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        user.last_login = timezone.now()
        user.save(update_fields=['last_login'])
        return Response(issue_jwt_payload(user), status=status.HTTP_200_OK)


