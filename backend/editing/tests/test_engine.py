import pymupdf
import pytest

from editing import engine
from editing.engine import FONT_DIR, EditError, parse_edits, replace_text

SANS = str(FONT_DIR / "LiberationSans-Regular.ttf")


def make_pdf(*, embedded=True, pages=1, rotation=0, cropbox=None, behind=False) -> bytes:
    doc = pymupdf.open()
    for _ in range(pages):
        page = doc.new_page(width=600, height=800)
        if behind:
            page.draw_rect(pymupdf.Rect(40, 80, 400, 110), color=(0, 0, 1), fill=(0.9, 0.9, 1))
        if embedded:
            page.insert_font(fontname="LS", fontfile=SANS)
            kw = {"fontname": "LS"}
        else:
            kw = {"fontname": "helv"}
        page.insert_text((56, 100), "Payment is due within 30 days.", fontsize=12, **kw)
        page.insert_text((56, 118), "This line must stay.", fontsize=12, **kw)
        if cropbox:
            page.set_cropbox(pymupdf.Rect(*cropbox))
        if rotation:
            page.set_rotation(rotation)
    return doc.tobytes()


def edit(text="Payment is due within 45 days.", **over):
    e = {
        "page": 0,
        "remove": {"x": 56, "y": 89, "w": 170, "h": 14, "base": 100, "size": 12},
        "text": text,
        "x": 56,
        "baseline": 100,
        "size": 12,
        "lineHeight": 1.2,
        "color": "#112233",
        "family": "helvetica",
        "keepFont": True,
    }
    e.update(over)
    return e


def spans(pdf: bytes, pno=0):
    doc = pymupdf.open(stream=pdf, filetype="pdf")
    page = doc[pno]
    page.set_rotation(0)
    out = []
    for b in page.get_text("dict")["blocks"]:
        for line in b.get("lines", []):
            for s in line["spans"]:
                if s["text"].strip():
                    out.append(s)
    return out


def test_replaces_line_and_keeps_neighbours():
    pdf, report = replace_text(make_pdf(), parse_edits([edit()]), 5)
    texts = [s["text"] for s in spans(pdf)]
    assert "30 days" not in " ".join(texts)
    assert "Payment is due within 45 days." in texts
    assert "This line must stay." in texts
    assert report.removed == 1


def test_reuses_original_embedded_font_at_same_baseline():
    pdf, report = replace_text(make_pdf(embedded=True), parse_edits([edit()]), 5)
    new = next(s for s in spans(pdf) if s["text"].startswith("Payment"))
    assert report.fonts[0]["original"] is True
    assert "Liberation" in new["font"]
    assert new["origin"][0] == pytest.approx(56, abs=0.5)
    assert new["origin"][1] == pytest.approx(100, abs=0.5)
    assert new["size"] == pytest.approx(12, abs=0.1)
    assert new["color"] == 0x112233


def test_falls_back_to_liberation_and_says_so():
    pdf, report = replace_text(make_pdf(embedded=False), parse_edits([edit()]), 5)
    assert report.fonts[0]["original"] is False
    assert report.fonts[0]["font"] == "Liberation Sans"
    assert "in place of Helvetica" in report.fonts[0]["note"]
    assert any(s["text"] == "Payment is due within 45 days." for s in spans(pdf))


def test_shapes_malayalam():
    pdf, report = replace_text(make_pdf(), parse_edits([edit("പണം 45 ദിവസത്തിനകം")]), 5)
    assert report.fonts[0]["font"] == "Noto"
    doc = pymupdf.open(stream=pdf, filetype="pdf")
    assert any("Malayalam" in f[3] for f in doc[0].get_fonts())
    text = doc[0].get_text()
    assert "45" in text and "30 days" not in text


def test_keeps_graphics_under_removed_text():
    src = make_pdf(behind=True)
    before = len(pymupdf.open(stream=src, filetype="pdf")[0].get_drawings())
    pdf, _ = replace_text(src, parse_edits([edit()]), 5)
    after = len(pymupdf.open(stream=pdf, filetype="pdf")[0].get_drawings())
    assert after == before


def test_rotated_page_with_cropbox_uses_browser_coordinates():
    # The browser sends coordinates relative to the CropBox, unrotated.
    src = make_pdf(rotation=90, cropbox=(20, 40, 580, 780))
    e = edit(remove={"x": 36, "y": 49, "w": 170, "h": 14, "base": 60, "size": 12}, x=36, baseline=60)
    pdf, _ = replace_text(src, parse_edits([e]), 5)
    doc = pymupdf.open(stream=pdf, filetype="pdf")
    assert doc[0].rotation == 90
    new = next(s for s in spans(pdf) if s["text"].startswith("Payment"))
    assert new["text"] == "Payment is due within 45 days."
    assert new["origin"][0] == pytest.approx(36, abs=0.5)
    assert new["origin"][1] == pytest.approx(60, abs=0.5)


