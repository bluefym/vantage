"""Synthetic student data generator for Vantage.

Produces realistic, labelled student histories for model training and demos. No real student
data is used. Labels come from the documented rules in ml/service/rules.py, not from any model.

    python synthetic/generate.py                     # 500 students, seed 42
    python synthetic/generate.py --students 1000 --seed 7 --out synthetic/output

Outputs (in --out): CSV tables, an import-ready CSV for one student (plus a copy with
deliberate errors), dataset_meta.json, and synthetic/dataset_card.md.
"""

from __future__ import annotations

import argparse
import csv
import json
import math
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from ml.service import rules  # noqa: E402
from ml.service.features import compute_features, composite  # noqa: E402

GENERATOR_VERSION = "1.1"

DEFAULT_CONFIG = {
    "students": 500,
    "seed": 42,
    "semesters_min": 4,
    "semesters_max": 6,
    "archetypes": {"steady": 0.30, "high_achiever": 0.10, "academic_strain": 0.18, "career_lag": 0.14, "divergence": 0.14, "recovering": 0.14},
    "missing_rate": 0.10,
    "subjects_per_semester": 5,
    "internals_per_subject": 2,
    "assignments_per_semester": 4,
    "labs_per_semester": 2,
}

SUBJECTS = [
    "Engineering Mathematics", "Discrete Mathematics", "Data Structures", "Algorithms", "Digital Logic",
    "Computer Organisation", "Operating Systems", "Database Systems", "Computer Networks", "Software Engineering",
    "Theory of Computation", "Compiler Design", "Object-Oriented Programming", "Web Technologies", "Probability and Statistics",
    "Linear Algebra", "Artificial Intelligence", "Machine Learning", "Information Security", "Cloud Computing",
    "Distributed Systems", "Computer Graphics", "Human-Computer Interaction", "Data Mining", "Embedded Systems",
    "Microprocessors", "Professional Communication", "Environmental Studies", "Economics for Engineers", "Project Management",
]
LABS = ["Programming Lab", "Data Structures Lab", "DBMS Lab", "Networks Lab", "OS Lab", "Web Lab", "ML Lab", "Electronics Lab"]
PROJECT_TITLES = ["Course planner", "Expense tracker", "Chat service", "Image classifier", "Portfolio site", "Log analyser", "Inventory API",
                  "Weather dashboard", "Recommendation engine", "CTF writeups", "CI pipeline template", "Sentiment model", "Kubernetes lab"]
CERTS = [("AWS Cloud Practitioner", "Amazon Web Services"), ("Google Data Analytics", "Google"), ("CompTIA Security+", "CompTIA"),
         ("Azure Fundamentals", "Microsoft"), ("TensorFlow Developer", "Google"), ("Certified Kubernetes Application Developer", "CNCF"),
         ("Oracle SQL Associate", "Oracle"), ("Meta Front-End Developer", "Meta")]
ORGS = ["Northwind Labs", "Brightpath Analytics", "Cobalt Systems", "Riverbank Software", "Kestrel Security", "Lumen Data", "Orbit Cloud"]


def clip(x, lo, hi):
    return float(min(hi, max(lo, x)))


def load_catalogue():
    data = json.loads((ROOT / "db" / "seeds" / "catalogue.json").read_text(encoding="utf-8"))
    skills = {s["slug"]: s for s in data["skills"]}
    roles = {r["slug"]: r for r in data["roles"]}
    return skills, roles


# ---- Latent trajectories ---------------------------------------------------------------------

