// Username and password for /admin/. Kept free of Worker APIs so
// tests/admin-login.test.mjs can run it in Node.
//
// Passwords are made by scripts/admin-users.mjs, never chosen by a person: 120 random
// bits can't be guessed, so a plain SHA-256 is enough (a slow hash would not fit in the
// CPU time of the Workers Free plan). The secret ADMIN_USERS holds "name:hash,name:hash".
export interface LoginEnv { ADMIN_USERS?: string }

export const COOKIE = '__Host-rt-admin';
const DAYS = 7;
const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
export const passwordHash = async (user: string, password: string) => hex(await crypto.subtle.digest('SHA-256', enc.encode(`rocatrips-admin|${user}|${password}`)));

function users(env: LoginEnv): Map<string, string> {
  const pairs = (env.ADMIN_USERS ?? '').split(',').map((p) => p.trim().split(':'));
  return new Map(pairs.filter(([u, h]) => /^[a-z0-9-]{2,30}$/.test(u) && /^[0-9a-f]{64}$/.test(h ?? '')).map(([u, h]) => [u, h]));
}
function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
// Signed with the user's own hash: a new password, or removing the user, ends their sessions.
async function sign(hash: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(`session|${hash}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(data)));
}

/** The session cookie for a correct username and password, or null. */
export async function login(env: LoginEnv, user: unknown, password: unknown, now = Date.now()): Promise<string | null> {
  const name = String(user ?? '').trim().toLowerCase().slice(0, 30);
  const given = await passwordHash(name, String(password ?? '').trim().slice(0, 200));
  const hash = users(env).get(name);
  if (!hash || !same(given, hash)) return null;
  const data = `${name}.${now + DAYS * 86_400_000}`;
  return `${COOKIE}=${data}.${await sign(hash, data)}; Path=/; Max-Age=${DAYS * 86_400}; Secure; HttpOnly; SameSite=Strict`;
}
export const LOGOUT = `${COOKIE}=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Strict`;

/** Who is signed in, or null. Anything missing or wrong means null. */
export async function signedIn(env: LoginEnv, cookies: string | null, now = Date.now()): Promise<string | null> {
  const value = (cookies ?? '').split(';').map((c) => c.trim()).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  const [name, until, sig] = (value ?? '').split('.');
  const hash = users(env).get(name);
  if (!hash || !sig || !(Number(until) > now)) return null;
  return same(sig, await sign(hash, `${name}.${until}`)) ? name : null;
}
