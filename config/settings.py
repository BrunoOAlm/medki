import os
import secrets
from pathlib import Path
from urllib.parse import parse_qsl, unquote, urlparse

BASE_DIR = Path(__file__).resolve().parent.parent
DEBUG = os.getenv('MEDKI_DEBUG', '1') == '1'
SECRET_KEY = os.getenv('MEDKI_SECRET_KEY')
if not SECRET_KEY:
    if not DEBUG:
        raise RuntimeError('Defina MEDKI_SECRET_KEY em produção.')
    secret_file = BASE_DIR / '.secret_key'
    if not secret_file.exists():
        secret_file.write_text(secrets.token_urlsafe(64), encoding='utf-8')
    SECRET_KEY = secret_file.read_text(encoding='utf-8').strip()
# Botões de demonstração na tela de entrar (contas fictícias do seed_demo), sem senha. Desligar em uso real.
DEMO_LOGIN = os.getenv('MEDKI_DEMO_LOGIN', '1' if DEBUG else '0') == '1'
ALLOWED_HOSTS = os.getenv('MEDKI_ALLOWED_HOSTS', 'localhost,127.0.0.1,testserver').split(',')
CSRF_TRUSTED_ORIGINS = [f'https://{h}' for h in ALLOWED_HOSTS if h not in ('localhost', '127.0.0.1', 'testserver')]
# Hospedagens como a Vercel entregam HTTPS por um proxy; sem isto o redirecionamento para HTTPS entra em loop
SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
INSTALLED_APPS = ['django.contrib.auth', 'django.contrib.contenttypes', 'django.contrib.sessions', 'django.contrib.messages', 'django.contrib.staticfiles', 'care']
MIDDLEWARE = ['django.middleware.security.SecurityMiddleware', 'django.contrib.sessions.middleware.SessionMiddleware', 'django.middleware.common.CommonMiddleware', 'django.middleware.csrf.CsrfViewMiddleware', 'django.contrib.auth.middleware.AuthenticationMiddleware', 'care.middleware.IdleSessionMiddleware', 'django.contrib.messages.middleware.MessageMiddleware', 'django.middleware.clickjacking.XFrameOptionsMiddleware']
ROOT_URLCONF = 'config.urls'
TEMPLATES = [{'BACKEND': 'django.template.backends.django.DjangoTemplates', 'DIRS': [], 'APP_DIRS': True, 'OPTIONS': {'context_processors': ['django.template.context_processors.request', 'django.contrib.auth.context_processors.auth', 'django.contrib.messages.context_processors.messages']}}]
WSGI_APPLICATION = 'config.wsgi.application'
DATABASES = {'default': {'ENGINE': 'django.db.backends.sqlite3', 'NAME': BASE_DIR / 'db.sqlite3', 'OPTIONS': {'timeout': 20, 'transaction_mode': 'IMMEDIATE'}, 'TEST': {'NAME': BASE_DIR / 'test.sqlite3'}}}
# Produção (Vercel + Neon): Postgres pela DATABASE_URL. Sem ela, SQLite local.
if os.getenv('DATABASE_URL'):
    _db = urlparse(os.environ['DATABASE_URL'])
    DATABASES = {'default': {'ENGINE': 'django.db.backends.postgresql', 'NAME': _db.path.lstrip('/'), 'USER': unquote(_db.username or ''), 'PASSWORD': unquote(_db.password or ''), 'HOST': _db.hostname, 'PORT': _db.port or 5432, 'OPTIONS': {k: v for k, v in parse_qsl(_db.query) if k == 'sslmode'} or {'sslmode': 'require'}}}
AUTH_USER_MODEL = 'care.User'
AUTH_PASSWORD_VALIDATORS = [{'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator'}, {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'}, {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'}]
LANGUAGE_CODE = 'pt-br'
TIME_ZONE = 'America/Sao_Paulo'
USE_I18N = True
USE_TZ = True
STATIC_URL = 'static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'
DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'
SESSION_COOKIE_AGE = 1800
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = 'Lax'
CSRF_COOKIE_SAMESITE = 'Lax'
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = 'DENY'
if not DEBUG:
    SECURE_SSL_REDIRECT = True
    SESSION_COOKIE_SECURE = CSRF_COOKIE_SECURE = True
    SECURE_HSTS_SECONDS = 31536000
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True
