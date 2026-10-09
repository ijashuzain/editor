"""Compress a PDF while keeping its text selectable.

Images are downsampled and re-encoded as JPEG, fonts are subset to the
glyphs used, and the file is rewritten without unused objects and with
compressed object streams. Pages are never rasterised.
"""

from __future__ import annotations

import fcntl
import time
from contextlib import contextmanager
from dataclasses import dataclass

import pymupdf
from django.conf import settings

from . import gfonts
from .engine import EditError

# Images placed above the threshold resolution (dots per inch on the page) are
# resampled to the target resolution and saved at the given JPEG quality.
LEVELS = {
    "low": None,  # lossless: structure and fonts only
    "recommended": {"dpi_threshold": 160, "dpi_target": 150, "quality": 75},
    "strong": {"dpi_threshold": 110, "dpi_target": 96, "quality": 55},
}


@dataclass
class Result:
    data: bytes
    before: int
    after: int
    level: str
    unchanged: bool


class Busy(Exception):
    """Another compression is running."""


@contextmanager
def one_at_a_time(wait: float = 20.0):
    """Run one compression at a time across all workers; it is the heaviest job on a shared server."""
    path = gfonts.cache_dir().parent / "compress.lock"
    with open(path, "w") as fh:
        deadline = time.monotonic() + wait
        while True:
            try:
                fcntl.flock(fh, fcntl.LOCK_EX | fcntl.LOCK_NB)
                break
            except BlockingIOError:
                if time.monotonic() > deadline:
                    raise Busy() from None
                time.sleep(0.25)
        try:
            yield
        finally:
            fcntl.flock(fh, fcntl.LOCK_UN)


def compress(pdf: bytes, level: str) -> Result:
    if level not in LEVELS:
        raise EditError("Unknown compression level.")
    try:
        doc = pymupdf.open(stream=pdf, filetype="pdf")
    except Exception as exc:  # noqa: BLE001
        raise EditError("This file could not be opened as a PDF.") from exc
    if doc.needs_pass:
        raise EditError("This PDF is password-protected. Remove the password, then try again.")
    max_pages = settings.EDITOR_COMPRESS_MAX_PAGES
    if doc.page_count > max_pages:
        raise EditError(f"Compression works on PDFs of up to {max_pages} pages. This one has {doc.page_count}.")

    options = LEVELS[level]
    if options:
        doc.rewrite_images(**options)
    try:
        doc.subset_fonts()
    except Exception:  # noqa: BLE001 - subsetting is a bonus, not required
        pass
    out = doc.tobytes(garbage=4, clean=True, deflate=True, deflate_images=True, deflate_fonts=True, use_objstms=1)
    doc.close()

    # Never hand back a bigger file.
    if len(out) >= len(pdf):
        return Result(pdf, len(pdf), len(pdf), level, True)
    return Result(out, len(pdf), len(out), level, False)
