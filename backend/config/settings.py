"""Settings for the editor service: PDF text replacement, compression, fonts, and
privacy-friendly usage counts with a small admin dashboard.

Uploads stay in memory only and the edited PDF is returned in the response. The
only database is a small SQLite file of daily usage counters and the admin login
(see analytics/models.py). Configuration comes from the environment.
"""

import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent


def env_list(name: str, default: str = "") -> list[str]:
    return [v.strip() for v in os.environ.get(name, default).split(",") if v.strip()]


DEBUG = os.environ.get("DEBUG", "False").lower() == "true"
SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY") or ("dev-only-not-secret" if DEBUG else "")
if not SECRET_KEY:
    raise RuntimeError("Set DJANGO_SECRET_KEY.")
ALLOWED_HOSTS = env_list("ALLOWED_HOSTS", "localhost,127.0.0.1")

INSTALLED_APPS = [
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "editing",
    "feedback",
    "analytics",
]
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]
ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"
USE_TZ = True
TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "APP_DIRS": True,
        "OPTIONS": {"context_processors": ["django.template.context_processors.request"]},
    }
]

# Usage counters and the admin login. systemd's StateDirectory= sets STATE_DIRECTORY
# in production (/var/lib/editor); development uses backend/.data.
DATA_DIR = Path(os.environ.get("EDITOR_DATA_DIR") or os.environ.get("STATE_DIRECTORY") or BASE_DIR / ".data")
try:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
except OSError:
    pass
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": DATA_DIR / "editor.sqlite3",
        "OPTIONS": {
            "timeout": 10,
            "transaction_mode": "IMMEDIATE",
            "init_command": "PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL;",
        },
    }
}

# Analytics. Days are counted in this time zone. Counts older than ANALYTICS_KEEP_DAYS
# are deleted (0 keeps them forever). ANALYTICS_ENABLED=false stops collecting.
ANALYTICS_ENABLED = os.environ.get("ANALYTICS_ENABLED", "True").lower() == "true"
ANALYTICS_TIME_ZONE = os.environ.get("ANALYTICS_TIME_ZONE", "Asia/Kolkata")
ANALYTICS_KEEP_DAYS = int(os.environ.get("ANALYTICS_KEEP_DAYS", "730"))

# Admin sign-in at /admin/. Its cookies are limited to /admin/, so visitors of the
# tools never get one.
LOGIN_URL = "/admin/login/"
LOGIN_REDIRECT_URL = "/admin/"
LOGOUT_REDIRECT_URL = "/admin/login/"
SESSION_COOKIE_PATH = "/admin/"
CSRF_COOKIE_PATH = "/admin/"
SESSION_COOKIE_SAMESITE = "Strict"
CSRF_COOKIE_SAMESITE = "Strict"
SESSION_COOKIE_SECURE = not DEBUG
CSRF_COOKIE_SECURE = not DEBUG
SESSION_COOKIE_AGE = 7 * 24 * 3600
X_FRAME_OPTIONS = "DENY"
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator", "OPTIONS": {"min_length": 12}},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

# Behind nginx on the same host.
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
USE_X_FORWARDED_HOST = False

# Limits. Uploads stay in memory and are never written to disk.
EDITOR_MAX_PAGES = int(os.environ.get("EDITOR_MAX_PAGES", "5"))
EDITOR_MAX_BYTES = int(os.environ.get("EDITOR_MAX_BYTES", str(15 * 1024 * 1024)))
EDITOR_COMPRESS_MAX_PAGES = int(os.environ.get("EDITOR_COMPRESS_MAX_PAGES", "100"))
EDITOR_COMPRESS_MAX_BYTES = int(os.environ.get("EDITOR_COMPRESS_MAX_BYTES", str(30 * 1024 * 1024)))
DATA_UPLOAD_MAX_MEMORY_SIZE = max(EDITOR_MAX_BYTES, EDITOR_COMPRESS_MAX_BYTES) + 1024 * 1024
FILE_UPLOAD_MAX_MEMORY_SIZE = DATA_UPLOAD_MAX_MEMORY_SIZE
FILE_UPLOAD_HANDLERS = ["django.core.files.uploadhandler.MemoryFileUploadHandler"]

# Google Fonts files and catalog are cached here. systemd's CacheDirectory= sets
# CACHE_DIRECTORY in production; development uses backend/.cache.
EDITOR_FONT_CACHE = os.environ.get("EDITOR_FONT_CACHE") or (
    str(Path(os.environ["CACHE_DIRECTORY"]) / "fonts") if os.environ.get("CACHE_DIRECTORY") else str(BASE_DIR / ".cache" / "fonts")
)
# Extra time added to every download the server prepares (seconds, picked at random in
# this range) so the "Preparing your PDF" panel stays up. Set both to 0 to turn it off.
EDITOR_DELAY_MIN = float(os.environ.get("EDITOR_DELAY_MIN", "5"))
EDITOR_DELAY_MAX = float(os.environ.get("EDITOR_DELAY_MAX", "10"))

# Tests never touch the network.
EDITOR_FONTS_OFFLINE = os.environ.get("EDITOR_FONTS_OFFLINE", "False").lower() == "true"

# Report / support / feature-request form (/api/feedback): each report becomes a GitHub
# issue. The token is a fine-grained GitHub token with Issues read and write on the
# repos below; it stays on the server. Without it the form says it can't send.
FEEDBACK_GITHUB_TOKEN = os.environ.get("GITHUB_FEEDBACK_TOKEN", "")
# Where each app's reports go: "editor=owner/repo,mdify=owner/repo". Apps not listed
# use FEEDBACK_DEFAULT_REPO.
FEEDBACK_DEFAULT_REPO = os.environ.get("FEEDBACK_DEFAULT_REPO", "ijashuzain/editor")
FEEDBACK_REPOS = dict(
    (k.strip(), v.strip()) for k, _, v in (item.partition("=") for item in env_list("FEEDBACK_REPOS")) if k.strip() and v.strip()
)
# "auto": a reply email is put in the issue only when that repo is private. "never": never.
FEEDBACK_EMAIL_IN_ISSUE = os.environ.get("FEEDBACK_EMAIL_IN_ISSUE", "auto").lower()
FEEDBACK_LIMIT_PER_HOUR = int(os.environ.get("FEEDBACK_LIMIT_PER_HOUR", "5"))
FEEDBACK_LIMIT_PER_DAY = int(os.environ.get("FEEDBACK_LIMIT_PER_DAY", "15"))
FEEDBACK_LIMIT_SITE_PER_HOUR = int(os.environ.get("FEEDBACK_LIMIT_SITE_PER_HOUR", "60"))

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {"plain": {"format": "%(asctime)s %(levelname)s %(name)s %(message)s"}},
    "handlers": {"console": {"class": "logging.StreamHandler", "formatter": "plain"}},
    "root": {"handlers": ["console"], "level": "INFO"},
}
