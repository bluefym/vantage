"""Vantage ML service.

POST /predict/risk        {"features": {...}}               -> academic risk: clear | watch | risk
POST /predict/skill-gap   {"features": {...}}               -> readiness score 0-100: risk | watch | on_track
POST /predict/trend       {"series": [..], "side": "..."}   -> declining | stable | improving

Every response: {score, label, top_features, model_version, source}. Trained models are the
default; the documented rules are used only when a model artifact is missing or fails.
"""

from __future__ import annotations

from typing import Optional

import numpy as np
from fastapi import FastAPI
from pydantic import BaseModel, Field

from . import rules
from .model_store import load_all

app = FastAPI(title="Vantage ML service", version="1.0")
MODELS = load_all()


class FeaturesIn(BaseModel):
    features: dict[str, Optional[float]] = Field(default_factory=dict)


class TrendIn(BaseModel):
    series: list[Optional[float]] = Field(default_factory=list)
    side: str = "academic"


def _fallback(result: dict, reason: str) -> dict:
    return {**result, "model_version": "rules-v1", "source": "rules", "fallback_reason": reason}


@app.get("/health")
def health():
    return {"ok": True, "models": {t: m.version for t, m in MODELS.items()}}


@app.post("/reload")
def reload_models():
    global MODELS
    MODELS = load_all()
    return {"models": {t: m.version for t, m in MODELS.items()}}


@app.post("/predict/risk")
def predict_risk(body: FeaturesIn):
    f = body.features
    m = MODELS.get("risk")
    if not m:
        return _fallback(rules.risk_rule(f), "model_missing")
    try:
        X = m.row(f)
        p = m.proba(X)
        label = max(p, key=p.get)

        def score(Xi):
            q = m.proba(Xi)
            return q.get("risk", 0.0) + 0.5 * q.get("watch", 0.0)

        return {
            "score": round(score(X), 4),
            "label": label,
            "probabilities": {k: round(v, 4) for k, v in p.items()},
            "top_features": m.explain(f, score),
            "model_version": m.version,
            "source": "model",
        }
    except Exception as exc:
        return _fallback(rules.risk_rule(f), f"model_error: {exc}")


@app.post("/predict/skill-gap")
def predict_skill_gap(body: FeaturesIn):
    f = body.features
    m = MODELS.get("skill_gap")
    if not m:
        return _fallback(rules.readiness_rule(f), "model_missing")
    try:
        X = m.row(f)

        def score(Xi):
            return float(np.clip(m.model.predict(Xi)[0], 0, 100))

        s = round(score(X), 1)
        return {
            "score": s,
            "label": rules.readiness_label(s),
            "top_features": m.explain(f, score),
            "model_version": m.version,
            "source": "model",
        }
    except Exception as exc:
        return _fallback(rules.readiness_rule(f), f"model_error: {exc}")


@app.post("/predict/trend")
def predict_trend(body: TrendIn):
    series = body.series
    m = MODELS.get("trend")
    if not m or len([v for v in series if v is not None]) < 2:
        return _fallback(rules.trend_rule(series), "model_missing" if not m else "too_few_points")
    try:
        tf = rules.trend_features(series)
        X = m.row(tf)
        p = m.proba(X)
        label = max(p, key=p.get)

        def score(Xi):
            q = m.proba(Xi)
            return q.get("improving", 0.0) - q.get("declining", 0.0)

        return {
            "score": round(score(X), 4),
            "label": label,
            "probabilities": {k: round(v, 4) for k, v in p.items()},
            "top_features": m.explain(tf, score),
            "model_version": m.version,
            "source": "model",
        }
    except Exception as exc:
        return _fallback(rules.trend_rule(series), f"model_error: {exc}")
