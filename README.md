# Vantage

Vantage tracks a student's academic health and career readiness together, flags when the two diverge, warns early from trends, and turns gaps into prioritised next steps. Lyra, a local assistant running on Ollama, explains the numbers and suggests what to do next.

For a step-by-step setup guide, see [RUNNING_LOCALLY.md](RUNNING_LOCALLY.md).

## Layout

| Folder | Contents |
| --- | --- |
| `client/` | React + Vite + Tailwind + Recharts web app |
| `mobile/` | Android app for students (React Native with Expo) |
| `shared/` | Logic with no UI, used by the web and Android apps |
| `server/` | Express API (auth, academic, imports, career, assessments, Lyra, settings) |
| `db/` | MySQL migrations and seeds |
| `ml/` | FastAPI scikit-learn service, training script, versioned model artifacts |
| `synthetic/` | Synthetic data generator, MySQL loader, question bank generator, dataset card |
| `tests/` | Cross-service tests |

## Configuration

Copy `.env.example` to `.env` and fill in the values. `.env` is ignored by git. `DATABASE_URL` must use the same user, password and database as the `MYSQL_*` variables. Generate the two JWT secrets with, for example, `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`.

## Run everything with Docker

Requires Docker Desktop with at least 6 GB of memory available to containers.

```sh
docker compose up -d --build
```

Then open http://localhost:4000. The stack:

| Service | Port (localhost only) | Memory limit | Notes |
| --- | --- | --- | --- |
| `mysql` | 3306 | 1 GB | MySQL 8.4, data in the `mysql_data` volume |
| `ml` | 8000 | 512 MB | Serves the models in `ml/models/` |
| `ollama` | 11434 | 4 GB | Models in the `ollama_models` volume |
| `ollama-pull` | – | 256 MB | Downloads `OLLAMA_MODEL` once, then exits |
| `api` | 4000 | 512 MB | Applies migrations and seeds on start, serves the web app |

The first start downloads the Lyra model (about 2 GB for `llama3.2`). Until it is ready, Lyra returns its built-in guidance, marked "generated offline". For stronger replies set `OLLAMA_MODEL=qwen2.5:7b-instruct` or `llama3.1:8b` in `.env` and raise the `ollama` memory limit to 8 GB.

The API seeds the question bank on start once `synthetic/question_bank/review/bank.json` is marked `"reviewed": true`. To load an unreviewed bank anyway, set `SEED_QUESTIONS_ALLOW_UNREVIEWED=true`.

Password reset emails are posted to `MAIL_WEBHOOK_URL` as JSON `{ to, subject, text }`. Without a relay, the containerised API logs that the message was not sent.

## Local development

Requires Node 20 or later, Python 3.11 or later, MySQL 8 and, for Lyra, Ollama.

```sh
docker compose up -d mysql            # or use a local MySQL 8 server

cd server
npm install
npm run db:setup                      # migrations, then roles and the skill catalogue
npm run db:seed:questions             # question bank (after review)
npm run db:seed:certifications        # course and certification options (after review)
npm run db:seed:projects              # hands-on projects (after review)
npm run dev                           # API on :4000

cd ../ml
python -m venv .venv && .venv/Scripts/pip install -r requirements.txt   # bin/ on macOS and Linux
cd .. && ml/.venv/Scripts/python -m uvicorn ml.service.app:app --port 8000

cd client
npm install
npm run dev                           # web app on :5173, proxies /api to :4000
```

Migrations live in `db/migrations/` and are applied in filename order. Never edit one that has been applied; add a new file instead. Reference data (5 target roles, 40 catalogue skills, 36 role requirements) comes from `db/seeds/catalogue.json`.

## Frontend

- Add a shadcn component with `npx shadcn@latest add <name>` from `client/`. Generated files land in `client/src/components/ui`; do not edit them. Put wrappers in `client/src/components/app`.
- `npm run dev:mock` runs the client against in-memory data shaped like the API (no backend needed); `npm run build:mock` builds it to `dist-mock/`.
- Theme on first paint: the `vantage_theme` and `vantage_design_theme` cookies let `index.html` apply dark mode and the theme before React loads; the saved preferences come from `/settings/preferences`.
- Themes: X, Y and Z (the default), chosen in Settings > Appearance and stored in `users.design_theme`. Each is a block of CSS variables in `client/src/index.css`, with the Android copy in `shared/tokens.js`. X and Y use self-hosted fonts (DM Sans, Source Sans 3 and Source Serif 4, all under the SIL Open Font License), so run `npm install` in `client/` and `mobile/` after pulling. Then run `npm run db:migrate` in `server/` (the Docker API does it on start).
- Screen names live in `shared/labels.js` and `server/src/config/labels.js`. A client test fails if an internal name reaches the screen.

