# Running Vantage locally

This guide covers two ways to run Vantage on one machine:

- **A. Docker (recommended).** MySQL, the ML service and the API run in containers. The API also serves the web app at http://localhost:4000.
- **B. Without Docker.** Each part runs from source. Use this while changing code, because the web app reloads as you edit.

Commands are for PowerShell on Windows. On macOS or Linux, use `bin/` instead of `Scripts/` in virtual-environment paths.

## What you need

| Tool | Version | Needed for |
| --- | --- | --- |
| Docker Desktop | recent, with at least 6 GB of memory for containers | Option A |
| Node.js | 20 or later | Option B, and running server or client tests |
| Python | 3.11 or later | Option B, ML tests, synthetic data and training |
| Ollama | any recent version, with `llama3.2` pulled | Lyra replies written by the model (optional) |
| MySQL | 8.x | Option B, if you are not using the MySQL container |

Lyra works without Ollama. Its cards and chat then use built-in guidance, marked "generated offline".

## 1. Create `.env`

```powershell
Copy-Item .env.example .env
```

Fill in at least these values:

- `JWT_SECRET` and `JWT_REFRESH_SECRET`: two different random strings of 32 or more characters. To make one:
  ```powershell
  python -c "import secrets; print(secrets.token_hex(32))"
  ```
- `MYSQL_ROOT_PASSWORD` and `MYSQL_PASSWORD`: any passwords you choose.
- `DATABASE_URL`: it must use the same user, password, database and port as the `MYSQL_*` values.

Never commit `.env`.

### If MySQL is already installed on this machine

A local MySQL server, such as the Windows `MySQL80` service, already uses port 3306. Publish the MySQL container on 3307 instead, and point `DATABASE_URL` there:

```
MYSQL_PORT=3307
DATABASE_URL=mysql://vantage:YOUR_PASSWORD@127.0.0.1:3307/vantage
```

### If you run Ollama yourself, not in Docker

The API container can use the Ollama on your machine, which avoids downloading the model again:

```
COMPOSE_OLLAMA_HOST=http://host.docker.internal:11434
OLLAMA_MODEL=llama3.2
```

Make sure the model is pulled: `ollama pull llama3.2`.

### Question bank

The bank in `synthetic/question_bank/review/bank.json` is generated and starts unreviewed. The API refuses to seed an unreviewed bank, so until someone has reviewed it, assessments have no questions. You can:

- review the bank, then set `"reviewed": true` in the file, or
- allow it anyway while developing, by setting `SEED_QUESTIONS_ALLOW_UNREVIEWED=true` in `.env`.

### Course and certification options

The catalogue in `db/seeds/certification_catalogue.csv` also starts unreviewed. Until someone reviews it and fills in `db/seeds/certification_catalogue.review.json`, the Courses page says there are no reviewed options yet. While developing outside Docker you can load it anyway with `npm run db:seed:certifications -- --allow-unreviewed` in `server/`.

### Project recommendations

`db/seeds/project_catalogue.csv` starts unreviewed too. Until someone reviews it and fills in `db/seeds/project_catalogue.review.json`, the Project recommendations page says there are no reviewed projects yet. While developing, load it with:

```powershell
docker compose exec api node scripts/seed-projects.js --allow-unreviewed
```

## A. Run with Docker

Start the stack.

With your own Ollama (`COMPOSE_OLLAMA_HOST` set):

```powershell
docker compose up -d --build --no-deps mysql ml api
```

With the bundled Ollama container, which downloads about 2 GB on first start:

```powershell
docker compose up -d --build
```

Startup order:

1. MySQL starts.
2. The API applies any new migrations, then seeds the roles, the skill catalogue, the course options (once reviewed) and the question bank.
3. The API starts listening.

Check that everything is healthy:

```powershell
docker compose ps
```

```powershell
curl.exe http://localhost:4000/api/health
```

Then open **http://localhost:4000** and create an account.

### Everyday commands

| Task | Command |
| --- | --- |
| Stop, keeping your data | `docker compose stop` |
| Start again | `docker compose start` |
| Rebuild after code changes | `docker compose up -d --build --no-deps api ml` |
| Follow the API's logs | `docker compose logs -f api` |
| Remove containers, keeping your data | `docker compose down` |

