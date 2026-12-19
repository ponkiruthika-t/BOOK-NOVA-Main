from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import User, VendorEmailOTP


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    ordering = ('-date_joined',)
    list_display = ('email', 'full_name', 'role', 'email_verified', 'is_staff', 'is_active', 'date_joined')
    search_fields = ('email', 'full_name')
    fieldsets = (
        (None, {'fields': ('email', 'password')}),
        ('Profile', {'fields': ('full_name', 'phone', 'role', 'email_verified')}),
        ('Permissions', {'fields': ('is_active', 'is_staff', 'is_superuser', 'groups', 'user_permissions')}),
        ('Important dates', {'fields': ('last_login', 'date_joined')}),
    )
    add_fieldsets = (
        (
            None,
            {
                'classes': ('wide',),
                'fields': ('email', 'full_name', 'role', 'password1', 'password2', 'is_staff', 'is_active'),
            },
        ),
    )


@admin.register(VendorEmailOTP)
class VendorEmailOTPAdmin(admin.ModelAdmin):
    list_display = (
        'email',
        'purpose',
        'is_verified',
        'is_invalidated',
        'consumed',
        'failed_attempts',
        'expires_at',
        'created_at',
    )
    list_filter = ('purpose', 'is_verified', 'is_invalidated', 'consumed')
    search_fields = ('email', 'challenge_token')
    readonly_fields = ('otp_hash', 'challenge_token', 'reset_token', 'created_at', 'verified_at')

