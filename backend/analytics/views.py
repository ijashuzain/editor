from datetime import date, timedelta
from urllib.parse import urlsplit

from django.conf import settings
from django.contrib.auth.decorators import user_passes_test
from django.http import HttpResponse
from django.shortcuts import render
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_exempt, csrf_protect
from django.views.decorators.http import require_POST

from . import collect, report

MAX_BODY = 2048


@csrf_exempt  # No cookies are involved, so there is nothing to forge.
@require_POST
def event(request):
    """One page view or action from the site, sent with navigator.sendBeacon. Always 204."""
    done = HttpResponse(status=204)
    if not settings.ANALYTICS_ENABLED:
        return done
    meta = request.META
    if meta.get("HTTP_DNT") == "1" or meta.get("HTTP_SEC_GPC") == "1":
        return done
    ua = meta.get("HTTP_USER_AGENT", "")[:400]
    if collect.is_bot(ua):
        return done
    host = request.get_host()
    origin = meta.get("HTTP_ORIGIN")
    if origin and urlsplit(origin).netloc != host:
        return done
    body = request.body[: MAX_BODY + 1]
    if len(body) > MAX_BODY:
        return done
    ev = collect.parse(body)
    if ev is None:
        return done
    # nginx passes the visitor's address (Cloudflare's real-IP module restores it first).
    ip = meta.get("HTTP_X_REAL_IP") or meta.get("REMOTE_ADDR", "")
    collect.record(ev, ip=ip, ua=ua, host=host, country=meta.get("HTTP_CF_IPCOUNTRY", "")[:2].upper())
    return done


def _staff(user) -> bool:
    return user.is_active and user.is_staff


PRESETS = [(7, "7 days"), (30, "30 days"), (90, "90 days"), (365, "12 months")]


def _range(request) -> tuple[date, date, int | None]:
    end = collect.today()
    try:
        days = int(request.GET.get("days", ""))
    except ValueError:
        days = None
    if days in dict(PRESETS):
        return end - timedelta(days=days - 1), end, days
    try:
        start = date.fromisoformat(request.GET["from"])
        end = date.fromisoformat(request.GET.get("to") or end.isoformat())
    except (KeyError, ValueError):
        return end - timedelta(days=29), end, 30
    if start > end:
        start, end = end, start
    start = max(start, end - timedelta(days=730))
    return start, end, None


# The project has no CsrfViewMiddleware (the public API takes no cookies), so this page
# needs csrf_protect for its Sign out form: without it the token in the form comes
# from a fresh secret that is never set as the csrftoken cookie, and Sign out gets a 403.
@csrf_protect
@never_cache
@user_passes_test(_staff)
def dashboard(request):
    start, end, preset = _range(request)
    length = (end - start).days + 1
    prev_end = start - timedelta(days=1)
    prev_start = prev_end - timedelta(days=length - 1)
    now = report.totals(start, end)
    before = report.totals(prev_start, prev_end)
    cards = [
        ("Visitors", now["visitors"], "visitors", "Unique visitors per day, added up"),
        ("Page views", now["views"], "views", "All page loads"),
        ("Tool opens", now["tool_opens"], "tool_opens", "Page loads of a tool"),
        ("Files loaded", now["files"], "files", "Files dropped or picked into a tool"),
        ("Downloads", now["exports"], "exports", "Results saved by visitors"),
        ("Engaged visitors", now["engaged"], "engaged", "Visitors who loaded a file or downloaded"),
        ("Errors", now["errors"], "errors", "Errors shown to visitors, plus script crashes"),
    ]
    series = report.daily(start, end)
    context = {
        "start": start,
        "end": end,
        "preset": preset,
        "presets": PRESETS,
        "length": length,
        "cards": [
            {"label": label, "value": value, "change": report.change(value, before[key]), "hint": hint, "bad": key == "errors"}
            for label, value, key, hint in cards
        ],
        "chart": report.chart(series),
        "tools": report.tools(start, end),
        "action_columns": report.ACTION_COLUMNS,
        "pages": report.top(start, end, "path"),
        "referrers": report.top(start, end, "referrer"),
        "devices": report.top(start, end, "device", 5),
        "countries": report.top(start, end, "country"),
        "tz": settings.ANALYTICS_TIME_ZONE,
        "engagement": round(now["engaged"] * 100 / now["visitors"]) if now["visitors"] else None,
    }
    return render(request, "analytics/dashboard.html", context)
