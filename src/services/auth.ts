import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// Two backends with one interface: Supabase Auth when it is configured, or the
// local development server. The local routes are never mounted in production.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const supabase: SupabaseClient | null = url && anon ? createClient(url, anon) : null;
export const isLocal = !supabase;
const KEY = 'christa.local-token';
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export async function getToken(): Promise<string | null> {
  if (!supabase) return localStorage.getItem(KEY);
  return (await supabase.auth.getSession()).data.session?.access_token ?? null;
}
async function local(path: string, body: object) {
  const r = await fetch(`/api/auth/local/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(j?.error?.message ?? 'Sign-in is not set up yet. Add the Supabase settings, then rebuild.');
  localStorage.setItem(KEY, j.token);
  notify();
}
export async function signIn(email: string, password: string) {
  if (!supabase) return local('login', { email, password });
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
}
/** Returns true if the address must be confirmed by email first. */
export async function signUp(email: string, password: string, displayName: string): Promise<boolean> {
  if (!supabase) { await local('signup', { email, password, displayName }); return false; }
  const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { display_name: displayName }, emailRedirectTo: location.origin } });
  if (error) throw new Error(error.message);
  return !data.session;
}
export const signInDemo = (who: 'student' | 'reviewer') => local('demo', { who });
export async function resetPassword(email: string) {
  if (!supabase) throw new Error('Password reset needs Supabase. It is not available in the local preview.');
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/reset` });
  if (error) throw new Error(error.message);
}
export async function setPassword(password: string) {
  if (!supabase) throw new Error('Password reset needs Supabase.');
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw new Error(error.message);
}
export async function signOut() {
  if (supabase) await supabase.auth.signOut(); else localStorage.removeItem(KEY);
  notify();
}
export function onAuthChange(fn: () => void) {
  listeners.add(fn);
  const sub = supabase?.auth.onAuthStateChange(() => fn());
  return () => { listeners.delete(fn); sub?.data.subscription.unsubscribe(); };
}
