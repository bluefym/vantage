// One toast at a time. Usage matches the web: toast('Saved', { tone: 'ok', action: { label, onClick } }).
let current = null;
let timer = null;
let nextId = 0;
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn());

export function dismissToast() {
  clearTimeout(timer);
  current = null;
  emit();
}

export function toast(message, { tone = 'neutral', action } = {}) {
  clearTimeout(timer);
  nextId += 1;
  current = { id: nextId, message, tone, action };
  timer = setTimeout(dismissToast, action ? 8000 : 4000);
  emit();
}

export const getToast = () => current;
export function subscribeToast(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
