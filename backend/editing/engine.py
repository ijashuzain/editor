"""Replace text in a PDF in place.

Each edit names an original line of text (its box and baseline, in PDF points,
top-left origin, unrotated page space, relative to the CropBox: the same space
pdf.js and PyMuPDF use) and the new text to draw there.

The original characters are removed with a redaction limited to text, so
images and vector graphics under them stay. The new text is drawn with the
original embedded font when it has every glyph, otherwise with a
metric-compatible Liberation font. Scripts that need shaping (Malayalam, Hindi,
Arabic and so on) go through insert_htmlbox, which shapes with HarfBuzz and
falls back to MuPDF's bundled Noto fonts.
"""

from __future__ import annotations

import io
import re
import unicodedata
from dataclasses import dataclass, field
from pathlib import Path

import pymupdf
from fontTools.ttLib import TTFont

from . import gfonts

FONT_DIR = Path(__file__).resolve().parent / "fonts"

LIBERATION = {
    ("helvetica", False, False): "LiberationSans-Regular.ttf",
    ("helvetica", True, False): "LiberationSans-Bold.ttf",
    ("helvetica", False, True): "LiberationSans-Italic.ttf",
    ("helvetica", True, True): "LiberationSans-BoldItalic.ttf",
    ("times", False, False): "LiberationSerif-Regular.ttf",
    ("times", True, False): "LiberationSerif-Bold.ttf",
    ("times", False, True): "LiberationSerif-Italic.ttf",
    ("times", True, True): "LiberationSerif-BoldItalic.ttf",
    ("courier", False, False): "LiberationMono-Regular.ttf",
    ("courier", True, False): "LiberationMono-Bold.ttf",
    ("courier", False, True): "LiberationMono-Italic.ttf",
    ("courier", True, True): "LiberationMono-BoldItalic.ttf",
}
FAMILY_LABEL = {"helvetica": "Liberation Sans", "times": "Liberation Serif", "courier": "Liberation Mono"}
CSS_FAMILY = {"helvetica": "sans-serif", "times": "serif", "courier": "monospace"}

MAX_EDITS = 500
MAX_TEXT = 5000


class EditError(ValueError):
    """A problem with the request that the user can fix."""


@dataclass
class Edit:
    page: int
    text: str
    x: float
    baseline: float
    size: float
    line_height: float = 1.2
    color: str = "#111111"
    opacity: float = 1.0
    family: str = "helvetica"
    bold: bool = False
    italic: bool = False
    align: str = "left"
    keep_font: bool = True
    # Google Fonts family chosen in the browser (or matched from the original font), and its weight.
    gfamily: str | None = None
    weight: int = 400
    # The original line to remove; None when the edit only adds text.
    remove_x: float | None = None
    remove_y: float = 0
    remove_w: float = 0
    remove_h: float = 0
    remove_base: float = 0
    remove_size: float = 0


@dataclass
class Report:
    removed: int = 0
    fonts: list[dict] = field(default_factory=list)


def _num(v, name: str, lo: float = -1e5, hi: float = 1e5) -> float:
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        raise EditError(f"{name} must be a number.")
    f = float(v)
    if not (lo <= f <= hi):
        raise EditError(f"{name} is out of range.")
    return f


