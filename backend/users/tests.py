from unittest.mock import Mock, patch
from urllib.parse import parse_qs, urlparse
from django.test import override_settings
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase
from .models import User


class JwtAuthApiTests(APITestCase):
    def setUp(self):
        self.register_url = reverse('auth-register')
        self.login_url = reverse('auth-login')
        self.refresh_url = reverse('auth-token-refresh')
        self.me_url = reverse('auth-me')
        self.logout_url = reverse('auth-logout')
        self.reset_url = reverse('auth-password-reset')

        self.valid_payload = {
            'full_name': 'Aarav Mehta',
            'email': 'Reader@BookNova.in',
            'password': 'BookNova#2026Pass',
            'password_confirm': 'BookNova#2026Pass',
        }

    def test_register_issues_jwt_pair_and_persists_reader(self):
        response = self.client.post(self.register_url, self.valid_payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIn('access', response.data)
        self.assertIn('refresh', response.data)
        self.assertEqual(response.data['user']['email'], 'reader@booknova.in')
        self.assertEqual(response.data['user']['full_name'], 'Aarav Mehta')

        user = User.objects.get(email='reader@booknova.in')
        self.assertTrue(user.check_password('BookNova#2026Pass'))

    def test_duplicate_email_case_insensitive_and_password_mismatch_rejected(self):
        self.client.post(self.register_url, self.valid_payload, format='json')

        dup = self.client.post(
            self.register_url,
            {**self.valid_payload, 'email': 'reader@booknova.in'},
            format='json',
        )
        self.assertEqual(dup.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('email', dup.data)

        mismatch = self.client.post(
            self.register_url,
            {
                'full_name': 'Meera Nair',
                'email': 'meera@booknova.in',
                'password': 'BookNova#2026Pass',
                'password_confirm': 'DifferentPass#99',
            },
            format='json',
        )
        self.assertEqual(mismatch.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('password_confirm', mismatch.data)

    def test_login_me_refresh_and_logout_blacklist_flow(self):
        self.client.post(self.register_url, self.valid_payload, format='json')

        bad_login = self.client.post(
            self.login_url,
            {'email': 'reader@booknova.in', 'password': 'WrongPassword!'},
            format='json',
        )
        self.assertEqual(bad_login.status_code, status.HTTP_401_UNAUTHORIZED)

        unauth_me = self.client.get(self.me_url)
        self.assertEqual(unauth_me.status_code, status.HTTP_401_UNAUTHORIZED)

        login_res = self.client.post(
            self.login_url,
            {'email': 'READER@BOOKNOVA.IN', 'password': 'BookNova#2026Pass'},
            format='json',
        )
        self.assertEqual(login_res.status_code, status.HTTP_200_OK)
        access_token = login_res.data['access']
        refresh_token = login_res.data['refresh']

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access_token}')
        me_res = self.client.get(self.me_url)
        self.assertEqual(me_res.status_code, status.HTTP_200_OK)
        self.assertEqual(me_res.data['email'], 'reader@booknova.in')

        refresh_res = self.client.post(
            self.refresh_url,
            {'refresh': refresh_token},
            format='json',
        )
        self.assertEqual(refresh_res.status_code, status.HTTP_200_OK)
        rotated_refresh = refresh_res.data['refresh']
        self.assertNotEqual(rotated_refresh, refresh_token)

        logout_res = self.client.post(
            self.logout_url,
            {'refresh': rotated_refresh},
            format='json',
        )
        self.assertEqual(logout_res.status_code, status.HTTP_200_OK)

        reuse_res = self.client.post(
            self.refresh_url,
            {'refresh': rotated_refresh},
            format='json',
        )
        self.assertEqual(reuse_res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_login_handles_mixed_case_stored_email_and_disabled_account(self):
        user = User(email='MixedCase@BookNova.in', full_name='Mixed Case', is_active=True)
        user.set_password('BookNova#2026Pass')
        user.save()

        ok_res = self.client.post(
            self.login_url,
            {'email': 'mixedcase@booknova.in', 'password': 'BookNova#2026Pass'},
            format='json',
        )
        self.assertEqual(ok_res.status_code, status.HTTP_200_OK)
        self.assertIn('access', ok_res.data)

        user.is_active = False
        user.save(update_fields=['is_active'])
        disabled_res = self.client.post(
            self.login_url,
            {'email': 'mixedcase@booknova.in', 'password': 'BookNova#2026Pass'},
            format='json',
        )
        self.assertEqual(disabled_res.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertIn('disabled', str(disabled_res.data.get('detail', '')).lower())

    def test_password_reset_returns_safe_confirmation(self):
        self.client.post(self.register_url, self.valid_payload, format='json')
        res = self.client.post(
            self.reset_url,
            {'email': 'reader@booknova.in'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('detail', res.data)

        unknown_res = self.client.post(
            self.reset_url,
            {'email': 'nobody@booknova.in'},
            format='json',
        )
        self.assertEqual(unknown_res.status_code, status.HTTP_200_OK)
        self.assertIn('detail', unknown_res.data)

    @override_settings(GOOGLE_OAUTH_CLIENT_ID='', GOOGLE_OAUTH_CLIENT_SECRET='')
    def test_google_oauth_reports_missing_credentials_cleanly(self):
        init_url = reverse('auth-google-init')
        res = self.client.get(init_url, {'response': 'json', 'origin': 'http://localhost:5173'})
        self.assertEqual(res.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
        self.assertTrue(res.data.get('missing_credentials'))

    @override_settings(
        GOOGLE_OAUTH_CLIENT_ID='test-google-client-id',
        GOOGLE_OAUTH_CLIENT_SECRET='test-google-client-secret',
        GOOGLE_OAUTH_REDIRECT_URI='http://127.0.0.1:8000/api/auth/google/callback/',
    )
    @patch('users.views.requests.get')
    @patch('users.views.requests.post')
    def test_google_oauth_callback_and_single_use_jwt_exchange(self, mock_post, mock_get):
        init_res = self.client.get(
            reverse('auth-google-init'),
            {'response': 'json', 'origin': 'http://localhost:5173'},
        )
        self.assertEqual(init_res.status_code, status.HTTP_200_OK)
        auth_url = init_res.data['auth_url']
        parsed_auth = urlparse(auth_url)
        state_val = parse_qs(parsed_auth.query)['state'][0]

        token_resp = Mock(ok=True, content=b'{}')
        token_resp.json.return_value = {'access_token': 'google-access-abc'}
        mock_post.return_value = token_resp

        profile_resp = Mock(ok=True, content=b'{}')
        profile_resp.json.return_value = {
            'email': 'GoogleReader@BookNova.in',
            'email_verified': True,
            'name': 'Google Reader',
        }
        mock_get.return_value = profile_resp

        cb_res = self.client.get(
            reverse('auth-google-callback'),
            {'code': 'google-auth-code-123', 'state': state_val},
        )
        self.assertEqual(cb_res.status_code, status.HTTP_302_FOUND)
        redirect_query = parse_qs(urlparse(cb_res['Location']).query)
        self.assertIn('google_code', redirect_query)
        exchange_code = redirect_query['google_code'][0]

        exchange_res = self.client.post(
            reverse('auth-google-exchange'),
            {'code': exchange_code},
            format='json',
        )
        self.assertEqual(exchange_res.status_code, status.HTTP_200_OK)
        self.assertIn('access', exchange_res.data)
        self.assertIn('refresh', exchange_res.data)
        self.assertEqual(exchange_res.data['user']['email'], 'googlereader@booknova.in')

        replay_res = self.client.post(
            reverse('auth-google-exchange'),
            {'code': exchange_code},
            format='json',
        )
        self.assertEqual(replay_res.status_code, status.HTTP_400_BAD_REQUEST)


@override_settings(
    EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
    VENDOR_OTP_EXPIRY_SECONDS=300,
    VENDOR_OTP_RESEND_COOLDOWN_SECONDS=45,
    VENDOR_OTP_MAX_ATTEMPTS=5,
)
class VendorEmailOtpWorkflowTests(APITestCase):
    def setUp(self):
        from store.models import Vendor
        self.Vendor = Vendor
        self.reg_url = reverse('vendor-register')
        self.signup_verify_url = reverse('vendor-signup-verify-otp')
        self.login_url = reverse('vendor-login')
        self.login_verify_url = reverse('vendor-login-verify-otp')
        self.resend_url = reverse('vendor-otp-resend')
        self.forgot_send_url = reverse('vendor-forgot-send-otp')
        self.forgot_verify_url = reverse('vendor-forgot-verify-otp')
        self.forgot_reset_url = reverse('vendor-forgot-reset')

        self.super_admin = User.objects.create_user(
            email='superadmin@booknova.in',
            full_name='Vikramaditya Rao',
            password='SuperAdmin#2026Pass',
            role=User.ROLE_SUPER_ADMIN,
            is_staff=True,
            is_superuser=True,
            email_verified=True,
        )

        self.vendor_payload = {
            'full_name': 'Meera Iyer',
            'business_name': 'Malabar Literary Co.',
            'email': 'Meera.Vendor@BookNova.in',
            'phone': '+91 98451 22310',
            'password': 'VendorSecure#2026',
            'password_confirm': 'VendorSecure#2026',
        }

    def _extract_last_otp(self):
        import re
        from django.core import mail
        self.assertGreater(len(mail.outbox), 0)
        body = mail.outbox[-1].body
        match = re.search(r'BookNova 6-digit OTP:\s*(\d{6})', body)
        self.assertIsNotNone(match, f'OTP not found in email body: {body}')
        return match.group(1)

    def _register_and_verify_vendor(self):
        from users.models import VendorEmailOTP
        reg_res = self.client.post(self.reg_url, self.vendor_payload, format='json')
        self.assertEqual(reg_res.status_code, status.HTTP_201_CREATED)
        self.assertTrue(reg_res.data['otp_required'])
        self.assertNotIn('access', reg_res.data)
        self.assertNotIn('otp', reg_res.data)

        raw_otp = self._extract_last_otp()
        record = VendorEmailOTP.objects.get(
            email='meera.vendor@booknova.in',
            purpose=VendorEmailOTP.PURPOSE_SIGNUP,
        )
        # Ensure OTP is cryptographically hashed and never stored plaintext
        self.assertNotEqual(record.otp_hash, raw_otp)
        self.assertNotIn(raw_otp, record.otp_hash)

        verify_res = self.client.post(
            self.signup_verify_url,
            {
                'email': 'meera.vendor@booknova.in',
                'otp': raw_otp,
                'challenge_token': reg_res.data['challenge_token'],
            },
            format='json',
        )
        self.assertEqual(verify_res.status_code, status.HTTP_200_OK)
        self.assertTrue(verify_res.data['email_verified'])
        self.assertTrue(verify_res.data['application_submitted'])
        self.assertEqual(verify_res.data['vendor_status'], self.Vendor.STATUS_PENDING)
        return verify_res.data['vendor_id']

    def test_vendor_signup_otp_approval_and_2fa_login_flow(self):
        vendor_id = self._register_and_verify_vendor()

        # Duplicate registration with same verified email must fail
        dup_res = self.client.post(self.reg_url, self.vendor_payload, format='json')
        self.assertEqual(dup_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('email', dup_res.data)

        # Unapproved (pending_approval) vendor login is rejected without sending OTP
        pending_login = self.client.post(
            self.login_url,
            {'email': 'meera.vendor@booknova.in', 'password': 'VendorSecure#2026'},
            format='json',
        )
        self.assertEqual(pending_login.status_code, status.HTTP_403_FORBIDDEN)

        # Direct non-OTP customer login endpoint must reject vendor accounts without issuing tokens
        bypass_res = self.client.post(
            reverse('auth-login'),
            {'email': 'meera.vendor@booknova.in', 'password': 'VendorSecure#2026'},
            format='json',
        )
        self.assertEqual(bypass_res.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertNotIn('access', bypass_res.data)
        self.assertNotIn('refresh', bypass_res.data)

        # Super Admin approves & activates vendor application via backend governance endpoint
        self.client.force_authenticate(self.super_admin)
        approve_res = self.client.post(
            reverse('vendor-application-status', args=[vendor_id]),
            {'status': 'active'},
            format='json',
        )
        self.assertEqual(approve_res.status_code, status.HTTP_200_OK)
        self.client.force_authenticate(None)

        # Step 1 login sends OTP and issues NO JWT tokens yet
        login_step1 = self.client.post(
            self.login_url,
            {'email': 'meera.vendor@booknova.in', 'password': 'VendorSecure#2026'},
            format='json',
        )
        self.assertEqual(login_step1.status_code, status.HTTP_200_OK)
        self.assertTrue(login_step1.data['otp_required'])
        self.assertNotIn('access', login_step1.data)
        self.assertNotIn('refresh', login_step1.data)

        login_otp = self._extract_last_otp()

        # Incorrect OTP rejected with remaining attempt counter
        wrong_res = self.client.post(
            self.login_verify_url,
            {
                'email': 'meera.vendor@booknova.in',
                'otp': '000000' if login_otp != '000000' else '111111',
                'challenge_token': login_step1.data['challenge_token'],
            },
            format='json',
        )
        self.assertEqual(wrong_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(wrong_res.data['remaining_attempts'], 4)

        # Correct OTP issues SimpleJWT tokens + authenticated access to /api/auth/me/
        login_step2 = self.client.post(
            self.login_verify_url,
            {
                'email': 'meera.vendor@booknova.in',
                'otp': login_otp,
                'challenge_token': login_step1.data['challenge_token'],
            },
            format='json',
        )
        self.assertEqual(login_step2.status_code, status.HTTP_200_OK)
        self.assertTrue(login_step2.data['otp_verified'])
        self.assertIn('access', login_step2.data)
        self.assertIn('refresh', login_step2.data)
        self.assertEqual(login_step2.data['user']['role'], User.ROLE_VENDOR)

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {login_step2.data["access"]}')
        me_res = self.client.get(reverse('auth-me'))
        self.assertEqual(me_res.status_code, status.HTTP_200_OK)
        self.assertEqual(me_res.data['email'], 'meera.vendor@booknova.in')

    def test_otp_expiry_max_attempts_resend_and_suspended_vendor(self):
        from datetime import timedelta
        from django.utils import timezone
        from users.models import VendorEmailOTP

        vendor_id = self._register_and_verify_vendor()
        vendor = self.Vendor.objects.get(pk=vendor_id)
        vendor.status = self.Vendor.STATUS_ACTIVE
        vendor.save(update_fields=['status'])

        # Resend cooldown + prior OTP invalidation on login
        step1 = self.client.post(
            self.login_url,
            {'email': 'meera.vendor@booknova.in', 'password': 'VendorSecure#2026'},
            format='json',
        )
        self.assertEqual(step1.status_code, status.HTTP_200_OK)
        first_otp = self._extract_last_otp()

        # Immediate resend inside cooldown returns 429
        cooldown_res = self.client.post(
            self.resend_url,
            {
                'email': 'meera.vendor@booknova.in',
                'purpose': VendorEmailOTP.PURPOSE_LOGIN,
                'challenge_token': step1.data['challenge_token'],
            },
            format='json',
        )
        self.assertEqual(cooldown_res.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

        # Simulate elapsed cooldown -> resend succeeds & invalidates old OTP
        VendorEmailOTP.objects.filter(
            challenge_token=step1.data['challenge_token']
        ).update(resend_available_at=timezone.now() - timedelta(seconds=5))

        resend_ok = self.client.post(
            self.resend_url,
            {
                'email': 'meera.vendor@booknova.in',
                'purpose': VendorEmailOTP.PURPOSE_LOGIN,
                'challenge_token': step1.data['challenge_token'],
            },
            format='json',
        )
        self.assertEqual(resend_ok.status_code, status.HTTP_200_OK)
        second_otp = self._extract_last_otp()

        old_otp_try = self.client.post(
            self.login_verify_url,
            {
                'email': 'meera.vendor@booknova.in',
                'otp': first_otp,
                'challenge_token': step1.data['challenge_token'],
            },
            format='json',
        )
        self.assertEqual(old_otp_try.status_code, status.HTTP_400_BAD_REQUEST)

        # 5 incorrect attempts on active challenge lock it permanently
        bad_code = '999999' if second_otp != '999999' else '888888'
        for attempt in range(4):
            r = self.client.post(
                self.login_verify_url,
                {
                    'email': 'meera.vendor@booknova.in',
                    'otp': bad_code,
                    'challenge_token': resend_ok.data['challenge_token'],
                },
                format='json',
            )
            self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)
        fifth = self.client.post(
            self.login_verify_url,
            {
                'email': 'meera.vendor@booknova.in',
                'otp': bad_code,
                'challenge_token': resend_ok.data['challenge_token'],
            },
            format='json',
        )
        self.assertEqual(fifth.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

        # Expired OTP rejected cleanly
        VendorEmailOTP.objects.filter(
            email='meera.vendor@booknova.in',
            purpose=VendorEmailOTP.PURPOSE_LOGIN,
        ).update(resend_available_at=timezone.now() - timedelta(seconds=5))

        step1_b = self.client.post(
            self.login_url,
            {'email': 'meera.vendor@booknova.in', 'password': 'VendorSecure#2026'},
            format='json',
        )
        self.assertEqual(step1_b.status_code, status.HTTP_200_OK)
        fresh_otp = self._extract_last_otp()
        VendorEmailOTP.objects.filter(
            challenge_token=step1_b.data['challenge_token']
        ).update(expires_at=timezone.now() - timedelta(seconds=10))

        expired_res = self.client.post(
            self.login_verify_url,
            {
                'email': 'meera.vendor@booknova.in',
                'otp': fresh_otp,
                'challenge_token': step1_b.data['challenge_token'],
            },
            format='json',
        )
        self.assertEqual(expired_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(expired_res.data['code'], 'otp_expired')

        # Suspended vendor login rejected
        vendor.status = self.Vendor.STATUS_SUSPENDED
        vendor.save(update_fields=['status'])
        susp_res = self.client.post(
            self.login_url,
            {'email': 'meera.vendor@booknova.in', 'password': 'VendorSecure#2026'},
            format='json',
        )
        self.assertEqual(susp_res.status_code, status.HTTP_403_FORBIDDEN)

    def test_vendor_forgot_password_otp_flow(self):
        from users.models import VendorEmailOTP
        vendor_id = self._register_and_verify_vendor()
        vendor = self.Vendor.objects.get(pk=vendor_id)
        vendor.status = self.Vendor.STATUS_ACTIVE
        vendor.save(update_fields=['status'])

        forgot_res = self.client.post(
            self.forgot_send_url,
            {'email': 'meera.vendor@booknova.in'},
            format='json',
        )
        self.assertEqual(forgot_res.status_code, status.HTTP_200_OK)
        reset_otp = self._extract_last_otp()

        verify_res = self.client.post(
            self.forgot_verify_url,
            {
                'email': 'meera.vendor@booknova.in',
                'otp': reset_otp,
                'challenge_token': forgot_res.data['challenge_token'],
            },
            format='json',
        )
        self.assertEqual(verify_res.status_code, status.HTTP_200_OK)
        self.assertTrue(verify_res.data['verified'])
        reset_token = verify_res.data['reset_token']

        reset_res = self.client.post(
            self.forgot_reset_url,
            {
                'email': 'meera.vendor@booknova.in',
                'reset_token': reset_token,
                'new_password': 'BrandNewVendor#999',
                'confirm_password': 'BrandNewVendor#999',
            },
            format='json',
        )
        self.assertEqual(reset_res.status_code, status.HTTP_200_OK)

        # Previous password-reset OTPs are invalidated & consumed
        remaining_valid = VendorEmailOTP.objects.filter(
            email='meera.vendor@booknova.in',
            purpose=VendorEmailOTP.PURPOSE_PASSWORD_RESET,
            is_invalidated=False,
        ).count()
        self.assertEqual(remaining_valid, 0)

        # Old password rejected, new password initiates login OTP cleanly
        old_pw_res = self.client.post(
            self.login_url,
            {'email': 'meera.vendor@booknova.in', 'password': 'VendorSecure#2026'},
            format='json',
        )
        self.assertEqual(old_pw_res.status_code, status.HTTP_401_UNAUTHORIZED)

        new_pw_res = self.client.post(
            self.login_url,
            {'email': 'meera.vendor@booknova.in', 'password': 'BrandNewVendor#999'},
            format='json',
        )
        self.assertEqual(new_pw_res.status_code, status.HTTP_200_OK)
        self.assertTrue(new_pw_res.data['otp_required'])

    @override_settings(
        EMAIL_BACKEND='django.core.mail.backends.console.EmailBackend',
    )
    def test_console_backend_reports_missing_smtp_without_exposing_otp(self):
        res = self.client.post(
            self.reg_url,
            {**self.vendor_payload, 'email': 'console.check@booknova.in'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertFalse(res.data['smtp_configured'])
        self.assertEqual(res.data['delivery_mode'], 'console')
        self.assertNotIn('otp', res.data)

    @override_settings(
        EMAIL_BACKEND='django.core.mail.backends.smtp.EmailBackend',
        EMAIL_HOST='smtp.gmail.com',
        EMAIL_HOST_USER='',
        EMAIL_HOST_PASSWORD='',
    )
    def test_smtp_backend_without_credentials_returns_503(self):
        res = self.client.post(
            self.reg_url,
            {**self.vendor_payload, 'email': 'smtp.missing@booknova.in'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
        self.assertEqual(res.data['code'], 'smtp_credentials_missing')

    def test_unified_portal_login_routes_super_admin_vendor_and_rejects_customer(self):
        portal_login_url = reverse('portal-login')

        # 1. Super Admin receives direct JWT tokens cleanly from unified form
        super_res = self.client.post(
            portal_login_url,
            {'email': 'superadmin@booknova.in', 'password': 'SuperAdmin#2026Pass'},
            format='json',
        )
        self.assertEqual(super_res.status_code, status.HTTP_200_OK)
        self.assertFalse(super_res.data['otp_required'])
        self.assertEqual(super_res.data['portal_role'], 'super_admin')
        self.assertIn('access', super_res.data)

        # 2. Active Vendor triggers 2FA Email OTP without premature tokens
        vendor_id = self._register_and_verify_vendor()
        vendor = self.Vendor.objects.get(pk=vendor_id)
        vendor.status = self.Vendor.STATUS_ACTIVE
        vendor.save(update_fields=['status'])

        vendor_step1 = self.client.post(
            portal_login_url,
            {'email': 'meera.vendor@booknova.in', 'password': 'VendorSecure#2026'},
            format='json',
        )
        self.assertEqual(vendor_step1.status_code, status.HTTP_200_OK)
        self.assertTrue(vendor_step1.data['otp_required'])
        self.assertEqual(vendor_step1.data['portal_role'], 'admin')
        self.assertNotIn('access', vendor_step1.data)

        # 3. Customer account rejected cleanly on unified portal login
        User.objects.create_user(
            email='customer.reader@booknova.in',
            full_name='Reader One',
            password='ReaderPass#2026',
            role=User.ROLE_CUSTOMER,
        )
        cust_res = self.client.post(
            portal_login_url,
            {'email': 'customer.reader@booknova.in', 'password': 'ReaderPass#2026'},
            format='json',
        )
        self.assertEqual(cust_res.status_code, status.HTTP_403_FORBIDDEN)

        # 4. Seeded test portal accounts (vendor@gmail / vendor@gmail.com & admin@gmail.com)
        from django.core.management import call_command

        call_command('seed_portal_accounts', reset_passwords=True)

        for vendor_email in ('vendor@gmail', 'vendor@gmail.com'):
            v_res = self.client.post(
                portal_login_url,
                {'email': vendor_email, 'password': 'vendor@1234'},
                format='json',
            )
            self.assertEqual(v_res.status_code, status.HTTP_200_OK)
            self.assertFalse(v_res.data['otp_required'])
            self.assertEqual(v_res.data['portal_role'], 'admin')
            self.assertIn('access', v_res.data)

        a_res = self.client.post(
            portal_login_url,
            {'email': 'admin@gmail.com', 'password': 'admin@1234'},
            format='json',
        )
        self.assertEqual(a_res.status_code, status.HTTP_200_OK)
        self.assertFalse(a_res.data['otp_required'])
        self.assertEqual(a_res.data['portal_role'], 'super_admin')
        self.assertIn('access', a_res.data)



