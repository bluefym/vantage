"""Train the three Vantage models and save versioned artifacts to ml/models/.

    python ml/training/train.py                     # read synthetic students from MySQL
    python ml/training/train.py --source csv        # read synthetic/output/*.csv instead
    python ml/training/train.py --version 2         # force a version number

Tasks
    risk       HistGradientBoostingClassifier: academic features -> clear | watch | risk
    skill_gap  HistGradientBoostingRegressor:  readiness features -> score 0-100 (label from thresholds)
    trend      HistGradientBoostingClassifier: series features -> declining | stable | improving

The train/test split is by student (GroupShuffleSplit), never by row, so one student's snapshots
never appear in both sets. Metrics (accuracy, macro F1, Brier score, expected calibration error,
reliability bins; MAE/R2 for regression) are computed on the held-out students and saved next to
each artifact.

The labels are rule-derived (see synthetic/dataset_card.md), so high scores only show that the
models learned those rules.
"""

from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier, HistGradientBoostingRegressor
from sklearn.metrics import accuracy_score, brier_score_loss, f1_score, mean_absolute_error, r2_score
from sklearn.model_selection import GroupShuffleSplit

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from ml.service import rules  # noqa: E402
from ml.service.model_store import MODELS_DIR, latest_artifacts  # noqa: E402

SEED = 42


# ---- Data ------------------------------------------------------------------------------------

def load_csv(src: Path):
    snaps = pd.read_csv(src / "academic_snapshots.csv")
    ready = pd.read_csv(src / "readiness_snapshots.csv")
    trend = pd.read_csv(src / "trend_samples.csv")
    trend["series"] = trend["series"].apply(json.loads)
    return snaps, ready, trend


def load_mysql():
    from synthetic.db import connect

    conn = connect()
    with conn.cursor() as cur:
        cur.execute(
            """SELECT s.student_id, s.features, s.risk_label, s.taken_at FROM academic_snapshots s
                 JOIN students st ON st.id = s.student_id JOIN users u ON u.id = st.user_id
                WHERE u.username LIKE 'synth.%%' ORDER BY s.student_id, s.taken_at"""
        )
        a = cur.fetchall()
        cur.execute(
            """SELECT r.student_id, r.readiness_score, r.components, r.taken_at FROM readiness_snapshots r
                 JOIN students st ON st.id = r.student_id JOIN users u ON u.id = st.user_id
                WHERE u.username LIKE 'synth.%%' ORDER BY r.student_id, r.taken_at"""
        )
        r = cur.fetchall()
    conn.close()
    if not a:
        raise SystemExit("No synthetic students in MySQL. Run synthetic/generate.py and synthetic/load_mysql.py, or use --source csv.")
    snaps = pd.DataFrame([{"student_key": x["student_id"], **json.loads(x["features"]), "risk_label": x["risk_label"]} for x in a])
    ready = pd.DataFrame(
        [{"student_key": x["student_id"], **json.loads(x["components"])["features"], "readiness_score": float(x["readiness_score"])} for x in r]
    )
    # Trend samples are rebuilt from the stored series with the same rule the generator uses.
    rows = []
    for sid, g in snaps.groupby("student_key", sort=False):
        series = list(g["composite"])
        for i in range(2, len(series) + 1):
            rows.append({"student_key": sid, "side": "academic", "series": series[:i], "label": rules.trend_rule(series[:i])["label"]})
    for sid, g in ready.groupby("student_key", sort=False):
        series = list(g["readiness_score"])
        for i in range(2, len(series) + 1):
            rows.append({"student_key": sid, "side": "career", "series": series[:i], "label": rules.trend_rule(series[:i])["label"]})
    return snaps, ready, pd.DataFrame(rows)


# ---- Metrics ---------------------------------------------------------------------------------

