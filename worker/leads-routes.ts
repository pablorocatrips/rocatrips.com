// Routes for trip leads:
//   POST  /api/trip-lead        trip plan form on trip pages
//   GET   /admin/               the panel, or the login page
//   POST  /api/admin/login      username and password (admin-login.ts); also /logout
//   GET   /api/admin/leads      its data (admins only)
//   PATCH /api/admin/leads/:id  status, details sent, notes (admins only)
import { LOGOUT, login, signedIn, type LoginEnv } from './admin-login.ts';
import { adminPage, loginPage } from './admin-page.ts';
import { otherDatesSignup, otherId, parseLead, parsePatch, progress, type LeadInput } from './leads.ts';
import { InputError } from './signup.ts';

interface Stmt { bind(...v: unknown[]): Stmt; run(): Promise<{ meta: { changes: number } }>; all<T>(): Promise<{ results: T[] }> }
export interface LeadsEnv extends LoginEnv {
  DB?: { prepare(sql: string): Stmt };
  ADMIN_DEV?: string; // "1" in .dev.vars only: open the panel without a login on this computer
}
export interface TripDate { id: string; trip: string; name: string; start: string; end: string; decideBy: string; min: number; max: number }
interface Row { id: number; departure: string; name: string; email: string; phone: string; lang: string; status: string; details_sent_at: string | null; notes: string; created_at: string }

const PRIVATE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: PRIVATE });

export async function saveLead(env: LeadsEnv, l: LeadInput): Promise<void> {
  if (!env.DB) throw new Error('leads database not configured');
  const now = new Date().toISOString();
  // Same person again: keep what we have (anyone can type someone else's email) and
  // only note a different phone number, for a person to check.
  await env.DB.prepare(
    `INSERT INTO leads (departure, name, email, phone, lang, source, notes, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?8, ?7, ?7)
     ON CONFLICT (departure, email) DO UPDATE SET updated_at = excluded.updated_at,
       notes = CASE WHEN length(leads.notes) > 1800 THEN leads.notes ELSE trim(leads.notes
         || CASE WHEN excluded.phone IN ('', leads.phone) OR instr(leads.notes, excluded.phone) > 0 THEN '' ELSE char(10) || 'Signed up again with phone ' || excluded.phone END
         || CASE WHEN excluded.notes = '' OR instr(leads.notes, excluded.notes) > 0 THEN '' ELSE char(10) || excluded.notes END, char(10)) END`,
  ).bind(l.departure, l.name, l.email, l.phone, l.lang, l.source, now, l.when ? `Would like: ${l.when}` : '').run();
}

export { otherDatesSignup, otherId, parseLead };

export async function adminRoute(request: Request, env: LeadsEnv, tripDates: () => Promise<TripDate[]>, tooMany: () => Promise<boolean>): Promise<Response> {
  const url = new URL(request.url);
  const who = env.ADMIN_DEV === '1' ? 'dev' : await signedIn(env, request.headers.get('Cookie'));
  // Another website must not be able to use an admin's login.
  const foreign = request.headers.get('Origin') !== url.origin && env.ADMIN_DEV !== '1';

  if (/^\/api\/admin\/log(in|out)$/.test(url.pathname)) {
    if (request.method !== 'POST') return json({ ok: false, error: 'method' }, 405);
    if (foreign) return json({ ok: false, error: 'origin' }, 403);
    let cookie: string | null = LOGOUT;
    if (url.pathname.endsWith('login')) {
      if (await tooMany()) return json({ ok: false, error: 'rate' }, 429);
      const b = (await request.json().catch(() => null)) as Record<string, unknown> | null;
      cookie = await login(env, b?.user, b?.password);
      if (!cookie) return json({ ok: false, error: 'login' }, 401);
    }
    return Response.json({ ok: true }, { headers: { ...PRIVATE, 'Set-Cookie': cookie } });
  }

  if (url.pathname === '/admin' || url.pathname === '/admin/') {
    if (request.method !== 'GET') return json({ ok: false, error: 'method' }, 405);
    const nonce = crypto.randomUUID();
    return new Response(who ? adminPage(nonce) : loginPage(nonce), {
      headers: { ...PRIVATE, 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': `default-src 'none'; connect-src 'self'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'` },
    });
  }
  if (!who) return json({ ok: false, error: 'login' }, 401);
  if (!env.DB) return json({ ok: false, error: 'database' }, 503);

  if (url.pathname === '/api/admin/leads' && request.method === 'GET') {
    const { results } = await env.DB.prepare('SELECT id, departure, name, email, phone, lang, status, details_sent_at, notes, created_at FROM leads ORDER BY created_at DESC').all<Row>();
    const dates = await tripDates();
    // People who want a trip on other dates: one group per trip, once somebody asks.
    const other = [...new Map(dates.map((d) => [otherId(d.id), d])).entries()].filter(([id]) => results.some((r) => r.departure === id)).map(([id, d]) => ({ ...d, id, name: `${d.name}: other dates`, start: '', end: '', decideBy: '', other: true }));
    // People on dates that are over or withdrawn stay visible, after the current ones.
    const gone = [...new Set(results.map((r) => r.departure))].filter((id) => ![...dates, ...other].some((d) => d.id === id)).map((id) => ({ id, name: id, start: '', end: '', decideBy: '', min: 3, max: 10 }));
    return json({ departures: [...dates, ...other, ...gone].map((d) => {
      const leads = results.filter((r) => r.departure === d.id);
      return { ...d, leads, progress: progress(leads.filter((l) => l.status === 'joined').length, d.min, d.max) };
    }) });
  }

  const id = url.pathname.match(/^\/api\/admin\/leads\/(\d+)$/)?.[1];
  if (id && request.method === 'PATCH') {
    if (foreign) return json({ ok: false, error: 'origin' }, 403);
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
      return out.meta.changes ? json({ ok: true }) : json({ ok: false, error: 'not found' }, 404);
    } catch (e) {
      if (e instanceof InputError || e instanceof SyntaxError) return json({ ok: false, error: 'input' }, 400);
      console.error('lead update failed', String(e));
      return json({ ok: false, error: 'server' }, 500);
    }
  }
  return json({ ok: false, error: 'not found' }, 404);
}
