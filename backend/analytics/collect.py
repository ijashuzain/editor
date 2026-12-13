"""Turn one beacon from the site into counter updates. See models.py for what is kept."""

import hashlib
import json
import re
import secrets
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from django.conf import settings
from django.db import connection, transaction

from .models import DailySalt, DailyStat, DailyTotal, Visitor

ACTIONS = {"file", "export", "error", "crash"}
PATH_RE = re.compile(r"^/[a-z0-9\-/]{0,119}$")
TOOL_RE = re.compile(r"^[a-z0-9\-]{1,60}$")
HOST_RE = re.compile(r"^[a-z0-9\-.]{1,100}$")
COUNTRY_RE = re.compile(r"^[A-Z]{2}$")
BOT_RE = re.compile(r"bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|curl|wget|python|httpclient|facebookexternalhit", re.I)


def today() -> date:
    return datetime.now(ZoneInfo(settings.ANALYTICS_TIME_ZONE)).date()


def device_of(ua: str) -> str:
    u = ua.lower()
    if "ipad" in u or "tablet" in u or ("android" in u and "mobile" not in u):
        return "tablet"
    if "mobi" in u or "iphone" in u or "android" in u:
        return "mobile"
    return "desktop"


def referrer_of(value, own_host: str) -> str:
    if not isinstance(value, str):
        return ""
    host = value.strip().lower().split(":")[0]
    if host.startswith("www."):
        host = host[4:]
    own = own_host.lower().split(":")[0]
    if not HOST_RE.match(host) or "." not in host or host == own or host.endswith("." + own):
        return ""
    return host


def parse(body: bytes) -> dict | None:
    """The event the page sent, cleaned, or None to ignore it."""
    try:
        data = json.loads(body)
    except (ValueError, UnicodeDecodeError):
        return None
    if not isinstance(data, dict):
        return None
    kind = data.get("k")
    path = data.get("p")
    if kind not in ("view", "action") or not isinstance(path, str):
        return None
    path = path.split("?")[0].split("#")[0].lower()
    if len(path) > 1:
        path = path.rstrip("/")
    if not PATH_RE.match(path):
        return None
    tool = data.get("t") or ""
    if not isinstance(tool, str) or (tool and not TOOL_RE.match(tool)):
        tool = ""
    action = ""
    if kind == "action":
        action = data.get("a")
        if action not in ACTIONS:
            return None
    return {"kind": kind, "path": path, "tool": tool, "action": action, "referrer": data.get("r")}


def visitor_hash(salt: str, ip: str, ua: str) -> str:
    return hashlib.sha256(f"{salt}|{ip}|{ua}".encode()).hexdigest()[:32]


def _salt(day: date) -> str:
    salt = DailySalt.objects.filter(day=day).values_list("value", flat=True).first()
    if salt:
        return salt
    DailySalt.objects.get_or_create(day=day, defaults={"value": secrets.token_hex(32)})
    return DailySalt.objects.get(day=day).value


_purged_on: date | None = None


def purge(day: date) -> None:
    """Drop yesterday's salts and hashes (the counts are already kept) and very old counts."""
    DailySalt.objects.filter(day__lt=day).delete()
    Visitor.objects.filter(day__lt=day).delete()
    keep = settings.ANALYTICS_KEEP_DAYS
    if keep > 0:
        DailyStat.objects.filter(day__lt=day - timedelta(days=keep)).delete()
        DailyTotal.objects.filter(day__lt=day - timedelta(days=keep)).delete()


def record(event: dict, *, ip: str, ua: str, host: str, country: str) -> None:
    global _purged_on
    day = today()
    if _purged_on != day:
        purge(day)
        _purged_on = day

    view = event["kind"] == "view"
    row = {
        "day": day,
        "kind": event["kind"],
        "path": event["path"],
        "tool": event["tool"],
        "action": event["action"],
        # Where visitors come from only matters for page views.
        "referrer": referrer_of(event["referrer"], host) if view else "",
        "country": country if view and COUNTRY_RE.match(country or "") and country not in ("XX", "T1") else "",
        "device": device_of(ua),
    }
    stat = DailyStat._meta.db_table
    visitor = Visitor._meta.db_table
    total = DailyTotal._meta.db_table
    with transaction.atomic(), connection.cursor() as c:
        c.execute(
            f"INSERT INTO {stat} (day, kind, path, tool, action, referrer, country, device, count) "
            "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, 1) "
            "ON CONFLICT (day, kind, path, tool, action, referrer, country, device) DO UPDATE SET count = count + 1",
            [row[k] for k in ("day", "kind", "path", "tool", "action", "referrer", "country", "device")],
        )
        h = visitor_hash(_salt(day), ip, ua)
        c.execute(f"INSERT INTO {visitor} (day, hash, engaged) VALUES (%s, %s, %s) ON CONFLICT (day, hash) DO NOTHING", [day, h, False])
        new_visitor = c.rowcount == 1
        engaged_now = False
        if event["action"] in ("file", "export"):
            c.execute(f"UPDATE {visitor} SET engaged = %s WHERE day = %s AND hash = %s AND engaged = %s", [True, day, h, False])
            engaged_now = c.rowcount == 1
        if new_visitor or engaged_now:
            c.execute(
                f"INSERT INTO {total} (day, visitors, engaged) VALUES (%s, %s, %s) "
                "ON CONFLICT (day) DO UPDATE SET visitors = visitors + excluded.visitors, engaged = engaged + excluded.engaged",
                [day, int(new_visitor), int(engaged_now)],
            )


def is_bot(ua: str) -> bool:
    return not ua or bool(BOT_RE.search(ua))
