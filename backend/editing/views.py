import json
import logging
import random
import time

from django.conf import settings
from django.http import HttpResponse, JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST

from . import compress as compressor
from . import engine, gfonts

log = logging.getLogger(__name__)


def _hold() -> float:
    """Wait a random time in the configured range before answering a download.

    Runs after the real work and outside the compression lock, in its own
    gunicorn thread (gthread workers), so it never delays anyone else.
    """
    lo, hi = settings.EDITOR_DELAY_MIN, settings.EDITOR_DELAY_MAX
    if hi <= 0:
        return 0.0
    seconds = random.uniform(max(0.0, lo), max(lo, hi))
    time.sleep(seconds)
    return seconds


def _error(message: str, status: int = 400) -> JsonResponse:
    return JsonResponse({"error": message}, status=status)


@require_GET
def health(request):
    return JsonResponse(
        {
            "ok": True,
            "maxPages": settings.EDITOR_MAX_PAGES,
            "maxBytes": settings.EDITOR_MAX_BYTES,
            "compressMaxPages": settings.EDITOR_COMPRESS_MAX_PAGES,
            "compressMaxBytes": settings.EDITOR_COMPRESS_MAX_BYTES,
        }
    )


# No cookies or sessions exist, so there is nothing for CSRF to protect.
@csrf_exempt
@require_POST
def replace_text(request):
    upload = request.FILES.get("file")
    if upload is None:
        return _error("Attach the PDF as 'file'.")
    if upload.size > settings.EDITOR_MAX_BYTES:
        mb = settings.EDITOR_MAX_BYTES // (1024 * 1024)
        return _error(f"Text editing works on PDFs up to {mb} MB.", 413)
    try:
        edits = engine.parse_edits(json.loads(request.POST.get("edits", "[]")))
    except json.JSONDecodeError:
        return _error("edits is not valid JSON.")
    except engine.EditError as exc:
        return _error(str(exc))

    data = upload.read()
    if b"%PDF-" not in data[:1024]:
        return _error("This file is not a PDF.")

    started = time.monotonic()
    try:
        pdf, report = engine.replace_text(data, edits, settings.EDITOR_MAX_PAGES)
    except engine.EditError as exc:
        return _error(str(exc), 422)
    except Exception:  # noqa: BLE001
        # Log the failure, never the document.
        log.exception("replace-text failed (%d bytes, %d edits)", len(data), len(edits))
        return _error("The PDF could not be edited on the server.", 500)

    log.info("replace-text ok: %d edits, %d bytes in, %d bytes out, %.0f ms", len(edits), len(data), len(pdf), (time.monotonic() - started) * 1000)
    _hold()
    resp = HttpResponse(pdf, content_type="application/pdf")
    resp["X-Editor-Report"] = json.dumps({"removed": report.removed, "fonts": report.fonts}, ensure_ascii=True)
    resp["Cache-Control"] = "no-store"
    return resp


@require_GET
def fonts(request):
    """The Google Fonts catalog: [name, category, upright weights, italic weights], most popular first."""
    cat = gfonts.catalog()
    rows = sorted(cat.items(), key=lambda kv: (kv[1].get("p", 9999), kv[0]))
    resp = JsonResponse({"families": [[n, e.get("c", ""), e.get("w", []), e.get("i", [])] for n, e in rows]})
    resp["Cache-Control"] = "public, max-age=86400"
    return resp


@require_GET
def font_file(request):
    family = request.GET.get("family", "")
    try:
        weight = int(request.GET.get("weight", "400"))
    except ValueError:
        return _error("weight must be a number.")
    italic = request.GET.get("italic") in ("1", "true")
    if not gfonts.is_known(family) or not 100 <= weight <= 900:
        return _error("Unknown font.", 404)
    try:
        data = gfonts.font_file(family, weight, italic)
    except Exception:  # noqa: BLE001
        log.warning("font download failed: %s %s %s", family, weight, italic)
        return _error("This font is not available right now.", 503)
    resp = HttpResponse(data, content_type="font/ttf")
    resp["Cache-Control"] = "public, max-age=2592000, immutable"
    return resp


@require_GET
def font_match(request):
    """Match PDF font names (repeat ?name=) to Google Fonts families."""
    names = request.GET.getlist("name")[:50]
    matches = {}
    for name in names:
        m = gfonts.match_name(name[:128])
        matches[name] = m.as_dict() if m else None
    return JsonResponse({"matches": matches})


@csrf_exempt
@require_POST
def compress(request):
    upload = request.FILES.get("file")
    if upload is None:
        return _error("Attach the PDF as 'file'.")
    if upload.size > settings.EDITOR_COMPRESS_MAX_BYTES:
        mb = settings.EDITOR_COMPRESS_MAX_BYTES // (1024 * 1024)
        return _error(f"Compression works on PDFs up to {mb} MB.", 413)
    level = request.POST.get("level", "recommended")
    data = upload.read()
    if b"%PDF-" not in data[:1024]:
        return _error("This file is not a PDF.")

    started = time.monotonic()
    try:
        with compressor.one_at_a_time():
            result = compressor.compress(data, level)
    except compressor.Busy:
        return _error("The server is compressing another file. Try again in a moment.", 503)
    except engine.EditError as exc:
        return _error(str(exc), 422)
    except Exception:  # noqa: BLE001
        log.exception("compress failed (%d bytes, %s)", len(data), level)
        return _error("The PDF could not be compressed.", 500)

    log.info("compress ok: %s, %d -> %d bytes, %.0f ms", level, result.before, result.after, (time.monotonic() - started) * 1000)
    _hold()
    resp = HttpResponse(result.data, content_type="application/pdf")
    resp["X-Editor-Compress"] = json.dumps({"before": result.before, "after": result.after, "level": level, "unchanged": result.unchanged})
    resp["Cache-Control"] = "no-store"
    return resp


@csrf_exempt
@require_POST
def prepare(request):
    """For downloads built in the browser (no server work): applies the same wait as server downloads."""
    waited = _hold()
    resp = JsonResponse({"ok": True, "waited": round(waited, 1)})
    resp["Cache-Control"] = "no-store"
    return resp
