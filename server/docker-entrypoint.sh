#!/bin/sh
# Apply migrations and the idempotent catalogue seeds before starting the API.
# SEED_QUESTIONS=true also loads the question bank (it must be marked reviewed, or set
# SEED_QUESTIONS_ALLOW_UNREVIEWED=true).
set -e
node scripts/migrate.js
node scripts/seed.js
# An unreviewed course catalogue is skipped with a message rather than stopping the API.
node scripts/seed-certifications.js || echo "[entrypoint] course catalogue not seeded; see the message above"
node scripts/seed-projects.js || echo "[entrypoint] project catalogue not seeded; see the message above"
if [ "$SEED_QUESTIONS" = "true" ]; then
  if [ "$SEED_QUESTIONS_ALLOW_UNREVIEWED" = "true" ]; then
    node scripts/seed-questions.js --allow-unreviewed
  else
    # An unreviewed bank is skipped with a message rather than stopping the API.
    node scripts/seed-questions.js || echo "[entrypoint] question bank not seeded; see the message above"
  fi
fi
exec "$@"
