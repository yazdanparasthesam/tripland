"""Development settings for the Django API; see README before deployment."""
import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
SECRET_KEY = os.environ.get('DJANGO_SECRET_KEY', 'development-only-not-for-production')
DEBUG = os.environ.get('DJANGO_DEBUG', '1') == '1'
ALLOWED_HOSTS = os.environ.get('DJANGO_ALLOWED_HOSTS', 'localhost,127.0.0.1,[::1],.e2b.app').split(',')
ROOT_URLCONF = 'config.urls'
ASGI_APPLICATION = 'config.asgi.application'
MIDDLEWARE = ['django.middleware.security.SecurityMiddleware', 'app.middleware.JsonWriteProtection']
INSTALLED_APPS = []
DATABASES = {'default': {'ENGINE': 'django.db.backends.sqlite3', 'NAME': os.environ.get('TRIPLAND_DB', str(BASE_DIR / 'tripland.sqlite3'))}}
DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'
USE_TZ = True

# Public mode is opt-in and fails closed if critical configuration is absent.
TRIPLAND_PUBLIC_MODE = os.environ.get('TRIPLAND_PUBLIC_MODE', '0') == '1'
TRUSTED_WRITE_ORIGINS = tuple(origin.strip().rstrip('/') for origin in os.environ.get('TRUSTED_WRITE_ORIGINS', '').split(',') if origin.strip())
DATA_UPLOAD_MAX_MEMORY_SIZE = 16384
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = 'same-origin'
if TRIPLAND_PUBLIC_MODE:
    if DEBUG or SECRET_KEY == 'development-only-not-for-production' or len(SECRET_KEY) < 32:
        raise RuntimeError('Public mode requires DJANGO_DEBUG=0 and a strong DJANGO_SECRET_KEY.')
    if not TRUSTED_WRITE_ORIGINS or any(not origin.startswith('https://') for origin in TRUSTED_WRITE_ORIGINS):
        raise RuntimeError('Public mode requires explicit HTTPS TRUSTED_WRITE_ORIGINS.')
    if os.environ.get('COOKIE_SECURE') != '1':
        raise RuntimeError('Public mode requires COOKIE_SECURE=1.')
    if not os.environ.get('DJANGO_ALLOWED_HOSTS') or '*' in ALLOWED_HOSTS:
        raise RuntimeError('Public mode requires explicit DJANGO_ALLOWED_HOSTS.')

# Serverless filesystems cannot persist SQLite and the companion process is absent.
if os.environ.get('VERCEL') == '1':
    if not TRIPLAND_PUBLIC_MODE or not os.environ.get('DATABASE_URL', '').strip():
        raise RuntimeError('Vercel requires public mode and PostgreSQL DATABASE_URL.')
    if os.environ.get('AI_SERVICE_MODE') != 'inline':
        raise RuntimeError('Vercel requires AI_SERVICE_MODE=inline.')
