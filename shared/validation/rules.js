// Mirrors server/src/auth/rules.js so forms can show errors before submitting.
export const USERNAME_RE = /^[A-Za-z0-9_.]{3,30}$/;
export const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/;

const bytes = (s) => new TextEncoder().encode(s).length;

export function checkName(v) {
  const t = String(v || '').trim();
  if (!t) return 'Enter your full name.';
  if (t.length > 120) return 'Keep your name under 120 characters.';
  return null;
}
export function checkUsername(v) {
  return USERNAME_RE.test(String(v || '').trim()) ? null : 'Use 3 to 30 letters, numbers, underscores or dots.';
}
export function checkEmail(v) {
  const t = String(v || '').trim();
  if (t.length > 254) return 'Email is too long.';
  return EMAIL_RE.test(t) ? null : 'Enter a valid email address.';
}
export function checkPassword(v) {
  const s = String(v || '');
  if (s.length < 8) return 'Use at least 8 characters.';
  if (bytes(s) > 72) return 'Use at most 72 characters.';
  return null;
}
export function checkConfirm(pw, confirm) {
  return pw === confirm ? null : 'Passwords do not match.';
}

export function signUpErrors(f) {
  const e = {
    name: checkName(f.name),
    username: checkUsername(f.username),
    email: checkEmail(f.email),
    password: checkPassword(f.password),
    confirm_password: checkConfirm(f.password, f.confirm_password),
  };
  return Object.fromEntries(Object.entries(e).filter(([, v]) => v));
}

// Academic record limits, mirroring server/src/academic/schema.js.
export function recordErrors(type, f) {
  const e = {};
  const n = (v) => (v === '' || v == null ? null : Number(String(v).replace('%', '')));
  const sem = n(f.semester);
  if (!Number.isInteger(sem) || sem < 1 || sem > 12) e.semester = 'Semester must be from 1 to 12.';
  if (f.recorded_on && new Date(f.recorded_on) > new Date(Date.now() + 86400000)) e.recorded_on = 'Date cannot be in the future.';
  if (type === 'attendance' || type === 'engagement') {
    const v = n(f.value);
    if (v == null || Number.isNaN(v) || v < 0 || v > 100) e.value = 'Enter a value between 0 and 100.';
  } else if (type === 'semester_result') {
    for (const k of ['sgpa', 'cgpa']) {
      const v = n(f[k]);
      if (v == null || Number.isNaN(v) || v < 0 || v > 10) e[k] = `${k.toUpperCase()} must be between 0 and 10.`;
    }
  } else {
    if (!String(f.subject || '').trim()) e.subject = 'Enter a subject.';
    const v = n(f.value);
    const m = n(f.max_value) ?? 100;
    if (v == null || Number.isNaN(v) || v < 0) e.value = 'Enter a score of 0 or more.';
    else if (Number.isNaN(m) || m <= 0) e.max_value = 'Maximum must be above 0.';
    else if (v > m) e.value = 'Score cannot be above the maximum.';
  }
  return e;
}
