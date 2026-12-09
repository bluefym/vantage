"""ML service tests: rule behaviour, JS/Python rule parity, artifacts and the HTTP endpoints.

Run from ml/:  python -m pytest
"""

from __future__ import annotations

import json
import shutil
import subprocess
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from ml.service import rules
from ml.service.app import app
from ml.service.model_store import MODELS_DIR, latest_artifacts, load_all

ROOT = Path(__file__).resolve().parents[2]

CLEAR = {"attendance_pct": 92, "avg_internal_pct": 78, "assignment_completion_pct": 95, "lab_avg_pct": 80, "sgpa": 8.4, "cgpa": 8.1}
RISKY = {"attendance_pct": 68, "avg_internal_pct": 44, "assignment_completion_pct": 55, "lab_avg_pct": 40, "sgpa": 5.6, "cgpa": 5.9, "sgpa_delta": -0.8}
READY = {"coverage": 1.0, "assessment_mean": 0.9, "projects_n": 3, "certifications_n": 2, "internships_n": 1, "extra_component": 5}
EMPTY_CAREER = {"coverage": 0, "assessment_mean": 0, "projects_n": 0, "certifications_n": 0, "internships_n": 0, "extra_component": 0}


# ---- Rules -------------------------------------------------------------------------------------

def test_risk_rule_labels():
    assert rules.risk_rule(CLEAR)["label"] == "clear"
    assert rules.risk_rule(RISKY)["label"] == "risk"
    watch = {**CLEAR, "attendance_pct": 80, "avg_internal_pct": 55}
    assert rules.risk_rule(watch)["label"] == "watch"


def test_risk_rule_ignores_missing_values():
    out = rules.risk_rule({"attendance_pct": None, "sgpa": float("nan")})
    assert out["label"] == "clear" and out["score"] == 0


def test_readiness_rule_bounds_and_labels():
    full = rules.readiness_rule(READY)
    assert full["score"] == 97.2 and full["label"] == "on_track"  # assessment mean 0.9 costs 3 points
    assert rules.readiness_rule({**READY, "assessment_mean": 1.0})["score"] == 100.0
    empty = rules.readiness_rule(EMPTY_CAREER)
    assert empty["score"] == 0 and empty["label"] == "risk"
    assert [f["feature"] for f in empty["top_features"]] == ["coverage", "assessments", "projects"]


def test_trend_rule():
    assert rules.trend_rule([50, 55, 60, 66])["label"] == "improving"
    assert rules.trend_rule([70, 66, 61, 57])["label"] == "declining"
    assert rules.trend_rule([60, 61, 60, 61])["label"] == "stable"
    assert rules.trend_rule([60])["label"] == "stable"
    # Only the last TREND_WINDOW points count.
    assert rules.trend_features([0, 0, 0, 10, 10, 10, 10])["slope"] == 0


@pytest.mark.skipif(shutil.which("node") is None, reason="node not installed")
def test_js_and_python_rules_agree():
    cases = {
        "risk": [CLEAR, RISKY, {**CLEAR, "attendance_pct": 80, "avg_internal_pct": 55}, {"attendance_pct": 74, "attendance_delta": -6}],
        "readiness": [READY, EMPTY_CAREER, {"coverage": 0.5, "assessment_mean": 0.6, "projects_n": 1, "certifications_n": 0, "internships_n": 0, "extra_component": 2}],
        "trend": [[50, 55, 60, 66], [70, 66, 61, 57], [60, 61, 60, 61], [1, 2]],
    }
    script = (
        "const r=require(process.argv[1]);const c=JSON.parse(process.argv[2]);"
        "console.log(JSON.stringify({risk:c.risk.map(r.riskRule),readiness:c.readiness.map(r.readinessRule),trend:c.trend.map(r.trendRule)}))"
    )
    out = subprocess.run(
        ["node", "-e", script, str(ROOT / "server" / "src" / "ml" / "rules.js"), json.dumps(cases)],
        capture_output=True, text=True, check=True, timeout=30,
    )
    js = json.loads(out.stdout)
    for case, got in zip(cases["risk"], js["risk"]):
        py = rules.risk_rule(case)
        assert (got["label"], round(got["score"], 4)) == (py["label"], py["score"]), case
    for case, got in zip(cases["readiness"], js["readiness"]):
        py = rules.readiness_rule(case)
        assert (got["label"], round(got["score"], 1)) == (py["label"], py["score"]), case
    for case, got in zip(cases["trend"], js["trend"]):
        assert got["label"] == rules.trend_rule(case)["label"], case


# ---- Artifacts ---------------------------------------------------------------------------------

def test_artifacts_present_with_metadata():
    found = latest_artifacts()
    assert set(found) >= {"risk", "skill_gap", "trend"}
    for task, path in found.items():
        meta = json.loads(path.with_suffix(".json").read_text())
        assert meta["task"] == task and meta["features"], task
        assert "by student" in meta["split"]
        assert meta["metrics"]["n_test_students"] > 0


def test_models_load():
    models = load_all(MODELS_DIR)
    assert {m.version.split("_v")[0] for m in models.values()} >= {"risk", "skill_gap", "trend"}


# ---- HTTP --------------------------------------------------------------------------------------

client = TestClient(app)


def _check_shape(body):
    assert {"score", "label", "top_features", "model_version", "source"} <= set(body)
    assert isinstance(body["top_features"], list)


def test_health():
    r = client.get("/health")
    assert r.status_code == 200 and r.json()["ok"] is True


def test_predict_risk_uses_model():
    clear = client.post("/predict/risk", json={"features": CLEAR}).json()
    risky = client.post("/predict/risk", json={"features": RISKY}).json()
    _check_shape(clear)
    assert clear["source"] == "model" and clear["model_version"].startswith("risk_v")
    assert clear["label"] == "clear" and risky["label"] == "risk"
    assert risky["score"] > clear["score"]


def test_predict_skill_gap():
    hi = client.post("/predict/skill-gap", json={"features": READY}).json()
    lo = client.post("/predict/skill-gap", json={"features": EMPTY_CAREER}).json()
    _check_shape(hi)
    assert 0 <= lo["score"] < hi["score"] <= 100
    assert hi["label"] == "on_track" and lo["label"] == "risk"


def test_predict_trend():
    up = client.post("/predict/trend", json={"series": [50, 55, 60, 66], "side": "academic"}).json()
    down = client.post("/predict/trend", json={"series": [70, 66, 61, 57], "side": "career"}).json()
    _check_shape(up)
    assert up["label"] == "improving" and down["label"] == "declining"


def test_rules_fallback_when_model_missing(monkeypatch):
    import ml.service.app as svc

    monkeypatch.setattr(svc, "MODELS", {})
    body = client.post("/predict/risk", json={"features": RISKY}).json()
    assert body["source"] == "rules" and body["label"] == "risk" and body["fallback_reason"] == "model_missing"
