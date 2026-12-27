// Unit tests for trip leads (worker/leads.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { otherDatesSignup, parseLead, parsePatch, progress } from '../worker/leads.ts';
import { InputError } from '../worker/signup.ts';

const known = new Set(['todra-2027-04-24']);
const good = { departure: 'todra-2027-04-24', name: 'Ana Test', email: ' ANA@example.com ', phone: '+34 600 123 456', lang: 'es' };

test('a lead needs a published departure and an email; the phone is optional but must be valid', () => {
  const l = parseLead(good, known);
  assert.equal(l.email, 'ana@example.com');
  assert.equal(l.phone, '+34600123456');
  assert.equal(l.lang, 'es');
  for (const [field, value] of [['departure', 'todra-1999'], ['departure', 'taghia-other'], ['email', 'nope'], ['email', ''], ['phone', '123']])
    assert.throws(() => parseLead({ ...good, [field]: value }, known), InputError, `${field}: "${value}"`);
});

test('email alone is enough, and a Spanish mobile needs no prefix on Spanish pages', () => {
  const l = parseLead({ departure: good.departure, email: 'a@example.com', lang: 'en' }, known);
  assert.deepEqual([l.name, l.phone, l.when], ['', '', '']);
  assert.equal(parseLead({ ...good, phone: '600 123 456' }, known).phone, '+34600123456');
  assert.throws(() => parseLead({ ...good, phone: '600123456', lang: 'en' }, known), InputError);
});

test('interest in a trip on other dates is kept apart from its dates', () => {
  const l = parseLead({ ...good, departure: 'todra-other', when: 'any week in <b>March' }, known);
  assert.equal(l.departure, 'todra-other');
  assert.equal(l.when, 'any week in bMarch');
});

test('only people who want other dates go to Brevo, with the trip and without the phone', () => {
  const dates = [{ id: 'chulilla-2027-02-13', trip: 'levante' }, { id: 'todra-2027-04-24', trip: 'todra' }];
  const ids = new Set(dates.map((d) => d.id));
  assert.equal(otherDatesSignup(parseLead(good, ids), dates), null);
  const s = otherDatesSignup(parseLead({ ...good, departure: 'chulilla-other' }, ids), dates);
  assert.deepEqual([s.email, s.trips, s.lang, s.phone, s.whatsapp], ['ana@example.com', ['levante'], 'es', '', false]);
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
