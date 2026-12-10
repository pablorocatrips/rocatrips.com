// Sign-up input parsing and validation, shared by the site form and the MCP
// tool. Kept free of Worker APIs so tests/worker.test.mjs can run it in Node.

export const LANGS = ['en', 'es', 'fr'] as const;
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

export function parseSignup(b: Record<string, unknown>, source: string): Signup {
  const email = clean(b.email, 254).toLowerCase();
  if (!EMAIL.test(email)) throw new InputError('email');
  if (b.consentEmail !== true && b.consentEmail !== 'yes') throw new InputError('consent');
  const lang = (LANGS as readonly string[]).includes(String(b.lang)) ? (b.lang as Lang) : 'en';
  const rawTrips = Array.isArray(b.trips) ? b.trips : b.trips ? [b.trips] : [];
  const trips = [...new Set(rawTrips.map((t) => clean(t, 30)).filter((t) => /^[a-z][a-z-]*$/.test(t)))].slice(0, 12);
  const season = SEASONS.has(String(b.season ?? '')) ? String(b.season ?? '') : '';
  const whatsapp = b.consentWhatsapp === true || b.consentWhatsapp === 'yes';
  const rawPhone = clean(b.phone, 25);
  const phone = whatsapp && rawPhone ? e164(rawPhone) : '';
  return { email, firstName: clean(b.firstName, 60), trips: trips.length ? trips : ['any'], season, lang, phone, whatsapp: whatsapp && !!phone, source: clean(source, 60) || 'site' };
}

