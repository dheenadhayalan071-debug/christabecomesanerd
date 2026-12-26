import type { Q } from './db.js';

// One built-in student profile makes the app a single-student study space.
// The dummy hash is well-formed, but there is no password for Christa to enter.
export const CHRISTA_EMAIL = 'christa@studio.test';
const UNUSED_PASSWORD_HASH = `${'0'.repeat(32)}:${'0'.repeat(64)}`;

export async function ensureChrista(q: Q): Promise<void> {
  await q.query('insert into users(email, password_hash) values ($1,$2) on conflict (email) do nothing', [CHRISTA_EMAIL, UNUSED_PASSWORD_HASH]);
  await q.query(`insert into profiles(id, display_name, role, onboarded_at)
    select id, 'Christa', 'student', now() from users where email=$1
    on conflict (id) do nothing`, [CHRISTA_EMAIL]);
}