def parse_edits(raw) -> list[Edit]:
    """Validate the JSON sent by the browser."""
    if not isinstance(raw, list):
        raise EditError("edits must be a list.")
    if len(raw) > MAX_EDITS:
        raise EditError(f"Too many edits (at most {MAX_EDITS}).")
    edits = []
    for i, e in enumerate(raw):
        if not isinstance(e, dict):
            raise EditError(f"Edit {i} is not an object.")
        rm = e.get("remove")
        if rm is not None and not isinstance(rm, dict):
            raise EditError(f"Edit {i} has an invalid remove box.")
        text = e.get("text", "")
        if not isinstance(text, str) or len(text) > MAX_TEXT:
            raise EditError(f"Edit {i} text is missing or too long.")
        family = e.get("family") if e.get("family") in CSS_FAMILY else "helvetica"
        align = e.get("align") if e.get("align") in ("left", "center", "right") else "left"
        color = e.get("color", "#111111")
        if not isinstance(color, str) or not re.fullmatch(r"#[0-9a-fA-F]{6}", color):
            color = "#111111"
        removal = {}
        if rm is not None:
            removal = dict(
                remove_x=_num(rm.get("x"), "remove.x"),
                remove_y=_num(rm.get("y"), "remove.y"),
                remove_w=_num(rm.get("w"), "remove.w", 0),
                remove_h=_num(rm.get("h"), "remove.h", 0),
                remove_base=_num(rm.get("base"), "remove.base"),
                remove_size=_num(rm.get("size"), "remove.size", 0.5, 1000),
            )
        edits.append(
            Edit(
                page=int(_num(e.get("page"), "page", 0, 10_000)),
                **removal,
                text=text,
                x=_num(e.get("x"), "x"),
                baseline=_num(e.get("baseline"), "baseline"),
                size=_num(e.get("size"), "size", 1, 1000),
                line_height=_num(e.get("lineHeight", 1.2), "lineHeight", 0.5, 5),
                color=color,
                opacity=_num(e.get("opacity", 1), "opacity", 0, 1),
                family=family,
                bold=bool(e.get("bold", False)),
                italic=bool(e.get("italic", False)),
                align=align,
                keep_font=bool(e.get("keepFont", True)),
                gfamily=e["gfamily"] if isinstance(e.get("gfamily"), str) and gfonts.is_known(e["gfamily"]) else None,
                weight=int(_num(e.get("weight", 700 if e.get("bold") else 400), "weight", 100, 900)),
            )
        )
    return edits


