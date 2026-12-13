"""The feedback form's endpoint. GitHub is never called: feedback.github._call is replaced."""

import json

import pytest
from django.core.cache import cache
from django.test import Client, override_settings

from feedback import github, views

TOKEN = "test-token-not-real"


@pytest.fixture(autouse=True)
def clean():
    cache.clear()
    github._visibility.clear()
    yield
    cache.clear()
    github._visibility.clear()


@pytest.fixture
def gh(monkeypatch):
    """A fake GitHub: records calls; the repo is private unless told otherwise."""
    state = {"calls": [], "private": True, "create": [(201, {"number": 42})]}

    def fake(method, path, payload=None):
        state["calls"].append((method, path, payload))
        if method == "GET":
            return 200, {"private": state["private"]}
        return state["create"].pop(0) if len(state["create"]) > 1 else state["create"][0]

    monkeypatch.setattr(github, "_call", fake)
    return state


def report(**over):
    data = {
        "type": "bug",
        "app": "editor",
        "feature": "resize-image",
        "title": "Resize makes the image blurry",
        "description": "When I resize a PNG to 50% the result looks blurry on my phone.",
        "page": "/resize-image",
        "browser": "Mozilla/5.0 (test)",
        "email": "",
        "website": "",
        "elapsed": 12000,
    }
    data.update(over)
    return data


def send(data, ip="203.0.113.5", **headers):
    return Client().post("/api/feedback", json.dumps(data), content_type="application/json", HTTP_X_REAL_IP=ip, **headers)


def created(gh):
    return [c for c in gh["calls"] if c[0] == "POST"]


@override_settings(FEEDBACK_GITHUB_TOKEN=TOKEN)
def test_creates_labelled_issue(gh):
    r = send(report())
    assert r.status_code == 200
    assert r.json() == {"ok": True, "number": 42}
    (_, path, payload), = created(gh)
    assert path == "/repos/ijashuzain/editor/issues"
    assert payload["title"] == "[Bug] Resize makes the image blurry"
    assert payload["labels"] == ["bug", "app: editor", "tool: resize-image", "from website"]
    assert "**Feature:** Resize image (`resize-image`)" in payload["body"]
    assert "**Page:** `/resize-image`" in payload["body"]
    assert "blurry on my phone" in payload["body"]


@override_settings(FEEDBACK_GITHUB_TOKEN=TOKEN)
def test_types_map_to_labels(gh):
    for kind, label, prefix in [("support", "question", "[Help]"), ("feature", "enhancement", "[Request]"), ("other", "feedback", "[Feedback]")]:
        cache.clear()
        send(report(type=kind, feature="general", title=f"A {kind} title here"))
        payload = created(gh)[-1][2]
        assert payload["labels"] == [label, "app: editor", "from website"]
        assert payload["title"].startswith(prefix)


@override_settings(FEEDBACK_GITHUB_TOKEN=TOKEN, FEEDBACK_REPOS={"mdify": "someone/mdify"})
def test_repo_per_app(gh):
    assert send(report(app="mdify", feature="general")).status_code == 200
    assert created(gh)[0][1] == "/repos/someone/mdify/issues"
    send(report(title="Another separate title"))
    assert created(gh)[1][1] == "/repos/ijashuzain/editor/issues"


@override_settings(FEEDBACK_GITHUB_TOKEN=TOKEN)
def test_email_only_in_private_repos(gh):
    send(report(email="person@example.com"))
    assert "**Reply to:** person@example.com" in created(gh)[0][2]["body"]

    cache.clear()
    github._visibility.clear()
    gh["private"] = False
    send(report(email="person@example.com", title="Public repo report"))
    assert "person@example.com" not in json.dumps(created(gh)[1][2])


@override_settings(FEEDBACK_GITHUB_TOKEN=TOKEN, FEEDBACK_EMAIL_IN_ISSUE="never")
def test_email_never(gh):
    send(report(email="person@example.com"))
    assert "person@example.com" not in created(gh)[0][2]["body"]


@override_settings(FEEDBACK_GITHUB_TOKEN=TOKEN)
def test_mentions_do_not_ping(gh):
    send(report(title="Ping @octocat please", description="Hello @octocat, the tool is broken for me today."))
    payload = created(gh)[0][2]
    assert "@octocat" not in payload["title"] and "@octocat" not in payload["body"]


@override_settings(FEEDBACK_GITHUB_TOKEN=TOKEN)
def test_validation(gh):
    assert send(report(type="spam")).status_code == 400
    assert send(report(app="nope")).status_code == 400
    assert send(report(feature="not-a-tool")).status_code == 400
    assert send(report(title="hi")).status_code == 400
    assert send(report(title="x" * 121)).status_code == 400
    assert send(report(description="too short")).status_code == 400
    assert send(report(description="x" * 5001)).status_code == 400
    assert send(report(email="not an email")).status_code == 400
    assert Client().post("/api/feedback", "not json", content_type="application/json").status_code == 400
    assert Client().post("/api/feedback", "x" * 20000, content_type="application/json").status_code == 413
    assert created(gh) == []


