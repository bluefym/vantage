"""Generate the assessment question bank from the authored concept sheets.

    python synthetic/question_bank/generate_bank.py            # writes synthetic/question_bank/review/bank.json

Per skill: 6 concepts per difficulty -> 10 questions per difficulty (6 MCQ, 4 short answer), 30 total.
MCQ distractors are other terms from the same skill, chosen deterministically. Every question gets a
stable bank_ref (<slug>-d<difficulty>-<nn>) so reseeding updates rows in place.

The output is a review file: read it, edit wording if needed, set "reviewed": true on the file, then
seed it with: cd server && npm run db:seed:questions
"""

from __future__ import annotations

import json
import random
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from facts_a import FACTS as A  # noqa: E402
from facts_b import FACTS as B  # noqa: E402
from facts_c import FACTS as C  # noqa: E402

CATALOGUE = HERE.parents[1] / "db" / "seeds" / "catalogue.json"
OUT = HERE / "review" / "bank.json"
LETTERS = "abcd"


def parse(sheet: str):
    out = {1: [], 2: [], 3: []}
    for line in sheet.strip().splitlines():
        d, term, definition, keys = [p.strip() for p in line.split(" | ", 3)]
        groups = [[w.strip() for w in g.split("|") if w.strip()] for g in keys.split(";")]
        out[int(d)].append({"term": term, "definition": definition, "groups": [g for g in groups if g]})
    for d, items in out.items():
        if len(items) != 6:
            raise ValueError(f"expected 6 concepts at difficulty {d}, got {len(items)}")
    return out


def mcq(rng, ref, d, c, pool, reverse):
    others = [x for x in pool if x["term"] != c["term"]]
    picks = rng.sample(others, 3)
    if reverse:
        question = f"Which statement best describes {c['term']}?"
        texts = [c["definition"]] + [p["definition"] for p in picks]
    else:
        question = f"Which term matches this description: {c['definition']}"
        texts = [c["term"]] + [p["term"] for p in picks]
    order = list(range(4))
    rng.shuffle(order)
    options = [{"id": LETTERS[i], "text": texts[o]} for i, o in enumerate(order)]
    correct = LETTERS[order.index(0)]
    return {"bank_ref": ref, "difficulty": d, "type": "mcq", "question": question, "options": options,
            "answer_key": {"correct": correct}, "explanation": f"{c['term']}: {c['definition']}"}


def short(ref, d, c):
    return {"bank_ref": ref, "difficulty": d, "type": "short_answer",
            "question": f"In one or two sentences, explain {c['term']}.", "options": None,
            "answer_key": {"groups": c["groups"], "required": [0], "pass_fraction": 0.6 if len(c["groups"]) > 2 else 0.5, "min_words": 4},
            "explanation": f"{c['term']}: {c['definition']}"}


def build(slug: str, sheet: str):
    rng = random.Random(f"vantage-bank-{slug}")
    concepts = parse(sheet)
    pool = [c for d in (1, 2, 3) for c in concepts[d]]
    questions = []
    for d in (1, 2, 3):
        n = 0
        items = concepts[d]
        for i, c in enumerate(items):  # 6 MCQ: alternate term->definition and definition->term
            n += 1
            questions.append(mcq(rng, f"{slug}-d{d}-{n:02d}", d, c, pool, reverse=bool(i % 2)))
        for c in items[:4]:  # 4 short answers on the first four concepts
            n += 1
            questions.append(short(f"{slug}-d{d}-{n:02d}", d, c))
    return questions


def main():
    facts = {**A, **B, **C}
    catalogue = json.loads(CATALOGUE.read_text(encoding="utf-8"))
    slugs = [s["slug"] for s in catalogue["skills"]]
    missing = [s for s in slugs if s not in facts]
    if missing:
        raise SystemExit(f"No concept sheet for: {', '.join(missing)}")
    bank = {"reviewed": False, "generator": "generate_bank.py v1", "skills": {s: build(s, facts[s]) for s in slugs}}
    for s, qs in bank["skills"].items():
        assert len(qs) == 30 and all(sum(q["difficulty"] == d for q in qs) == 10 for d in (1, 2, 3)), s
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(bank, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    total = sum(len(q) for q in bank["skills"].values())
    print(f"wrote {total} questions for {len(slugs)} skills to {OUT.relative_to(HERE.parents[1])}")


if __name__ == "__main__":
    main()
