"""Numbers for the admin dashboard, read from the daily counters."""

from datetime import date, timedelta

from django.db.models import Sum

from .models import DailyStat, DailyTotal

ACTION_COLUMNS = [("file", "Files loaded"), ("export", "Downloads"), ("error", "Errors"), ("crash", "Crashes")]


def _sum(qs, field="count") -> int:
    return qs.aggregate(n=Sum(field))["n"] or 0


def totals(start: date, end: date) -> dict:
    stats = DailyStat.objects.filter(day__range=(start, end))
    views = stats.filter(kind="view")
    actions = stats.filter(kind="action")
    days = DailyTotal.objects.filter(day__range=(start, end))
    return {
        "visitors": _sum(days, "visitors"),
        "engaged": _sum(days, "engaged"),
        "views": _sum(views),
        "tool_opens": _sum(views.exclude(tool="")),
        "files": _sum(actions.filter(action="file")),
        "exports": _sum(actions.filter(action="export")),
        "errors": _sum(actions.filter(action__in=("error", "crash"))),
    }


def change(now: int, before: int) -> int | None:
    """Percent change against the previous period, or None when there is nothing to compare."""
    if not before:
        return None
    return round((now - before) * 100 / before)


def daily(start: date, end: date) -> list[dict]:
    views = dict(
        DailyStat.objects.filter(day__range=(start, end), kind="view").values("day").annotate(n=Sum("count")).values_list("day", "n")
    )
    people = dict(DailyTotal.objects.filter(day__range=(start, end)).values_list("day", "visitors"))
    out = []
    d = start
    while d <= end:
        out.append({"day": d, "views": views.get(d, 0), "visitors": people.get(d, 0)})
        d += timedelta(days=1)
    return out


def top(start: date, end: date, field: str, limit: int = 10, kind: str = "view") -> list[dict]:
    qs = (
        DailyStat.objects.filter(day__range=(start, end), kind=kind)
        .values(field)
        .annotate(n=Sum("count"))
        .order_by("-n", field)
    )
    rows = [{"name": r[field], "n": r["n"]} for r in qs[:limit]]
    whole = sum(r["n"] for r in rows) or 1
    peak = max((r["n"] for r in rows), default=0) or 1
    for r in rows:
        r["share"] = round(r["n"] * 100 / whole)
        r["bar"] = round(r["n"] * 100 / peak)
    return rows


def tools(start: date, end: date, limit: int = 30) -> list[dict]:
    """Per tool: page opens and each kind of action."""
    stats = DailyStat.objects.filter(day__range=(start, end)).exclude(tool="")
    by_tool: dict[str, dict] = {}
    for r in stats.values("tool", "kind", "action").annotate(n=Sum("count")):
        t = by_tool.setdefault(r["tool"], {"name": r["tool"], "opens": 0, **{a: 0 for a, _ in ACTION_COLUMNS}})
        if r["kind"] == "view":
            t["opens"] += r["n"]
        elif r["action"] in t:
            t[r["action"]] += r["n"]
    rows = sorted(by_tool.values(), key=lambda t: (-t["opens"], -t["export"], t["name"]))[:limit]
    for t in rows:
        t["actions"] = [t[a] for a, _ in ACTION_COLUMNS]
        t["rate"] = round(t["export"] * 100 / t["opens"]) if t["opens"] else None
    return rows


def chart(series: list[dict], width: int = 720, height: int = 160) -> dict:
    """Bars for page views and a line for visitors, as SVG coordinates."""
    n = len(series) or 1
    peak = max([max(s["views"], s["visitors"]) for s in series] + [1])
    slot = width / n
    bar_w = max(1.0, slot * 0.7)
    bars, points = [], []
    for i, s in enumerate(series):
        h = s["views"] / peak * (height - 4)
        x = i * slot + (slot - bar_w) / 2
        bars.append({"x": round(x, 1), "y": round(height - h, 1), "w": round(bar_w, 1), "h": round(h, 1), "s": s})
        points.append(f"{round(i * slot + slot / 2, 1)},{round(height - s['visitors'] / peak * (height - 4), 1)}")
    step = max(1, n // 6)
    labels = [{"x": round(i * slot + slot / 2, 1), "text": series[i]["day"].strftime("%b %-d")} for i in range(0, len(series), step)]
    return {"width": width, "height": height, "bars": bars, "line": " ".join(points), "peak": peak, "labels": labels}