def test_empty_text_just_removes():
    pdf, report = replace_text(make_pdf(), parse_edits([edit("")]), 5)
    assert all(not s["text"].startswith("Payment") for s in spans(pdf))
    assert report.fonts[0]["font"] is None


def test_multiline_and_alignment():
    pdf, _ = replace_text(make_pdf(), parse_edits([edit("Short\nA much longer line", align="right")]), 5)
    s = {x["text"]: x for x in spans(pdf)}
    short, long = s["Short"], s["A much longer line"]
    assert short["origin"][1] == pytest.approx(100, abs=0.5)
    assert long["origin"][1] == pytest.approx(114.4, abs=0.5)
    assert short["bbox"][2] == pytest.approx(long["bbox"][2], abs=1)


def test_rejects_too_many_pages():
    with pytest.raises(EditError, match="up to 5 pages"):
        replace_text(make_pdf(pages=6), parse_edits([edit()]), 5)


def test_rejects_encrypted():
    doc = pymupdf.open(stream=make_pdf(), filetype="pdf")
    locked = doc.tobytes(encryption=pymupdf.PDF_ENCRYPT_AES_256, user_pw="u", owner_pw="o")
    with pytest.raises(EditError, match="password"):
        replace_text(locked, parse_edits([edit()]), 5)


def test_rejects_bad_edits():
    with pytest.raises(EditError):
        parse_edits({"not": "a list"})
    with pytest.raises(EditError):
        parse_edits([edit(size="12")])
    with pytest.raises(EditError, match="does not exist"):
        replace_text(make_pdf(), parse_edits([edit(page=3)]), 5)


@pytest.mark.parametrize(
    "text,expected",
    [("Hello", False), ("Café ✓ — “quotes”", False), ("Привет", False), ("മലയാളം", True), ("नमस्ते", True), ("مرحبا", True)],
)
def test_needs_shaping(text, expected):
    assert engine.needs_shaping(text) is expected


FIXTURE = engine.Path(__file__).parent / "fixtures" / "chrome-subset-fonts.pdf"


def _line(doc_bytes: bytes, needle: str) -> dict:
    return next(s for s in spans(doc_bytes) if needle in s["text"])


def _edit_for(span: dict, text: str, **over) -> dict:
    x0, y0, x1, y1 = span["bbox"]
    bx, by = span["origin"]
    e = {
        "page": 0,
        "remove": {"x": x0, "y": y0, "w": x1 - x0, "h": y1 - y0, "base": by, "size": span["size"]},
        "text": text,
        "x": bx,
        "baseline": by,
        "size": span["size"],
        "keepFont": True,
    }
    e.update(over)
    return e


def test_reuses_subset_font_without_cmap_via_tounicode():
    # Chrome (like Word) embeds subset fonts with no cmap table.
    src = FIXTURE.read_bytes()
    span = _line(src, "Payment")
    pdf, report = replace_text(src, parse_edits([_edit_for(span, "Payment is due within 30 days of each voice.")]), 5)
    assert report.fonts[0] == {"edit": 0, "font": "ArialMT", "original": True, "note": None}
    out = _line(pdf, "Payment")
    assert out["text"] == "Payment is due within 30 days of each voice."
    assert out["origin"] == pytest.approx(span["origin"], abs=0.3)


def test_subset_font_missing_glyphs_falls_back():
    src = FIXTURE.read_bytes()
    span = _line(src, "Kozhikode")
    pdf, report = replace_text(src, parse_edits([_edit_for(span, "Signed in Kozhikode, India.", family="times")]), 5)
    assert report.fonts[0]["original"] is False
    assert report.fonts[0]["note"] == "Using Liberation Serif in place of Georgia."
    assert _line(pdf, "India")["text"].replace("\xa0", " ") == "Signed in Kozhikode, India."


def test_add_only_edit_draws_without_removing():
    e = edit("മലയാളം")
    del e["remove"]
    pdf, report = replace_text(make_pdf(), parse_edits([e]), 5)
    assert report.removed == 0
    text = pymupdf.open(stream=pdf, filetype="pdf")[0].get_text()
    assert "Payment is due within 30 days." in text
