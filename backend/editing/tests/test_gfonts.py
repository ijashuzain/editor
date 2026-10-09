import json
import shutil

import pymupdf
import pytest
from django.test import Client

from editing import gfonts
from editing.engine import FONT_DIR, parse_edits, replace_text

from .test_engine import edit, make_pdf, spans


@pytest.fixture(autouse=True)
def font_cache(tmp_path, settings):
    """An empty, offline font cache for each test."""
    settings.EDITOR_FONT_CACHE = str(tmp_path)
    settings.EDITOR_FONTS_OFFLINE = True
    gfonts._catalog = None
    yield tmp_path
    gfonts._catalog = None


def cache_font(cache, family_key: str, weight: int, source: str = "LiberationSans-Regular.ttf", italic=False):
    """Put a font file in the cache as if it had been downloaded."""
    shutil.copy(FONT_DIR / source, cache / f"{family_key}-{weight}{'i' if italic else ''}.ttf")


@pytest.mark.parametrize(
    "name,expected",
    [
        ("ABCDEF+OpenSans-SemiBoldItalic", ("opensans", 600, True)),
        ("Poppins-Medium", ("poppins", 500, False)),
        ("Poppins SemiBold", ("poppins", 600, False)),
        ("PoppinsSemiBold", ("poppins", 600, False)),
        ("ArialMT", ("arial", 400, False)),
        ("Arial-BoldMT", ("arial", 700, False)),
        ("TimesNewRomanPS-BoldItalicMT", ("timesnewromanps", 700, True)),
        ("Calibri,Bold", ("calibri", 700, False)),
        ("Montserrat-ExtraBold", ("montserrat", 800, False)),
        ("Lato-BlackItalic", ("lato", 900, True)),
    ],
)
def test_parse_name(name, expected):
    assert gfonts.parse_name(name) == expected


def test_match_exact_and_metric_aliases():
    assert gfonts.match_name("ABCDEF+Poppins-SemiBold").as_dict() == {"family": "Poppins", "weight": 600, "italic": False, "exact": True}
    assert gfonts.match_name("Calibri-Bold").as_dict() == {"family": "Carlito", "weight": 700, "italic": False, "exact": False}
    assert gfonts.match_name("Georgia").family == "Gelasio"
    assert gfonts.match_name("ArialMT").family == "Arimo"
    assert gfonts.match_name("TimesNewRomanPS-BoldMT").family == "Tinos"
    assert gfonts.match_name("SomeUnknownFont-Regular") is None


def test_weight_snaps_to_available():
    # Carlito only has 400 and 700.
    assert gfonts.match_name("Calibri-Light").weight == 400
    assert gfonts.match_name("Calibri-Semibold").weight == 700


def test_font_file_uses_cache_and_refuses_unknown(font_cache):
    cache_font(font_cache, "carlito", 700)
    assert gfonts.font_file("Carlito", 700, False)[:4] == b"\x00\x01\x00\x00"
    with pytest.raises(ValueError):
        gfonts.font_file("../../etc/passwd", 400, False)
    with pytest.raises(OSError):
        gfonts.font_file("Carlito", 400, False)  # not cached and offline


def test_fetch_only_allows_google_hosts(settings):
    settings.EDITOR_FONTS_OFFLINE = False
    with pytest.raises(ValueError):
        gfonts._fetch("https://example.com/font.ttf")


def test_engine_prefers_google_family_of_original_font(font_cache):
    # The test PDF uses non-embedded Helvetica, which maps to Arimo.
    cache_font(font_cache, "arimo", 400)
    pdf, report = replace_text(make_pdf(embedded=False), parse_edits([edit()]), 5)
    assert report.fonts[0]["font"] == "Arimo 400"
    assert "same widths as Helvetica" in report.fonts[0]["note"]
    assert any(s["text"] == "Payment is due within 45 days." for s in spans(pdf))


def test_engine_uses_chosen_google_family_for_added_text(font_cache):
    cache_font(font_cache, "poppins", 600, "LiberationSerif-Bold.ttf")
    e = edit("Added with Poppins", gfamily="Poppins", weight=600, keepFont=False)
    del e["remove"]
    pdf, report = replace_text(make_pdf(), parse_edits([e]), 5)
    assert report.fonts[0]["font"] == "Poppins 600"
    assert "Added with Poppins" in pymupdf.open(stream=pdf, filetype="pdf")[0].get_text()


def test_engine_falls_back_when_google_font_unavailable():
    e = edit("Added text", gfamily="Poppins", weight=600, keepFont=False)
    del e["remove"]
    _pdf, report = replace_text(make_pdf(), parse_edits([e]), 5)
    assert report.fonts[0]["font"] == "Liberation Sans"


def test_unknown_gfamily_is_ignored():
    [parsed] = parse_edits([edit(gfamily="Not A Real Family 123")])
    assert parsed.gfamily is None


def test_font_endpoints(font_cache):
    c = Client()
    r = c.get("/api/fonts")
    assert r.status_code == 200
    names = [row[0] for row in r.json()["families"]]
    assert {"Carlito", "Poppins", "Gelasio"} <= set(names)

    r = c.get("/api/fonts/match", {"name": ["Calibri-Bold", "Mystery"]})
    assert r.json()["matches"] == {"Calibri-Bold": {"family": "Carlito", "weight": 700, "italic": False, "exact": False}, "Mystery": None}

    cache_font(font_cache, "carlito", 400)
    r = c.get("/api/fonts/file", {"family": "Carlito", "weight": "400"})
    assert r.status_code == 200 and r["Content-Type"] == "font/ttf"
    assert c.get("/api/fonts/file", {"family": "Nope", "weight": "400"}).status_code == 404
    assert c.get("/api/fonts/file", {"family": "Carlito", "weight": "700"}).status_code == 503


def test_catalog_reads_cached_metadata(font_cache):
    (font_cache / "catalog.json").write_text(json.dumps({"Fancy Sans": {"c": "Sans Serif", "w": [300, 500], "i": [], "p": 1}}))
    assert gfonts.match_name("FancySans-Medium").as_dict() == {"family": "Fancy Sans", "weight": 500, "italic": False, "exact": True}