To also delete every account and record, run `docker compose down -v`. This removes the MySQL volume and cannot be undone.

### Use the API from an Android phone

The phone and this PC must be on the same Wi-Fi, and that network must be set to Private in Windows. The connection is plain HTTP, so use a home network you trust, not campus or public Wi-Fi.

1. Find the PC's Wi-Fi address:

   ```powershell
   (Get-NetIPAddress -AddressFamily IPv4 -InterfaceAlias "Wi-Fi").IPAddress
   ```

2. In `.env`, set `API_BIND=0.0.0.0` and `COMPOSE_APP_URL=http://<that address>:4000`, so password-reset links open on the phone.
3. Allow the port through Windows Firewall. Run this once, in PowerShell as administrator:

   ```powershell
   New-NetFirewallRule -DisplayName "Vantage API (Wi-Fi)" -Direction Inbound -Protocol TCP -LocalPort 4000 -Profile Private -Action Allow
   ```

4. Apply the settings with `docker compose up -d --no-deps api`.
5. On the phone, open `http://<that address>:4000/api/health` in Chrome. It should show `{"ok":true}`.

Only the API is published. MySQL, the ML service and Ollama stay on this PC. To undo it, set `API_BIND=127.0.0.1`, repeat step 4 and remove the firewall rule.

### Run the Android app on your phone

Do the steps above first, and install **Expo Go** from Google Play on the phone.

1. Install the packages once:

   ```powershell
   npm install --prefix mobile
   ```

2. Allow Expo's port through Windows Firewall. Run this once, in PowerShell as administrator:

   ```powershell
   New-NetFirewallRule -DisplayName "Vantage Expo (Wi-Fi)" -Direction Inbound -Protocol TCP -LocalPort 8081 -Profile Private -Action Allow
   ```

3. Start the app server:

   ```powershell
   npm start --prefix mobile
   ```

4. Scan the QR code with Expo Go. On the sign-in page, check that **Server address** shows this PC's Wi-Fi address and port 4000.

To check the controls and charts on your phone, open **More**, then **Component gallery**. It only exists while developing.

If Expo Go says the project needs a different SDK version, install the matching Expo Go from https://expo.dev/go.

### Build the Android app (APK)

The APK runs without Expo Go. The phone still needs this PC running Vantage on the same Wi-Fi, set up as in "Use the API from an Android phone".

**Tools, once.** The build needs JDK 17 (not a newer one) and the Android SDK with platform 37.0, build tools 37.0.0, NDK 27.1.12297006 and CMake 3.31.6. The scripts look in `Android\jdk-17` and `Android\sdk` in your user folder. To use other folders, set `VANTAGE_JDK` and `ANDROID_HOME`.

Windows must allow long file paths, or the native code fails to build with "No such file or directory". This should print `1`:

```powershell
(Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem').LongPathsEnabled
```

If it prints `0`, run this once in PowerShell as administrator, then restart the PC:

```powershell
Set-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem' LongPathsEnabled 1
```

Run these from `mobile/`:

1. Create the signing key, once. It asks you to choose a password, and nothing appears while you type:

   ```powershell
   npm run apk:key
   ```

   The key is saved as `vantage-keys\vantage-release.p12` in your user folder, outside the project. Back it up together with its password, somewhere other than this PC. Without both, installed copies of the app can never be updated. Never commit it.

2. Build the APK. It takes 15 minutes or more, and the first build also downloads its tools and libraries:

   ```powershell
   npm run apk:build
   ```

3. Sign it. It asks for the key's password, which is not stored:

   ```powershell
   npm run apk:sign
   ```

The signed app is `mobile\dist\vantage-<version>-lan.apk`. Copy it to the phone, for example over USB, and open it there. Android asks you to allow installs from the app you opened it with. On the sign-in page, set **Server address** to `http://<that address>:4000`.

For an update, raise `version` in `mobile/package.json` and `versionCode` in `mobile/app.config.js`, then repeat steps 2 and 3 with the same key.

To change the icon, edit and run `mobile/scripts/make-icons.py`.

## B. Run without Docker

