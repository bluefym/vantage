# Vantage

Vantage tracks a student's academic health and career readiness together, flags when the two diverge, warns early from trends, and turns gaps into prioritised next steps.

## Status

Foundation only. Setup, architecture and run instructions will be added as each build step lands.

## Layout

| Folder | Contents |
| --- | --- |
| `client/` | React + Vite + Tailwind + Recharts |
| `server/` | Express API (auth, academic, career, assessments, Lyra, imports, settings) |
| `db/` | MySQL migrations and seeds |
| `ml/` | Python scikit-learn service, training scripts, versioned model artifacts |
| `synthetic/` | Synthetic data generator and dataset card |
| `tests/` | Cross-service tests |

## Configuration

Copy `.env.example` to `.env` and fill in the values. `.env` is ignored by git.

## Data disclosure

All student data used for training and demos is synthetic, and its labels are rule-derived. See `synthetic/dataset_card.md` once the generator lands.
