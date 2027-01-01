// The leads panel: its own Worker on admin.rocatrips.com (wrangler.admin.jsonc), so the
// marketing scripts on rocatrips.com can never reach it. It serves nothing else.
//   GET   /                     the panel, or the login page
//   POST  /api/admin/login      username and password (admin-login.ts); also /logout
//   GET   /api/admin/leads      people per trip date
//   PATCH /api/admin/leads/:id  status, details sent, notes
//   GET   /api/admin/log        recent activity
import { LOGOUT, endSession, login, signedIn, type LoginEnv } from './admin-login.ts';
import { adminPage, loginPage } from './admin-page.ts';
import { otherId, parsePatch, progress } from './leads.ts';
import { datesIn, type TripDate } from './leads-routes.ts';
import { InputError } from './signup.ts';

export interface AdminEnv extends LoginEnv {
  LOGIN_LIMITER?: { limit(o: { key: string }): Promise<{ success: boolean }> };
  SITE_URL?: string;
}
interface Row { id: number; departure: string; name: string; email: string; phone: string; lang: string; status: string; details_sent_at: string | null; notes: string; created_at: string }

const PRIVATE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Strict-Transport-Security': 'max-age=31536000', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Resource-Policy': 'same-origin' };
const json = (body: unknown, status = 200, headers = {}) => Response.json(body, { status, headers: { ...PRIVATE, ...headers } });
const ip = (r: Request) => r.headers.get('CF-Connecting-IP') ?? '';

async function tripDates(env: AdminEnv): Promise<TripDate[]> {
  const res = await fetch(`${env.SITE_URL ?? 'https://rocatrips.com'}/trips.json`);
  if (!res.ok) throw new Error(`trips.json ${res.status}`);
  return datesIn(await res.json());
}

/** Activity log, kept for 90 days. A logging problem is reported but never blocks the panel. */
async function log(env: AdminEnv, who: string, action: string, request: Request, lead: number | null = null): Promise<void> {
  try {
    await env.DB!.prepare('INSERT INTO admin_log (at, user, action, lead, ip) VALUES (?1, ?2, ?3, ?4, ?5)').bind(new Date().toISOString(), who, action, lead, ip(request)).run();
  } catch (e) { console.error('admin log failed', String(e)); }
}

export default {
  async fetch(request: Request, env: AdminEnv): Promise<Response> {
    try { return await route(request, env); } catch (e) {
      console.error('admin failed', String(e));
      return json({ ok: false, error: 'server' }, 500);
    }
  },
};

async function route(request: Request, env: AdminEnv): Promise<Response> {
  const url = new URL(request.url);
  if (!env.DB) return json({ ok: false, error: 'database' }, 503);
  // Every change must come from the panel itself, not from another website.
  if (request.method !== 'GET' && request.headers.get('Origin') !== url.origin) return json({ ok: false, error: 'origin' }, 403);

  if (url.pathname === '/api/admin/login' && request.method === 'POST') {
    // No limiter configured = nobody gets in, rather than unlimited tries.
    if (!env.LOGIN_LIMITER || !(await env.LOGIN_LIMITER.limit({ key: ip(request) })).success) return json({ ok: false, error: 'rate' }, 429);
    const b = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const session = await login(env, b?.user, b?.password);
    // The name typed is not logged: people sometimes type their password there.
    await log(env, session?.user ?? '?', session ? 'signed in' : 'failed sign-in', request);
    return session ? json({ ok: true }, 200, { 'Set-Cookie': session.cookie }) : json({ ok: false, error: 'login' }, 401);
  }

  const who = await signedIn(env, request.headers.get('Cookie'));
  if (url.pathname === '/' && request.method === 'GET') {
    const nonce = crypto.randomUUID();
    return new Response(who ? adminPage(nonce) : loginPage(nonce), {
      headers: { ...PRIVATE, 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': `default-src 'none'; connect-src 'self'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'` },
    });
  }
  if (!who) return json({ ok: false, error: 'login' }, 401);

  if (url.pathname === '/api/admin/logout' && request.method === 'POST') {
    await endSession(env, request.headers.get('Cookie'));
    await log(env, who, 'signed out', request);
    return json({ ok: true }, 200, { 'Set-Cookie': LOGOUT });
  }
  if (url.pathname === '/api/admin/log' && request.method === 'GET') {
    const { results } = await env.DB.prepare('SELECT a.at, a.user, a.action, a.ip, l.email FROM admin_log a LEFT JOIN leads l ON l.id = a.lead ORDER BY a.id DESC LIMIT 50').all();
    return json({ log: results });
  }

  if (url.pathname === '/api/admin/leads' && request.method === 'GET') {
    const { results } = await env.DB.prepare('SELECT id, departure, name, email, phone, lang, status, details_sent_at, notes, created_at FROM leads ORDER BY created_at DESC').all<Row>();
    // Leads must stay visible even if the site can't be reached.
    const dates = await tripDates(env).catch((e) => { console.error('trips.json failed', String(e)); return [] as TripDate[]; });
    // People who want a trip on other dates: one group per trip, once somebody asks.
    const other = [...new Map(dates.map((d) => [otherId(d.id), d])).entries()].filter(([id]) => results.some((r) => r.departure === id)).map(([id, d]) => ({ ...d, id, name: `${d.name}: other dates`, start: '', end: '', decideBy: '', other: true }));
    // People on dates that are over or withdrawn stay visible, after the current ones.
    const gone = [...new Set(results.map((r) => r.departure))].filter((id) => ![...dates, ...other].some((d) => d.id === id)).map((id) => ({ id, name: id, start: '', end: '', decideBy: '', min: 2, max: 10 }));
    return json({ departures: [...dates, ...other, ...gone].map((d) => {
      const leads = results.filter((r) => r.departure === d.id);
      return { ...d, leads, progress: progress(leads.filter((l) => l.status === 'joined').length, d.min, d.max) };
    }) });
  }

  const id = url.pathname.match(/^\/api\/admin\/leads\/(\d+)$/)?.[1];
  if (id && request.method === 'PATCH') {
    try {
      const p = parsePatch((await request.json()) as Record<string, unknown>);
      const now = new Date().toISOString();
      const set: string[] = ['updated_at = ?'];
      const values: unknown[] = [now];
      if (p.status) { set.push('status = ?'); values.push(p.status); }
      if (p.notes !== undefined) { set.push('notes = ?'); values.push(p.notes); }
      const sent = p.detailsSent ?? (p.status === 'details_sent' ? true : undefined);
      if (sent === true) { set.push('details_sent_at = COALESCE(details_sent_at, ?)'); values.push(now); }
      if (sent === false) set.push('details_sent_at = NULL');
      const out = await env.DB.prepare(`UPDATE leads SET ${set.join(', ')} WHERE id = ?`).bind(...values, Number(id)).run();
      if (!out.meta.changes) return json({ ok: false, error: 'not found' }, 404);
      // What changed, never the text of a note.
      await log(env, who, `changed ${Object.entries(p).map(([k, v]) => (k === 'notes' ? 'notes' : `${k}: ${v}`)).join(', ')}`, request, Number(id));
      return json({ ok: true });
    } catch (e) {
      if (e instanceof InputError || e instanceof SyntaxError) return json({ ok: false, error: 'input' }, 400);
      console.error('lead update failed', String(e));
      return json({ ok: false, error: 'server' }, 500);
    }
  }
  return json({ ok: false, error: 'not found' }, 404);
}
