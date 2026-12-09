"""Academic feature aggregation. Mirrors server/src/academic/features.js so synthetic
snapshots carry exactly the features the API sends to /predict/risk."""

from __future__ import annotations

from typing import Optional


def _mean(xs):
    v = [x for x in xs if x is not None]
    return sum(v) / len(v) if v else None


def _r(x, dp=1):
    return None if x is None else round(x, dp)


def _pct(r) -> Optional[float]:
    if r.get("value") is None or not r.get("max_value"):
        return None
    return float(r["value"]) / float(r["max_value"]) * 100


def aggregate_semester(rows: list[dict]) -> dict:
    by = lambda t: [r for r in rows if r["record_type"] == t]  # noqa: E731
    att = by("attendance")
    overall = sorted([r for r in att if not r.get("subject")], key=lambda r: r.get("recorded_on") or "", reverse=True)
    attendance = float(overall[0]["value"]) if overall else _mean([float(r["value"]) for r in att])
    assignments = by("assignment")
    completed = [r for r in assignments if r.get("completed", True) is not False]
    results = sorted(by("semester_result"), key=lambda r: r.get("recorded_on") or "", reverse=True)
    return {
        "attendance_pct": _r(attendance),
        "avg_internal_pct": _r(_mean([_pct(r) for r in by("internal_mark")])),
        "assignment_completion_pct": _r(len(completed) / len(assignments) * 100) if assignments else None,
        "assignment_avg_pct": _r(_mean([_pct(r) for r in completed])),
        "lab_avg_pct": _r(_mean([_pct(r) for r in by("lab")])),
        "sgpa": float(results[0]["sgpa"]) if results else None,
        "cgpa": float(results[0]["cgpa"]) if results else None,
        "engagement": _r(_mean([float(r["value"]) for r in by("engagement")])),
    }


def composite(f: Optional[dict]) -> Optional[float]:
    if not f:
        return None
    s = f.get("sgpa")
    return _r(_mean([f.get("attendance_pct"), f.get("avg_internal_pct"), f.get("assignment_completion_pct"), f.get("lab_avg_pct"), s * 10 if s is not None else None]))


def compute_features(records: list[dict]) -> dict:
    semesters = sorted({r["semester"] for r in records})
    by_sem = {s: aggregate_semester([r for r in records if r["semester"] == s]) for s in semesters}
    if not semesters:
        return {"features": None, "by_semester": {}, "composite_series": []}
    cur = by_sem[semesters[-1]]
    prev = by_sem[semesters[-2]] if len(semesters) > 1 else None

    def delta(k):
        if cur.get(k) is None or not prev or prev.get(k) is None:
            return None
        return round(cur[k] - prev[k], 2)

    last_of = lambda k: next((by_sem[s][k] for s in reversed(semesters) if by_sem[s][k] is not None), None)  # noqa: E731
    features = {
        "attendance_pct": cur["attendance_pct"],
        "avg_internal_pct": cur["avg_internal_pct"],
        "assignment_completion_pct": cur["assignment_completion_pct"],
        "lab_avg_pct": cur["lab_avg_pct"],
        "sgpa": cur["sgpa"] if cur["sgpa"] is not None else last_of("sgpa"),
        "cgpa": last_of("cgpa"),
        "engagement": cur["engagement"],
        "attendance_delta": delta("attendance_pct"),
        "internal_delta": delta("avg_internal_pct"),
        "sgpa_delta": delta("sgpa"),
    }
    return {"features": features, "by_semester": by_sem, "composite_series": [composite(by_sem[s]) for s in semesters]}
