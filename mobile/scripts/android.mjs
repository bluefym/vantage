// Builds and signs the Android app on this PC. Run from mobile/:
//   npm run apk:key     once: creates the signing key. It asks you to choose a password.
//   npm run apk:build   builds an unsigned APK. APP_VARIANT and VANTAGE_API_URL choose the variant.
//   npm run apk:sign    signs that APK. It asks for the key's password, which is never stored.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const mobile = path.resolve(import.meta.dirname, '..');
const tools = path.join(os.homedir(), 'Android');
const windows = process.platform === 'win32';
const exe = windows ? '.exe' : '';
const variant = process.env.APP_VARIANT || 'lan';
// Kept away from the project and the SDK, so neither git nor a clean-up can take it.
const key = process.env.VANTAGE_KEYSTORE || path.join(os.homedir(), 'vantage-keys', 'vantage-release.p12');
const ALIAS = 'vantage';

function stop(message) {
  console.error(`\n${message}`);
  process.exit(1);
}
const firstDir = (list) => list.filter(Boolean).find((d) => fs.existsSync(d));

function run(command, args, options = {}) {
  const r = spawnSync(command, args, { cwd: mobile, stdio: 'inherit', ...options });
  if (r.error) stop(`Could not run ${command}: ${r.error.message}`);
  if (r.status !== 0) stop(`${path.basename(command)} stopped with an error (see above).`);
}

function findSdk() {
  const sdk = firstDir([process.env.ANDROID_HOME, path.join(tools, 'sdk'), process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk')]);
  return sdk || stop('The Android SDK was not found. Set ANDROID_HOME to its folder (see RUNNING_LOCALLY.md).');
}

// React Native's build files ask for Java 17 exactly.
function findJdk() {
  const jdk = [process.env.VANTAGE_JDK, path.join(tools, 'jdk-17'), process.env.JAVA_HOME].filter(Boolean).find((d) => {
    const info = path.join(d, 'release');
    return fs.existsSync(info) && /JAVA_VERSION="17[."]/.test(fs.readFileSync(info, 'utf8'));
  });
  return jdk || stop('JDK 17 was not found. Set VANTAGE_JDK to its folder (see RUNNING_LOCALLY.md).');
}

function createKey() {
  if (fs.existsSync(key)) stop(`There is already a key at ${key}. Replacing it would stop installed copies of the app from updating.`);
  fs.mkdirSync(path.dirname(key), { recursive: true });
  console.log('Choose a password for the signing key. Nothing appears while you type.\n');
  run(path.join(findJdk(), 'bin', `keytool${exe}`), ['-genkeypair', '-storetype', 'PKCS12', '-keystore', key, '-alias', ALIAS, '-keyalg', 'RSA', '-keysize', '4096', '-validity', '10000', '-dname', 'CN=Vantage']);
  console.log(`\nKey created: ${key}\nBack it up with its password, somewhere other than this PC. Without both, installed copies of the app can never be updated.`);
}

const named = (kind) => {
  const { version } = JSON.parse(fs.readFileSync(path.join(mobile, 'package.json'), 'utf8'));
  return path.join(mobile, 'dist', `vantage-${version}-${variant}${kind}.apk`);
};

function build() {
  const env = { ...process.env, APP_VARIANT: variant, NODE_ENV: 'production', JAVA_HOME: findJdk(), ANDROID_HOME: findSdk() };
  if (!env.GRADLE_USER_HOME && fs.existsSync(tools)) env.GRADLE_USER_HOME = path.join(tools, 'gradle');
  // The native project is generated from app.config.js every time and is never edited by hand.
  run(process.execPath, [path.join('node_modules', 'expo', 'bin', 'cli'), 'prebuild', '--platform', 'android', '--clean', '--no-install'], { env });
  const android = path.join(mobile, 'android');
  // No daemon, so the build gives its memory back when it ends.
  const args = ['assembleRelease', '--init-script', path.join(mobile, 'scripts', 'long-paths.gradle'), '--no-daemon', '--max-workers=4', '--console=plain'];
  run(windows ? 'cmd' : './gradlew', windows ? ['/c', '.\\gradlew.bat', ...args] : args, { cwd: android, env });
  const out = named('-unsigned');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.copyFileSync(path.join(android, 'app', 'build', 'outputs', 'apk', 'release', 'app-release-unsigned.apk'), out);
  console.log(`\nBuilt ${out}\nNext: npm run apk:sign`);
}

function sign() {
  const from = named('-unsigned');
  const out = named('');
  if (!fs.existsSync(from)) stop('Build the APK first: npm run apk:build');
  if (!fs.existsSync(key)) stop('Create the signing key first: npm run apk:key');
  const versions = path.join(findSdk(), 'build-tools');
  const newest = fs.readdirSync(versions).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).at(-1);
  const java = path.join(findJdk(), 'bin', `java${exe}`);
  const signer = ['-jar', path.join(versions, newest, 'lib', 'apksigner.jar')];
  run(java, [...signer, 'sign', '--ks', key, '--ks-key-alias', ALIAS, '--v4-signing-enabled', 'false', '--out', out, from]);
  run(java, [...signer, 'verify', '--print-certs', out]);
  console.log(`\nSigned ${out}`);
}

const command = { key: createKey, build, sign }[process.argv[2]];
if (!command) stop('Use one of: npm run apk:key, npm run apk:build, npm run apk:sign');
command();
