// Cloudflare Worker in front of the static site. Static files are served
// straight from dist/ (free, no Worker run); only the routes listed in
// wrangler.jsonc `assets.run_worker_first` reach this code:
//
//   POST /api/subscribe  trips newsletter sign-up from the site's forms
//   POST /mcp            MCP endpoint (Streamable HTTP, stateless) so AI
//                        assistants can list trips and register interest
//
// Every sign-up goes to Brevo with double opt-in: nobody is subscribed until
// they click the confirmation email (one email per sign-up, see addContact). See docs/newsletter.md for the Brevo set-up
// (lists, templates, attributes) and the secrets this needs.

interface Fetcher { fetch(input: Request | string | URL, init?: RequestInit): Promise<Response>; }
interface RateLimit { limit(o: { key: string }): Promise<{ success: boolean }>; }
interface Ctx { waitUntil(p: Promise<unknown>): void }
interface Env extends LeadsEnv, NotifyEnv {
  ASSETS: Fetcher;
  SIGNUP_LIMITER?: RateLimit;
  BREVO_API_KEY?: string; // secret
  TURNSTILE_SECRET?: string; // secret
  SIGNUP_SECRET?: string; // secret: signs the step tokens (falls back to BREVO_API_KEY)
  BREVO_LISTS?: string; // JSON: {"en":3,"es":4,"fr":5,"de":…,"it":…,"pl":…}
  BREVO_DOI_TEMPLATES?: string; // JSON: {"en":7,"es":8,"fr":9}
  BREVO_PENDING_LIST?: string; // list ID for sign-ups that haven't confirmed yet
  MCP_SIGNUP_ENABLED?: string; // "true" to let register_interest sign people up
  DRY_RUN?: string; // "1" in .dev.vars: accept sign-ups without calling Brevo
}

import { InputError, LANGS, clean, mergeTrips, parseDetails, parseSignup, signToken, verifyToken, type Details, type Lang, type Signup } from './signup.ts';
import { adminRoute, otherDatesSignup, otherId, parseLead, saveLead, type LeadsEnv, type TripDate } from './leads-routes.ts';
import { notifyTeam, type NotifyEnv } from './notify.ts';
const SITE = 'https://rocatrips.com';
// Where Brevo sends people after they click the confirmation link.
const CONFIRMED: Record<Lang, string> = {
  en: `${SITE}/newsletter/confirmed/`,
  es: `${SITE}/es/newsletter/confirmado/`,
  fr: `${SITE}/fr/newsletter/confirme/`,
  de: `${SITE}/de/newsletter/bestaetigt/`,
  it: `${SITE}/it/newsletter/confermato/`,
  pl: `${SITE}/pl/newsletter/potwierdzono/`,
};
const ALLOWED_ORIGINS = [/^https:\/\/rocatrips\.com$/, /^https:\/\/[a-z0-9-]+\.workers\.dev$/, /^http:\/\/localhost(:\d+)?$/, /^http:\/\/127\.0\.0\.1(:\d+)?$/];

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers } });

export default {
  async fetch(request: Request, env: Env, ctx: Ctx): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/api/subscribe') return subscribeRoute(request, env, ctx);
    if (url.pathname === '/api/verify') return verifyRoute(request, env);
    if (url.pathname === '/api/trip-lead') return tripLeadRoute(request, env, ctx);
    if (/^\/(admin|api\/admin)(\/|$)/.test(url.pathname)) return adminRoute(request, env, () => tripDates(env, request), () => limited(env, request, 'admin'));
    if (url.pathname === '/mcp' || url.pathname === '/mcp/') return mcpRoute(request, env, ctx);
    return env.ASSETS.fetch(request);
  },
  // Cron (wrangler.jsonc triggers): daily tidy-up of the pending opt-in list.
  async scheduled(_event: unknown, env: Env): Promise<void> {
    await cleanPending(env);
  },
};

// ---------------------------------------------------------------------------
// Shared sign-up logic

const ids = (raw: string | undefined): Partial<Record<Lang, number>> => {
  try { return raw ? JSON.parse(raw) : {}; } catch { return {}; }
};

type Attrs = Record<string, string | boolean>;
interface Contact { listIds?: number[]; attributes?: Record<string, unknown> }

