"""Loads versioned model artifacts from ml/models/ and explains individual predictions.

Artifact layout (written by ml/training/train.py):
    models/<task>_v<N>.joblib   dict(model, features, classes, baseline, version, task)
    models/<task>_v<N>.json     metrics, feature list, dataset seed and training time
The highest version per task is loaded at startup.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Callable, Optional

import joblib
import numpy as np

MODELS_DIR = Path(__file__).resolve().parent.parent / "models"
TASKS = ("risk", "skill_gap", "trend")
_NAME = re.compile(r"^(risk|skill_gap|trend)_v(\d+)\.joblib$")


def latest_artifacts(models_dir: Path = MODELS_DIR) -> dict[str, Path]:
    best: dict[str, tuple[int, Path]] = {}
    if not models_dir.exists():
        return {}
    for p in models_dir.iterdir():
        m = _NAME.match(p.name)
        if m:
            task, v = m.group(1), int(m.group(2))
            if task not in best or v > best[task][0]:
                best[task] = (v, p)
    return {t: p for t, (_, p) in best.items()}


class LoadedModel:
    def __init__(self, path: Path):
        art = joblib.load(path)
        self.task: str = art["task"]
        self.model = art["model"]
        self.features: list[str] = art["features"]
        self.classes: Optional[list[str]] = art.get("classes")
        self.baseline: dict = art["baseline"]
        self.version: str = art["version"]
        meta = path.with_suffix(".json")
        self.metrics = json.loads(meta.read_text()) if meta.exists() else {}

    def row(self, f: dict) -> np.ndarray:
        return np.array([[np.nan if f.get(k) is None else float(f[k]) for k in self.features]], dtype=float)

    def proba(self, X: np.ndarray) -> dict[str, float]:
        p = self.model.predict_proba(X)[0]
        return {str(c): float(v) for c, v in zip(self.model.classes_, p)}

    def explain(self, f: dict, score_fn: Callable[[np.ndarray], float], top: int = 3) -> list[dict]:
        """Contribution of each feature = score(x) - score(x with that feature set to the training median)."""
        X = self.row(f)
        base = score_fn(X)
        out = []
        for j, k in enumerate(self.features):
            if np.isnan(X[0, j]):
                continue
            Xp = X.copy()
            Xp[0, j] = self.baseline.get(k, np.nan)
            delta = base - score_fn(Xp)
            out.append({"feature": k, "value": None if f.get(k) is None else float(f[k]), "contribution": round(float(delta), 4)})
        out.sort(key=lambda d: -abs(d["contribution"]))
        return out[:top]


def load_all(models_dir: Path = MODELS_DIR) -> dict[str, LoadedModel]:
    loaded = {}
    for task, path in latest_artifacts(models_dir).items():
        try:
            loaded[task] = LoadedModel(path)
        except Exception as exc:  # a broken artifact falls back to rules
            print(f"[ml] could not load {path.name}: {exc}")
    return loaded
