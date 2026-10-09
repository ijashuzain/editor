import os

os.environ.setdefault("DJANGO_SECRET_KEY", "test-only")
os.environ.setdefault("EDITOR_FONTS_OFFLINE", "true")

from .settings import *  # noqa: E402,F403
