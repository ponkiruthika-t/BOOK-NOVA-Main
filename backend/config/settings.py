"""Django settings for BOOKNOVA backend (DRF + SimpleJWT + CORS)."""
import os
from datetime import timedelta
from pathlib import Path
import dj_database_url
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / '.env')

SECRET_KEY = os.environ.get(
    'DJANGO_SECRET_KEY',
    'django-insecure-booknova-local-dev-change-in-production',
)
DEBUG = os.environ.get('DJANGO_DEBUG', 'True').strip().lower() in (
    '1',
    'true',
    'yes',
    'on',
)

ALLOWED_HOSTS = [
    h.strip()
    for h in os.environ.get('DJANGO_ALLOWED_HOSTS', '127.0.0.1,localhost,[::1]').split(',')
    if h.strip()
]

INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'corsheaders',
    'rest_framework',
    'rest_framework_simplejwt',
    'rest_framework_simplejwt.token_blacklist',
    'users',
    'store',
]

MIDDLEWARE = [
    'config.middleware.CorsPrivateNetworkMiddleware',
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.security.SecurityMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'config.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'config.wsgi.application'
ASGI_APPLICATION = 'config.asgi.application'

DEFAULT_SQLITE_URL = f"sqlite:///{(BASE_DIR / 'db.sqlite3').as_posix()}"
DATABASES = {
    'default': dj_database_url.config(
        default=os.environ.get('DATABASE_URL', DEFAULT_SQLITE_URL),
        conn_max_age=600,
    )
}

AUTH_USER_MODEL = 'users.User'

AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {
        'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator',
        'OPTIONS': {'min_length': 8},
    },
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'Asia/Kolkata'
USE_I18N = True
USE_TZ = True

STATIC_URL = 'static/'
MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'
DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'rest_framework_simplejwt.authentication.JWTAuthentication',
    ),
    'DEFAULT_PERMISSION_CLASSES': (
        'rest_framework.permissions.AllowAny',
    ),
}

SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(minutes=30),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=7),
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': True,
    'AUTH_HEADER_TYPES': ('Bearer',),
}

CORS_ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.environ.get(
        'CORS_ALLOWED_ORIGINS',
        'http://localhost:5173,http://127.0.0.1:5173,http://[::1]:5173,http://localhost:4173,http://127.0.0.1:4173,http://[::1]:4173',
    ).split(',')
    if origin.strip()
]
CORS_ALLOW_CREDENTIALS = True

CSRF_TRUSTED_ORIGINS = CORS_ALLOWED_ORIGINS

EMAIL_HOST = os.environ.get('EMAIL_HOST', '').strip()
EMAIL_PORT = int(os.environ.get('EMAIL_PORT', '587') or '587')
EMAIL_USE_SSL = os.environ.get('EMAIL_USE_SSL', 'False').strip().lower() in (
    '1',
    'true',
    'yes',
    'on',
)
EMAIL_USE_TLS = (
    False
    if EMAIL_USE_SSL
    else os.environ.get('EMAIL_USE_TLS', 'True').strip().lower()
    in ('1', 'true', 'yes', 'on')
)
EMAIL_HOST_USER = os.environ.get('EMAIL_HOST_USER', '').strip()
EMAIL_HOST_PASSWORD = os.environ.get('EMAIL_HOST_PASSWORD', '').strip()
EMAIL_TIMEOUT = int(os.environ.get('EMAIL_TIMEOUT', '15') or '15')

_configured_email_backend = os.environ.get('DJANGO_EMAIL_BACKEND', '').strip()
if _configured_email_backend:
    EMAIL_BACKEND = _configured_email_backend
elif EMAIL_HOST:
    EMAIL_BACKEND = 'django.core.mail.backends.smtp.EmailBackend'
else:
    EMAIL_BACKEND = 'django.core.mail.backends.console.EmailBackend'

_configured_from_email = os.environ.get('DEFAULT_FROM_EMAIL', '').strip()
if _configured_from_email:
    DEFAULT_FROM_EMAIL = _configured_from_email
elif EMAIL_HOST_USER:
    DEFAULT_FROM_EMAIL = f'BookNova <{EMAIL_HOST_USER}>'
else:
    DEFAULT_FROM_EMAIL = 'BookNova <no-reply@booknova.in>'

# Vendor Email OTP Security Policy
VENDOR_OTP_EXPIRY_SECONDS = max(
    60,
    int(os.environ.get('VENDOR_OTP_EXPIRY_SECONDS', '300') or '300'),
)
VENDOR_OTP_RESEND_COOLDOWN_SECONDS = max(
    30,
    min(60, int(os.environ.get('VENDOR_OTP_RESEND_COOLDOWN_SECONDS', '45') or '45')),
)
VENDOR_OTP_MAX_ATTEMPTS = max(
    3,
    int(os.environ.get('VENDOR_OTP_MAX_ATTEMPTS', '5') or '5'),
)
VENDOR_OTP_MAX_PER_HOUR = max(
    3,
    int(os.environ.get('VENDOR_OTP_MAX_PER_HOUR', '10') or '10'),
)

# Google OAuth 2.0 Credentials (read cleanly from backend/.env; never hardcoded)
GOOGLE_OAUTH_CLIENT_ID = os.environ.get('GOOGLE_OAUTH_CLIENT_ID', '').strip()
GOOGLE_OAUTH_CLIENT_SECRET = os.environ.get('GOOGLE_OAUTH_CLIENT_SECRET', '').strip()
GOOGLE_OAUTH_REDIRECT_URI = os.environ.get(
    'GOOGLE_OAUTH_REDIRECT_URI',
    'http://127.0.0.1:8000/api/auth/google/callback/',
).strip()
FRONTEND_BASE_URL = CORS_ALLOWED_ORIGINS[0] if CORS_ALLOWED_ORIGINS else 'http://localhost:5173'

# Physical Bookstore + Payment Gateway + Preview Policy
RAZORPAY_KEY_ID = os.environ.get('RAZORPAY_KEY_ID', '').strip()
RAZORPAY_KEY_SECRET = os.environ.get('RAZORPAY_KEY_SECRET', '').strip()
BOOKNOVA_FREE_PREVIEW_PAGES = max(
    1,
    int(os.environ.get('BOOKNOVA_FREE_PREVIEW_PAGES', '2') or '2'),
)
BOOKNOVA_TRANSLATE_API_URL = os.environ.get('BOOKNOVA_TRANSLATE_API_URL', '').strip()
BOOKNOVA_TRANSLATE_API_KEY = os.environ.get('BOOKNOVA_TRANSLATE_API_KEY', '').strip()
BOOKNOVA_TRANSLATE_PROVIDER = os.environ.get('BOOKNOVA_TRANSLATE_PROVIDER', '').strip().lower()

