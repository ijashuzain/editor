import json

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, override_settings

from .test_engine import edit, make_pdf


def post(pdf: bytes, edits, client=None):
    client = client or Client()
    return client.post(
        "/api/replace-text",
        {"file": SimpleUploadedFile("in.pdf", pdf, content_type="application/pdf"), "edits": json.dumps(edits)},
    )


def test_health():
    r = Client().get("/api/health")
    assert r.status_code == 200
    assert r.json()["maxPages"] == 5


def test_replace_returns_pdf_and_report():
    r = post(make_pdf(), [edit()])
    assert r.status_code == 200
    assert r["Content-Type"] == "application/pdf"
    assert r.content.startswith(b"%PDF-")
    report = json.loads(r["X-Editor-Report"])
    assert report["removed"] == 1


def test_bad_requests():
    assert post(b"not a pdf at all", [edit()]).status_code == 400
    assert post(make_pdf(), {"x": 1}).status_code == 400
    assert Client().post("/api/replace-text", {"edits": "[]"}).status_code == 400
    assert Client().get("/api/replace-text").status_code == 405


def test_page_limit_is_a_clear_error():
    r = post(make_pdf(pages=6), [edit()])
    assert r.status_code == 422
    assert "up to 5 pages" in r.json()["error"]


@override_settings(EDITOR_MAX_BYTES=100)
def test_size_limit():
    r = post(make_pdf(), [edit()])
    assert r.status_code == 413


def test_prepare_waits_in_the_configured_range(settings, monkeypatch):
    slept = []
    monkeypatch.setattr("editing.views.time.sleep", lambda s: slept.append(s))
    settings.EDITOR_DELAY_MIN, settings.EDITOR_DELAY_MAX = 5, 10
    r = Client().post("/api/prepare")
    assert r.status_code == 200 and r.json()["ok"] is True
    assert len(slept) == 1 and 5 <= slept[0] <= 10


def test_no_wait_when_turned_off(settings, monkeypatch):
    slept = []
    monkeypatch.setattr("editing.views.time.sleep", lambda s: slept.append(s))
    settings.EDITOR_DELAY_MIN = settings.EDITOR_DELAY_MAX = 0
    assert Client().post("/api/prepare").json()["waited"] == 0
    assert slept == []


def test_replace_text_waits_after_the_work(settings, monkeypatch):
    slept = []
    monkeypatch.setattr("editing.views.time.sleep", lambda s: slept.append(s))
    settings.EDITOR_DELAY_MIN, settings.EDITOR_DELAY_MAX = 5, 10
    assert post(make_pdf(), [edit()]).status_code == 200
    assert len(slept) == 1 and 5 <= slept[0] <= 10