def calibration(y_true: np.ndarray, proba: np.ndarray, classes: list[str], bins: int = 10):
    """Multi-class Brier score, expected calibration error on top-class confidence, and reliability bins."""
    onehot = np.stack([(y_true == c).astype(float) for c in classes], axis=1)
    brier = float(np.mean(np.sum((proba - onehot) ** 2, axis=1)))
    conf = proba.max(axis=1)
    pred = np.array(classes)[proba.argmax(axis=1)]
    correct = (pred == y_true).astype(float)
    edges = np.linspace(0, 1, bins + 1)
    ece, table = 0.0, []
    for lo, hi in zip(edges[:-1], edges[1:]):
        m = (conf > lo) & (conf <= hi)
        if not m.any():
            continue
        acc, avg = float(correct[m].mean()), float(conf[m].mean())
        ece += m.mean() * abs(acc - avg)
        table.append({"bin": f"{lo:.1f}-{hi:.1f}", "count": int(m.sum()), "confidence": round(avg, 4), "accuracy": round(acc, 4)})
    per_class = {c: round(float(brier_score_loss((y_true == c).astype(int), proba[:, i])), 4) for i, c in enumerate(classes)}
    return {"brier_multiclass": round(brier, 4), "brier_one_vs_rest": per_class, "ece": round(float(ece), 4), "reliability": table}


def split(groups: np.ndarray):
    gss = GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=SEED)
    tr, te = next(gss.split(np.zeros(len(groups)), groups=groups))
    assert not set(groups[tr]) & set(groups[te]), "student leaked across train and test"
    return tr, te


# ---- Training --------------------------------------------------------------------------------

def train_classifier(X: pd.DataFrame, y: pd.Series, groups: np.ndarray, classes: list[str]):
    tr, te = split(groups)
    model = HistGradientBoostingClassifier(max_iter=300, learning_rate=0.08, max_leaf_nodes=31, random_state=SEED)
    model.fit(X.iloc[tr].to_numpy(float), y.iloc[tr].to_numpy())
    proba_raw = model.predict_proba(X.iloc[te].to_numpy(float))
    order = [list(model.classes_).index(c) if c in model.classes_ else None for c in classes]
    proba = np.stack([proba_raw[:, i] if i is not None else np.zeros(len(te)) for i in order], axis=1)
    y_te = y.iloc[te].to_numpy()
    pred = np.array(classes)[proba.argmax(axis=1)]
    metrics = {
        "n_train_rows": int(len(tr)),
        "n_test_rows": int(len(te)),
        "n_train_students": int(len(set(groups[tr]))),
        "n_test_students": int(len(set(groups[te]))),
        "accuracy": round(float(accuracy_score(y_te, pred)), 4),
        "macro_f1": round(float(f1_score(y_te, pred, average="macro", labels=classes, zero_division=0)), 4),
        "label_counts_test": {c: int((y_te == c).sum()) for c in classes},
        "calibration": calibration(y_te, proba, classes),
    }
    model.fit(X.to_numpy(float), y.to_numpy())  # refit on all students for the served artifact
    return model, metrics


def train_regressor(X: pd.DataFrame, y: pd.Series, groups: np.ndarray):
    tr, te = split(groups)
    model = HistGradientBoostingRegressor(max_iter=400, learning_rate=0.06, max_leaf_nodes=31, random_state=SEED)
    model.fit(X.iloc[tr].to_numpy(float), y.iloc[tr].to_numpy(float))
    p = np.clip(model.predict(X.iloc[te].to_numpy(float)), 0, 100)
    y_te = y.iloc[te].to_numpy(float)
    lab_true = np.array([rules.readiness_label(v) for v in y_te])
    lab_pred = np.array([rules.readiness_label(v) for v in p])
    metrics = {
        "n_train_rows": int(len(tr)),
        "n_test_rows": int(len(te)),
        "n_train_students": int(len(set(groups[tr]))),
        "n_test_students": int(len(set(groups[te]))),
        "mae": round(float(mean_absolute_error(y_te, p)), 4),
        "r2": round(float(r2_score(y_te, p)), 4),
        "label_accuracy": round(float(accuracy_score(lab_true, lab_pred)), 4),
        "label_macro_f1": round(float(f1_score(lab_true, lab_pred, average="macro", zero_division=0)), 4),
        "residual_bins": residual_bins(y_te, p),
    }
    model.fit(X.to_numpy(float), y.to_numpy(float))
    return model, metrics


