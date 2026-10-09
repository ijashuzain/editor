"""Google Fonts: the family catalog, matching PDF font names to families, and cached font files.

PDF font names look like "ABCDEF+OpenSans-SemiBoldItalic" or "Poppins Medium".
They are matched to a Google Fonts family plus weight and style. Common
commercial fonts that Google does not host map to metric-compatible families
(Calibri to Carlito, Georgia to Gelasio and so on), so replacement text takes
the same width as the original.

Font files are static TrueType instances from the Google Fonts CSS API,
downloaded once and cached on disk. Only Google's font hosts are contacted,
and only for families in the catalog.
"""

from __future__ import annotations

import json
import os
import re
import ssl
import tempfile
import time
import urllib.request
from dataclasses import dataclass
from pathlib import Path

import certifi
from django.conf import settings

METADATA_URL = "https://fonts.google.com/metadata/fonts"
CSS_URL = "https://fonts.googleapis.com/css2?family={family}:ital,wght@{ital},{weight}"
# A user agent without WOFF2 support makes the CSS API return static TrueType files.
CSS_USER_AGENT = "Wget/1.21"
CATALOG_MAX_AGE = 7 * 24 * 3600
MAX_FONT_BYTES = 10 * 1024 * 1024
TIMEOUT = 15
ALLOWED_PREFIXES = ("https://fonts.google.com/", "https://fonts.googleapis.com/", "https://fonts.gstatic.com/")

# Fonts Google does not host, mapped to families with the same advance widths.
METRIC_ALIASES = {
    "calibri": "Carlito",
    "cambria": "Caladea",
    "georgia": "Gelasio",
    "arial": "Arimo",
    "helvetica": "Arimo",
    "liberationsans": "Arimo",
    "timesnewroman": "Tinos",
    "times": "Tinos",
    "liberationserif": "Tinos",
    "couriernew": "Cousine",
    "courier": "Cousine",
    "liberationmono": "Cousine",
}

_ALL = [100, 200, 300, 400, 500, 600, 700, 800, 900]
# Families always offered, even when the catalog cannot be fetched.
FALLBACK_CATALOG = {
    "Arimo": {"c": "Sans Serif", "w": [400, 500, 600, 700], "i": [400, 500, 600, 700], "p": 300},
    "Tinos": {"c": "Serif", "w": [400, 700], "i": [400, 700], "p": 300},
    "Cousine": {"c": "Monospace", "w": [400, 700], "i": [400, 700], "p": 300},
    "Carlito": {"c": "Sans Serif", "w": [400, 700], "i": [400, 700], "p": 300},
    "Caladea": {"c": "Serif", "w": [400, 700], "i": [400, 700], "p": 300},
    "Gelasio": {"c": "Serif", "w": [400, 500, 600, 700], "i": [400, 500, 600, 700], "p": 300},
    "Roboto": {"c": "Sans Serif", "w": _ALL, "i": _ALL, "p": 2},
    "Open Sans": {"c": "Sans Serif", "w": [300, 400, 500, 600, 700, 800], "i": [300, 400, 500, 600, 700, 800], "p": 3},
    "Lato": {"c": "Sans Serif", "w": [100, 300, 400, 700, 900], "i": [100, 300, 400, 700, 900], "p": 6},
    "Montserrat": {"c": "Sans Serif", "w": _ALL, "i": _ALL, "p": 4},
    "Poppins": {"c": "Sans Serif", "w": _ALL, "i": _ALL, "p": 8},
    "Inter": {"c": "Sans Serif", "w": _ALL, "i": _ALL, "p": 5},
}

WEIGHT_WORDS = [
    ("extralight", 200), ("ultralight", 200), ("semibold", 600), ("demibold", 600),
    ("extrabold", 800), ("ultrabold", 800), ("hairline", 100), ("thin", 100),
    ("light", 300), ("regular", 400), ("normal", 400), ("book", 400), ("roman", 400),
    ("medium", 500), ("bold", 700), ("heavy", 800), ("black", 900),
]  # fmt: skip
# Words peeled off the end of a name; "Semi" and "Extra" catch "SemiBold" split into two words.
STYLE_SUFFIXES = {w for w, _ in WEIGHT_WORDS} | {"italic", "oblique", "it", "mt", "ps", "psmt", "semi", "demi", "extra", "ultra"}
FAMILY_NAME = re.compile(r"^[A-Za-z0-9 ]{1,64}$")


def _key(name: str) -> str:
    return re.sub(r"[^a-z0-9]", "", name.lower())


def cache_dir() -> Path:
    configured = getattr(settings, "EDITOR_FONT_CACHE", "")
    d = Path(configured) if configured else Path(tempfile.gettempdir()) / "editor-fonts"
    d.mkdir(parents=True, exist_ok=True)
    return d


_TLS = ssl.create_default_context(cafile=certifi.where())


def _fetch(url: str, *, user_agent: str = "editor-font-cache", limit: int = MAX_FONT_BYTES) -> bytes:
    if getattr(settings, "EDITOR_FONTS_OFFLINE", False):
        raise OSError("Font downloads are disabled.")
    if not url.startswith(ALLOWED_PREFIXES):
        raise ValueError("Refusing to fetch from an unexpected host.")
    req = urllib.request.Request(url, headers={"User-Agent": user_agent})
    with urllib.request.urlopen(req, timeout=TIMEOUT, context=_TLS) as r:  # noqa: S310 - host checked above
        data = r.read(limit + 1)
    if len(data) > limit:
        raise ValueError("Download too large.")
    return data


