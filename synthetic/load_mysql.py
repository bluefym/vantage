"""Load generated synthetic students into MySQL through the same tables the app uses.

    python synthetic/load_mysql.py                         # load synthetic/output
    python synthetic/load_mysql.py --replace               # first delete existing synth.* accounts
    python synthetic/load_mysql.py --limit 50              # load only the first 50 students

Accounts are named synth.0001 ... with emails synth.0001@vantage.test. They can sign in with the
password given by --password (or VANTAGE_SYNTH_PASSWORD); without one, a random password is used
and the accounts are data-only.

Requires: migrations applied and the catalogue seeded (cd server && npm run db:setup).
"""

from __future__ import annotations

import argparse
import csv
import json
import os
import secrets
import sys
from collections import defaultdict
from datetime import datetime, timedelta
from pathlib import Path

import bcrypt

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from synthetic.db import connect  # noqa: E402
from ml.service.rules import readiness_rule  # noqa: E402

LEVELS = [(85, "advanced"), (65, "intermediate"), (0, "beginner")]
RISK_KEYS = ["attendance_pct", "avg_internal_pct", "assignment_completion_pct", "lab_avg_pct", "sgpa", "cgpa", "engagement",
             "attendance_delta", "internal_delta", "sgpa_delta", "composite", "trend_label", "trend_score"]
GAP_KEYS = ["coverage", "assessment_mean", "projects_n", "certifications_n", "internships_n", "extra_component", "mean_gap", "max_gap", "assessed_fraction"]


def level_of(p: float) -> str:
    return next(name for floor, name in LEVELS if p >= floor)


def read(path: Path):
    if not path.exists() or path.stat().st_size == 0:
        return []
    with path.open(newline="", encoding="utf-8") as fh:
        return list(csv.DictReader(fh))


def num(v):
    if v in (None, ""):
        return None
    try:
        return float(v)
    except ValueError:
        return v


def dt(v):
    return datetime.fromisoformat(v) if v else None


