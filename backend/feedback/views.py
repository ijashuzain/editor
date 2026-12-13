"""The report / support / feature-request form's server side.

GET  /api/feedback  -> whether the form is set up, and per app whether its issues are public.
POST /api/feedback  -> validates the report and opens a labelled GitHub issue.

Spam protection: a hidden honeypot field, a minimum time to fill the form, size
limits, a same-site Origin check, per-address and site-wide hourly limits, and a
duplicate check. nginx also rate limits all of /api/.
"""

import hashlib
import json
import logging
import re
from pathlib import Path
from urllib.parse import urlsplit

from django.conf import settings
from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods

from . import github

log = logging.getLogger(__name__)

CATALOG: dict = json.loads((Path(__file__).parent / "catalog.json").read_text())

TYPES = {
    # id: (title prefix, heading, GitHub label)
    "bug": ("Bug", "Problem report", "bug"),
    "support": ("Help", "Support question", "question"),
    "feature": ("Request", "Feature request", "enhancement"),
    "other": ("Feedback", "Feedback", "feedback"),
}
SOURCE_LABEL = "from website"

TITLE_MIN, TITLE_MAX = 6, 120
TEXT_MIN, TEXT_MAX = 20, 5000
MAX_BODY_BYTES = 16 * 1024
MIN_FILL_MS = 3000


def _error(message: str, status: int = 400) -> JsonResponse:
    return JsonResponse({"error": message}, status=status)


def repo_for(app: str) -> str:
    return settings.FEEDBACK_REPOS.get(app, settings.FEEDBACK_DEFAULT_REPO)


def email_allowed(app: str) -> bool:
    """A reply address goes into the issue only when the issue is private."""
    if settings.FEEDBACK_EMAIL_IN_ISSUE == "never" or not settings.FEEDBACK_GITHUB_TOKEN:
        return False
    return github.repo_is_private(repo_for(app)) is True


def client_ip(request) -> str:
    # nginx sets X-Real-IP from the visitor's address (Cloudflare's CF-Connecting-IP
    # when the request came through Cloudflare); it overwrites anything the client sent.
    return request.META.get("HTTP_X_REAL_IP") or request.META.get("REMOTE_ADDR", "")


def _over_limit(key: str, limit: int, seconds: int) -> bool:
    """Count one hit; True when the count is above limit. Counters live in this
    process's memory (the service runs two workers, so each limit is per worker)."""
    if limit <= 0:
        return False
    if cache.add(key, 1, seconds):
        return False
    try:
        return cache.incr(key) > limit
    except ValueError:  # expired between add and incr
        cache.add(key, 1, seconds)
        return False


def _same_site(request) -> bool:
    origin = request.META.get("HTTP_ORIGIN")
    if not origin:
        return True  # same-origin fetches from older browsers, curl in tests
    host = request.get_host().split(":")[0]
    return urlsplit(origin).hostname == host


def _clean_line(s: str) -> str:
    return re.sub(r"\s+", " ", s).strip()


def _quiet_mentions(s: str) -> str:
    """Stop @name in a report from notifying GitHub users."""
    return re.sub(r"@(?=[A-Za-z0-9])", "@​", s)


def build_issue(data: dict, include_email: bool) -> tuple[str, str, list[str]]:
    kind = data["type"]
    prefix, heading, type_label = TYPES[kind]
    app = CATALOG[data["app"]]
    feature = data["feature"]
    feature_name = app["features"][feature]

    title = f"[{prefix}] {_quiet_mentions(data['title'])}"
    lines = [
        f"### {heading}",
        "",
        f"**App:** {app['name']}  ",
        f"**Feature:** {feature_name} (`{feature}`)  ",
    ]
    if data.get("page"):
        lines.append(f"**Page:** `{data['page']}`  ")
    lines += ["", "### Details", "", _quiet_mentions(data["description"]), ""]
    extra = []
    if data.get("browser"):
        extra.append(f"**Browser:** `{data['browser']}`")
    if include_email and data.get("email"):
        extra.append(f"**Reply to:** {data['email']}")
    if extra:
        lines += ["---", "", *[e + "  " for e in extra], ""]
    lines.append(f"<sub>Sent from the {heading.lower()} form on the website.</sub>")

    labels = [type_label, f"app: {data['app']}"]
    if feature not in ("general", "other"):
        labels.append(f"tool: {feature}")
    labels.append(SOURCE_LABEL)
    return title, "\n".join(lines), labels


