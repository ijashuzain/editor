import json
import re
from datetime import timedelta

import pytest
from django.contrib.auth.models import User
from django.test import Client

from analytics import collect
from analytics.models import DailySalt, DailyStat, DailyTotal, Visitor

pytestmark = pytest.mark.django_db

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36"
PHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 Safari/604.1"


def send(client, body, ua=UA, ip="203.0.113.5", **headers):
    return client.post(
        "/api/e",
        data=json.dumps(body) if not isinstance(body, (bytes, str)) else body,
        content_type="text/plain",
        HTTP_USER_AGENT=ua,
        HTTP_X_REAL_IP=ip,
        **headers,
    )


def total(**filters):
    return sum(DailyStat.objects.filter(**filters).values_list("count", flat=True))


def test_page_view_is_counted_with_referrer_country_and_device(client):
    r = send(client, {"k": "view", "p": "/resize-image/", "t": "resize-image", "r": "www.Google.com"}, HTTP_CF_IPCOUNTRY="in")
    assert r.status_code == 204
    row = DailyStat.objects.get()
    assert (row.kind, row.path, row.tool, row.referrer, row.country, row.device, row.count) == (
        "view", "/resize-image", "resize-image", "google.com", "IN", "desktop", 1)
    send(client, {"k": "view", "p": "/resize-image", "t": "resize-image", "r": "google.com"}, HTTP_CF_IPCOUNTRY="IN")
    assert DailyStat.objects.get().count == 2


def test_visitors_counted_once_per_day_and_engagement(client):
    send(client, {"k": "view", "p": "/"})
    send(client, {"k": "view", "p": "/pdf", "t": "pdf"})
    send(client, {"k": "view", "p": "/", "r": "editor.is-live.dev"}, ip="198.51.100.7", ua=PHONE)
    day = DailyTotal.objects.get()
    assert (day.visitors, day.engaged) == (2, 0)
    send(client, {"k": "action", "p": "/pdf", "t": "pdf", "a": "file"})
    send(client, {"k": "action", "p": "/pdf", "t": "pdf", "a": "export"})
    send(client, {"k": "action", "p": "/pdf", "t": "pdf", "a": "error"}, ip="198.51.100.7", ua=PHONE)
    day.refresh_from_db()
    assert (day.visitors, day.engaged) == (2, 1)
    assert total(kind="action", tool="pdf") == 3
    # Actions keep no referrer or country.
    assert set(DailyStat.objects.filter(kind="action").values_list("referrer", "country")) == {("", "")}
    assert total(kind="view", device="mobile") == 1


def test_no_ip_or_user_agent_is_stored(client):
    send(client, {"k": "view", "p": "/"}, ip="203.0.113.99")
    v = Visitor.objects.get()
    assert len(v.hash) == 32 and "203.0.113.99" not in v.hash
    for model in (DailyStat, DailyTotal, DailySalt, Visitor):
        for row in model.objects.values():
            assert "203.0.113.99" not in json.dumps(row, default=str)
            assert "Chrome" not in json.dumps(row, default=str)


@pytest.mark.parametrize(
    "body,headers,ua",
    [
        ({"k": "view", "p": "/"}, {"HTTP_DNT": "1"}, UA),
        ({"k": "view", "p": "/"}, {"HTTP_SEC_GPC": "1"}, UA),
        ({"k": "view", "p": "/"}, {}, "Googlebot/2.1 (+http://www.google.com/bot.html)"),
        ({"k": "view", "p": "/"}, {}, ""),
        ({"k": "view", "p": "/"}, {"HTTP_ORIGIN": "https://evil.example"}, UA),
        ({"k": "view", "p": "https://x.com/"}, {}, UA),
        ({"k": "view", "p": "/<script>"}, {}, UA),
        ({"k": "action", "p": "/", "a": "steal"}, {}, UA),
        ({"k": "other", "p": "/"}, {}, UA),
        ("not json", {}, UA),
        ({"k": "view", "p": "/", "pad": "x" * 3000}, {}, UA),
    ],
)
def test_ignored_events(client, body, headers, ua):
    assert send(client, body, ua=ua, **headers).status_code == 204
    assert not DailyStat.objects.exists()


def test_same_origin_beacon_is_counted(client):
    send(client, {"k": "view", "p": "/"}, HTTP_ORIGIN="http://testserver")
    assert total() == 1


def test_query_and_bad_tool_are_dropped(client):
    send(client, {"k": "view", "p": "/merge-pdf?x=1#y", "t": "Bad Tool!"})
    row = DailyStat.objects.get()
    assert (row.path, row.tool) == ("/merge-pdf", "")


def test_get_is_refused(client):
    assert client.get("/api/e").status_code == 405


def test_disabled(client, settings):
    settings.ANALYTICS_ENABLED = False
    send(client, {"k": "view", "p": "/"})
    assert not DailyStat.objects.exists()


