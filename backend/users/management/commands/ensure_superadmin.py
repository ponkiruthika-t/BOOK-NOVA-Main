import os
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand

User = get_user_model()


class Command(BaseCommand):
    help = 'Ensure a BookNova Super Admin user exists for Super Admin Dashboard access.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--email',
            default=os.environ.get('BOOKNOVA_SUPERADMIN_EMAIL', 'superadmin@booknova.in'),
        )
        parser.add_argument(
            '--password',
            default=os.environ.get('BOOKNOVA_SUPERADMIN_PASSWORD', 'BookNovaAdmin@2026'),
        )
        parser.add_argument(
            '--name',
            default=os.environ.get('BOOKNOVA_SUPERADMIN_NAME', 'BookNova Super Admin'),
        )

    def handle(self, *args, **options):
        email = options['email'].strip().lower()
        password = options['password']
        name = options['name'].strip()

        user, created = User.objects.get_or_create(
            email=email,
            defaults={
                'full_name': name,
                'role': User.ROLE_SUPER_ADMIN,
                'is_staff': True,
                'is_superuser': True,
                'is_active': True,
            },
        )
        if not created:
            user.full_name = name or user.full_name
            user.role = User.ROLE_SUPER_ADMIN
            user.is_staff = True
            user.is_superuser = True
            user.is_active = True
        user.set_password(password)
        user.save()

        verb = 'Created' if created else 'Updated'
        self.stdout.write(self.style.SUCCESS(f'{verb} Super Admin account: {email}'))
