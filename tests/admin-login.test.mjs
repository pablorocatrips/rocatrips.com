// The panel's login (worker/admin-login.ts and the routes in worker/leads-routes.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COOKIE, login, passwordHash, signedIn } from '../worker/admin-login.ts';
import { adminRoute } from '../worker/leads-routes.ts';

const env = { ADMIN_USERS: `ana:${await passwordHash('ana', 'pw-one')},leo:${await passwordHash('leo', 'pw-two')}` };
const cookie = (set) => set.split(';')[0];

test('the right username and password open a session; anything else does not', async () => {
  const set = await login(env, ' Ana ', 'pw-one');
  assert.match(set, /; Secure; HttpOnly; SameSite=Strict$/);
  assert.equal(await signedIn(env, `x=1; ${cookie(set)}`), 'ana');
  for (const [u, p] of [['ana', 'pw-two'], ['ana', ''], ['nobody', 'pw-one'], ['', ''], [undefined, undefined]]) assert.equal(await login(env, u, p), null, `${u}/${p}`);
  assert.equal(await login({}, 'ana', 'pw-one'), null, 'no users set: closed');
});

test('a session ends when it expires, is changed, or the password changes', async () => {
  const c = cookie(await login(env, 'ana', 'pw-one'));
  assert.equal(await signedIn(env, c, Date.now() + 8 * 86_400_000), null, 'expired');
  assert.equal(await signedIn(env, c.replace('=ana.', '=leo.')), null, 'another user');
  assert.equal(await signedIn(env, c.replace(/\.(\d+)\./, (_, t) => `.${Number(t) + 1}.`)), null, 'longer expiry');
  assert.equal(await signedIn({ ADMIN_USERS: `ana:${await passwordHash('ana', 'new')}` }, c), null, 'new password');
  for (const bad of [null, '', `${COOKIE}=`, `${COOKIE}=ana`, `${COOKIE}=ana.99999999999999.`]) assert.equal(await signedIn(env, bad), null, String(bad));
});

test('without a session: a login page with no data, and a closed API', async () => {
  const get = (path, init) => adminRoute(new Request(`https://x.test${path}`, init), env, async () => [], async () => false);
  const page = await (await get('/admin/')).text();
  assert.match(page, /type="password"/);
  assert.doesNotMatch(page, /api\/admin\/leads/);
  assert.equal((await get('/api/admin/leads')).status, 401);
  assert.equal((await get('/api/admin/leads/1', { method: 'PATCH', body: '{}' })).status, 401);
});

test('login requests: same site only, limited, and they set the cookie', async () => {
  const post = (body, origin = 'https://x.test', limited = false) => adminRoute(new Request('https://x.test/api/admin/login', { method: 'POST', headers: { Origin: origin }, body: JSON.stringify(body) }), env, async () => [], async () => limited);
  const ok = await post({ user: 'ana', password: 'pw-one' });
  assert.equal(ok.status, 200);
  assert.ok(ok.headers.get('Set-Cookie').startsWith(COOKIE));
  const wrong = await post({ user: 'ana', password: 'no' });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.headers.get('Set-Cookie'), null);
  assert.equal((await post({ user: 'ana', password: 'pw-one' }, 'https://evil.test')).status, 403);
  assert.equal((await post({ user: 'ana', password: 'pw-one' }, 'https://x.test', true)).status, 429);
});
