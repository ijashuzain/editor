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
