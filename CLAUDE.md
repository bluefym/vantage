CLAUDE.md: Vantage

Standing rules for every session in this repository. Read this file before making changes. If a request conflicts with a rule here, stop and ask.

Product

Vantage is a student platform that tracks academic health and career readiness together, flags divergence between them, warns early from trends, and turns gaps into prioritised next steps.

Users are students only. Each student creates and edits their own data.
No faculty, mentor, staff, or placement-cell roles, routes, or views.
Production-level copy throughout. No demo notices, and no "self-reported", "demo data", or "not verified" wording in the UI.
The synthetic-data disclosure belongs in the README and dataset card only, never in the app.
Stack (fixed)
Frontend: React + Vite (JavaScript), Tailwind CSS, shadcn/ui (Radix primitives, generated into client/src/components/ui by the CLI and never hand-edited, except the glass variant added to button.jsx), Recharts, React Router, TanStack Query, react-hook-form with zod, lucide-react, date-fns, sonner, and the self-hosted fonts @fontsource-variable/dm-sans, source-sans-3 and source-serif-4. Custom wrappers live in client/src/components/app. All server data goes through TanStack Query.
Android app: React Native with Expo (JavaScript) in mobile/, using expo-router, expo-secure-store, expo-document-picker, expo-file-system, expo-sharing, expo-font with @expo-google-fonts (inter, dm-sans, source-sans-3, source-serif-4), expo-build-properties, react-native-svg, lucide-react-native and @react-native-community/datetimepicker, plus the packages Expo Router itself requires, TanStack Query, react-hook-form, zod and date-fns. Add packages with npx expo install. react-dom is pinned to the React version through overrides, and react-native-reanimated and react-native-worklets (used only by expo-router) to the versions in expo/bundledNativeModules.json, because expo-modules-core does not compile against newer ones. Styling is StyleSheet with shared/tokens.js: no UI kit and no chart library.
Shared code: shared/ holds logic with no UI (formatting, validation, API and query factories, colour tokens, screen labels) used by both client/ and mobile/. The files in client/src/lib re-export it. Each app supplies its own React, TanStack Query and zod.
Backend: Node.js with Express. JWT access and refresh tokens. bcrypt for password hashing.
Database: MySQL only.
ML service: Python with scikit-learn, served over local HTTP.
LLM: Ollama running locally.
Deployment: docker-compose.yml runs MySQL, the Python service, the Express API, and Ollama.
Target hardware: 16 GB RAM. Do not add services that push memory past that budget.

Do not introduce other frameworks, ORMs, or UI libraries without asking first.

Database rules
MySQL syntax only. Use AUTO_INCREMENT, DATETIME, and JSON.
Never use Postgres syntax: no SERIAL, JSONB, RETURNING, ON CONFLICT, or similar.
Every table has an AUTO_INCREMENT primary key and DATETIME timestamps.
Use foreign keys and indexes on student_id, skill_id, and (student_id, section, week_start).
All schema changes go through migrations in db/migrations/. Never edit a migration that has been applied.
Migrations are plain .sql files named NNN_snake_case.sql, applied in order by server/src/db/migrate.js (npm run db:migrate in server/). Applied files are recorded with a checksum in schema_migrations; an edited applied file is refused.
Reference data (skill_catalogue, target_roles, role_requirements) is seeded from db/seeds/catalogue.json by npm run db:seed. The seed is idempotent and owns role_requirements.
Tests create throwaway databases named vantage_test_<random> and drop only those. The MySQL init script grants the app user rights on vantage_test_% only.
Design rules

Themes