@override_settings(FEEDBACK_GITHUB_TOKEN=TOKEN)
def test_bad_page_is_dropped(gh):
    send(report(page="https://evil.example/x"))
    assert "**Page:**" not in created(gh)[0][2]["body"]


@override_settings(FEEDBACK_GITHUB_TOKEN=TOKEN)
def test_bots_get_ok_but_no_issue(gh):
    assert send(report(website="http://spam.example")).json() == {"ok": True}
    assert send(report(elapsed=500)).json() == {"ok": True}
    assert send(report(elapsed=None)).json() == {"ok": True}
    assert created(gh) == []


@override_settings(FEEDBACK_GITHUB_TOKEN=TOKEN)
def test_other_sites_cannot_post(gh):
    assert send(report(), HTTP_ORIGIN="https://evil.example").status_code == 403
    assert send(report(), HTTP_ORIGIN="http://testserver").status_code == 200


@override_settings(FEEDBACK_GITHUB_TOKEN=TOKEN, FEEDBACK_LIMIT_PER_HOUR=2)
def test_rate_limit_per_address(gh):
    assert send(report(title="First report title")).status_code == 200
    assert send(report(title="Second report title")).status_code == 200
    assert send(report(title="Third report title")).status_code == 429
    assert send(report(title="Third report title"), ip="198.51.100.9").status_code == 200


@override_settings(FEEDBACK_GITHUB_TOKEN=TOKEN, FEEDBACK_LIMIT_SITE_PER_HOUR=2)
def test_rate_limit_site_wide(gh):
    assert send(report(title="First report title"), ip="1.1.1.1").status_code == 200
    assert send(report(title="Second report title"), ip="2.2.2.2").status_code == 200
    assert send(report(title="Third report title"), ip="3.3.3.3").status_code == 429


@override_settings(FEEDBACK_GITHUB_TOKEN=TOKEN)
def test_duplicate_sends_once(gh):
    assert send(report()).json()["number"] == 42
    assert send(report()).json()["number"] == 42
    assert len(created(gh)) == 1


@override_settings(FEEDBACK_GITHUB_TOKEN=TOKEN)
def test_labels_refused_still_sends(gh):
    gh["create"] = [(422, {"message": "Validation Failed"}), (201, {"number": 7})]
    r = send(report())
    assert r.json() == {"ok": True, "number": 7}
    first, second = created(gh)
    assert "labels" in first[2] and "labels" not in second[2]


@override_settings(FEEDBACK_GITHUB_TOKEN=TOKEN)
def test_github_failure_is_a_clear_error(gh):
    gh["create"] = [(401, {"message": "Bad credentials"})]
    r = send(report())
    assert r.status_code == 502
    assert "token" not in r.content.decode().lower()


@override_settings(FEEDBACK_GITHUB_TOKEN="")
def test_without_token(gh):
    assert Client().get("/api/feedback").json()["enabled"] is False
    assert send(report()).status_code == 503
    assert gh["calls"] == []


@override_settings(FEEDBACK_GITHUB_TOKEN=TOKEN)
def test_config(gh):
    body = Client().get("/api/feedback").json()
    assert body["enabled"] is True
    assert body["apps"]["editor"] == {"public": False, "email": True}
    gh_gets = [c for c in gh["calls"] if c[0] == "GET"]
    Client().get("/api/feedback")
    assert len([c for c in gh["calls"] if c[0] == "GET"]) == len(gh_gets)  # cached


def test_token_never_in_responses(gh):
    with override_settings(FEEDBACK_GITHUB_TOKEN=TOKEN):
        for r in (Client().get("/api/feedback"), send(report())):
            assert TOKEN not in r.content.decode()


def test_catalog_shape():
    for app_id, app in views.CATALOG.items():
        assert app["name"] and "general" in app["features"] and "other" in app["features"]
        for fid in app["features"]:
            assert fid.replace("-", "").isalnum()


def test_http_request_shape(monkeypatch):
    """The real request code against a local stand-in for api.github.com."""
    import threading
    from http.server import BaseHTTPRequestHandler, HTTPServer

    seen = {}

    class Handler(BaseHTTPRequestHandler):
        def do_POST(self):  # noqa: N802
            seen["path"] = self.path
            seen["auth"] = self.headers["Authorization"]
            seen["version"] = self.headers["X-GitHub-Api-Version"]
            seen["body"] = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            out = json.dumps({"number": 9}).encode()
            self.send_response(201)
            self.send_header("Content-Length", str(len(out)))
            self.end_headers()
            self.wfile.write(out)

        def log_message(self, *a):
            pass

    server = HTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=server.handle_request, daemon=True).start()
    monkeypatch.setattr(github, "API", f"http://127.0.0.1:{server.server_port}")
    with override_settings(FEEDBACK_GITHUB_TOKEN=TOKEN):
        assert github.create_issue("o/r", "T", "B", ["bug"]) == 9
    server.server_close()
    assert seen["path"] == "/repos/o/r/issues"
    assert seen["auth"] == f"Bearer {TOKEN}"
    assert seen["version"] == "2022-11-28"
    assert seen["body"] == {"title": "T", "body": "B", "labels": ["bug"]}
