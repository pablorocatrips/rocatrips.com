// The leads panel's login and routes (worker/admin.ts, worker/admin-login.ts), on a real SQLite database.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { COOKIE, login, passwordHash, signedIn } from '../worker/admin-login.ts';
import admin from '../worker/admin.ts';

const HOST = 'https://admin.rocatrips.com';
/** The part of D1 the Worker uses, over the real migrations. */
function d1() {
  const db = new DatabaseSync(':memory:');
  for (const f of readdirSync('migrations').sort()) db.exec(readFileSync(`migrations/${f}`, 'utf8'));
  const stmt = (sql, v = []) => ({
    bind: (...x) => stmt(sql, x),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...v).changes) } }),
    all: async () => ({ results: db.prepare(sql).all(...v) }),
  });
  return { prepare: (sql) => stmt(sql), raw: db };
}
const hashes = { ana: await passwordHash('ana', 'pw-one'), leo: await passwordHash('leo', 'pw-two') };
const setup = (extra = {}) => ({ DB: d1(), ADMIN_USER_ANA: hashes.ana, ADMIN_USER_LEO: hashes.leo, SITE_URL: 'data:,', LOGIN_LIMITER: { limit: async () => ({ success: true }) }, ...extra });
const cookie = (s) => s.split(';')[0];
const call = (env, path, { method = 'GET', body, origin = HOST, c, headers = {} } = {}) =>
  admin.fetch(new Request(HOST + path, { method, headers: { ...(origin ? { Origin: origin } : {}), ...(c ? { Cookie: c } : {}), ...headers }, ...(body ? { body: JSON.stringify(body) } : {}) }), env);
const signIn = async (env) => cookie((await call(env, '/api/admin/login', { method: 'POST', body: { user: 'ana', password: 'pw-one' } })).headers.get('Set-Cookie'));
const quiet = async (fn) => { const e = console.error; console.error = () => {}; try { return await fn(); } finally { console.error = e; } };

test('only the right username and password open a session', async () => {
  const env = setup();
  const s = await login(env, ' Ana ', 'pw-one');
  assert.match(s.cookie, /; Path=\/; Max-Age=604800; Secure; HttpOnly; SameSite=Strict$/);
  assert.equal(await signedIn(env, `x=1; ${cookie(s.cookie)}`), 'ana');
  for (const [u, p] of [['ana', 'pw-two'], ['ana', ''], ['nobody', 'pw-one'], ['ana', hashes.ana], ['', ''], [undefined, undefined], ['__proto__', 'x']]) assert.equal(await login(env, u, p), null, `${u}`);
  assert.equal(await login(setup({ ADMIN_USER_ANA: 'pw-one' }), 'ana', 'pw-one'), null, 'a value that is not a hash is ignored');
});

test('a session ends on sign-out, expiry, a new password and removal', async () => {
  const env = setup();
  const c = await signIn(env);
  assert.equal(await signedIn(env, c, Date.now() + 8 * 86_400_000), null, 'expired');
  assert.equal(await signedIn({ ...env, ADMIN_USER_ANA: await passwordHash('ana', 'new') }, c), null, 'new password');
  assert.equal(await signedIn({ ...env, ADMIN_USER_ANA: undefined }, c), null, 'removed');
  assert.equal(await signedIn(env, c), 'ana');
  assert.equal((await call(env, '/api/admin/logout', { method: 'POST', c })).status, 200);
  assert.equal(await signedIn(env, c), null, 'a copied cookie is dead after sign-out');
});

test('nothing stored opens a session', async () => {
  const env = setup();
  const c = await signIn(env);
  const row = env.DB.raw.prepare('SELECT * FROM admin_sessions').get();
  assert.ok(!c.includes(row.id), 'the cookie itself is not stored');
  for (const v of [row.id, row.login, hashes.ana, `ana.99999999999999.${hashes.ana}`, '', 'x']) assert.equal(await signedIn(env, `${COOKIE}=${v}`), null);
});

test('without a session: a login page with no data, and a closed API', async () => {
  for (const env of [setup(), setup({ ADMIN_DEV: '1' })]) {
    const page = await (await call(env, '/')).text();
    assert.match(page, /type="password"/);
    assert.doesNotMatch(page, /api\/admin\/leads/);
    for (const [p, o] of [['/api/admin/leads'], ['/api/admin/log'], ['/api/admin/leads/1', { method: 'PATCH', body: { status: 'joined' } }], ['/trips.json']]) assert.equal((await call(env, p, o)).status, 401, p);
  }
});

test('other websites, the public site included, cannot sign in or change anything', async () => {
  const env = setup();
  const c = await signIn(env);
  for (const origin of ['https://rocatrips.com', 'https://evil.test', 'null', undefined]) {
    assert.equal((await call(env, '/api/admin/leads/1', { method: 'PATCH', body: { status: 'joined' }, c, origin: origin ?? '' })).status, 403, `${origin}`);
    assert.equal((await call(env, '/api/admin/login', { method: 'POST', body: { user: 'ana', password: 'pw-one' }, origin: origin ?? '' })).status, 403);
  }
  const res = await quiet(() => call(env, '/api/admin/leads', { c, origin: 'https://rocatrips.com' }));
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), null, 'browsers will not let the public site read the answer');
});

test('sign-in tries are limited, and a missing limiter closes the door', async () => {
  for (const LOGIN_LIMITER of [undefined, { limit: async () => ({ success: false }) }]) assert.equal((await call(setup({ LOGIN_LIMITER }), '/api/admin/login', { method: 'POST', body: { user: 'ana', password: 'pw-one' } })).status, 429);
});

test('activity is logged without passwords, typed names or note texts', async () => {
  const env = setup();
  await call(env, '/api/admin/login', { method: 'POST', body: { user: 'my-secret-pw', password: 'nope' } });
  const c = await signIn(env);
  env.DB.raw.exec("INSERT INTO leads (departure, name, email, phone, created_at, updated_at) VALUES ('todra-other', '', 'v@example.com', '', '2027', '2027')");
  assert.equal((await call(env, '/api/admin/leads/1', { method: 'PATCH', body: { status: 'joined', notes: 'private words' }, c })).status, 200);
  const { log } = await (await call(env, '/api/admin/log', { c })).json();
  assert.deepEqual(log.map((l) => `${l.user} ${l.action}`), ['ana changed status: joined, notes', 'ana signed in', '? failed sign-in']);
  assert.equal(log[0].email, 'v@example.com');
  assert.doesNotMatch(JSON.stringify(log), /secret|private words|pw-one/);
  const d = await (await quiet(() => call(env, '/api/admin/leads', { c }))).json();
  assert.equal(d.departures[0].leads.length, 1, 'leads stay visible when trips.json cannot be read');
});

test('the public Worker has no panel, and the panel has no other address', () => {
  assert.doesNotMatch(readFileSync('worker/index.ts', 'utf8'), /admin-login|admin-page|adminRoute|\.\/admin\.ts/);
  const conf = readFileSync('wrangler.admin.jsonc', 'utf8');
  assert.match(conf, /"workers_dev": false/);
  assert.match(conf, /"preview_urls": false/);
  assert.doesNotMatch(conf, /"assets"/);
});
