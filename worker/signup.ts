// Sign-up input parsing and validation, shared by the site form and the MCP
// tool. Kept free of Worker APIs so tests/worker.test.mjs can run it in Node.

export const LANGS = ['en', 'es', 'fr', 'de', 'it', 'pl'] as const;
export type Lang = (typeof LANGS)[number];
const SEASONS = new Set(['', 'spring', 'summer', 'autumn', 'winter']);

export interface Signup {
  email: string;
  firstName: string;
  trips: string[];
  season: string;
  lang: Lang;
  phone: string; // E.164, only with WhatsApp consent
  whatsapp: boolean;
  source: string; // page key, or "mcp"
}

export class InputError extends Error {}

export const clean = (v: unknown, max: number) => String(v ?? '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, max);
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;

/** "+34 600 12 34 56", "0034600123456" → "+34600123456". Must be international. */
export function e164(raw: string): string {
  let p = raw.replace(/[\s().\-/]/g, '');
  if (p.startsWith('00')) p = `+${p.slice(2)}`;
  if (!/^\+[1-9]\d{7,14}$/.test(p)) throw new InputError('phone');
  return p;
}

const tripList = (v: unknown) => {
  const raw = Array.isArray(v) ? v : v ? [v] : [];
  return [...new Set(raw.map((t) => clean(t, 30)).filter((t) => /^[a-z][a-z-]*$/.test(t)))].slice(0, 12);
};

export function parseSignup(b: Record<string, unknown>, source: string): Signup {
  const email = clean(b.email, 254).toLowerCase();
  if (!EMAIL.test(email)) throw new InputError('email');
  if (b.consentEmail !== true && b.consentEmail !== 'yes') throw new InputError('consent');
  const lang = (LANGS as readonly string[]).includes(String(b.lang)) ? (b.lang as Lang) : 'en';
  const trips = tripList(b.trips);
  const season = SEASONS.has(String(b.season ?? '')) ? String(b.season ?? '') : '';
  const whatsapp = b.consentWhatsapp === true || b.consentWhatsapp === 'yes';
  const rawPhone = clean(b.phone, 25);
  const phone = whatsapp && rawPhone ? e164(rawPhone) : '';
  return { email, firstName: clean(b.firstName, 60), trips: trips.length ? trips : ['any'], season, lang, phone, whatsapp: whatsapp && !!phone, source: clean(source, 60) || 'site' };
}


/** Steps 2 and 3 of the form: interests, then WhatsApp. Only the fields sent are returned. */
export interface Details { trips?: string[]; season?: string; phone?: string; whatsapp?: boolean }
export function parseDetails(b: Record<string, unknown>): Details {
  const out: Details = {};
  if ('trips' in b) {
    const trips = tripList(b.trips);
    out.trips = trips.length ? trips : ['any'];
  }
  if ('season' in b) out.season = SEASONS.has(String(b.season ?? '')) ? String(b.season ?? '') : '';
  if ('phone' in b) {
    const raw = clean(b.phone, 25);
    const wa = b.consentWhatsapp === true || b.consentWhatsapp === 'yes';
    if (raw && !wa) throw new InputError('wa');
    if (raw) { out.phone = e164(raw); out.whatsapp = true; }
  }
  return out;
}

// Steps 2 and 3 update the contact created in step 1. They must carry the token
// that step 1 returned (HMAC of the email, valid for 2 hours), so nobody can
// attach a phone number or interests to someone else's email address.
const TOKEN_TTL = 2 * 3600 * 1000;
const hmac = async (secret: string, data: string) => {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data)));
  return [...sig].map((b) => b.toString(16).padStart(2, '0')).join('');
};
export async function signToken(secret: string, email: string, now = Date.now()): Promise<string> {
  return `${now}.${await hmac(secret, `${email}|${now}`)}`;
}
export async function verifyToken(secret: string, email: string, token: string, now = Date.now()): Promise<boolean> {
  const [ts, sig] = String(token).split('.');
  const t = Number(ts);
  if (!t || !sig || now - t > TOKEN_TTL || t > now + 60_000) return false;
  const expected = await hmac(secret, `${email}|${t}`);
  if (expected.length !== sig.length) return false;
  let diff = 0;
  for (let i = 0; i < sig.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  return diff === 0;
}

/** Trips from an earlier sign-up plus the new ones; "any" only when nothing specific is left. */
export function mergeTrips(before: string, now: string[]): string[] {
  const all = [...new Set([...before.split(','), ...now].map((t) => t.trim()).filter(Boolean))];
  const specific = all.filter((t) => t !== 'any');
  return specific.length ? specific : ['any'];
}
