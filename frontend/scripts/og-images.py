#!/usr/bin/env python3
"""Draws the share pictures (1200x630 PNG) that link previews show for each page,
plus the site logo and the Apple touch icon.

Run after `npm run build` (which writes .ssr/og-pages.json), whenever a page is
added or its headline changes, and commit the results:

    python3 scripts/og-images.py

Writes public/og/<slug>.png, public/og/default.png, public/icons/logo-512.png,
public/apple-touch-icon.png and src/seo/og.ts (the list of pages that have their
own picture; any other page uses og/default.png). Needs Pillow and the Inter font
(falls back to DejaVu Sans).
"""

import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
W, H = 1200, 630
BG = (255, 255, 255)
SURFACE = (247, 247, 245)
TEXT = (55, 53, 47)
MUTED = (120, 119, 116)
ACCENT = (35, 131, 226)
LABELS = {"home": "All tools", "pdf": "PDF tools", "image": "Image tools", "draw": "Draw and plan", "text": "Text tools", "dev": "Developer tools", "media": "Video and audio", "everyday": "Everyday tools", "calc": "Calculators", "web": "Web and SEO tools", "office": "Office tools", "design": "Design and color"}
TAGLINE = "Free  ·  No signup  ·  No watermark  ·  Runs in your browser"

FONT_DIRS = [Path("/usr/share/fonts/opentype/inter"), Path.home() / "Library/Fonts", Path("/Library/Fonts")]


def font(weight: str, size: int) -> ImageFont.FreeTypeFont:
    for d in FONT_DIRS:
        p = d / f"Inter-{weight}.otf"
        if p.exists():
            return ImageFont.truetype(str(p), size)
    fallback = "DejaVuSans-Bold.ttf" if weight in ("Bold", "SemiBold") else "DejaVuSans.ttf"
    return ImageFont.truetype(fallback, size)


def logo(d: ImageDraw.ImageDraw, x: float, y: float, s: float) -> None:
    """The site's mark (frontend/src/ui/Home.tsx Logo), drawn at scale s from a 32-unit box."""
    P = lambda px, py: (x + px * s, y + py * s)  # noqa: E731
    d.rounded_rectangle([P(5, 3), P(27, 29)], radius=3 * s, fill=BG, outline=TEXT, width=max(2, round(2 * s)))
    for yy, x2 in ((11, 22), (16, 22), (21, 17)):
        d.line([P(10, yy), P(x2, yy)], fill=TEXT, width=max(2, round(2 * s)))
        for cx in (10, x2):  # round line caps
            d.ellipse([P(cx - 1, yy - 1), P(cx + 1, yy + 1)], fill=TEXT)
    d.polygon([P(19, 24), P(25, 18), P(27, 20), P(21, 26), P(19, 26)], fill=ACCENT)


def wrap(d: ImageDraw.ImageDraw, text: str, f: ImageFont.FreeTypeFont, width: int) -> list[str]:
    lines, line = [], ""
    for word in text.split():
        trial = f"{line} {word}".strip()
        if d.textlength(trial, font=f) <= width or not line:
            line = trial
        else:
            lines.append(line)
            line = word
    lines.append(line)
    return lines


def wordmark(d: ImageDraw.ImageDraw, x: int, y: int, size: int) -> None:
    f = font("Bold", size)
    d.text((x, y), "editor", font=f, fill=TEXT)
    d.text((x + d.textlength("editor", font=f), y), ".", font=f, fill=ACCENT)


def card(headline: str, label: str) -> Image.Image:
    im = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(im)
    d.rectangle([0, H - 110, W, H], fill=SURFACE)
    logo(d, 72, 58, 2.6)
    wordmark(d, 166, 66, 52)

    d.text((80, 190), label.upper(), font=font("SemiBold", 28), fill=ACCENT)
    size = 84
    while True:
        f = font("Bold", size)
        lines = wrap(d, headline, f, W - 160)
        if len(lines) <= 2 or size <= 60:
            break
        size -= 6
    y = 238
    for line in lines[:3]:
        d.text((80, y), line, font=f, fill=TEXT)
        y += int(size * 1.18)

    small = font("Medium", 27)
    d.text((80, H - 72), TAGLINE, font=small, fill=MUTED)
    site = "editor.is-live.dev"
    d.text((W - 80 - d.textlength(site, font=small), H - 72), site, font=small, fill=TEXT)
    return im


def save(im: Image.Image, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    # A 128-colour palette keeps the flat artwork sharp at a fraction of the size.
    im.quantize(colors=128, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(path, optimize=True)


def main() -> None:
    src = ROOT / ".ssr" / "og-pages.json"
    if not src.exists():
        sys.exit("Run `npm run build` first: it writes .ssr/og-pages.json.")
    pages = json.loads(src.read_text())
    out = ROOT / "public" / "og"
    for p in pages:
        save(card(p["headline"], LABELS.get(p["group"], "Tools")), out / f"{p['slug']}.png")
    save(card("Free PDF, image and drawing tools", "editor"), out / "default.png")

    big = Image.new("RGB", (512, 512), BG)
    logo(ImageDraw.Draw(big), 0, 0, 16)
    save(big, ROOT / "public" / "icons" / "logo-512.png")
    save(big.resize((180, 180), Image.Resampling.LANCZOS), ROOT / "public" / "apple-touch-icon.png")

    slugs = ", ".join(f"'{p['slug']}'" for p in pages)
    (ROOT / "src" / "seo" / "og.ts").write_text(
        "// Pages that have their own share picture in public/og/<slug>.png. Written by\n"
        "// scripts/og-images.py; pages not listed share public/og/default.png.\n"
        f"export const OG_IMAGES = new Set<string>([{slugs}]);\n"
    )
    print(f"wrote {len(pages) + 1} share pictures, the logo and the touch icon")


if __name__ == "__main__":
    main()