async function brevo(env: Env, method: string, path: string, body?: unknown): Promise<Response> {
  return fetch(`https://api.brevo.com/v3${path}`, {
    method,
    headers: { 'api-key': env.BREVO_API_KEY!, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
const fail = async (what: string, res: Response) => new Error(`brevo ${what} ${res.status}: ${(await res.text()).slice(0, 300)}`);
const contactPath = (email: string) => `/contacts/${encodeURIComponent(email)}?identifierType=email_id`;

async function getContact(env: Env, email: string): Promise<Contact | null> {
  const res = await brevo(env, 'GET', contactPath(email));
  if (res.status === 404) return null;
  if (!res.ok) throw await fail('get', res);
  return (await res.json()) as Contact;
}

/** Creates the contact, or updates it if it exists. listIds are added, never removed. */
async function upsertContact(env: Env, email: string, attributes: Attrs, listIds: number[]): Promise<void> {
  const res = await brevo(env, 'POST', '/contacts', { email, attributes, ...(listIds.length ? { listIds } : {}), updateEnabled: true });
  if (!res.ok) throw await fail('upsert', res);
}

// Brevo only creates a double opt-in contact when the link is clicked, so the
// contact must exist before that for steps 2-3 to save anything. Step 1 creates it
// on the "Trips pending opt-in" list (no campaigns go there) and then sends ONE
// confirmation email; the click adds it to the language list, and the daily cron
// (scheduled() below) takes it off the pending list. The opt-in call carries no
// attributes: on click Brevo would write them over what steps 2-3 saved.
const RESEND_AFTER = 10 * 60 * 1000; // same address again within 10 minutes: no new email

/** Step 1 (and MCP): save the contact and send the double opt-in email if needed.
 *  False when the same address signed up in the last 10 minutes. */
async function addContact(env: Env, s: Signup): Promise<boolean> {
  if (env.DRY_RUN === '1') { console.log('DRY_RUN signup', { ...s, email: '<redacted>', phone: s.phone ? '<redacted>' : '' }); return true; }
  const lists = ids(env.BREVO_LISTS);
  const list = lists[s.lang] ?? lists.en;
  const template = ids(env.BREVO_DOI_TEMPLATES)[s.lang] ?? ids(env.BREVO_DOI_TEMPLATES).en;
  const pending = Number(env.BREVO_PENDING_LIST) || 0;
  if (!env.BREVO_API_KEY || !list || !template) throw new Error('newsletter not configured');

  const now = new Date();
  const existing = await getContact(env, s.email);
  const old = existing?.attributes ?? {};
  const confirmed = !!existing?.listIds?.some((id) => Object.values(lists).includes(id));
  const attributes: Attrs = { LANG: s.lang, SOURCE_PAGE: s.source, CONSENT_TS: now.toISOString() };
  // Someone signing up again from another trip page keeps their earlier trips.
  attributes.TRIPS = mergeTrips(String(old.TRIPS ?? ''), s.trips).join(',');
  if (s.firstName) attributes.FIRSTNAME = s.firstName;
  if (s.season) attributes.SEASON = s.season;
  if (s.phone) { attributes.WHATSAPP = s.phone; attributes.WA_CONSENT = true; attributes.WA_CONSENT_TS = now.toISOString(); }
  // Never write WA_CONSENT false here: it would undo an earlier WhatsApp consent.

  const recent = now.getTime() - Date.parse(String(old.CONSENT_TS ?? '')) < RESEND_AFTER;
  if (pending) await upsertContact(env, s.email, attributes, confirmed ? [] : [pending]);
  if (confirmed) {
    if (!pending) await upsertContact(env, s.email, attributes, []);
    return !recent; // already subscribed: details saved, no confirmation email
  }
  if (pending && recent) return false; // e.g. the popup and a page form in one visit: one email is enough
  const res = await brevo(env, 'POST', '/contacts/doubleOptinConfirmation', {
    email: s.email,
    // Without the pending list (not configured) the contact doesn't exist yet: send the details along.
    ...(pending ? {} : { attributes }),
    includeListIds: [list],
    templateId: template,
    redirectionUrl: CONFIRMED[s.lang],
  });
  if (!res.ok) throw await fail('optin', res);
  return !recent;
}

/** Newsletter sign-up plus the email to the team, sent after the visitor has their answer. */
async function signUp(env: Env, ctx: Ctx, s: Signup): Promise<void> {
  if (!(await addContact(env, s))) return;
  const what = s.trips.filter((t) => t !== 'any').join(', ') || 'new trips';
  ctx.waitUntil(notifyTeam(env, { kind: 'news', email: s.email, what, lang: s.lang, source: s.source }));
}

/** Steps 2-3: add interests / WhatsApp to the contact created in step 1. Never sends an email. */
async function updateContact(env: Env, email: string, lang: Lang, d: Details): Promise<void> {
  const attributes: Attrs = {};
  if (d.trips) attributes.TRIPS = d.trips.join(',');
  if (d.season !== undefined) attributes.SEASON = d.season;
  if (d.phone) { attributes.WHATSAPP = d.phone; attributes.WA_CONSENT = true; attributes.WA_CONSENT_TS = new Date().toISOString(); }
  if (!Object.keys(attributes).length) return;
  if (env.DRY_RUN === '1') { console.log('DRY_RUN update', Object.keys(attributes)); return; }
  if (!env.BREVO_API_KEY) throw new Error('newsletter not configured');
  const res = await brevo(env, 'PUT', contactPath(email), { attributes });
  if (res.ok) return;
  // Contact missing (signed up before the pending list existed): create it on the
  // pending list. Its opt-in email already went out in step 1.
  if (res.status === 404) {
    const pending = Number(env.BREVO_PENDING_LIST) || 0;
    return upsertContact(env, email, { LANG: lang, ...attributes }, pending ? [pending] : []);
  }
  throw await fail('update', res);
}

/** Daily cron: take confirmed contacts off the pending list. */
async function cleanPending(env: Env): Promise<void> {
  const pending = Number(env.BREVO_PENDING_LIST) || 0;
  if (!pending || !env.BREVO_API_KEY || env.DRY_RUN === '1') return;
  const lists = Object.values(ids(env.BREVO_LISTS));
  const done: number[] = [];
  for (let offset = 0; ; offset += 500) {
    const res = await brevo(env, 'GET', `/contacts/lists/${pending}/contacts?limit=500&offset=${offset}`);
    if (!res.ok) throw await fail('pending list', res);
    const page = ((await res.json()) as { contacts?: { id: number; listIds?: number[] }[] }).contacts ?? [];
    for (const c of page) if (c.listIds?.some((id) => lists.includes(id))) done.push(c.id);
    if (page.length < 500) break;
  }
  for (let i = 0; i < done.length; i += 150) {
    const res = await brevo(env, 'POST', `/contacts/lists/${pending}/contacts/remove`, { ids: done.slice(i, i + 150) });
    if (!res.ok) throw await fail('pending remove', res);
  }
  console.log(`pending opt-in: ${done.length} confirmed contact(s) removed`);
}

const tokenSecret = (env: Env) => env.SIGNUP_SECRET || env.BREVO_API_KEY || (env.DRY_RUN === '1' ? 'dry-run' : '');

async function limited(env: Env, request: Request, scope: string): Promise<boolean> {
  if (!env.SIGNUP_LIMITER) return false;
  const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  const { success } = await env.SIGNUP_LIMITER.limit({ key: `${scope}:${ip}` });
  return !success;
}

async function turnstileOk(env: Env, token: string, ip: string | null): Promise<boolean> {
  if (!env.TURNSTILE_SECRET) return true; // spam check off until configured (see docs/newsletter.md)
  if (!token) return false;
  const form = new FormData();
  form.append('secret', env.TURNSTILE_SECRET);
  form.append('response', token);
  if (ip) form.append('remoteip', ip);
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form });
  const out = (await res.json()) as { success?: boolean };
  return out.success === true;
}

// ---------------------------------------------------------------------------
// POST /api/verify: swap a one-time Turnstile token for a "verified" pass that
// the browser keeps for the session (2 hours), so later sign-ups skip Turnstile.

const HUMAN = '#human'; // signed instead of an email; can't clash (emails must contain "@")

async function verifyRoute(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') return json({ ok: false, error: 'method' }, 405, { Allow: 'POST' });
  const origin = request.headers.get('Origin');
  const sameHost = (() => { try { return !!origin && new URL(origin).host === new URL(request.url).host; } catch { return false; } })();
  if (origin && !sameHost && !ALLOWED_ORIGINS.some((r) => r.test(origin))) return json({ ok: false, error: 'origin' }, 403);
  if (await limited(env, request, 'verify')) return json({ ok: false, error: 'rate' }, 429);
  let body: Record<string, unknown> = {};
  try { body = (await request.json()) as Record<string, unknown>; } catch {}
  const secret = tokenSecret(env);
  if (!secret) {
    // Both secrets unset or empty (e.g. `wrangler secret put` fed an empty value):
    // every visitor sees "We couldn't complete the check" even though Turnstile passed.
    console.error('verify: SIGNUP_SECRET and BREVO_API_KEY are both empty; cannot sign the pass');
    return json({ ok: false, error: 'server' }, 503);
  }
  if (!(await turnstileOk(env, clean(body.turnstile, 4096), request.headers.get('CF-Connecting-IP')))) return json({ ok: false, error: 'turnstile' }, 400);
  return json({ ok: true, pass: await signToken(secret, HUMAN) });
}

// ---------------------------------------------------------------------------
// POST /api/subscribe (site forms)

async function subscribeRoute(request: Request, env: Env, ctx: Ctx): Promise<Response> {
  if (request.method !== 'POST') return json({ ok: false, error: 'method' }, 405, { Allow: 'POST' });
  const origin = request.headers.get('Origin');
  // Same-origin form posts only (blocks other sites posting sign-ups for their visitors).
  const sameHost = (() => { try { return !!origin && new URL(origin).host === new URL(request.url).host; } catch { return false; } })();
  if (origin && !sameHost && !ALLOWED_ORIGINS.some((r) => r.test(origin))) return json({ ok: false, error: 'origin' }, 403);
  let body: Record<string, unknown>;
  try {
    const type = request.headers.get('Content-Type') ?? '';
    if (type.includes('application/json')) body = (await request.json()) as Record<string, unknown>;
    else {
      const fd = await request.formData();
      body = Object.fromEntries([...fd.keys()].map((k) => [k, k === 'trips' ? fd.getAll(k) : fd.get(k)]));
      body.turnstile ??= fd.get('cf-turnstile-response');
    }
  } catch {
    return json({ ok: false, error: 'body' }, 400);
  }
  // Honeypot filled in: pretend it worked, store nothing.
  if (clean(body.website, 200)) return json({ ok: true });
  if (await limited(env, request, 'form')) return json({ ok: false, error: 'rate' }, 429);
  const secret = tokenSecret(env);
  const known = await knownTrips(env, request);

  // Steps 2-3: interests, then WhatsApp. Authorised by the token from step 1.
  if (body.step === 'details') {
    const email = clean(body.email, 254).toLowerCase();
    if (!secret || !(await verifyToken(secret, email, clean(body.token, 200)))) return json({ ok: false, error: 'token' }, 403);
    try {
      const details = parseDetails(body);
      if (details.trips && known) details.trips = details.trips.filter((t) => known.has(t));
      if (details.trips && !details.trips.length) details.trips = ['any'];
      const lang = (LANGS as readonly string[]).includes(String(body.lang)) ? (body.lang as Lang) : 'en';
      await updateContact(env, email, lang, details);
      return json({ ok: true });
    } catch (e) {
      if (e instanceof InputError) return json({ ok: false, error: e.message }, 400);
      console.error('update failed', String(e));
      return json({ ok: false, error: 'server' }, 502);
    }
  }

  // Step 1: the email. Captured right away (double opt-in), even if the visitor stops here.
  // Spam check: the session "verified" pass from /api/verify, or a raw Turnstile token.
  const pass = clean(body.pass, 200);
  const human = pass && secret ? await verifyToken(secret, HUMAN, pass) : await turnstileOk(env, clean(body.turnstile, 4096), request.headers.get('CF-Connecting-IP'));
  if (!human) return json({ ok: false, error: 'turnstile' }, 400);
  try {
    const signup = parseSignup(body, clean(body.page, 60) || clean(body.location, 30));
    // Keep only real trip ids, so the Brevo TRIPS attribute stays clean for segments.
    if (known) signup.trips = signup.trips.filter((t) => known.has(t));
    if (!signup.trips.length) signup.trips = ['any'];
    await signUp(env, ctx, signup);
    return json({ ok: true, token: secret ? await signToken(secret, signup.email) : null });
  } catch (e) {
    if (e instanceof InputError) return json({ ok: false, error: e.message }, 400);
    console.error('subscribe failed', String(e));
    return json({ ok: false, error: 'server' }, 502);
  }
}

// ---------------------------------------------------------------------------
// POST /api/trip-lead: email and optional phone for one trip date (see leads-routes.ts).
// People who want the trip on other dates also go to Brevo, with double opt-in.

async function tripDates(env: Env, request: Request): Promise<TripDate[]> {
  return (await feed(env, request)).trips
    .flatMap((t) => t.departures.map((d) => ({ id: d.id, trip: t.id, name: d.place ?? t.name.en, start: d.start, end: d.end, decideBy: d.decideBy, min: d.min, max: d.max })))
    .sort((a, b) => a.start.localeCompare(b.start));
}

async function tripLeadRoute(request: Request, env: Env, ctx: Ctx): Promise<Response> {
  if (request.method !== 'POST') return json({ ok: false, error: 'method' }, 405, { Allow: 'POST' });
  const origin = request.headers.get('Origin');
  const sameHost = (() => { try { return !!origin && new URL(origin).host === new URL(request.url).host; } catch { return false; } })();
  if (origin && !sameHost && !ALLOWED_ORIGINS.some((r) => r.test(origin))) return json({ ok: false, error: 'origin' }, 403);
  let body: Record<string, unknown>;
  try { body = (await request.json()) as Record<string, unknown>; } catch { return json({ ok: false, error: 'body' }, 400); }
  if (!body || typeof body !== 'object') return json({ ok: false, error: 'body' }, 400);
  if (clean(body.website, 200)) return json({ ok: true }); // honeypot
  if (await limited(env, request, 'lead')) return json({ ok: false, error: 'rate' }, 429);
  const secret = tokenSecret(env);
  const pass = clean(body.pass, 200);
  const human = pass && secret ? await verifyToken(secret, HUMAN, pass) : await turnstileOk(env, clean(body.turnstile, 4096), request.headers.get('CF-Connecting-IP'));
  if (!human) return json({ ok: false, error: 'turnstile' }, 400);
  try {
    const dates = await tripDates(env, request);
    const lead = parseLead(body, new Set(dates.map((d) => d.id)));
    await saveLead(env, lead);
    const date = dates.find((d) => d.id === lead.departure);
    const what = date ? `${date.name} (${date.start})` : dates.find((d) => otherId(d.id) === lead.departure)?.name ?? lead.departure;
    ctx.waitUntil(notifyTeam(env, { kind: date ? 'date' : 'other', email: lead.email, what, phone: lead.phone, when: lead.when, lang: lead.lang, source: lead.source }));
    const signup = otherDatesSignup(lead, dates);
    // The lead is already saved: a Brevo problem must not show the visitor an error.
    if (signup) await addContact(env, signup).catch((e) => console.error('trip lead: brevo failed', String(e)));
    return json({ ok: true });
  } catch (e) {
    if (e instanceof InputError) return json({ ok: false, error: e.message }, 400);
    console.error('trip lead failed', String(e));
    return json({ ok: false, error: 'server' }, 502);
  }
}

// ---------------------------------------------------------------------------
// POST /mcp: minimal stateless MCP server (JSON-RPC 2.0, JSON responses)

interface Trip {
  id: string; name: Record<string, string>; summary: Record<string, string>; url: Record<string, string>;
  country: string; region: string; destinationGroup: string; duration: string; level: string;
  priceFrom: number | null; bestSeason: string | null; datesAnnounced: boolean;
  departures: { id: string; place: string | null; decideBy: string; min: number; max: number; start: string; end: string; price: number | null; status: string }[];
  signupUrl: string; [k: string]: unknown;
}
interface Feed { note: string; contact: Record<string, string | null>; trips: Trip[] }

const SERVER_INFO = { name: 'rocatrips', title: 'Rocatrips climbing trips', version: '1.0.0' };
const PROTOCOL = '2025-06-18';
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

const TOOLS = [
  {
    name: 'list_trips',
    title: 'List climbing trips',
    description:
      'List Rocatrips one-week guided climbing trips (sport and multi-pitch) in Morocco and Spain, with their announced departure dates. If a trip has no departures, its dates have not been announced yet: do not guess them; offer register_interest or the trip signupUrl instead.',
    inputSchema: {
      type: 'object',
      properties: {
        country: { type: 'string', description: 'Filter by country, e.g. "Morocco" or "Spain".' },
        level: { type: 'string', enum: ['beginner', 'intermediate', 'advanced', 'intermediate-advanced', 'all'] },
        month: { type: 'string', description: 'Only trips with a departure in this month (English month name or 1-12).' },
        lang: { type: 'string', enum: [...LANGS], description: 'Language for names, summaries and URLs (default en).' },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'get_trip',
    title: 'Get one climbing trip',
    description: 'Full details of one trip: day-by-day plan, what is included and not included, requirements, and announced departures (if any).',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string', description: 'Trip id from list_trips, e.g. "taghia".' }, lang: { type: 'string', enum: [...LANGS] } },
      required: ['id'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'register_interest',
    title: 'Register interest in future trips',
    description:
      'Sign the user up to hear first about new dates for the chosen trips. Only call this after the user has explicitly asked to be signed up and given their email address. Rocatrips sends a confirmation email: the user is subscribed only after clicking the link in it. Email only; for WhatsApp updates send the user to the trip page.',
    inputSchema: {
      type: 'object',
      properties: {
        email: { type: 'string', description: "The user's email address." },
        trips: { type: 'array', items: { type: 'string' }, description: 'Trip ids from list_trips, or ["any"].' },
        lang: { type: 'string', enum: [...LANGS], description: 'Language of the emails (default en).' },
        first_name: { type: 'string' },
      },
      required: ['email', 'trips'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  },
];

const rpc = (id: unknown, result: unknown) => ({ jsonrpc: '2.0', id, result });
const rpcError = (id: unknown, code: number, message: string) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
const text = (t: string, isError = false) => ({ content: [{ type: 'text', text: t }], ...(isError ? { isError: true } : {}) });

async function feed(env: Env, request: Request): Promise<Feed> {
  const res = await env.ASSETS.fetch(new Request(new URL('/trips.json', request.url)));
  if (!res.ok) throw new Error(`trips.json ${res.status}`);
  return (await res.json()) as Feed;
}

async function knownTrips(env: Env, request: Request): Promise<Set<string> | null> {
  try { return new Set([...(await feed(env, request)).trips.map((t) => t.id), 'any']); } catch { return null; }
}

const pickLang = (l: unknown): Lang => ((LANGS as readonly string[]).includes(String(l)) ? (l as Lang) : 'en');

function brief(t: Trip, lang: Lang) {
  return {
    id: t.id, name: t.name[lang] ?? t.name.en, country: t.country, region: t.region, duration: t.duration, level: t.level,
    priceFrom: t.priceFrom, bestSeason: t.bestSeason, summary: t.summary[lang] ?? t.summary.en, url: t.url[lang] ?? t.url.en,
    datesAnnounced: t.datesAnnounced, departures: t.departures, signupUrl: t.signupUrl,
  };
}

async function callTool(name: string, args: Record<string, unknown>, env: Env, request: Request, ctx: Ctx) {
  if (name === 'list_trips' || name === 'get_trip') {
    const data = await feed(env, request);
    const lang = pickLang(args.lang);
    if (name === 'get_trip') {
      const t = data.trips.find((x) => x.id === String(args.id ?? '').toLowerCase());
      if (!t) return text(`No trip with id "${args.id}". Known ids: ${data.trips.map((x) => x.id).join(', ')}.`, true);
      return text(JSON.stringify({ ...t, name: t.name[lang] ?? t.name.en, summary: t.summary[lang] ?? t.summary.en, url: t.url[lang] ?? t.url.en, note: data.note }, null, 2));
    }
    const country = String(args.country ?? '').toLowerCase();
    const m = String(args.month ?? '').toLowerCase();
    const month = m ? (/^\d+$/.test(m) ? Number(m) : MONTHS.indexOf(m) + 1) : 0;
    const trips = data.trips
      .filter((t) => !country || t.country.toLowerCase().includes(country))
      .filter((t) => !args.level || t.level === args.level)
      .filter((t) => !month || t.departures.some((d) => Number(d.start.slice(5, 7)) === month))
      .map((t) => brief(t, lang));
    return text(JSON.stringify({ note: data.note, contact: data.contact, trips }, null, 2));
  }
  if (name === 'register_interest') {
    if (env.MCP_SIGNUP_ENABLED !== 'true') return text('Sign-ups through assistants are paused. Send the user to https://rocatrips.com/climbing-trips/#get-dates to sign up.', true);
    if (await limited(env, request, 'mcp')) return text('Too many sign-ups from this connection. Please try again in a minute.', true);
    const known = await knownTrips(env, request);
    const trips = (Array.isArray(args.trips) ? args.trips : []).map((t) => String(t).toLowerCase()).filter((t) => !known || known.has(t));
    try {
      const s = parseSignup({ email: args.email, firstName: args.first_name, trips, lang: args.lang, consentEmail: true }, 'mcp');
      await signUp(env, ctx, s);
      return text(`Done. Rocatrips has sent a confirmation email to ${s.email}. The user is subscribed only after clicking the link in that email (check spam if it doesn't arrive). Trips: ${s.trips.join(', ')}.`);
    } catch (e) {
      if (e instanceof InputError) return text(e.message === 'email' ? 'That email address is not valid.' : 'Invalid input.', true);
      console.error('mcp signup failed', String(e));
      return text('The sign-up could not be completed right now. The user can sign up at https://rocatrips.com/climbing-trips/#get-dates.', true);
    }
  }
  return null;
}

async function handleRpc(msg: Record<string, unknown>, env: Env, request: Request, ctx: Ctx): Promise<object | null> {
  const id = msg.id;
  const isNotification = !('id' in msg);
  const params = (msg.params ?? {}) as Record<string, unknown>;
  switch (msg.method) {
    case 'initialize': {
      const asked = String(params.protocolVersion ?? '');
      return rpc(id, {
        protocolVersion: /^\d{4}-\d{2}-\d{2}$/.test(asked) ? asked : PROTOCOL,
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER_INFO,
        instructions:
          'Rocatrips runs guided climbing days in Tenerife (booked at https://rocatrips.com/climbing-tenerife/) and one-week climbing trips in Morocco and Spain. Use list_trips/get_trip for trips. Never invent departure dates: only those returned are real. Use register_interest only when the user asks to be notified and gives their email.',
      });
    }
    case 'ping':
      return rpc(id, {});
    case 'tools/list':
      return rpc(id, { tools: TOOLS });
    case 'tools/call': {
      const out = await callTool(String(params.name ?? ''), (params.arguments ?? {}) as Record<string, unknown>, env, request, ctx);
      return out ? rpc(id, out) : rpcError(id, -32602, `Unknown tool: ${params.name}`);
    }
    default:
      if (isNotification) return null; // e.g. notifications/initialized
      return rpcError(id, -32601, `Method not found: ${msg.method}`);
  }
}

async function mcpRoute(request: Request, env: Env, ctx: Ctx): Promise<Response> {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Protocol-Version, Mcp-Session-Id', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  // Stateless server: no server-initiated stream (GET) and no sessions (DELETE).
  if (request.method !== 'POST') return json(rpcError(null, -32000, 'Use POST'), 405, { ...cors, Allow: 'POST, OPTIONS' });
  let body: unknown;
  try { body = await request.json(); } catch { return json(rpcError(null, -32700, 'Parse error'), 400, cors); }
  const batch = Array.isArray(body) ? body : [body];
  if (!batch.length || batch.length > 20) return json(rpcError(null, -32600, 'Invalid request'), 400, cors);
  const out: object[] = [];
  for (const m of batch) {
    if (!m || typeof m !== 'object' || (m as { jsonrpc?: string }).jsonrpc !== '2.0') { out.push(rpcError(null, -32600, 'Invalid request')); continue; }
    try {
      const r = await handleRpc(m as Record<string, unknown>, env, request, ctx);
      if (r) out.push(r);
    } catch (e) {
      console.error('mcp error', String(e));
      out.push(rpcError((m as { id?: unknown }).id, -32603, 'Internal error'));
    }
  }
  if (!out.length) return new Response(null, { status: 202, headers: cors });
  return json(Array.isArray(body) ? out : out[0], 200, cors);
}