def trajectories(arch: str, n: int, rng: np.random.Generator):
    """Academic (a) and career (c) latent levels in [0, 1] per semester."""
    s = np.arange(n, dtype=float)
    noise = lambda sd: rng.normal(0, sd, n)  # noqa: E731
    if arch == "steady":
        a = clip(rng.normal(0.80, 0.06), 0.68, 0.95) + noise(0.02)
        c = clip(rng.normal(0.35, 0.08), 0.15, 0.55) + 0.09 * s + noise(0.03)
    elif arch == "high_achiever":
        a = clip(rng.normal(0.86, 0.04), 0.78, 0.97) + noise(0.015)
        c = clip(rng.normal(0.65, 0.08), 0.5, 0.85) + 0.08 * s + noise(0.03)
    elif arch == "academic_strain":
        k = int(rng.integers(1, max(2, n - 1)))
        a0 = clip(rng.normal(0.74, 0.06), 0.6, 0.9)
        a = a0 - 0.08 * np.clip(s - k + 1, 0, None) + noise(0.025)
        c = clip(rng.normal(0.35, 0.08), 0.15, 0.55) + 0.08 * s + noise(0.03)
    elif arch == "career_lag":
        a = clip(rng.normal(0.80, 0.05), 0.68, 0.95) + noise(0.02)
        c = clip(rng.normal(0.15, 0.05), 0.03, 0.3) + 0.025 * s + noise(0.02)
    elif arch == "divergence":
        d = rng.choice([1.0, -1.0])
        a = clip(rng.normal(0.70, 0.06), 0.55, 0.85) + d * 0.05 * s + noise(0.02)
        c = clip(rng.normal(0.40, 0.08), 0.2, 0.6) - d * 0.06 * s + (0.12 * s if d < 0 else 0) + noise(0.03)
    else:  # recovering
        mid = (n - 1) / 2
        dip = 0.18 * np.exp(-((s - mid) ** 2) / 1.2)
        a = clip(rng.normal(0.74, 0.05), 0.62, 0.88) - dip + 0.02 * np.clip(s - mid, 0, None) + noise(0.02)
        c = clip(rng.normal(0.30, 0.07), 0.15, 0.5) + 0.07 * s - dip * 0.6 + noise(0.03)
    return np.clip(a, 0.05, 1.0), np.clip(c, 0.0, 1.0)


# ---- Academic records ------------------------------------------------------------------------

def semester_dates(n: int, today: date, rng):
    ends = []
    for i in range(n):
        back = (n - 1 - i) * 182 + int(rng.integers(0, 15))
        ends.append(today - timedelta(days=back + 5))
    return ends


def academic_semester(sem: int, a: float, end: date, prev_sgpas: list, cfg, rng):
    rows = []
    start = end - timedelta(days=150)
    rand_day = lambda: start + timedelta(days=int(rng.integers(0, 150)))  # noqa: E731
    attendance = clip(62 + 36 * a + rng.normal(0, 3), 35, 100)
    rows.append(dict(record_type="attendance", semester=sem, subject="", title="", value=round(attendance, 1), max_value=100, recorded_on=end))

    base_internal = clip(22 + 68 * a + 0.25 * (attendance - 82) + rng.normal(0, 4), 5, 100)
    subjects = list(rng.choice(SUBJECTS, size=cfg["subjects_per_semester"], replace=False))
    internal_pcts = []
    for subj in subjects:
        off = rng.normal(0, 6)
        for k in range(cfg["internals_per_subject"]):
            pct = clip(base_internal + off + rng.normal(0, 5), 0, 100)
            internal_pcts.append(pct)
            rows.append(dict(record_type="internal_mark", semester=sem, subject=subj, title=f"Internal {k + 1}", value=round(30 * pct / 100, 1), max_value=30, recorded_on=rand_day()))

    p_complete = clip(0.55 + 0.45 * a + rng.normal(0, 0.04), 0.2, 1)
    for k in range(cfg["assignments_per_semester"]):
        done = bool(rng.random() < p_complete)
        score = round(clip(10 * (base_internal + rng.normal(4, 8)) / 100, 0, 10), 1) if done else 0
        rows.append(dict(record_type="assignment", semester=sem, subject=subjects[k % len(subjects)], title=f"Assignment {k + 1}", value=score, max_value=10, completed=done, recorded_on=rand_day()))

    labs = rng.choice(LABS, size=cfg["labs_per_semester"], replace=False)
    for lab in labs:
        pct = clip(28 + 66 * a + rng.normal(0, 6), 0, 100)
        rows.append(dict(record_type="lab", semester=sem, subject=str(lab), title="Lab assessment", value=round(50 * pct / 100, 1), max_value=50, recorded_on=rand_day()))

    rows.append(dict(record_type="engagement", semester=sem, subject="", title="Class participation", value=round(clip(25 + 70 * a + rng.normal(0, 6), 0, 100), 1), max_value=100, recorded_on=end))

    internal_mean = float(np.mean(internal_pcts))
    sgpa = round(clip(3.2 + 6.6 * a + 0.015 * (internal_mean - 60) + rng.normal(0, 0.25), 0, 10), 2)
    cgpa = round(float(np.mean(prev_sgpas + [sgpa])), 2)
    rows.append(dict(record_type="semester_result", semester=sem, subject="", title="", sgpa=sgpa, cgpa=cgpa, recorded_on=end + timedelta(days=3)))
    return rows, sgpa


