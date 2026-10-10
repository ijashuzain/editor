import os

os.environ.setdefault("DJANGO_SECRET_KEY", "test-only")
os.environ.setdefault("EDITOR_FONTS_OFFLINE", "true")
os.environ.setdefault("EDITOR_DELAY_MIN", "0")
os.environ.setdefault("EDITOR_DELAY_MAX", "0")

from .settings import *  # noqa: E402,F403
