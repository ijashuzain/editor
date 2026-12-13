"""Creates GitHub issues for the feedback form.

The token comes from the server's environment (GITHUB_FEEDBACK_TOKEN) and never
leaves the server: the browser only talks to /api/feedback.
"""

import json
import logging
import ssl
import time
import urllib.error
import urllib.request

import certifi
from django.conf import settings

log = logging.getLogger(__name__)

API = "https://api.github.com"
TIMEOUT = 15
_TLS = ssl.create_default_context(cafile=certifi.where())

# repo -> (checked_at, is_private or None when unknown)
_visibility: dict[str, tuple[float, bool | None]] = {}
VISIBILITY_TTL = 3600


class GitHubError(Exception):
    """GitHub refused or could not be reached. The message is for the log only."""


def _call(method: str, path: str, payload: dict | None = None) -> tuple[int, dict]:
    token = settings.FEEDBACK_GITHUB_TOKEN
    if not token:
        raise GitHubError("GITHUB_FEEDBACK_TOKEN is not set")
    data = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(
        API + path,
        data=data,
        method=method,
        headers={
            "Authorization": f"Bearer {token}",
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "editor-feedback",
            **({"Content-Type": "application/json"} if data else {}),
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT, context=_TLS) as r:  # noqa: S310 - fixed host
            return r.status, json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as exc:
        try:
            body = json.loads(exc.read() or b"{}")
        except ValueError:
            body = {}
        return exc.code, body
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        raise GitHubError(f"network: {exc}") from exc


def repo_is_private(repo: str) -> bool | None:
    """True or False from GitHub, cached for an hour; None when it cannot be checked."""
    now = time.monotonic()
    hit = _visibility.get(repo)
    if hit and now - hit[0] < VISIBILITY_TTL:
        return hit[1]
    try:
        status, body = _call("GET", f"/repos/{repo}")
        private = bool(body.get("private")) if status == 200 else None
    except GitHubError:
        private = None
    if private is None:
        log.warning("feedback: could not read visibility of %s", repo)
    # Unknown answers are cached briefly so a GitHub outage does not cost a call per visit.
    _visibility[repo] = (now if private is not None else now - VISIBILITY_TTL + 300, private)
    return private


def create_issue(repo: str, title: str, body: str, labels: list[str]) -> int:
    """Open an issue and return its number. Raises GitHubError."""
    status, data = _call("POST", f"/repos/{repo}/issues", {"title": title, "body": body, "labels": labels})
    if status == 422 and labels:
        # Labels can be refused (for example a token that may not create labels).
        # Keep the report: send it again without them; the body names type, app and feature.
        log.warning("feedback: labels refused on %s, sending without labels", repo)
        status, data = _call("POST", f"/repos/{repo}/issues", {"title": title, "body": body})
    if status != 201 or "number" not in data:
        raise GitHubError(f"{status}: {data.get('message', '')}")
    return int(data["number"])