def test_purge_drops_old_salts_hashes_and_counts(settings):
    settings.ANALYTICS_KEEP_DAYS = 30
    today = collect.today()
    old = today - timedelta(days=1)
    DailySalt.objects.create(day=old, value="x")
    Visitor.objects.create(day=old, hash="a" * 32)
    DailyStat.objects.create(day=today - timedelta(days=31), kind="view", path="/", count=4)
    DailyStat.objects.create(day=today - timedelta(days=29), kind="view", path="/", count=5)
    collect.purge(today)
    assert not DailySalt.objects.exists() and not Visitor.objects.exists()
    assert list(DailyStat.objects.values_list("count", flat=True)) == [5]


def test_salt_changes_every_day():
    a = collect._salt(collect.today())
    b = collect._salt(collect.today() - timedelta(days=1))
    assert a != b and a == collect._salt(collect.today())


def test_device_of():
    assert collect.device_of(PHONE) == "mobile"
    assert collect.device_of("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)") == "tablet"
    assert collect.device_of("Mozilla/5.0 (Linux; Android 14; SM-X200) Safari") == "tablet"
    assert collect.device_of(UA) == "desktop"


# ---------- admin ----------


def staff(client):
    user = User.objects.create_user("ijas", password="a long test password", is_staff=True)
    client.force_login(user)
    return user


def test_dashboard_needs_staff_login(client):
    r = client.get("/admin/")
    assert r.status_code == 302 and r["Location"].startswith("/admin/login/")
    plain = User.objects.create_user("someone", password="a long test password")
    client.force_login(plain)
    assert client.get("/admin/").status_code == 302


def test_login_page_and_sign_in(client):
    User.objects.create_user("ijas", password="a long test password", is_staff=True)
    r = client.get("/admin/login/")
    assert r.status_code == 200 and b"Sign in" in r.content
    r = client.post("/admin/login/", {"username": "ijas", "password": "wrong", "next": "/admin/"})
    assert b"didn't match" in r.content
    r = client.post("/admin/login/", {"username": "ijas", "password": "a long test password", "next": "/admin/"})
    assert r.status_code == 302 and r["Location"] == "/admin/"
    cookie = r.cookies["sessionid"]
    assert cookie["path"] == "/admin/" and cookie["httponly"]


def test_dashboard_shows_numbers(client):
    send(client, {"k": "view", "p": "/compress-pdf", "t": "compress-pdf", "r": "bing.com"}, HTTP_CF_IPCOUNTRY="DE")
    send(client, {"k": "action", "p": "/compress-pdf", "t": "compress-pdf", "a": "file"})
    send(client, {"k": "action", "p": "/compress-pdf", "t": "compress-pdf", "a": "export"})
    staff(client)
    t = collect.today()
    swapped = f"?from={t + timedelta(days=3)}&to={t - timedelta(days=3)}"
    for query in ("", "?days=7", "?days=365", swapped, "?from=nope"):
        r = client.get("/admin/" + query)
        assert r.status_code == 200
        html = r.content.decode()
        assert "compress-pdf" in html and "bing.com" in html and "DE" in html
    assert r["Cache-Control"].startswith("max-age=0") or "no-cache" in r["Cache-Control"]
    assert r["X-Frame-Options"] == "DENY"
    ctx = r.context
    assert ctx["tools"][0]["opens"] == 1 and ctx["tools"][0]["export"] == 1 and ctx["tools"][0]["rate"] == 100
    assert {c["label"]: c["value"] for c in ctx["cards"]}["Downloads"] == 1


def test_dashboard_empty(client):
    staff(client)
    r = client.get("/admin/?days=30")
    assert r.status_code == 200 and b"No tool use yet" in r.content


def test_tool_api_visitors_get_no_cookie(client):
    r = send(client, {"k": "view", "p": "/"})
    assert not r.cookies
    assert not client.get("/api/health").cookies


def test_sign_out_from_dashboard_passes_csrf():
    """The full browser flow, with CSRF checks on: sign in, open the dashboard, press
    Sign out. The token in the dashboard's form must match the csrftoken cookie."""
    User.objects.create_user("ijas", password="a long test password", is_staff=True)
    browser = Client(enforce_csrf_checks=True)
    page = browser.get("/admin/login/").content.decode()
    token = re.search(r'name="csrfmiddlewaretoken" value="([^"]+)"', page).group(1)
    r = browser.post(
        "/admin/login/",
        {"username": "ijas", "password": "a long test password", "next": "/admin/", "csrfmiddlewaretoken": token},
    )
    assert r.status_code == 302 and r["Location"] == "/admin/"
    page = browser.get("/admin/").content.decode()
    token = re.search(r'name="csrfmiddlewaretoken" value="([^"]+)"', page).group(1)
    r = browser.post("/admin/logout/", {"csrfmiddlewaretoken": token})
    assert r.status_code == 302 and r["Location"] == "/admin/login/"
    assert browser.get("/admin/").status_code == 302
