// Leads for trip departures: validation and the rules behind the admin panel.
// Kept free of Worker APIs so tests/leads.test.mjs can run it in Node.
import { InputError, LANGS, clean, e164, type Lang } from './signup.ts';

export const STATUSES = ['new', 'details_sent', 'potential', 'joined', 'not_interested'] as const;
export type Status = (typeof STATUSES)[number];

export interface LeadInput { departure: string; name: string; email: string; phone: string; lang: Lang; source: string }
export interface LeadPatch { status?: Status; notes?: string; detailsSent?: boolean }

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;

/** `departures`: the ids currently published, so nobody can sign up for a made-up trip. */
export function parseLead(b: Record<string, unknown>, departures: Set<string>): LeadInput {
  const departure = clean(b.departure, 60);
  if (!departures.has(departure)) throw new InputError('departure');
  const name = clean(b.name, 80);
  if (name.length < 2) throw new InputError('name');
  const email = clean(b.email, 254).toLowerCase();
  if (!EMAIL.test(email)) throw new InputError('email');
  const phone = e164(clean(b.phone, 25));
  const lang = (LANGS as readonly string[]).includes(String(b.lang)) ? (b.lang as Lang) : 'en';
  return { departure, name, email, phone, lang, source: clean(b.source, 60) || 'site' };
}

/** A change made in the panel. Only the fields sent are returned. */
export function parsePatch(b: Record<string, unknown>): LeadPatch {
  const out: LeadPatch = {};
  if ('status' in b) {
    if (!(STATUSES as readonly unknown[]).includes(b.status)) throw new InputError('status');
    out.status = b.status as Status;
  }
  // Notes keep line breaks, which clean() would remove. The panel renders them as text, never as HTML.
  if ('notes' in b) out.notes = String(b.notes ?? '').replace(/[\u0000-\u0009\u000b-\u001f]/g, '').trim().slice(0, 2000);
  if ('detailsSent' in b) {
    if (typeof b.detailsSent !== 'boolean') throw new InputError('detailsSent');
    out.detailsSent = b.detailsSent;
  }
  if (!Object.keys(out).length) throw new InputError('empty');
  return out;
}

/** Only people marked "joined" count: a request for the plan is not a commitment. */
export function progress(joined: number, min = 3, max = 10) {
  return {
    joined,
    state: joined >= max ? 'full' : joined >= min ? 'confirmed' : 'open',
    toConfirm: Math.max(0, min - joined),
    placesLeft: Math.max(0, max - joined),
  } as const;
}