def _rgb(hex_color: str) -> tuple[float, float, float]:
    n = int(hex_color[1:], 16)
    return ((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255


def _escape(s: str) -> str:
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def needs_shaping(text: str) -> bool:
    """True when the text holds a script that glyph-by-glyph drawing gets wrong."""
    for ch in text:
        o = ord(ch)
        if o < 0x0250 or ch.isspace():
            continue
        if 0x0370 <= o <= 0x052F or 0x1E00 <= o <= 0x1FFF or 0x2000 <= o <= 0x2BFF:
            continue  # Greek, Cyrillic, Latin Extended Additional, punctuation and symbols
        if unicodedata.category(ch).startswith(("M", "L")):
            return True
    return False


class FontCache:
    """Fonts loaded once per request: original embedded fonts and Liberation files."""

    def __init__(self, doc: pymupdf.Document):
        self.doc = doc
        self._extracted: dict[int, tuple[bytes, set[int] | None]] = {}
        # Code point to glyph id maps for reused original fonts, by font xref.
        self.rebuilt: dict[int, dict[int, int]] = {}
        self._files: dict[str, bytes] = {}
        self._google: dict[str, tuple[bytes, set[int]] | None] = {}
        self._measure: dict[str, pymupdf.Font] = {}

    def original(self, xref: int) -> tuple[bytes, set[int] | None]:
        """The embedded font program and the code points it can draw, if it is TrueType or OpenType.

        Subset fonts written by Word, Chrome and most PDF producers drop the
        font's own cmap table; the PDF's ToUnicode map says which glyph is which
        character instead. In that case a cmap is rebuilt from ToUnicode so the
        font can be used again.
        """
        if xref not in self._extracted:
            buf, cmap = b"", None
            try:
                _name, ext, _type, buf = self.doc.extract_font(xref)
                if ext in ("ttf", "otf") and buf:
                    font = TTFont(io.BytesIO(buf))
                    table = font.getBestCmap()
                    if table:
                        cmap = set(table)
                        self.rebuilt[xref] = _one_per_glyph({cp: font.getGlyphID(g) for cp, g in table.items()})
                    else:
                        mapping = _unicode_to_gid(self.doc, xref)
                        if mapping:
                            buf = _with_cmap(font, mapping)
                            cmap = set(mapping)
                            self.rebuilt[xref] = mapping
            except Exception:  # noqa: BLE001 - a font we cannot read is simply not reused
                buf, cmap = b"", None
            self._extracted[xref] = (buf, cmap)
        return self._extracted[xref]

    def google(self, family: str, weight: int, italic: bool) -> tuple[bytes, set[int]] | None:
        """A Google Fonts file and its code points, or None when it cannot be had."""
        key = f"g:{family}:{weight}:{italic}"
        if key not in self._google:
            try:
                buf = gfonts.font_file(family, weight, italic)
                cmap = TTFont(io.BytesIO(buf), lazy=True).getBestCmap() or {}
                self._google[key] = (buf, set(cmap))
            except Exception:  # noqa: BLE001 - offline or unknown family: fall back
                self._google[key] = None
        return self._google[key]

    def liberation(self, family: str, bold: bool, italic: bool) -> tuple[str, bytes]:
        name = LIBERATION[(family, bold, italic)]
        if name not in self._files:
            self._files[name] = (FONT_DIR / name).read_bytes()
        return name, self._files[name]

    def measure(self, key: str, buf: bytes) -> pymupdf.Font:
        if key not in self._measure:
            self._measure[key] = pymupdf.Font(fontbuffer=buf)
        return self._measure[key]


def _ref(value: tuple[str, str]) -> int | None:
    kind, v = value
    m = re.match(r"\[?\s*(\d+) 0 R", v) if kind in ("xref", "array") else None
    return int(m.group(1)) if m else None


def _unicode_to_gid(doc: pymupdf.Document, xref: int) -> dict[int, int]:
    """Map Unicode code points to glyph ids for a Type0 (CID) font, from its ToUnicode CMap."""
    if doc.xref_get_key(xref, "Subtype")[1] != "/Type0":
        return {}
    to_unicode = _ref(doc.xref_get_key(xref, "ToUnicode"))
    descendant = _ref(doc.xref_get_key(xref, "DescendantFonts"))
    if not to_unicode or not descendant:
        return {}

    cid_to_gid = None  # None means Identity
    kind, val = doc.xref_get_key(descendant, "CIDToGIDMap")
    if kind == "xref":
        raw = doc.xref_stream(_ref((kind, val)))
        cid_to_gid = {i // 2: (raw[i] << 8) | raw[i + 1] for i in range(0, len(raw) - 1, 2)}

    text = doc.xref_stream(to_unicode).decode("latin-1")
    pairs: dict[int, str] = {}

    def uni(hexstr: str) -> str:
        b = bytes.fromhex(hexstr)
        return b.decode("utf-16-be", errors="ignore")

    for block in re.findall(r"beginbfchar(.*?)endbfchar", text, re.S):
        for src, dst in re.findall(r"<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]*)>", block):
            pairs[int(src, 16)] = uni(dst)
    for block in re.findall(r"beginbfrange(.*?)endbfrange", text, re.S):
        for lo, hi, rest in re.findall(r"<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(<[0-9a-fA-F]*>|\[[^\]]*\])", block):
            lo_i, hi_i = int(lo, 16), int(hi, 16)
            if hi_i - lo_i > 0xFFFF:
                continue
            if rest.startswith("["):
                for k, dst in enumerate(re.findall(r"<([0-9a-fA-F]*)>", rest)):
                    pairs[lo_i + k] = uni(dst)
            else:
                start = bytes.fromhex(rest[1:-1])
                base = int.from_bytes(start, "big")
                for k in range(hi_i - lo_i + 1):
                    pairs[lo_i + k] = (base + k).to_bytes(len(start), "big").decode("utf-16-be", errors="ignore")

    out: dict[int, int] = {}
    for cid, s in pairs.items():
        if len(s) != 1:
            continue  # ligatures map one glyph to several characters; skip them
        gid = cid if cid_to_gid is None else cid_to_gid.get(cid)
        if gid:
            out.setdefault(ord(s), gid)
    return _one_per_glyph(out)


def _one_per_glyph(mapping: dict[int, int]) -> dict[int, int]:
    """Keep the lowest code point per glyph.

    Fonts often map both space and no-break space to one glyph. MuPDF then
    writes a ToUnicode that turns every space into a no-break space, which
    breaks search and copy, so the written ToUnicode uses this mapping instead.
    """
    by_gid: dict[int, int] = {}
    for cp, gid in sorted(mapping.items()):
        by_gid.setdefault(gid, cp)
    return {cp: gid for gid, cp in by_gid.items()}


def _with_cmap(font: TTFont, mapping: dict[int, int]) -> bytes:
    """Return the font with a Unicode cmap built from a code point to glyph id mapping."""
    from fontTools.ttLib import newTable
    from fontTools.ttLib.tables._c_m_a_p import CmapSubtable

    order = font.getGlyphOrder()
    cmap = {cp: order[gid] for cp, gid in mapping.items() if gid < len(order)}
    sub = CmapSubtable.newSubtable(4 if max(cmap, default=0) <= 0xFFFF else 12)
    sub.platformID, sub.platEncID, sub.language = 3, 1 if sub.format == 4 else 10, 0
    sub.cmap = cmap
    table = newTable("cmap")
    table.tableVersion = 0
    table.tables = [sub]
    font["cmap"] = table
    out = io.BytesIO()
    font.save(out)
    return out.getvalue()


def _tounicode(mapping: dict[int, int]) -> bytes:
    """A ToUnicode CMap for Identity-H glyph ids."""
    entries = sorted((gid, cp) for cp, gid in mapping.items())
    lines = [
        "/CIDInit /ProcSet findresource begin 12 dict begin begincmap",
        "/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def",
        "/CMapName /Adobe-Identity-UCS def /CMapType 2 def",
        "1 begincodespacerange <0000> <FFFF> endcodespacerange",
    ]
    for i in range(0, len(entries), 100):
        chunk = entries[i : i + 100]
        lines.append(f"{len(chunk)} beginbfchar")
        for gid, cp in chunk:
            lines.append(f"<{gid:04X}> <{chr(cp).encode('utf-16-be').hex().upper()}>")
        lines.append("endbfchar")
    lines += ["endcmap", "CMapName currentdict /CMap defineresource pop", "end end"]
    return "\n".join(lines).encode("ascii")


def _fix_tounicode(doc: pymupdf.Document, page: pymupdf.Page, alias: str, mapping: dict[int, int]) -> None:
    """MuPDF guesses ToUnicode for fonts it embeds; for rebuilt fonts we know the real mapping."""
    for xref, *_rest, refname, _enc in [f[:6] for f in page.get_fonts(full=True)]:
        if refname == alias:
            target = _ref(doc.xref_get_key(xref, "ToUnicode"))
            if target:
                doc.update_stream(target, _tounicode(mapping))


def _strip_subset(name: str) -> str:
    return re.sub(r"^[A-Z]{6}\+", "", name or "")


def _original_font(page: pymupdf.Page, band: pymupdf.Rect) -> tuple[int | None, str]:
    """The xref and name of the font used by the text inside a band, before removal."""
    names = []
    for block in page.get_text("dict", clip=band)["blocks"]:
        for line in block.get("lines", []):
            for span in line["spans"]:
                if span["text"].strip():
                    names.append(span["font"])
    if not names:
        return None, ""
    name = max(set(names), key=names.count)
    want = _font_key(name)
    for xref, _ext, _type, basefont, *_ in page.get_fonts(full=True):
        if _font_key(basefont) == want:
            return xref, name
    return None, name


def _font_key(name: str) -> str:
    """Compare font names loosely: 'ABCDEF+Arial-BoldMT' and 'Arial Bold' match."""
    key = re.sub(r"[^a-z0-9]", "", _strip_subset(name).lower())
    return re.sub(r"(regular|roman|psmt|mt|ps)$", "", key)


def _band(e: Edit, page_rect: pymupdf.Rect) -> pymupdf.Rect:
    """A thin strip through the middle of the original glyphs.

    Redaction removes every character it touches, so a strip around x-height
    catches the whole line without reaching the lines above or below.
    """
    s = e.remove_size
    assert e.remove_x is not None
    r = pymupdf.Rect(e.remove_x + 0.5, e.remove_base - s * 0.55, e.remove_x + max(1.0, e.remove_w - 0.5), e.remove_base - s * 0.2)
    return r & page_rect


def _draw_simple(page: pymupdf.Page, e: Edit, alias: str, font: pymupdf.Font) -> None:
    lines = e.text.split("\n")
    widths = [font.text_length(line, fontsize=e.size) for line in lines]
    widest = max(widths, default=0)
    for i, line in enumerate(lines):
        if not line:
            continue
        shift = {"center": (widest - widths[i]) / 2, "right": widest - widths[i]}.get(e.align, 0)
        page.insert_text(
            (e.x + shift, e.baseline + i * e.size * e.line_height),
            line,
            fontname=alias,
            fontsize=e.size,
            color=_rgb(e.color),
            fill_opacity=e.opacity,
        )


def _draw_shaped(page: pymupdf.Page, e: Edit, fonts: FontCache) -> None:
    name, _ = fonts.liberation(e.family, e.bold, e.italic)
    lines = e.text.split("\n")
    top = e.baseline - e.size * 0.95
    height = len(lines) * e.size * e.line_height * 1.6 + e.size * 2
    rect = pymupdf.Rect(e.x, top, page.rect.width - 2, top + height)
    css = (
        f"@font-face {{font-family: base; src: url({name});}} "
        f"body {{margin: 0; font-family: base, {CSS_FAMILY[e.family]}; font-size: {e.size}px; "
        f"line-height: {e.line_height}; color: {e.color}; text-align: {e.align}; "
        f"font-weight: {'bold' if e.bold else 'normal'}; font-style: {'italic' if e.italic else 'normal'};}}"
    )
    html = "<body>" + "<br>".join(_escape(line) for line in lines) + "</body>"
    archive = pymupdf.Archive(str(FONT_DIR))
    spare, _scale = page.insert_htmlbox(rect, html, css=css, archive=archive, opacity=e.opacity, scale_low=1)
    if spare < 0:
        page.insert_htmlbox(rect, html, css=css, archive=archive, opacity=e.opacity)


def replace_text(pdf: bytes, edits: list[Edit], max_pages: int) -> tuple[bytes, Report]:
    try:
        doc = pymupdf.open(stream=pdf, filetype="pdf")
    except Exception as exc:  # noqa: BLE001
        raise EditError("This file could not be opened as a PDF.") from exc
    if doc.needs_pass:
        raise EditError("This PDF is password-protected. Remove the password, then try again.")
    if doc.page_count > max_pages:
        raise EditError(f"Text editing works on PDFs of up to {max_pages} pages. This one has {doc.page_count}.")

    report = Report()
    fonts = FontCache(doc)
    by_page: dict[int, list[tuple[int, Edit]]] = {}
    for i, e in enumerate(edits):
        if e.page >= doc.page_count:
            raise EditError(f"Edit {i} refers to page {e.page + 1}, which does not exist.")
        by_page.setdefault(e.page, []).append((i, e))

    for pno, items in by_page.items():
        page = doc[pno]
        rotation = page.rotation
        if rotation:
            page.set_rotation(0)  # work in unrotated space, as the browser does
        page_rect = page.rect

        # Look up the original fonts before their text is removed.
        originals: dict[int, tuple[int | None, str]] = {}
        redacted = 0
        for i, e in items:
            originals[i] = (None, "")
            if e.remove_x is None:
                continue
            band = _band(e, page_rect)
            if not band.is_empty:
                originals[i] = _original_font(page, band)
                page.add_redact_annot(band)
                redacted += 1
        if redacted:
            page.apply_redactions(
                images=pymupdf.PDF_REDACT_IMAGE_NONE,
                graphics=pymupdf.PDF_REDACT_LINE_ART_NONE,
                text=pymupdf.PDF_REDACT_TEXT_REMOVE,
            )
        report.removed += redacted

        registered: set[str] = set()
        for i, e in items:
            if not e.text.strip():
                report.fonts.append({"edit": i, "font": None, "note": "Text removed."})
                continue
            xref, orig_name = originals[i]

            if needs_shaping(e.text):
                _draw_shaped(page, e, fonts)
                report.fonts.append({"edit": i, "font": "Noto", "original": False, "note": None})
                continue

            glyphs = {ord(c) for c in e.text if not c.isspace()}
            if e.keep_font and xref:
                buf, cmap = fonts.original(xref)
                if buf and cmap is not None and glyphs <= cmap:
                    alias = f"orig{xref}"
                    if alias not in registered:
                        page.insert_font(fontname=alias, fontbuffer=buf)
                        registered.add(alias)
                    _draw_simple(page, e, alias, fonts.measure(alias, buf))
                    report.fonts.append({"edit": i, "font": orig_name, "original": True, "note": None})
                    continue

            # Next best: the same family from Google Fonts, or one with the same widths.
            candidates: list[tuple[str, int, bool, str | None]] = []
            if e.keep_font and orig_name:
                m = gfonts.match_name(orig_name)
                if m:
                    note = None if m.exact else f"Using {m.family} (same widths as {orig_name}) in place of {orig_name}."
                    candidates.append((m.family, m.weight, m.italic, note))
            if e.gfamily:
                note = f"Using {e.gfamily} in place of {orig_name}." if orig_name and e.keep_font else None
                candidates.append((e.gfamily, e.weight, e.italic, note))
            chosen = None
            for family, weight, italic, note in candidates:
                got = fonts.google(family, weight, italic)
                if got and glyphs <= got[1]:
                    chosen = (family, weight, italic, note, got[0])
                    break
            if chosen:
                family, weight, italic, note, buf = chosen
                alias = "g" + re.sub(r"[^A-Za-z0-9]", "", family) + str(weight) + ("i" if italic else "")
                if alias not in registered:
                    page.insert_font(fontname=alias, fontbuffer=buf)
                    registered.add(alias)
                _draw_simple(page, e, alias, fonts.measure(alias, buf))
                label = f"{family} {weight}{' Italic' if italic else ''}"
                report.fonts.append({"edit": i, "font": label, "original": False, "note": note})
                continue

            name, buf = fonts.liberation(e.family, e.bold, e.italic)
            alias = name.replace("-", "").removesuffix(".ttf")
            if alias not in registered:
                page.insert_font(fontname=alias, fontbuffer=buf)
                registered.add(alias)
            _draw_simple(page, e, alias, fonts.measure(alias, buf))
            label = FAMILY_LABEL[e.family] + (" Bold" if e.bold else "") + (" Italic" if e.italic else "")
            note = f"Using {label} in place of {orig_name}." if orig_name and e.keep_font else None
            report.fonts.append({"edit": i, "font": label, "original": False, "note": note})

        for alias in registered:
            if alias.startswith("orig"):
                mapping = fonts.rebuilt.get(int(alias[4:]))
                if mapping:
                    _fix_tounicode(doc, page, alias, mapping)

        if rotation:
            page.set_rotation(rotation)

    try:
        doc.subset_fonts()
    except Exception:  # noqa: BLE001 - subsetting only saves space
        pass
    out = doc.tobytes(garbage=3, deflate=True)
    doc.close()
    return out, report
