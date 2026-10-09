import json
import random

import pymupdf
import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client

from editing import compress as compressor
from editing import gfonts
from editing.engine import EditError

from .test_engine import make_pdf


@pytest.fixture(autouse=True)
def isolated_cache(tmp_path, settings):
    settings.EDITOR_FONT_CACHE = str(tmp_path / "fonts")
    gfonts._catalog = None
    yield
    gfonts._catalog = None


def photo_pdf(pages: int = 2) -> bytes:
    """A PDF with a large 300 dpi photo on each page and a line of text."""
    random.seed(7)
    art = pymupdf.open()
    ap = art.new_page(width=595, height=842)
    for _ in range(300):
        x, y = random.uniform(0, 595), random.uniform(0, 842)
        ap.draw_circle((x, y), random.uniform(5, 60), color=None, fill=(random.random(), random.random(), random.random()))
    jpg = ap.get_pixmap(dpi=300).tobytes("jpeg", jpg_quality=95)
    doc = pymupdf.open()
    for i in range(pages):
        page = doc.new_page(width=595, height=842)
        page.insert_image(page.rect, stream=jpg)
        page.insert_text((72, 72), f"Searchable page {i + 1}", fontsize=18)
    return doc.tobytes()


def test_levels_shrink_photo_pdf_and_keep_text():
    src = photo_pdf()
    sizes = {}
    for level in ("low", "recommended", "strong"):
        r = compressor.compress(src, level)
        sizes[level] = r.after
        doc = pymupdf.open(stream=r.data, filetype="pdf")
        assert doc.page_count == 2
        assert "Searchable page 1" in doc[0].get_text()
    assert sizes["strong"] < sizes["recommended"] < len(src)
    assert sizes["recommended"] < len(src) * 0.75


def test_never_returns_a_bigger_file():
    src = make_pdf()
    r = compressor.compress(src, "low")
    assert r.after <= r.before
    if r.unchanged:
        assert r.data == src


def test_rejects_bad_input(settings):
    with pytest.raises(EditError, match="Unknown compression level"):
        compressor.compress(make_pdf(), "extreme")
    settings.EDITOR_COMPRESS_MAX_PAGES = 1
    with pytest.raises(EditError, match="up to 1 pages"):
        compressor.compress(make_pdf(pages=2), "low")
    locked = pymupdf.open(stream=make_pdf(), filetype="pdf").tobytes(encryption=pymupdf.PDF_ENCRYPT_AES_256, user_pw="u", owner_pw="o")
    with pytest.raises(EditError, match="password"):
        compressor.compress(locked, "low")


def test_only_one_compression_at_a_time():
    with compressor.one_at_a_time():
        with pytest.raises(compressor.Busy):
            with compressor.one_at_a_time(wait=0.3):
                pass


def test_compress_endpoint():
    c = Client()
    r = c.post("/api/compress", {"file": SimpleUploadedFile("a.pdf", photo_pdf(1), content_type="application/pdf"), "level": "strong"})
    assert r.status_code == 200
    info = json.loads(r["X-Editor-Compress"])
    assert info["after"] < info["before"] and info["level"] == "strong"
    assert r.content.startswith(b"%PDF-")

    assert c.post("/api/compress", {"file": SimpleUploadedFile("a.pdf", b"nope", content_type="application/pdf")}).status_code == 400
    r = c.post("/api/compress", {"file": SimpleUploadedFile("a.pdf", make_pdf(), content_type="application/pdf"), "level": "huge"})
    assert r.status_code == 422
    health = c.get("/api/health").json()
    assert health["compressMaxPages"] == 100 and health["compressMaxBytes"] == 30 * 1024 * 1024