def validate(payload: dict) -> tuple[dict | None, str | None]:
    """Returns (clean data, None) or (None, message for the user)."""
    if not isinstance(payload, dict):
        return None, "Send the form as JSON."
    s = lambda k: payload.get(k) if isinstance(payload.get(k), str) else ""  # noqa: E731

    kind = s("type")
    if kind not in TYPES:
        return None, "Pick what kind of message this is."
    app = s("app")
    if app not in CATALOG:
        return None, "Pick an app."
    feature = s("feature") or "general"
    if feature not in CATALOG[app]["features"]:
        return None, "Pick a tool or feature from the list."

    title = _clean_line(s("title"))
    if not TITLE_MIN <= len(title) <= TITLE_MAX:
        return None, f"Write a title of {TITLE_MIN} to {TITLE_MAX} characters."
    description = s("description").replace("\r\n", "\n").strip()
    if not TEXT_MIN <= len(description) <= TEXT_MAX:
        return None, f"Write at least {TEXT_MIN} characters in the details (up to {TEXT_MAX})."

    email = s("email").strip()
    if email:
        try:
            if len(email) > 254:
                raise ValidationError("too long")
            validate_email(email)
        except ValidationError:
            return None, "That email address doesn't look right."

    page = s("page").strip()
    if page and not re.fullmatch(r"/[A-Za-z0-9/_\-.]{0,120}", page):
        page = ""
    browser = _clean_line(s("browser"))[:300].replace("`", "'")

    return {
        "type": kind,
        "app": app,
        "feature": feature,
        "title": title,
        "description": description,
        "email": email,
        "page": page,
        "browser": browser,
    }, None


@csrf_exempt  # no cookies or sessions exist; the Origin check below stands in
@require_http_methods(["GET", "POST"])
def feedback(request):
    if request.method == "GET":
        enabled = bool(settings.FEEDBACK_GITHUB_TOKEN)
        apps = {}
        for app_id, app in CATALOG.items():
            private = github.repo_is_private(repo_for(app_id)) if enabled else None
            apps[app_id] = {"public": private is not True, "email": enabled and email_allowed(app_id)}
        resp = JsonResponse({"enabled": enabled, "apps": apps})
        resp["Cache-Control"] = "no-store"
        return resp

    if not _same_site(request):
        return _error("Send reports from the site's own form.", 403)
    if len(request.body) > MAX_BODY_BYTES:
        return _error("This report is too long.", 413)
    try:
        payload = json.loads(request.body or b"{}")
    except ValueError:
        return _error("Send the form as JSON.")

    # Bots: a filled honeypot or a form sent in under three seconds gets a normal-looking
    # answer and no issue, so the bot learns nothing.
    if isinstance(payload, dict):
        filled = payload.get("website")
        elapsed = payload.get("elapsed")
        if filled or not isinstance(elapsed, (int, float)) or elapsed < MIN_FILL_MS:
            log.info("feedback: dropped likely bot (honeypot=%s, elapsed=%s)", bool(filled), elapsed)
            return JsonResponse({"ok": True})

    data, problem = validate(payload)
    if problem:
        return _error(problem)

    if not settings.FEEDBACK_GITHUB_TOKEN:
        return _error("Reports can't be sent right now. Please try again later.", 503)

    ip = client_ip(request)
    ip_key = hashlib.sha256(ip.encode()).hexdigest()[:24]
    if _over_limit(f"fb:ip:h:{ip_key}", settings.FEEDBACK_LIMIT_PER_HOUR, 3600) or _over_limit(
        f"fb:ip:d:{ip_key}", settings.FEEDBACK_LIMIT_PER_DAY, 86400
    ):
        return _error("You've sent several reports already. Please try again later.", 429)
    if _over_limit("fb:all:h", settings.FEEDBACK_LIMIT_SITE_PER_HOUR, 3600):
        log.warning("feedback: site-wide hourly limit reached")
        return _error("We're getting a lot of reports right now. Please try again in an hour.", 429)

    digest = hashlib.sha256(f"{ip_key}|{data['title']}|{data['description']}".encode()).hexdigest()
    dup_key = f"fb:dup:{digest[:32]}"
    if (number := cache.get(dup_key)) is not None:
        return JsonResponse({"ok": True, "number": number})

    repo = repo_for(data["app"])
    title, body, labels = build_issue(data, include_email=email_allowed(data["app"]))
    try:
        number = github.create_issue(repo, title, body, labels)
    except github.GitHubError as exc:
        log.error("feedback: issue not created on %s: %s", repo, exc)
        return _error("Your report couldn't be sent just now. Please try again in a few minutes.", 502)

    cache.set(dup_key, number, 3600)
    log.info("feedback: opened #%d on %s (%s, %s, %s)", number, repo, data["type"], data["app"], data["feature"])
    return JsonResponse({"ok": True, "number": number})
