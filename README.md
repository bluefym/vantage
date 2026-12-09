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

Copy `.env.example` to `.env` and fill in the values. `.env` is ignored by git. `DATABASE_URL` must use the same user, password and database as the `MYSQL_*` variables.

## Database

Requires Docker Desktop and Node 20 or later.

```sh
docker compose up -d mysql      # MySQL 8.4 on localhost:3306
cd server
npm install
npm run db:setup                # apply migrations, then seed roles and the skill catalogue
npm test                        # includes a clean-apply test on a throwaway database
```

Migrations live in `db/migrations/` and are applied in filename order. Never edit one that has been applied; add a new file instead. Reference data (5 target roles, 40 catalogue skills, 36 role requirements) comes from `db/seeds/catalogue.json`. Catalogue entries marked `is_placeholder` are a starter list of extra skills, to be extended.

## Data disclosure

All student data used for training and demos is synthetic, and its labels are rule-derived. See `synthetic/dataset_card.md` once the generator lands.
