// Unit tests for the Worker's sign-up validation (worker/signup.ts).
// Node runs the TypeScript file directly (type stripping, Node 22.18+).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { e164, mergeTrips, parseSignup, parseDetails, signToken, verifyToken, InputError } from '../worker/signup.ts';

test('phone numbers are normalised to E.164 and must be international', () => {
  assert.equal(e164('+34 600 12 34 56'), '+34600123456');
  assert.equal(e164('0034 (600) 12-34-56'), '+34600123456');
  assert.equal(e164('+44 7700 900123'), '+447700900123');
  assert.throws(() => e164('600123456'), InputError, 'national numbers are rejected');
  assert.throws(() => e164('+34 12'), InputError);
});

test('sign-ups need a valid email and explicit email consent', () => {
  assert.throws(() => parseSignup({ email: 'nope', consentEmail: true }, 'x'), /email/);
  assert.throws(() => parseSignup({ email: 'a@b.com' }, 'x'), /consent/);
  assert.throws(() => parseSignup({ email: 'a@b.com', consentEmail: 'no' }, 'x'), /consent/);
  const s = parseSignup({ email: ' A@B.com ', consentEmail: true }, 'trip-taghia');
  assert.equal(s.email, 'a@b.com');
  assert.deepEqual(s.trips, ['any']);
  assert.equal(s.lang, 'en');
  assert.equal(s.source, 'trip-taghia');
});

test('the phone is kept only with WhatsApp consent', () => {
  const without = parseSignup({ email: 'a@b.com', consentEmail: true, phone: '+34600123456' }, 'x');
  assert.equal(without.phone, '');
  assert.equal(without.whatsapp, false);
  const withWa = parseSignup({ email: 'a@b.com', consentEmail: 'yes', phone: '+34 600 123 456', consentWhatsapp: 'yes', lang: 'es' }, 'x');
  assert.equal(withWa.phone, '+34600123456');
  assert.equal(withWa.whatsapp, true);
  assert.equal(withWa.lang, 'es');
  assert.throws(() => parseSignup({ email: 'a@b.com', consentEmail: true, phone: '600', consentWhatsapp: true }, 'x'), /phone/);
});

test('trip ids, season, language and names are sanitised', () => {
  const s = parseSignup({ email: 'a@b.com', consentEmail: true, trips: ['taghia', 'TAGHIA', 'bad id!', 'taghia', 'gran-canaria'], season: 'monsoon', lang: 'xx', firstName: '<b>Ana</b>' }, 'x');
  assert.deepEqual(s.trips, ['taghia', 'gran-canaria']);
  assert.equal(s.season, '');
  assert.equal(s.lang, 'en');
  assert.equal(s.firstName, 'bAna/b');
});

test('steps 2-3 send only what changed; WhatsApp needs its own consent', () => {
  assert.deepEqual(parseDetails({ trips: ['taghia', 'bad id!'], season: 'spring' }), { trips: ['taghia'], season: 'spring' });
  assert.deepEqual(parseDetails({ trips: [] }), { trips: ['any'] });
  assert.deepEqual(parseDetails({ phone: '+34 600 123 456', consentWhatsapp: true }), { phone: '+34600123456', whatsapp: true });
  assert.deepEqual(parseDetails({ phone: '' }), {});
  assert.throws(() => parseDetails({ phone: '+34600123456' }), /wa/);
});

test('step tokens are bound to the email and expire', async () => {
  const tok = await signToken('s3cret', 'a@b.com', 1_000_000);
  assert.equal(await verifyToken('s3cret', 'a@b.com', tok, 1_000_000 + 60_000), true);
  assert.equal(await verifyToken('s3cret', 'other@b.com', tok, 1_000_000 + 60_000), false, 'other email');
  assert.equal(await verifyToken('wrong', 'a@b.com', tok, 1_000_000 + 60_000), false, 'other secret');
  assert.equal(await verifyToken('s3cret', 'a@b.com', tok, 1_000_000 + 3 * 3600_000), false, 'expired');
  assert.equal(await verifyToken('s3cret', 'a@b.com', 'garbage'), false);
});

test('mergeTrips keeps earlier trips and drops "any" once there is a real one', () => {
  assert.deepEqual(mergeTrips('', ['any']), ['any']);
  assert.deepEqual(mergeTrips('any', ['taghia']), ['taghia']);
  assert.deepEqual(mergeTrips('taghia,asturias', ['any']), ['taghia', 'asturias']);
  assert.deepEqual(mergeTrips('taghia', ['asturias', 'taghia']), ['taghia', 'asturias']);
});
