"""Idempotent management command to seed BookNova sample Customer, Vendor, and Super Admin accounts."""
from decimal import Decimal
import os
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.utils import timezone
from store.models import Vendor

User = get_user_model()


class Command(BaseCommand):
    help = 'Seed BookNova sample Customer, approved Vendor, and Super Admin login accounts idempotently.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--reset-passwords',
            action='store_true',
            help='Reset passwords on existing sample accounts to their configured dev values.',
        )

    def _upsert_user(self, *, email, password, reset_passwords, defaults):
        user, created = User.objects.get_or_create(email=email, defaults=defaults)
        if created:
            user.set_password(password)
            user.save(update_fields=['password'])
            return user, 'Created'

        updated_fields = []
        for field, val in defaults.items():
            if getattr(user, field) != val:
                setattr(user, field, val)
                updated_fields.append(field)

        if reset_passwords or not user.has_usable_password():
            user.set_password(password)
            updated_fields.append('password')

        if updated_fields:
            user.save(update_fields=updated_fields)
        return user, 'Verified'

    def handle(self, *args, **options):
        reset_passwords = bool(options.get('reset_passwords'))
        now = timezone.now()

        # 1. Sample Customer / Reader
        customer_email = os.environ.get(
            'BOOKNOVA_SAMPLE_CUSTOMER_EMAIL', 'reader@booknova.in'
        ).strip().lower()
        customer_password = os.environ.get(
            'BOOKNOVA_SAMPLE_CUSTOMER_PASSWORD', 'BookNovaReader@2026'
        )
        customer_user, customer_state = self._upsert_user(
            email=customer_email,
            password=customer_password,
            reset_passwords=reset_passwords,
            defaults={
                'full_name': 'Aarav Mehta',
                'phone': '+91 98112 44019',
                'role': User.ROLE_CUSTOMER,
                'email_verified': True,
                'is_active': True,
                'is_staff': False,
                'is_superuser': False,
            },
        )
        self.stdout.write(
            self.style.SUCCESS(f'{customer_state} Sample Customer: {customer_user.email}')
        )

        # 2. Sample Approved & Active Vendor Admin
        vendor_email = os.environ.get(
            'BOOKNOVA_SAMPLE_VENDOR_EMAIL', 'meera@leafandspine.in'
        ).strip().lower()
        vendor_password = os.environ.get(
            'BOOKNOVA_SAMPLE_VENDOR_PASSWORD', 'BookNovaVendor@2026'
        )
        vendor_user, vendor_state = self._upsert_user(
            email=vendor_email,
            password=vendor_password,
            reset_passwords=reset_passwords,
            defaults={
                'full_name': 'Meera Iyer',
                'phone': '+91 98451 22310',
                'role': User.ROLE_VENDOR,
                'email_verified': True,
                'is_active': True,
                'is_staff': False,
                'is_superuser': False,
            },
        )
        Vendor.objects.update_or_create(
            user=vendor_user,
            defaults={
                'bookstore_name': 'Leaf & Spine Press',
                'owner_name': 'Meera Iyer',
                'email': vendor_email,
                'email_verified': True,
                'email_verified_at': now,
                'mobile_number': '+91 98451 22310',
                'mobile_verified': True,
                'business_address': '42 Church Street, Shanthala Nagar',
                'city': 'Bengaluru',
                'state': 'Karnataka',
                'pincode': '560001',
                'business_type': Vendor.BUSINESS_BOTH,
                'categories': ['Literary Fiction', 'Classic Anthology'],
                'gstin': '29AABCL9182F1Z4',
                'status': Vendor.STATUS_ACTIVE,
                'commission_rate': Decimal('14.00'),
                'approved_at': now,
            },
        )
        self.stdout.write(
            self.style.SUCCESS(f'{vendor_state} Sample Approved Vendor: {vendor_user.email}')
        )

        # 3. Sample Super Admin
        admin_email = os.environ.get(
            'BOOKNOVA_SUPERADMIN_EMAIL', 'superadmin@booknova.in'
        ).strip().lower()
        admin_password = os.environ.get(
            'BOOKNOVA_SUPERADMIN_PASSWORD', 'BookNovaSuper@2026'
        )
        admin_user, admin_state = self._upsert_user(
            email=admin_email,
            password=admin_password,
            reset_passwords=reset_passwords,
            defaults={
                'full_name': 'Vikramaditya Rao',
                'phone': '+91 98450 88102',
                'role': User.ROLE_SUPER_ADMIN,
                'email_verified': True,
                'is_active': True,
                'is_staff': True,
                'is_superuser': True,
            },
        )
        self.stdout.write(
            self.style.SUCCESS(f'{admin_state} Super Admin: {admin_user.email}')
        )

        # 4. Temporary Testing Portal Accounts (vendor@gmail.com & superadmin@gmail.com)
        test_vendor_user, test_vendor_state = self._upsert_user(
            email='vendor@gmail.com',
            password='vendor@1234',
            reset_passwords=reset_passwords,
            defaults={
                'full_name': 'Vendor Test Admin',
                'phone': '+91 98451 22311',
                'role': User.ROLE_VENDOR,
                'email_verified': True,
                'is_active': True,
                'is_staff': False,
                'is_superuser': False,
            },
        )
        Vendor.objects.update_or_create(
            user=test_vendor_user,
            defaults={
                'bookstore_name': 'Leaf & Spine Press',
                'owner_name': 'Vendor Test Admin',
                'email': 'vendor@gmail.com',
                'email_verified': True,
                'email_verified_at': now,
                'mobile_number': '+91 98451 22311',
                'mobile_verified': True,
                'business_address': '42 Church Street, Shanthala Nagar',
                'city': 'Bengaluru',
                'state': 'Karnataka',
                'pincode': '560001',
                'business_type': Vendor.BUSINESS_BOTH,
                'categories': ['Literary Fiction', 'Classic Anthology'],
                'gstin': '29AABCL9182F1Z4',
                'status': Vendor.STATUS_ACTIVE,
                'commission_rate': Decimal('14.00'),
                'approved_at': now,
            },
        )
        self.stdout.write(
            self.style.SUCCESS(f'{test_vendor_state} Test Vendor: {test_vendor_user.email}')
        )

        test_admin_user, test_admin_state = self._upsert_user(
            email='superadmin@gmail.com',
            password='superadmin@1234',
            reset_passwords=reset_passwords,
            defaults={
                'full_name': 'Super Admin',
                'phone': '+91 98450 88103',
                'role': User.ROLE_SUPER_ADMIN,
                'email_verified': True,
                'is_active': True,
                'is_staff': True,
                'is_superuser': True,
            },
        )
        self.stdout.write(
            self.style.SUCCESS(f'{test_admin_state} Test Super Admin: {test_admin_user.email}')
        )

        admin_gmail_user, admin_gmail_state = self._upsert_user(
            email='admin@gmail.com',
            password='admin@1234',
            reset_passwords=reset_passwords,
            defaults={
                'full_name': 'Super Admin',
                'phone': '+91 98450 88104',
                'role': User.ROLE_SUPER_ADMIN,
                'email_verified': True,
                'is_active': True,
                'is_staff': True,
                'is_superuser': True,
            },
        )
        self.stdout.write(
            self.style.SUCCESS(f'{admin_gmail_state} Test Super Admin: {admin_gmail_user.email}')
        )
