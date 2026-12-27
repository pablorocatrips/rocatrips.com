// Unit tests for the team's "new sign-up" email (worker/notify.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { noticeEmail, notifyTeam } from '../worker/notify.ts';

const env = { NOTIFY_EMAILS: 'a@example.com, b@example.com', NOTIFY_FROM: 'site@example.com', BREVO_API_KEY: 'k' };
const lead = { kind: 'other', email: 'ana@example.com', what: 'Todra Gorge', phone: '', when: 'June', lang: 'es', source: 'trip-todra' };

test('everyone on the list gets one plain-text email, and a reply goes to the visitor', () => {
  const m = noticeEmail(lead, env);
  assert.deepEqual(m.to, [{ email: 'a@example.com' }, { email: 'b@example.com' }]);
  assert.equal(m.replyTo.email, 'ana@example.com');
  assert.equal(m.subject, 'Someone wants other dates for Todra Gorge');
  assert.match(m.textContent, /Would like: June/);
  assert.doesNotMatch(m.textContent, /WhatsApp|undefined/);
  assert.ok(!('htmlContent' in m));
});

test('no email without a list, and a Brevo failure never reaches the visitor', async () => {
  let calls = 0;
  const send = async () => { calls++; return new Response('no', { status: 400 }); };
  await notifyTeam({ ...env, NOTIFY_EMAILS: '' }, lead, send);
  assert.equal(calls, 0);
  const log = console.error; console.error = () => {};
  try { await notifyTeam(env, lead, send); await notifyTeam(env, lead, async () => { throw new Error('offline'); }); } finally { console.error = log; }
  assert.equal(calls, 1);
});
