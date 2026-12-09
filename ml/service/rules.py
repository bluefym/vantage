"""Documented, rule-based labels.

These rules label the synthetic data and are the fallback when a trained model is missing.
They mirror server/src/ml/rules.js and server/src/config/thresholds.js; change all of them together.
"""

from __future__ import annotations

import math
from typing import Iterable, Optional

RISK_FEATURES = [
    "attendance_pct",
    "avg_internal_pct",
    "assignment_completion_pct",
    "lab_avg_pct",
    "sgpa",
    "cgpa",
    "engagement",
    "attendance_delta",
    "internal_delta",
    "sgpa_delta",
]

SKILL_GAP_FEATURES = [
    "coverage",
    "assessment_mean",
    "projects_n",
    "certifications_n",
    "internships_n",
    "extra_component",
    "mean_gap",
    "max_gap",
    "assessed_fraction",
]

RISK_LABELS = ["clear", "watch", "risk"]
READINESS_LABELS = ["risk", "watch", "on_track"]
TREND_LABELS = ["declining", "stable", "improving"]

RISK_THRESHOLDS = {"risk": 4, "watch": 2}
RISK_MAX_POINTS = 8

READINESS = {
    "weights": {"coverage": 0.30, "assessments": 0.30, "projects": 0.15, "certifications": 0.10, "internships": 0.15},
    "saturation": {"projects": 3, "certifications": 2, "internships": 1},
    "core_share": 0.95,
    "extra_max": 5.0,
    "on_track": 70,
    "watch": 45,
}

TREND_WINDOW = 4
TREND_SLOPE = 1.5

LEVEL_TARGET = {"beginner": 40, "intermediate": 65, "advanced": 85}


def _round(x: float, d: int = 0) -> float:
    """Round half up, matching JavaScript's Math.round in server/src/ml/rules.js."""
    m = 10 ** d
    return math.floor(x * m + 0.5) / m


def _present(v) -> bool:
    return v is not None and not (isinstance(v, float) and math.isnan(v))


def _clamp(x: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, x))


def risk_points(f: dict) -> dict:
    pts: dict = {}

    def add(k, n):
        pts[k] = pts.get(k, 0) + n

    a = f.get("attendance_pct")
    if _present(a):
        if a < 75:
            add("attendance_pct", 2)
        elif a < 85:
            add("attendance_pct", 1)
    i = f.get("avg_internal_pct")
    if _present(i):
        if i < 50:
            add("avg_internal_pct", 2)
        elif i < 60:
            add("avg_internal_pct", 1)
    c = f.get("assignment_completion_pct")
    if _present(c) and c < 70:
        add("assignment_completion_pct", 1)
    lab = f.get("lab_avg_pct")
    if _present(lab) and lab < 50:
        add("lab_avg_pct", 1)
    s = f.get("sgpa")
    if _present(s):
        if s < 6:
            add("sgpa", 2)
        elif s < 7:
            add("sgpa", 1)
    sd = f.get("sgpa_delta")
    if _present(sd) and sd <= -0.5:
        add("sgpa_delta", 1)
    ad = f.get("attendance_delta")
    if _present(ad) and ad <= -5:
        add("attendance_delta", 1)
    return pts


def risk_rule(f: dict) -> dict:
    pts = risk_points(f)
    total = sum(pts.values())
    label = "risk" if total >= RISK_THRESHOLDS["risk"] else "watch" if total >= RISK_THRESHOLDS["watch"] else "clear"
    top = sorted(pts.items(), key=lambda kv: -kv[1])[:3]
    return {
        "score": _round(_clamp(total / RISK_MAX_POINTS, 0, 1), 4),
        "label": label,
        "top_features": [{"feature": k, "value": f.get(k), "contribution": _round(p / RISK_MAX_POINTS, 3)} for k, p in top],
    }


def readiness_components(f: dict) -> dict:
    sat = READINESS["saturation"]
    return {
        "coverage": _clamp(f.get("coverage") or 0, 0, 1),
        "assessments": _clamp(f.get("assessment_mean") or 0, 0, 1),
        "projects": _clamp((f.get("projects_n") or 0) / sat["projects"], 0, 1),
        "certifications": _clamp((f.get("certifications_n") or 0) / sat["certifications"], 0, 1),
        "internships": _clamp((f.get("internships_n") or 0) / sat["internships"], 0, 1),
    }


def readiness_label(score: float) -> str:
    return "on_track" if score >= READINESS["on_track"] else "watch" if score >= READINESS["watch"] else "risk"


def readiness_rule(f: dict) -> dict:
    parts = readiness_components(f)
    w = READINESS["weights"]
    # Plain left-to-right addition, as in JS. Python 3.12's sum() is compensated and can differ
    # in the last bit, which flips half-up rounding at .x5 boundaries.
    core = 0.0
    for k in w:
        core += w[k] * parts[k]
    core *= 100
    extra = _clamp(f.get("extra_component") or 0, 0, READINESS["extra_max"])
    score = _round(_clamp(core * READINESS["core_share"] + extra, 0, 100), 1)
    shortfalls = sorted(
        ({"feature": k, "value": _round(parts[k] * 100, 1), "contribution": _round(w[k] * (1 - parts[k]), 3)} for k in w),
        key=lambda d: -d["contribution"],
    )[:3]
    return {"score": score, "label": readiness_label(score), "top_features": shortfalls}


def slope(ys: Iterable[float]) -> float:
    pts = [y for y in ys if _present(y)]
    n = len(pts)
    if n < 2:
        return 0.0
    xm = (n - 1) / 2
    ym = sum(pts) / n
    num = sum((i - xm) * (y - ym) for i, y in enumerate(pts))
    den = sum((i - xm) ** 2 for i in range(n))
    return num / den if den else 0.0


def trend_features(series: Iterable[Optional[float]]) -> dict:
    pts = [float(y) for y in series if _present(y)][-TREND_WINDOW:]
    n = len(pts)
    mean = sum(pts) / n if n else 0.0
    std = (sum((p - mean) ** 2 for p in pts) / n) ** 0.5 if n else 0.0
    return {
        "slope": slope(pts),
        "last_change": pts[-1] - pts[-2] if n >= 2 else 0.0,
        "first_last": pts[-1] - pts[0] if n >= 2 else 0.0,
        "volatility": std,
        "level": pts[-1] if n else 0.0,
        "points": float(n),
    }


TREND_FEATURES = ["slope", "last_change", "first_last", "volatility", "level", "points"]


def trend_rule(series) -> dict:
    tf = trend_features(series)
    s = tf["slope"]
    if tf["points"] < 2:
        label = "stable"
    else:
        label = "improving" if s >= TREND_SLOPE else "declining" if s <= -TREND_SLOPE else "stable"
    return {
        "score": _round(s, 3),
        "label": label,
        "top_features": [
            {"feature": "slope", "value": _round(s, 2), "contribution": _round(abs(s), 3)},
            {"feature": "last_change", "value": _round(tf["last_change"], 2), "contribution": _round(abs(tf["last_change"]), 3)},
        ],
    }