def _write_atomic(path: Path, data: bytes) -> None:
    tmp = path.with_name(f"{path.name}.{os.getpid()}.tmp")
    tmp.write_bytes(data)
    os.replace(tmp, path)


_catalog: dict[str, dict] | None = None
_catalog_loaded_at = 0.0


def catalog() -> dict[str, dict]:
    """Families by name: {"c": category, "w": upright weights, "i": italic weights, "p": popularity rank}."""
    global _catalog, _catalog_loaded_at
    if _catalog is not None and time.time() - _catalog_loaded_at < 3600:
        return _catalog
    path = cache_dir() / "catalog.json"
    if not path.exists() or time.time() - path.stat().st_mtime > CATALOG_MAX_AGE:
        try:
            raw = _fetch(METADATA_URL, limit=20 * 1024 * 1024).decode("utf-8")
            data = json.loads(raw[raw.index("{") :])
            compact = {}
            for fam in data["familyMetadataList"]:
                fonts = fam.get("fonts", {})
                compact[fam["family"]] = {
                    "c": fam.get("category", ""),
                    "w": sorted(int(k) for k in fonts if k.isdigit()),
                    "i": sorted(int(k[:-1]) for k in fonts if k.endswith("i") and k[:-1].isdigit()),
                    "p": fam.get("popularity", 9999),
                }
            _write_atomic(path, json.dumps(compact, separators=(",", ":")).encode())
        except Exception:  # noqa: BLE001 - an old or missing catalog is still usable
            pass
    try:
        loaded = json.loads(path.read_bytes())
    except Exception:  # noqa: BLE001
        loaded = {}
    for name, entry in FALLBACK_CATALOG.items():
        loaded.setdefault(name, entry)
    _catalog, _catalog_loaded_at = loaded, time.time()
    return loaded


@dataclass(frozen=True)
class Match:
    family: str
    weight: int
    italic: bool
    exact: bool  # False when the family is a metric-compatible stand-in

    def as_dict(self) -> dict:
        return {"family": self.family, "weight": self.weight, "italic": self.italic, "exact": self.exact}


def parse_name(pdf_name: str) -> tuple[str, int, bool]:
    """Split a PDF font name into a family key, a weight and an italic flag."""
    name = re.sub(r"^[A-Z]{6}\+", "", pdf_name or "").strip()
    m = re.match(r"^(.*?)\s*[-,]\s*(.*)$", name)
    base, style = (m.group(1), m.group(2)) if m else (name, "")
    if not style:
        # "Poppins SemiBold Italic" or "PoppinsSemiBold": peel style words off the end.
        words = re.findall(r"[A-Z]+(?![a-z])|[A-Z]?[a-z]+|\d+", base)
        tail: list[str] = []
        while len(words) > 1 and words[-1].lower() in STYLE_SUFFIXES:
            tail.insert(0, words.pop())
        base, style = "".join(words), "".join(tail)
    s = style.lower()
    italic = "italic" in s or "oblique" in s or s.endswith("it")
    weight = next((w for word, w in WEIGHT_WORDS if word in s), 400)
    fam = re.sub(r"(psmt|mt)$", "", _key(base))
    return fam, weight, italic


def match_name(pdf_name: str) -> Match | None:
    """The Google Fonts family for a PDF font name, or a metric-compatible stand-in."""
    fam, weight, italic = parse_name(pdf_name)
    if not fam:
        return None
    by_key = {_key(n): n for n in catalog()}
    # PostScript names often end in "PS" ("TimesNewRomanPS"); try with and without it.
    keys = [fam, re.sub(r"ps$", "", fam)]
    family = next((by_key[k] for k in keys if k in by_key), None)
    exact = True
    if not family:
        family = next((METRIC_ALIASES[k] for k in keys if k in METRIC_ALIASES), None)
        if not family:
            return None
        exact = False
    return Match(family, snap_weight(family, weight, italic), italic, exact)


def snap_weight(family: str, weight: int, italic: bool) -> int:
    entry = catalog().get(family) or {}
    options = (entry.get("i") if italic else entry.get("w")) or entry.get("w") or [400]
    return min(options, key=lambda w: (abs(w - weight), -w))


def is_known(family: str) -> bool:
    return bool(FAMILY_NAME.match(family or "")) and family in catalog()


def font_file(family: str, weight: int, italic: bool) -> bytes:
    """A static TrueType file for a family, weight and style, from the cache or from Google."""
    if not is_known(family):
        raise ValueError("Unknown font family.")
    weight = snap_weight(family, weight, italic)
    italic = italic and weight in (catalog()[family].get("i") or [])
    path = cache_dir() / f"{_key(family)}-{weight}{'i' if italic else ''}.ttf"
    if path.exists():
        return path.read_bytes()
    css = _fetch(
        CSS_URL.format(family=family.replace(" ", "+"), ital=1 if italic else 0, weight=weight),
        user_agent=CSS_USER_AGENT,
        limit=64 * 1024,
    ).decode("utf-8")
    urls = re.findall(r"url\((https://fonts\.gstatic\.com/[^)]+\.ttf)\)", css)
    if not urls:
        raise ValueError("No TrueType file offered for this font.")
    data = _fetch(urls[0])
    if data[:4] not in (b"\x00\x01\x00\x00", b"true", b"OTTO"):
        raise ValueError("Downloaded file is not a font.")
    _write_atomic(path, data)
    return data