You need a MySQL 8 server that `DATABASE_URL` points to. Use either your own server, or only the container: `docker compose up -d mysql`.

Use three terminals.

**Terminal 1: API** (port 4000)

```powershell
cd server
npm install
npm run db:setup                                   # migrations, roles and the skill catalogue
npm run db:seed:questions -- --allow-unreviewed    # drop the flag once the bank is reviewed
npm run db:seed:certifications -- --allow-unreviewed   # drop the flag once the catalogue is reviewed
npm run db:seed:projects -- --allow-unreviewed         # the same, for hands-on projects
npm run dev
```

**Terminal 2: ML service** (port 8000)

```powershell
cd ml
python -m venv .venv
.venv\Scripts\pip install -r requirements.txt
cd ..
ml\.venv\Scripts\python -m uvicorn ml.service.app:app --port 8000
```

Run uvicorn from the repository root, as shown, so `ml.service` can be imported. If the ML service is not running, the API falls back to the same rules locally, so the app still works.

**Terminal 3: web app** (port 5173)

```powershell
cd client
npm install
npm run dev
```

Open **http://localhost:5173**. Vite forwards `/api` requests to the API on port 4000. Set `APP_URL=http://localhost:5173` in `.env` so password-reset links point at the web app.

Password-reset emails are printed in the API's log unless `MAIL_WEBHOOK_URL` is set.

## Optional: synthetic data and models

The trained models in `ml/models/` are committed, so you only need this to change the data or retrain.

```powershell
ml\.venv\Scripts\python synthetic\generate.py               # writes synthetic\output\*.csv
ml\.venv\Scripts\python ml\training\train.py --source csv   # saves the next ml\models\<task>_vN
```

Restart the ML service afterwards so it loads the new models. With Docker, rebuild the `ml` container.

To load the synthetic students into MySQL as sample `synth.*` accounts, run `python synthetic\load_mysql.py --replace`. The `--replace` flag removes only earlier `synth.*` accounts.

## Running the tests

Run all three suites before calling a change done.

**Server (Jest).** The tests need a MySQL server where the app user can create `vantage_test_*` databases. The MySQL container allows this. Each test file creates its own database and drops it afterwards.

```powershell
cd server
$env:TEST_DATABASE_URL = "mysql://vantage:YOUR_PASSWORD@127.0.0.1:3307/vantage"
npm test
```

Use your own MySQL port if it isn't 3307.

**Client (Vitest).**

```powershell
cd client
npm test
```

**ML service (pytest).**

```powershell
cd ml
.venv\Scripts\pip install -r requirements-dev.txt
.venv\Scripts\python -m pytest
```

## Troubleshooting

| Symptom | Likely cause and fix |
| --- | --- |
| `docker compose up` fails with "port is already allocated" on 3306 | A local MySQL server is using the port. Set `MYSQL_PORT=3307`. |
| Docker commands fail with "cannot connect to the Docker daemon" | Docker Desktop isn't running. Start it and wait until the engine is up. |
| The `ollama` image or model download stops partway with "unexpected EOF" | The download was interrupted. Run the command again, or use your own Ollama through `COMPOSE_OLLAMA_HOST`. |
| Lyra chat replies say "generated offline" | The model needs longer than the limit, which is common without a graphics card. Raise `LYRA_CHAT_TIMEOUT_MS` in `.env`. |
| Every Lyra card says "Generated offline" | Ollama isn't reachable or the model isn't pulled. Check `ollama list`, then look at `/api/lyra/status` while signed in. |
| Assessments say the question bank is not available | The bank wasn't seeded. See the "Question bank" section above. |
| The Courses page says there are no reviewed options | The course catalogue isn't reviewed or wasn't seeded. See "Course and certification options" above. |
| The Project recommendations page says there are no reviewed projects | The project catalogue isn't reviewed or wasn't seeded. See "Project recommendations" above. |
| Server tests fail with "Access denied" | `TEST_DATABASE_URL` points at a server where the app user can't sign in or create databases. Point it at the MySQL container. |
| The page goes blank after an update | Your browser is still running an older build. Reload the page with Ctrl+F5. |
| Signing in fails right after a restart | Sign-in sessions are tied to the JWT secrets. If you changed them, everyone has to sign in again. |