def drop_some(rows, latest_sem, rng):
    """Remove one or two record types from the latest semester so 'data missing' paths are exercised."""
    kinds = list(rng.choice(["lab", "semester_result", "attendance", "assignment", "engagement"], size=int(rng.integers(1, 3)), replace=False))
    kept = [r for r in rows if not (r["semester"] == latest_sem and r["record_type"] in kinds)]
    return kept, kinds


# ---- Career ----------------------------------------------------------------------------------

# High achievers practise more, so some reach every target (needed for the model to learn the top of the scale).
PRACTICE_BOOST = {"high_achiever": 1.8}

def proficiency_from_practice(practice: float, rng) -> float:
    # Diminishing returns: each extra hour of practice is worth less.
    return clip(100 * (1 - math.exp(-practice / 55)) + rng.normal(0, 4), 0, 100)


def readiness_features(required, profs, extras_prof, counts):
    n = len(required) or 1
    rows = []
    for slug, level in required:
        target = rules.LEVEL_TARGET[level]
        p = profs.get(slug)
        prof = p if p is not None else 0.0
        rows.append(dict(target=target, prof=prof, assessed=p is not None, gap=max(0.0, target - prof)))
    top = sorted(extras_prof, reverse=True)[:3]
    top += [0.0] * (3 - len(top))
    return {
        "coverage": round(sum(r["prof"] >= r["target"] for r in rows) / n, 4),
        "assessment_mean": round(float(np.mean([min(1.0, r["prof"] / r["target"]) for r in rows])), 4),
        "projects_n": counts["projects"],
        "certifications_n": counts["certifications"],
        "internships_n": counts["internships"],
        "extra_component": round(5 * float(np.mean(top)) / 100, 2),
        "mean_gap": round(float(np.mean([r["gap"] for r in rows])) / 100, 4),
        "max_gap": round(max(r["gap"] for r in rows) / 100, 4),
        "assessed_fraction": round(sum(r["assessed"] for r in rows) / n, 4),
    }


# ---- Main ------------------------------------------------------------------------------------