Three themes share the same pages, components and wording: X, Y and Z, with Z the default. The letters are the only names, in the UI and in these files; users.design_theme stores x, y or z.
Z: Helvetica stack, strictly neutral, 6px corners, no shadows, glass on overlays only.
Y: DM Sans, warm neutrals, 12px cards with one soft shadow tinted from the surface, a teal accent, a little more room in cards, glass on overlays only.
X: Source Serif 4 headings over 18px Source Sans 3, warm off-white, 1px borders and no shadows, 4px corners, a navy accent, no glass.
A theme is a set of CSS variables and a font stack in client/src/index.css picked by data-theme on the root element, mirrored for Android in shared/tokens.js (COLORS[theme][light|dark] and SHAPE[theme]). Components never branch on the theme: add or change a variable instead. Keep the two in step; shared.test.js compares them and checks contrast in all six palettes.
The switcher is in Settings > Appearance only, on the web and on Android: three cards with the letter and a preview strip, nothing else. It applies at once and saves through /settings/preferences. Light or dark (students.theme) is a separate choice.
Accents: primary buttons, the current page in the navigation and links, plus focus rings in Y. Never ticked boxes, switches, tabs, chosen options or status badges, which use the text colour. Primary buttons are white on the accent in both light and dark; --link is the lighter accent for text on dark surfaces.
Fonts are self-hosted: @fontsource-variable packages in client/, @expo-google-fonts in mobile/. Nothing is loaded from a font service.
Every theme: solid header, navigation always with icon and text label, body text at least 16px (18px in X), touch targets at least 44px on touch screens and 24px for a mouse, button labels on one line, 4.5:1 contrast, status shown as word plus icon, visible focus rings, nothing that needs hover, transitions of 150 to 200ms, and reduced motion shortens feedback without removing it. No page scrolls sideways at 320px.

Colour

