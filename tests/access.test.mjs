// The panel's login check (worker/access.ts): only a valid token for an allowed email opens it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adminEmail } from '../worker/access.ts';

const env = { ACCESS_TEAM_DOMAIN: 'team.example.com', ACCESS_AUD: 'aud1', ADMIN_EMAILS: 'admin@example.com' };
const now = 1_800_000_000_000;
const alg = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) };
const pair = await crypto.subtle.generateKey(alg, true, ['sign', 'verify']);
const other = await crypto.subtle.generateKey(alg, true, ['sign', 'verify']);
const keys = async () => [{ ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid: 'k1' }];
const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const claims = { aud: ['aud1'], iss: 'https://team.example.com', exp: now / 1000 + 60, email: 'Admin@example.com' };
async function token(c = {}, key = pair.privateKey) {
  const body = `${enc({ alg: 'RS256', kid: 'k1' })}.${enc({ ...claims, ...c })}`;
  return `${body}.${Buffer.from(await crypto.subtle.sign(alg.name, key, Buffer.from(body))).toString('base64url')}`;
}

test('a valid token for an allowed email gets in', async () => {
  assert.equal(await adminEmail(await token(), env, now, keys), 'admin@example.com');
});

test('everything else is refused', async () => {
  for (const [why, t, e] of [
    ['no token', null, env],
    ['garbage', 'a.b.c', env],
    ['signed by someone else', await token({}, other.privateKey), env],
    ['another app', await token({ aud: ['aud2'] }), env],
    ['another issuer', await token({ iss: 'https://evil.example.com' }), env],
    ['expired', await token({ exp: now / 1000 - 1 }), env],
    ['email not on the list', await token({ email: 'x@example.com' }), env],
    ['login not set up', await token(), {}],
    ['no admins listed', await token(), { ...env, ADMIN_EMAILS: '' }],
  ]) assert.equal(await adminEmail(t, e, now, keys), null, why);
});