def group(rows):
    out = defaultdict(list)
    for r in rows:
        out[r["student_key"]].append(r)
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--src", type=Path, default=Path(__file__).resolve().parent / "output")
    ap.add_argument("--replace", action="store_true", help="Delete existing synth.* accounts (and all their data) first.")
    ap.add_argument("--limit", type=int, default=None)
    ap.add_argument("--password", default=os.environ.get("VANTAGE_SYNTH_PASSWORD"))
    args = ap.parse_args()

    src = args.src
    students = read(src / "students.csv")[: args.limit or None]
    if not students:
        raise SystemExit(f"No students.csv in {src}. Run python synthetic/generate.py first.")
    keys = {s["student_key"] for s in students}
    by = lambda name: [r for r in read(src / f"{name}.csv") if r["student_key"] in keys]  # noqa: E731

    records = group(by("academic_records"))
    snaps = group(by("academic_snapshots"))
    rsnaps = group(by("readiness_snapshots"))
    attempts = group(by("attempts"))
    skills_rows = group(by("student_skills"))
    projects = group(by("projects"))
    certs = group(by("certifications"))
    interns = group(by("internships"))
    extras = group(by("extra_skills"))

    pw = args.password or secrets.token_urlsafe(24)
    pw_hash = bcrypt.hashpw(pw.encode(), bcrypt.gensalt(12)).decode()

    conn = connect()
    with conn.cursor() as cur:
        cur.execute("SELECT id, slug FROM skill_catalogue")
        skill_id = {r["slug"]: r["id"] for r in cur.fetchall()}
        cur.execute("SELECT id, slug FROM target_roles")
        role_id = {r["slug"]: r["id"] for r in cur.fetchall()}
        if not skill_id or not role_id:
            raise SystemExit("Catalogue is empty. Run: cd server && npm run db:setup")

        if args.replace:
            n = cur.execute("DELETE FROM users WHERE username LIKE 'synth.%%'")
            print(f"removed {n} existing synthetic accounts")
        cur.execute("SELECT username FROM users WHERE username LIKE 'synth.%%'")
        existing = {r["username"] for r in cur.fetchall()}

        loaded = 0
        for s in students:
            key = s["student_key"]
            if key in existing:
                continue
            created = dt(s["created_at"])
            cur.execute("INSERT INTO users (name, username, email, password_hash, created_at) VALUES (%s, %s, %s, %s, %s)",
                        (f"Student {key[-4:]}", key, f"{key}@vantage.test", pw_hash, created))
            uid = cur.lastrowid
            rid = role_id[s["role_slug"]]
            cur.execute("INSERT INTO students (user_id, target_role_id, created_at) VALUES (%s, %s, %s)", (uid, rid, created))
            sid = cur.lastrowid
            cur.execute("INSERT INTO student_role_history (student_id, role_id, selected_at) VALUES (%s, %s, %s)", (sid, rid, created))

            cur.executemany(
                "INSERT INTO academic_records (student_id, record_type, semester, subject, title, value, max_value, sgpa, cgpa, details, recorded_on, created_at) "
                "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)",
                [(sid, r["record_type"], int(r["semester"]), r["subject"] or None, r["title"] or None, num(r["value"]),
                  num(r["max_value"]) if r["record_type"] not in ("semester_result",) else None, num(r["sgpa"]), num(r["cgpa"]),
                  json.dumps({"completed": r["completed"] == "True"}) if r["record_type"] == "assignment" else None,
                  dt(r["recorded_on"]), dt(r["recorded_on"])) for r in records[key]],
            )
            cur.executemany(
                "INSERT INTO academic_snapshots (student_id, semester, features, risk_score, risk_label, top_features, model_version, taken_at, created_at) "
                "VALUES (%s, %s, %s, %s, %s, %s, 'synthetic-rule', %s, %s)",
                [(sid, int(r["semester"]), json.dumps({k: num(r.get(k)) for k in RISK_KEYS}), num(r["risk_score"]), r["risk_label"], json.dumps([]),
                  dt(r["taken_at"]), dt(r["taken_at"])) for r in snaps[key]],
            )
            cur.executemany(
                "INSERT INTO readiness_snapshots (student_id, role_id, readiness_score, extra_component, components, model_version, taken_at, created_at) "
                "VALUES (%s, %s, %s, %s, %s, 'synthetic-rule', %s, %s)",
                [(sid, role_id[r["role_slug"]], num(r["readiness_score"]), num(r["extra_component"]),
                  json.dumps({**json.loads(r["components"]), "label": r["label"], "features": {k: num(r[k]) for k in GAP_KEYS},
                              "top_features": readiness_rule({k: num(r[k]) for k in GAP_KEYS})["top_features"]}),
                  dt(r["taken_at"]), dt(r["taken_at"])) for r in rsnaps[key]],
            )
            for e in extras[key]:
                cur.execute("INSERT INTO student_target_skills (student_id, skill_id, source, target_level, added_at) VALUES (%s, %s, 'student_added', %s, %s)",
                            (sid, skill_id[e["skill_slug"]], e["target_level"], created))
            last_attempt = {}
            for a in sorted(attempts[key], key=lambda r: r["finished_at"]):
                fin = dt(a["finished_at"])
                qn = int(a["question_count"])
                cur.execute(
                    "INSERT INTO assessment_attempts (student_id, skill_id, role_id, status, starting_difficulty, current_difficulty, question_count, "
                    "estimated_level, score, started_at, finished_at, stop_reason, created_at) VALUES (%s, %s, %s, 'completed', 2, 2, %s, %s, %s, %s, %s, 'stable', %s)",
                    (sid, skill_id[a["skill_slug"]], rid, qn, num(a["estimated_level"]), num(a["score"]), fin - timedelta(minutes=qn * 2), fin, fin),
                )
                last_attempt[a["skill_slug"]] = (cur.lastrowid, num(a["estimated_level"]))
            for slug, (aid, p) in last_attempt.items():
                cur.execute("INSERT INTO student_skills (student_id, skill_id, proficiency, level, last_attempt_id) VALUES (%s, %s, %s, %s, %s)",
                            (sid, skill_id[slug], p, level_of(p), aid))
            cur.executemany("INSERT INTO projects (student_id, title, completed_on) VALUES (%s, %s, %s)", [(sid, p["title"], dt(p["completed_on"])) for p in projects[key]])
            cur.executemany("INSERT INTO certifications (student_id, name, issuer, issued_on) VALUES (%s, %s, %s, %s)",
                            [(sid, c["name"], c["issuer"], dt(c["issued_on"])) for c in certs[key]])
            cur.executemany("INSERT INTO internships (student_id, organisation, role_title, start_date, end_date) VALUES (%s, %s, %s, %s, %s)",
                            [(sid, i["organisation"], i["role_title"], dt(i["start_date"]), dt(i["end_date"])) for i in interns[key]])
            loaded += 1
            if loaded % 50 == 0:
                conn.commit()
                print(f"loaded {loaded} students")
        conn.commit()
    conn.close()
    print(f"done: {loaded} students loaded ({len(existing)} already present were skipped)")
    if not args.password:
        print("No --password given: synthetic accounts have a random password and are data-only.")


if __name__ == "__main__":
    main()