Base palette is strictly neutral. Light: #FFFFFF or #FAFAFA background, #111111 text, #5C5C5C secondary text, #E5E5E5 borders. Dark: #0A0A0A background, #F2F2F2 text, #A3A3A3 secondary text, #2A2A2A borders.
The palette above is theme Z, which has no accent: primary buttons are solid black in light mode and solid white in dark mode.
Colour only for meaning: risk (#B42318 / #F97066), watch (#8A7A4F / #C9B77E), on track (#3F7D4E / #6FBF84), divergence (#6B5B8C / #A89BC9), and charts.
Status colour appears only on badges, chart series, and alert borders. Never on buttons or navigation. Exception: destructive buttons (delete, clear, remove) are solid risk red (#B42318 / #F97066).
The saved choices come from the API; the vantage_theme (light or dark) and vantage_design_theme cookies only hint the first paint.
Mock mode (npm run dev:mock / build:mock in client/) serves in-memory data shaped exactly like the API, with no localStorage.
Every status carries a text label or icon.

Light and dark

Light and dark via CSS variables on :root. Dark is not an inverted light. Keep WCAG AA contrast in both.
Header toggle, persisted per user.

Gradients

None anywhere. No gradient buttons, cards, charts, heroes, or borders.

Glass

Only on popovers, dropdowns, toasts, and modals, in themes Y and Z. X has no glass.
background rgba(255,255,255,0.6) light / rgba(10,10,10,0.5) dark, 1px border at 8 to 12 percent opacity, backdrop-filter: blur(12px).
Provide a solid fallback when backdrop-filter is unsupported.
Dialogs (kit Modal), dropdown menus, selects (kit Select), popovers (components/app/GlassPopover.jsx), the mobile navigation sheet and toasts (kit toast, via sonner.custom) draw this frosted glass through components/app/GlassBackdrop.jsx, a plain CSS layer (.glass-backdrop in index.css) with blur(12px) and the solid fallback. They raise the fill to 0.82 opacity, and dialogs get solid inputs, for legibility. The react-bits GlassSurface was removed; nothing in the app uses gradients.
The header and secondary buttons are solid with a border.
Data cards, tables, charts, and status badges stay solid.
No inner highlights, imitation-light shadows, or gradient borders. Shadows: one soft shadow per card in Y, none in X and Z, none on overlays.

Android

Uses the same colours (shared/tokens.js, tested against client/src/index.css), copy and status labels as the web app. Glass surfaces use the solid fallback. Z uses Inter; X and Y use the same fonts as the web. Touch targets are at least 48dp.
It has the same three themes, chosen in Settings. Colours, fonts, text sizes, corners and shadows come from useTheme() (colors, font, type, radius, shadow); never write one into a component. Text with the header role takes the theme's heading font.
Bottom tabs are Dashboard, Grades and attendance, Job skills, Lyra and More; More lists the other pages. The labels may take two lines.
Confirmations use a native press-and-hold button with a TalkBack action. TargetCursor and BrandLoop are web only.
Sign-in: requests with X-Vantage-Client: android get the refresh token in the body, kept in expo-secure-store. A refresh returns a token in the body only when it arrived in the body, so the web cookie's token can never be read by a script.
Changing the password ends every other session. The web's cookie, or refresh_token in the body from the app, says which session to keep.
Two build variants: lan allows plain HTTP and has a Server address field; store is HTTPS only with a fixed address. APP_VARIANT and VANTAGE_API_URL choose them at build time (mobile/app.config.js).
The APK is built on this PC with npm run apk:build and signed with npm run apk:sign (mobile/scripts/android.mjs). mobile/android is generated on every build: change app.config.js or mobile/plugins, never that folder. Release builds stay unsigned until apk:sign, never signed with the debug key. The signing key lives outside the repository and its password is never stored.
The app needs network access only; blockedPermissions in app.config.js removes what Expo's template adds. expo-secure-store also declares the two fingerprint permissions, which the app never uses. Raise version (mobile/package.json) and versionCode for every APK given out. Icons are drawn by mobile/scripts/make-icons.py.
The kit is in mobile/src/components: ui, status, form, Sheet (the web's dialogs), HoldConfirm, Toaster and charts. Pages use it rather than styling their own controls. The component gallery (More, development builds only) shows every piece; add new ones to it.
Links from the API are web paths: open them with hrefOf (mobile/src/lib/navigation.js), which turns #anchors into a section the page scrolls to. Choosing and sharing files goes through mobile/src/lib/files.js. Exports wait in one cache folder, which is emptied before the next export and when the session ends. Web tables become Rows, which opens long lists 20 at a time.
Course, project and evidence links open in the phone's browser through ExternalLink (ui.jsx), with the address exactly as the API sends it. Pages with a fixed bottom bar, such as Lyra chat, sit in KeyboardFill (layout.jsx).
The back button never leaves an assessment in progress: it opens a sheet with the hold-to-leave control.
Every page guard lives in mobile/src/lib/guards.js and mobile/src/app/_layout.jsx, and names routes of the same layout.

Typography

Each theme has its own fonts (see Themes). Body and labels are 400 or 500. Headings are 500 in Z and 600 in X and Y, and nothing else uses 600.
Body line-height is 1.5 in Z, 1.55 in Y and 1.6 in X; headings 1.2.
Numeric data uses font-variant-numeric: tabular-nums.
Sentence case. No all-caps tracking.

Exception: BrandLoop (react-bits TextLoop, components/app/BrandLoop.jsx) runs "vantage" on a black/white ribbon in the sidebar footer, in all three themes. The sidebar is always open with labels from 768px up and a sheet below that. It runs on its own loop at about 30 frames a second and pauses off screen; gsap was removed.
Exception: HoldButton (react-bits, components/app/HoldButton.jsx, used through components/app/HoldConfirm.jsx) replaces every confirmation pop-up: press and hold to delete, remove, clear or leave; a quick tap only shows a hint toast. They are black and white in every theme, not risk red and not the accent: solid black in light mode and solid white in dark mode, filling with grey while held (this overrides the red destructive-button rule for hold buttons); leaving an assessment uses the neutral secondary style. Its inner highlight and glow are switched off. Account deletion keeps the password and typed DELETE fields, inline on the card, and the hold button stays disabled until both are filled. The retake "Start now / Do it later" modal is a choice, not a confirmation, and stays.
Exception: TargetCursor (react-bits, components/app/TargetCursor.jsx) is mounted app-wide in main.jsx, in all three themes. It uses a normal blend in the theme text colour with no parallax lean and no idle spin (a difference blend over the glass was choppy), and it switches itself off on touch screens, under reduced motion and in light mode for older devices. It sleeps once settled on a target.
Avoid the generic AI look: no decorative emoji, purple-to-blue accents, stock illustrations, or oversized rounded hero blocks.

Plain wording rules

The wording is the same in all three themes. Screen names come from shared/labels.js (and server/src/config/labels.js for text the API writes); internal names stay in code and the database.
Academic health is "Grades and attendance", career readiness is "Job skills", assessments are "Skill quizzes", progress is "My next steps", tripwire alerts are "Things to check", priority actions are "Do these next", project recommendations are "Projects to build", extra skills are "Skills you added", skill gaps are "Skills to build", the readiness score is "Job readiness", a target career is a "job goal".
Statuses are "On track", "Needs attention soon" (watch) and "Needs attention now" (risk). The divergence alert is "Your study and skills are moving at different speeds".
Never show "readiness score", "divergence", "tripwire", "proficiency" or "pipeline". client/src/lib/plain-words.test.js scans the web, Android, shared and server code for these and the other internal names.
Put the number first, then what it measures, with one short explanation under each main number. Keep sentences to about 15 words. Use one name per thing: the menu label is the page title.
server/src/lyra/plain.js replaces internal names in Lyra's cards, chat and summaries, because the model can still pick them up.

Performance rules
The app must stay smooth on older devices. Every page is its own download (client/src/routes/pages.js); add new pages there, never as a direct import in routes/index.jsx. Import charts from components/app/charts, which loads Recharts only when a chart is near the screen.
client/src/lib/device.js turns on light mode (class "lite" on html) at 4 GB of memory or less, 4 cores or fewer, or with data saver on: solid surfaces instead of blur, a still ribbon, the system cursor, no background page loading. Nothing is stored and nothing is hidden from the student.
No animation may run a frame loop while nothing is moving, and none may animate blur.
npm run build writes .br and .gz copies of the client files; server/src/lib/compress.js serves them and gzips larger student JSON. Never compress auth responses, which carry tokens.

Lyra rules
Lyra never edits records. Only the student edits their data.
Abuse filtering runs in the Express backend before any model call. The model never decides enforcement.
Mild profanity is allowed and gets a normal reply. Extreme language follows the three-step warning flow. Chat is disabled after the third warning and restores automatically 30 days later.
Suggestion cards and weekly summaries keep working during a chat lock.
Warnings never reference academic data or wellbeing.
Word lists live in server/src/config/, not in code.
Tone is gentle and affirmative, fixed across cards, chat, and summaries. Name strengths first, frame gaps as next steps, cite numbers from the student's data, and never invent figures.
No diagnosis, no commentary on stress, anxiety, or wellbeing, and no alarm words such as "critical", "failing", or "danger".
If Ollama is unavailable or times out, return the rule-based fallback with a "generated offline" flag. Cards must never be empty. The chat fallback answers by the topic of the question, and is never sent back to the model as chat history. Opening the chat has the model read the student's data ahead of the question (prepare in chat.js), and cards and summaries wait until the chat has been quiet for a minute (ollama.js), because the model remembers one prompt at a time. Keep figures out of the examples in style-guide.md: the model copies them.
Assessment rules
30 questions per skill: 10 per difficulty level (1, 2, 3).
Sessions are 5 to 10 questions, adaptive, with early stop once the estimate stabilises.
Multiple choice is auto-graded. Short answers are scored by keyword and rubric rules in the backend.
Lyra explains wrong answers after scoring. It never grades and never changes a score.
Retakes have no cooldown. A modal asks "Start now" or "Do it later" on retakes only.
Retakes never overwrite history. Abandoned sessions are saved and do not affect scores.
Question banks are generated offline by script and reviewed before seeding.
Skill and career rules
Five roles: Full Stack Developer, Data Scientist, Cybersecurity Engineer, AI/ML Engineer, DevOps Engineer.
Role requirements are seeded data in role_requirements, not generated.
Shared skills use one skill_catalogue entry and one question bank.
Extra skills come from the catalogue only. No free-text skills.
Extra skills feed a separate, smaller readiness component.
Career selection is a separate onboarding screen, not part of sign-up.
Recommendation rules
Course and certification options come only from certification_catalogue, seeded from db/seeds/certification_catalogue.csv by npm run db:seed:certifications. The seeder refuses the file until a person signs certification_catalogue.review.json, and it retires missing rows instead of deleting them.
Every link is opened before seeding and dated in last_verified_at. No affiliate, referral or tracking links.
No model selects, ranks, writes or checks options. Order is level fit, then free before paid (unless the student prefers paid first), then shorter hours. Never rank by popularity or sponsorship, and never use student_recommendation_events for ranking or as Lyra input.
Recommended courses live on their own Courses page (/courses) in the sidebar, not on Job skills, which only links to it.
Show a free and a paid option together where both exist. Only skills in the student's target set are served; anything else is 403.
Nothing is added to certifications until the student confirms. The client never sends or builds a URL, title or provider.
Lyra may say free or paid options exist and point to the Courses page. It never names courses, providers or prices; server/src/lyra/course-guard.js swaps such text for the rule-based fallback, using the catalogue and server/src/config/course-providers.json.

Project recommendation rules
Hands-on projects live on their own page, Projects to build (/project-recommendations), after Lyra in the sidebar. It loads without a target career and shows "Pick a job goal to begin".
Recommended projects come only from project_catalogue, seeded from db/seeds/project_catalogue.csv by npm run db:seed:projects. The seeder refuses the file until a person signs project_catalogue.review.json. That reviewer also checks the licence terms. Missing rows are retired, not deleted.
No model suggests, writes, selects or checks a project. Skills run largest gap first; within a skill the order is reachable level (current or one above), then weight, then closest level, then shorter hours. Never popularity or sponsorship.
Only skills in the student's target set are served or accepted; anything else is 403. The client never sends a catalogue title, summary or URL.
Completed projects add project evidence to readiness after the prediction: up to 5 points, capped at 100 in total. It is never a model feature, and never changes an assessment score or a skill gap. The values live in server/src/config/project-evidence.json. A student's own project weight is capped at 0.5.
Project status badges are neutral, never status colours. No deadlines, streaks or promised outcomes in project copy.
Lyra may point to the Projects to build page and say how many completed projects count toward a skill. It never names a project, source or link; server/src/lyra/course-guard.js swaps such text for the fallback.

ML rules
Trained scikit-learn models are the default. Rule-based logic is a fallback only.
Every prediction returns score, label, and top contributing features.
Models are saved as versioned artifacts in ml/models/ with their feature list and metrics.
Train and test splits are by student, never by row.
Synthetic labels are rule-derived. High scores only show the models learned those rules.
Folder layout
vantage/
  CLAUDE.md
  docker-compose.yml
  README.md
  .env.example
  client/
  mobile/
  shared/
  server/
    Dockerfile
    docker-entrypoint.sh
    scripts/
    src/
      db/
      lib/
      ml/
      auth/
      students/
      academic/
      career/
      assessments/
      lyra/
      recommendations/
      projects/
      imports/
      settings/
      config/
  db/
    migrations/
    seeds/
  ml/
    Dockerfile
    service/
    training/
    models/
  synthetic/
    question_bank/
  tests/
Secrets and config
Secrets live in .env only. Never commit .env.
Commit .env.example with every variable and no real values: DATABASE_URL, JWT_SECRET, JWT_REFRESH_SECRET, OLLAMA_HOST, OLLAMA_MODEL, LYRA_TIMEOUT_MS, LYRA_CHAT_TIMEOUT_MS, ML_SERVICE_URL, plus the MySQL container variables MYSQL_ROOT_PASSWORD, MYSQL_DATABASE, MYSQL_USER, MYSQL_PASSWORD, MYSQL_PORT, the API variables PORT, APP_URL, MAIL_WEBHOOK_URL, COOKIE_SECURE, and the compose variables API_BIND, COMPOSE_APP_URL, SEED_QUESTIONS, SEED_QUESTIONS_ALLOW_UNREVIEWED, DB_ALLOW_PUBLIC_KEY_RETRIEVAL.
docker-compose.yml runs mysql (1 GB), ml (512 MB), api (512 MB, also serves the built client) and ollama (4 GB), plus a one-shot ollama-pull. Ports bind to 127.0.0.1 only, except that API_BIND=0.0.0.0 publishes the API (and nothing else) to the local network for the Android app.
Default OLLAMA_MODEL is llama3.2 (3B). qwen2.5:7b-instruct and llama3.1:8b are larger alternatives; raise the ollama mem_limit to 8g for them.
Working conventions
Initialise git before the first feature. Commit in small, named steps.
Ask before running destructive commands such as dropping tables, deleting folders, or resetting git history.
Ask before running installs or Docker commands the first time they are needed in a session.
Run the test suite before reporting a step as done.
When a decision changes, update this file in the same commit.
If a requirement in the master prompt is unclear or conflicts with this file, ask rather than guess.
Definition of done for each step
Migrations apply cleanly on an empty MySQL database.
Tests for the step pass.
No demo notices, Postgres syntax, gradients, or faculty routes were introduced.
The README reflects any new setup step.

Commit conventions
Branch: main. One logical step per commit.
Message format: "<area>: <imperative summary>", for example "db: add academic tables migration" or "lyra: add abuse filter tiers". Areas: repo, db, server, client, mobile, shared, ml, synthetic, tests, docs.
Update this file in the same commit when a decision changes.

Running tests
Server (Jest): cd server && npm test
Client (Vitest, also covers shared/): cd client && npm test
Android (Jest): cd mobile && npx jest, and npx expo-doctor after changing packages
ML service (pytest): cd ml && python -m pytest (install requirements-dev.txt)
Server tests need a MySQL the app user can create vantage_test_* databases on. Point TEST_DATABASE_URL at it (with Docker: the compose MySQL on its published port).
All of the above must pass before a step is reported done. Exact commands are confirmed here as each package lands.