def generate(cfg: dict, out: Path):
    rng = np.random.default_rng(cfg["seed"])
    skills, roles = load_catalogue()
    role_slugs = list(roles)
    arch_names = list(cfg["archetypes"])
    arch_p = np.array([cfg["archetypes"][a] for a in arch_names], dtype=float)
    arch_p /= arch_p.sum()
    today = date(2026, 12, 1) if cfg.get("fixed_today") else date.today()

    T = {k: [] for k in ["students", "academic_records", "academic_snapshots", "readiness_snapshots", "trend_samples",
                         "attempts", "student_skills", "projects", "certifications", "internships", "extra_skills"]}

    for i in range(cfg["students"]):
        key = f"synth.{i + 1:04d}"
        arch = str(rng.choice(arch_names, p=arch_p))
        role = roles[str(rng.choice(role_slugs))]
        n = int(rng.integers(cfg["semesters_min"], cfg["semesters_max"] + 1))
        a, c = trajectories(arch, n, rng)
        ends = semester_dates(n, today, rng)
        missing = rng.random() < cfg["missing_rate"]

        T["students"].append(dict(student_key=key, archetype=arch, role_slug=role["slug"], semesters=n, has_missing=missing,
                                  created_at=(ends[0] - timedelta(days=150)).isoformat()))

        # Academic
        records, sgpas = [], []
        for s in range(n):
            rows, sg = academic_semester(s + 1, float(a[s]), ends[s], sgpas, cfg, rng)
            sgpas.append(sg)
            records += rows
        dropped = []
        if missing:
            records, dropped = drop_some(records, n, rng)
        for r in records:
            T["academic_records"].append({"student_key": key, **r})

        comp_series = []
        for s in range(1, n + 1):
            upto = [dict(r, recorded_on=str(r["recorded_on"])) for r in records if r["semester"] <= s]
            res = compute_features(upto)
            f = res["features"]
            lab = rules.risk_rule(f)
            comp_series.append(composite(f))
            trend = rules.trend_rule(res["composite_series"])
            taken = ends[s - 1] if s < n else today - timedelta(days=int(rng.integers(1, 6)))
            T["academic_snapshots"].append({"student_key": key, "semester": s, "taken_at": taken.isoformat(), **f,
                                            "composite": composite(f), "trend_label": trend["label"], "trend_score": trend["score"],
                                            "risk_score": lab["score"], "risk_label": lab["label"]})
            if s >= 2:
                T["trend_samples"].append(dict(student_key=key, side="academic", semester=s, series=json.dumps(res["composite_series"]),
                                               label=trend["label"]))

        # Career
        required = [(slug, level) for slug, level in role["requirements"]]
        req_slugs = {slug for slug, _ in required}
        affinity = {slug: clip(rng.normal(1.0, 0.25), 0.4, 1.6) for slug in req_slugs}
        practice = {slug: 0.0 for slug in req_slugs}
        profs: dict[str, float] = {}
        counts = {"projects": 0, "certifications": 0, "internships": 0}
        extra_pool = [s for s in skills if s not in req_slugs]
        n_extra = int(rng.choice([0, 1, 2, 3], p=[0.3, 0.35, 0.25, 0.1]))
        extras = list(rng.choice(extra_pool, size=n_extra, replace=False)) if n_extra else []
        extras_prof: dict[str, float] = {}
        for e in extras:
            T["extra_skills"].append(dict(student_key=key, skill_slug=e, target_level=str(rng.choice(["beginner", "intermediate", "advanced"]))))
        readiness_series = []
        for s in range(n):
            cs = float(c[s])
            sem_end = ends[s]
            for slug in req_slugs:
                practice[slug] += cs * float(rng.uniform(8, 22)) * affinity[slug] * PRACTICE_BOOST.get(arch, 1.0)
                true_p = proficiency_from_practice(practice[slug], rng)
                if s >= 1 and rng.random() < 0.30 + 0.45 * cs:
                    est = round(clip(true_p + rng.normal(0, 3), 0, 100), 2)
                    score = round(clip(est + rng.normal(0, 5), 0, 100), 2)
                    finished = sem_end - timedelta(days=int(rng.integers(5, 120)))
                    T["attempts"].append(dict(student_key=key, skill_slug=slug, estimated_level=est, score=score,
                                              question_count=int(rng.integers(5, 11)), finished_at=finished.isoformat()))
                    profs[slug] = est
            for e in extras:
                if rng.random() < 0.25:
                    est = round(clip(rng.normal(30 + 50 * cs, 10), 0, 100), 2)
                    extras_prof[e] = est
                    T["attempts"].append(dict(student_key=key, skill_slug=e, estimated_level=est, score=round(clip(est + rng.normal(0, 5), 0, 100), 2),
                                              question_count=int(rng.integers(5, 11)),
                                              finished_at=(sem_end - timedelta(days=int(rng.integers(5, 120)))).isoformat()))
            for _ in range(int(rng.poisson(0.5 * cs))):
                counts["projects"] += 1
                T["projects"].append(dict(student_key=key, title=str(rng.choice(PROJECT_TITLES)), completed_on=(sem_end - timedelta(days=int(rng.integers(0, 150)))).isoformat()))
            for _ in range(int(rng.poisson(0.25 * cs))):
                counts["certifications"] += 1
                name, issuer = CERTS[int(rng.integers(0, len(CERTS)))]
                T["certifications"].append(dict(student_key=key, name=name, issuer=issuer, issued_on=(sem_end - timedelta(days=int(rng.integers(0, 150)))).isoformat()))
            if s >= 2 and counts["internships"] < 2 and rng.random() < 0.3 * cs:
                counts["internships"] += 1
                st = sem_end - timedelta(days=int(rng.integers(30, 150)))
                T["internships"].append(dict(student_key=key, organisation=str(rng.choice(ORGS)), role_title="Intern", start_date=st.isoformat(),
                                             end_date=(st + timedelta(days=int(rng.integers(45, 120)))).isoformat()))

            rf = readiness_features(required, profs, list(extras_prof.values()), counts)
            rl = rules.readiness_rule(rf)
            readiness_series.append(rl["score"])
            comps = {k: round(v * 100, 1) for k, v in rules.readiness_components(rf).items()}
            taken = sem_end if s < n - 1 else today - timedelta(days=int(rng.integers(1, 6)))
            T["readiness_snapshots"].append({"student_key": key, "role_slug": role["slug"], "semester": s + 1, "taken_at": taken.isoformat(),
                                             **rf, "readiness_score": rl["score"], "label": rl["label"], "components": json.dumps(comps)})
            if s >= 1:
                tr = rules.trend_rule(readiness_series)
                T["trend_samples"].append(dict(student_key=key, side="career", semester=s + 1, series=json.dumps(readiness_series), label=tr["label"]))

        for slug, p in {**profs, **extras_prof}.items():
            T["student_skills"].append(dict(student_key=key, skill_slug=slug, proficiency=p))

    out.mkdir(parents=True, exist_ok=True)
    for name, rows in T.items():
        write_csv(out / f"{name}.csv", rows)
    write_import_samples(out, T["academic_records"])
    meta = {
        "generator_version": GENERATOR_VERSION,
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "config": cfg,
        "counts": {k: len(v) for k, v in T.items()},
        "archetype_counts": {a: sum(1 for s in T["students"] if s["archetype"] == a) for a in arch_names},
        "risk_label_counts": {l: sum(1 for s in T["academic_snapshots"] if s["risk_label"] == l) for l in rules.RISK_LABELS},
        "readiness_label_counts": {l: sum(1 for s in T["readiness_snapshots"] if s["label"] == l) for l in rules.READINESS_LABELS},
        "trend_label_counts": {l: sum(1 for s in T["trend_samples"] if s["label"] == l) for l in rules.TREND_LABELS},
        "students_with_missing_fields": sum(1 for s in T["students"] if s["has_missing"]),
    }
    (out / "dataset_meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
    write_dataset_card(meta)
    return meta


def write_csv(path: Path, rows: list[dict]):
    if not rows:
        path.write_text("", encoding="utf-8")
        return
    cols = list(dict.fromkeys(k for r in rows for k in r))
    with path.open("w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=cols)
        w.writeheader()
        for r in rows:
            w.writerow({k: ("" if r.get(k) is None else r.get(k)) for k in cols})


IMPORT_COLS = ["record_type", "semester", "subject", "title", "value", "max_value", "sgpa", "cgpa", "completed", "recorded_on"]


def write_import_samples(out: Path, records: list[dict]):
    """A ready-to-import CSV for one student, and a copy with deliberate row errors."""
    first = records[0]["student_key"]
    rows = [{k: r.get(k, "") for k in IMPORT_COLS} for r in records if r["student_key"] == first]
    for r in rows:
        if r["record_type"] == "assignment":
            r["completed"] = "yes" if r.get("completed") else "no"
    write_csv(out / "import_sample.csv", rows)
    bad = [dict(r) for r in rows]
    bad[1]["semester"] = "13"
    bad[2]["value"] = "forty"
    bad[3]["record_type"] = "quiz"
    if len(bad) > 5:
        bad[5]["value"] = "999"
    write_csv(out / "import_sample_with_errors.csv", bad)


def write_dataset_card(meta: dict):
    cfg = meta["config"]
    arch = "\n".join(f"| {a} | {cfg['archetypes'][a]:.2f} | {meta['archetype_counts'][a]} |" for a in cfg["archetypes"])
    card = f"""# Vantage synthetic dataset card

**All data in this dataset is synthetic.** No real student data was used. Labels are rule-derived, not observed outcomes.

Generated by `synthetic/generate.py` (version {meta['generator_version']}) at {meta['generated_at']}.

## Size and reproducibility

- Students: {cfg['students']}
- Seed: {cfg['seed']}
- Semesters per student: {cfg['semesters_min']} to {cfg['semesters_max']}
- Students with deliberately missing fields: {meta['students_with_missing_fields']} (target rate {cfg['missing_rate']:.0%})
- The full config and row counts are saved in `output/dataset_meta.json`. Re-running with the same seed and config reproduces the same data.

## Archetypes

| Archetype | Weight | Students |
| --- | --- | --- |
{arch}

- **steady**: high attendance, consistent marks, on track on both sides.
- **academic_strain**: attendance and marks fall from a random semester onward; career progress intact.
- **high_achiever**: strong marks and heavy practice; many reach every required-skill target.
- **career_lag**: solid marks; slow practice, so low proficiency for the target role.
- **divergence**: academic and career trajectories move in opposite directions.
- **recovering**: a dip in the middle semesters followed by improvement.

## Generated fields

- Academic, per semester: overall attendance; two internals (out of 30) for each of five subjects; four assignments (out of 10, with completion); two labs (out of 50); an engagement index; SGPA and running CGPA.
- Career: per required-skill practice that raises proficiency with diminishing returns, `100 * (1 - exp(-practice / 55))`; completed assessment attempts that sample that proficiency; projects, certifications and internships at rates that rise with career progress; zero to three extra skills.
- Time series: a dated academic snapshot and readiness snapshot per semester.

## Realism rules

- Attendance and marks correlate (internals include a term in attendance; SGPA includes a term in internals).
- Every value has noise and is clipped to its valid range.
- About {cfg['missing_rate']:.0%} of students lose one or two record types in their latest semester.

## Labels (rule-derived)

The same rules live in `ml/service/rules.py` and `server/src/ml/rules.js`.

**Academic risk** (`clear`, `watch`, `risk`): points from the latest semester's features.
attendance < 75: +2, < 85: +1. Internals average < 50: +2, < 60: +1. Assignment completion < 70: +1. Lab average < 50: +1.
SGPA < 6: +2, < 7: +1. SGPA change <= -0.5: +1. Attendance change <= -5: +1.
4 or more points = risk, 2 or 3 = watch, otherwise clear. Counts: {meta['risk_label_counts']}.

**Readiness score** (0 to 100) and label: weighted components scaled to 95 points, plus up to 5 points from the best three extra skills.
coverage (share of required skills at target) 0.30, assessments (mean of min(1, proficiency / target)) 0.30, projects (/3) 0.15,
certifications (/2) 0.10, internships (/1) 0.15. 70 or above = on_track, 45 or above = watch, otherwise risk.
Required-level targets: beginner 40, intermediate 65, advanced 85. Counts: {meta['readiness_label_counts']}.

**Trend** (`declining`, `stable`, `improving`): least-squares slope of the last four composite points (academic) or readiness
scores (career). Slope >= 1.5 = improving, <= -1.5 = declining. Counts: {meta['trend_label_counts']}.

## What model scores mean

Because the labels are produced by these rules from the same features the models see, high accuracy only shows that the models
learned the rules. It says nothing about predicting real student outcomes.

## Outputs

`students.csv`, `academic_records.csv`, `academic_snapshots.csv`, `readiness_snapshots.csv`, `trend_samples.csv`, `attempts.csv`,
`student_skills.csv`, `projects.csv`, `certifications.csv`, `internships.csv`, `extra_skills.csv`,
`import_sample.csv` (import-ready academic records for one student), `import_sample_with_errors.csv` (same with deliberate row errors),
`dataset_meta.json`. Load into MySQL with `python synthetic/load_mysql.py`.
"""
    (ROOT / "synthetic" / "dataset_card.md").write_text(card, encoding="utf-8")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--students", type=int, default=DEFAULT_CONFIG["students"])
    ap.add_argument("--seed", type=int, default=DEFAULT_CONFIG["seed"])
    ap.add_argument("--missing-rate", type=float, default=DEFAULT_CONFIG["missing_rate"])
    ap.add_argument("--fixed-today", action="store_true", help="Anchor dates to 2026-12-01 so output is byte-identical across days.")
    ap.add_argument("--out", type=Path, default=ROOT / "synthetic" / "output")
    args = ap.parse_args()
    cfg = {**DEFAULT_CONFIG, "students": args.students, "seed": args.seed, "missing_rate": args.missing_rate, "fixed_today": args.fixed_today}
    meta = generate(cfg, args.out)
    print(json.dumps({"out": str(args.out), **meta["counts"]}, indent=2))


if __name__ == "__main__":
    main()
