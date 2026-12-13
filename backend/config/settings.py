"""Settings for the editor text-replacement service.

The service is stateless: it has no database, keeps uploads in memory only and
returns the edited PDF in the response. Configuration comes from the environment.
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

INSTALLED_APPS = ["editing", "feedback"]
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.middleware.common.CommonMiddleware",
]
ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"
DATABASES: dict = {}
USE_TZ = True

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
