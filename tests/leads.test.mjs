// Unit tests for trip leads (worker/leads.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLead, parsePatch, progress } from '../worker/leads.ts';
import { InputError } from '../worker/signup.ts';

const known = new Set(['todra-2027-04-24']);
const good = { departure: 'todra-2027-04-24', name: 'Ana Test', email: ' ANA@example.com ', phone: '+34 600 123 456', lang: 'es' };

test('a lead needs a published departure, name, email and international phone', () => {
  const l = parseLead(good, known);
  assert.equal(l.email, 'ana@example.com');
  assert.equal(l.phone, '+34600123456');
  assert.equal(l.lang, 'es');
  for (const [field, value] of [['departure', 'todra-1999'], ['name', ' '], ['email', 'nope'], ['phone', ''], ['phone', '600123456']])
    assert.throws(() => parseLead({ ...good, [field]: value }, known), InputError, `${field}: "${value}"`);
});

test('panel changes accept only known statuses and fields', () => {
  assert.deepEqual(parsePatch({ status: 'joined', id: 9, email: 'x' }), { status: 'joined' });
  assert.deepEqual(parsePatch({ notes: ' Climbs 6b\nCall Monday ' }), { notes: 'Climbs 6b\nCall Monday' });
  assert.deepEqual(parsePatch({ detailsSent: false }), { detailsSent: false });
  assert.throws(() => parsePatch({ status: 'vip' }), InputError);
  assert.throws(() => parsePatch({ detailsSent: 'yes' }), InputError);
  assert.throws(() => parsePatch({}), InputError);
});

test('a trip is confirmed at 3 and full at 10', () => {
  assert.deepEqual(progress(0), { joined: 0, state: 'open', toConfirm: 3, placesLeft: 10 });
  assert.equal(progress(2).toConfirm, 1);
  assert.equal(progress(3).state, 'confirmed');
  assert.equal(progress(9).placesLeft, 1);
  assert.equal(progress(10).state, 'full');
});
