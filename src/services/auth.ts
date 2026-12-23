// Accounts live in the app's own API. The browser keeps one session token.
const KEY = 'christa.session';
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export const getToken = () => localStorage.getItem(KEY);
async function enter(path: string, body: object) {
  let r: Response;
  try { r = await fetch(`/api/auth/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); }
  catch { throw new Error('You seem to be offline. Try again when you have a connection.'); }
  const j = await r.json().catch(() => null);
  if (!r.ok || !j?.token) throw new Error(j?.error?.message ?? 'The server had a problem. Please try again.');
  localStorage.setItem(KEY, j.token);
  notify();
}
export const signIn = (email: string, password: string) => enter('login', { email, password });
export const signUp = (email: string, password: string, displayName: string, code: string) => enter('signup', { email, password, displayName, code });
export const resetPassword = (email: string, password: string, code: string) => enter('reset', { email, password, code });
export const signInDemo = (who: 'student' | 'reviewer') => enter('demo', { who });
export async function signOut() {
  const t = getToken(); localStorage.removeItem(KEY); notify();
  if (t) await fetch('/api/auth/logout', { method: 'POST', headers: { authorization: `Bearer ${t}` } }).catch(() => {});
}
export function onAuthChange(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