### Speed on older devices

- Each page downloads on its own, charts download only when one is near the screen, and the production build is served compressed and cached. The first load is about 190 KB.
- On devices with 4 GB of memory or less, 4 processor cores or fewer, or data saver on, the app switches to a lighter look by itself: solid surfaces instead of frosted glass, a still ribbon and the normal cursor. Every feature stays available.
- Supported browsers: Chrome and Edge 111, Safari 16.4, Firefox 128 or newer (the Tailwind CSS 4 baseline).

## Android app

The Android app has the same features as the web app and uses the same accounts. It talks to a Vantage server on the same Wi-Fi. [RUNNING_LOCALLY.md](RUNNING_LOCALLY.md) explains how to let a phone reach the server, run the app while developing, and build and sign the APK.

`APP_VARIANT` chooses the build: `lan` (the default) allows plain HTTP and has a Server address field; `store` is HTTPS only and needs `VANTAGE_API_URL`.

## Synthetic data and models

```sh
python synthetic/generate.py                          # writes synthetic/output/*.csv
python synthetic/load_mysql.py --replace              # loads synth.* accounts into MySQL
python ml/training/train.py                           # or --source csv; saves ml/models/<task>_vN
```

Training splits by student, never by row, and saves each model with its feature list and metrics (accuracy, macro F1, Brier score, expected calibration error). Restart the ML service, or `POST /reload`, to pick up new versions.

## Question bank

```sh
python synthetic/question_bank/generate_bank.py       # 30 questions per skill, 10 per difficulty
```

Review `synthetic/question_bank/review/bank.json`, set `"reviewed": true`, then seed it.

## Course and certification options

The Courses page in the sidebar shows free and paid courses for the skills a student is building, with a list of what they are learning. Skill quiz results and My next steps show them too. Every option comes from `db/seeds/certification_catalogue.csv`, and the link in each row was checked on its `last_verified_at` date. Nothing is generated at run time, and Lyra never names a course, provider or price.

A person on the Vantage team reviews the file, then records it in `db/seeds/certification_catalogue.review.json`. The API loads the catalogue on start once it is reviewed; until then it starts without it and skills show an empty state.

- Add an entry: check the page, add a row with today's date, have it reviewed, then run `npm run db:seed:certifications` in `server/`.
- Retire an entry: set `is_active` to `false` (or delete the row) and run the seeder again. Rows are never deleted from the database.

The columns, link rules and open review points are in [`db/seeds/README.md`](db/seeds/README.md).

## Projects to build

The Projects to build page in the sidebar shows hands-on projects for the skills in a student's target set, largest gap first, and keeps a list of the projects they plan, work on or have completed. Every recommended project comes from `db/seeds/project_catalogue.csv`. Students can also add their own.

A person on the Vantage team reviews the file, including the licence terms of every brief, then records it in `db/seeds/project_catalogue.review.json`. The API loads the catalogue on start once it is reviewed; until then skills show an empty state.

- Add a project: check the brief and its licence, add a row with today's date, have it reviewed, then run `npm run db:seed:projects` in `server/`.
- Retire a project: delete the row and run the seeder. Students who already have it keep it.

Completed projects add a separate project evidence component to readiness, on top of the predicted score. They never change an assessment score. The values are in `server/src/config/project-evidence.json`, and the API picks up a change without a restart:

- evidence per project = weight x `evidence_factor` (0.3), with a student's own project weight capped at `custom_weight_cap` (0.5)
- evidence per skill is capped at `max_evidence_per_skill` (0.6); a fully met skill assessment counts as 1
- points added = `max_points` (5) x total evidence / `evidence_for_full_points` (1.5), never more than `max_points`, with the total score capped at 100

See [db/seeds/README.md](db/seeds/README.md) for the columns and the review steps.

## Tests

```sh
cd server && npm test        # set TEST_DATABASE_URL to a MySQL where the app user can create vantage_test_* databases
cd client && npm test
cd mobile && npx jest
cd ml && pip install -r requirements-dev.txt && python -m pytest
```

## Data disclosure

All student data used for training and demonstration is synthetic, and its labels are derived from documented rules. High model scores only show that the models learned those rules. See `synthetic/dataset_card.md`.

This projected is built in collaboration with Artificial and Human Intelligence.
