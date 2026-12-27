// Username and password for the leads panel (admin.ts).
//
// Passwords are made by scripts/admin-user.mjs, never chosen by a person: 120 random
// bits can't be guessed, so a plain SHA-256 is enough (a slow hash would not fit in the
// CPU time of the Workers Free plan). Each person has a secret, ADMIN_USER_<NAME>, with
// that hash. Sessions are random tokens kept in the database, so signing out really ends
// them, and nobody can make one from the stored hashes.
import type { LeadsEnv } from './leads-routes.ts';
export interface LoginEnv extends LeadsEnv { [secret: `ADMIN_USER_${string}`]: string | undefined }

export const COOKIE = '__Host-rt-admin';
const DAYS = 7;
const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const sha = async (s: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
export const passwordHash = (user: string, password: string) => sha(`rocatrips-admin|${user}|${password}`);

export const NAME = /^[a-z][a-z0-9]{1,29}$/;
export const secretName = (user: string) => `ADMIN_USER_${user.toUpperCase()}` as const;
function storedHash(env: LoginEnv, user: string): string | null {
  const hash = NAME.test(user) ? env[secretName(user)]?.trim() : undefined;
  return hash && /^[0-9a-f]{64}$/.test(hash) ? hash : null;
}
function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
const token = (cookies: string | null) => {
  const value = (cookies ?? '').split(';').map((c) => c.trim()).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) ?? '';
  return /^[0-9a-f]{64}$/.test(value) ? value : null;
};

/** Opens a session for a correct username and password; null otherwise. */
export async function login(env: LoginEnv, user: unknown, password: unknown, now = Date.now()): Promise<{ user: string; cookie: string } | null> {
  const name = String(user ?? '').trim().toLowerCase().slice(0, 30);
  const given = await passwordHash(name, String(password ?? '').trim().slice(0, 200));
  const hash = storedHash(env, name);
  if (!hash || !same(given, hash)) return null;
  const id = hex(crypto.getRandomValues(new Uint8Array(32)));
  // Tidy up here: sign-ins are rare, so no scheduled job is needed.
  await env.DB!.prepare('DELETE FROM admin_sessions WHERE expires_at <= ?1').bind(now).run();
  await env.DB!.prepare('DELETE FROM admin_log WHERE at < ?1').bind(new Date(now - 90 * 86_400_000).toISOString()).run();
  await env.DB!.prepare('INSERT INTO admin_sessions (id, user, login, expires_at) VALUES (?1, ?2, ?3, ?4)').bind(await sha(id), name, await sha(`login|${hash}`), now + DAYS * 86_400_000).run();
  return { user: name, cookie: `${COOKIE}=${id}; Path=/; Max-Age=${DAYS * 86_400}; Secure; HttpOnly; SameSite=Strict` };
}
export const LOGOUT = `${COOKIE}=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Strict`;

/** Who is signed in, or null. Anything missing or wrong means null. */
export async function signedIn(env: LoginEnv, cookies: string | null, now = Date.now()): Promise<string | null> {
  const id = token(cookies);
  if (!id) return null;
  const { results } = await env.DB!.prepare('SELECT user, login FROM admin_sessions WHERE id = ?1 AND expires_at > ?2').bind(await sha(id), now).all<{ user: string; login: string }>();
  const hash = results[0] && storedHash(env, results[0].user);
  return hash && same(results[0].login, await sha(`login|${hash}`)) ? results[0].user : null;
}

export async function endSession(env: LoginEnv, cookies: string | null): Promise<void> {
  const id = token(cookies);
  if (id) await env.DB!.prepare('DELETE FROM admin_sessions WHERE id = ?1').bind(await sha(id)).run();
}
