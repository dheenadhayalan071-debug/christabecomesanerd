import type { AuthUser } from './http.js';
/** Asks Supabase who a token belongs to, so signed-out tokens stop working. */
export function supabaseVerify(url: string, anon: string) {
  const seen = new Map<string, { user: AuthUser; until: number }>();
  return async (token: string): Promise<AuthUser | null> => {
    const hit = seen.get(token); if (hit && hit.until > Date.now()) return hit.user;
    const r = await fetch(`${url.replace(/\/$/, '')}/auth/v1/user`, { headers: { apikey: anon, authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(8000) });
    if (r.status === 401 || r.status === 403) return null;
    if (!r.ok) throw new Error(`Supabase Auth returned ${r.status}`);
    const u = (await r.json()) as { id?: string }; if (!u.id) return null;
    if (seen.size > 500) seen.clear();
    seen.set(token, { user: { id: u.id }, until: Date.now() + 30_000 });
    return { id: u.id };
  };
}