def residual_bins(y, p, bins=5):
    edges = np.linspace(0, 100, bins + 1)
    out = []
    for lo, hi in zip(edges[:-1], edges[1:]):
        m = (p >= lo) & (p < hi if hi < 100 else p <= hi)
        if m.any():
            out.append({"predicted": f"{lo:.0f}-{hi:.0f}", "count": int(m.sum()), "mean_predicted": round(float(p[m].mean()), 2), "mean_actual": round(float(y[m].mean()), 2)})
    return out


def baseline(X: pd.DataFrame) -> dict:
    return {k: (None if pd.isna(v) else float(v)) for k, v in X.median(numeric_only=True).items()}


def save(task: str, version: int, model, features, classes, X, metrics, source: str):
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    tag = f"{task}_v{version}"
    joblib.dump({"task": task, "model": model, "features": features, "classes": classes, "baseline": baseline(X), "version": tag}, MODELS_DIR / f"{tag}.joblib")
    meta = {
        "version": tag,
        "task": task,
        "trained_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "source": source,
        "features": features,
        "classes": classes,
        "split": "GroupShuffleSplit by student, test_size=0.2, seed=42",
        "labels": "rule-derived (ml/service/rules.py); high scores only show the model learned those rules",
        "metrics": metrics,
    }
    meta_path = Path(__file__).resolve().parents[2] / "synthetic" / "output" / "dataset_meta.json"
    if meta_path.exists():
        meta["dataset"] = {k: v for k, v in json.loads(meta_path.read_text()).items() if k in ("generator_version", "generated_at", "config")}
    (MODELS_DIR / f"{tag}.json").write_text(json.dumps(meta, indent=2))
    print(f"saved {tag}: {json.dumps({k: v for k, v in metrics.items() if k not in ('calibration', 'residual_bins')})}")


def next_version(task: str) -> int:
    p = latest_artifacts().get(task)
    return int(p.stem.rsplit("_v", 1)[1]) + 1 if p else 1


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--source", choices=["mysql", "csv"], default="mysql")
    ap.add_argument("--src", type=Path, default=ROOT / "synthetic" / "output")
    ap.add_argument("--version", type=int, default=None)
    args = ap.parse_args()

    snaps, ready, trend = load_csv(args.src) if args.source == "csv" else load_mysql()

    # Risk
    X = snaps[rules.RISK_FEATURES].apply(pd.to_numeric, errors="coerce")
    model, metrics = train_classifier(X, snaps["risk_label"].astype(str), snaps["student_key"].to_numpy(), rules.RISK_LABELS)
    save("risk", args.version or next_version("risk"), model, rules.RISK_FEATURES, rules.RISK_LABELS, X, metrics, args.source)

    # Skill gap / readiness
    X = ready[rules.SKILL_GAP_FEATURES].apply(pd.to_numeric, errors="coerce")
    model, metrics = train_regressor(X, ready["readiness_score"].astype(float), ready["student_key"].to_numpy())
    save("skill_gap", args.version or next_version("skill_gap"), model, rules.SKILL_GAP_FEATURES, None, X, metrics, args.source)

    # Trend
    feats = pd.DataFrame([rules.trend_features(s) for s in trend["series"]])
    model, metrics = train_classifier(feats[rules.TREND_FEATURES], trend["label"].astype(str), trend["student_key"].astype(str).to_numpy(), rules.TREND_LABELS)
    save("trend", args.version or next_version("trend"), model, rules.TREND_FEATURES, rules.TREND_LABELS, feats, metrics, args.source)


if __name__ == "__main__":
    main()
