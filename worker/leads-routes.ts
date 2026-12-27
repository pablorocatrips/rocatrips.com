// Storage for trip leads, shared by the public Worker (index.ts, which only adds leads)
// and the panel's own Worker (admin.ts).
import { otherDatesSignup, otherId, parseLead, type LeadInput } from './leads.ts';

export interface Stmt { bind(...v: unknown[]): Stmt; run(): Promise<{ meta: { changes: number } }>; all<T>(): Promise<{ results: T[] }> }
export interface LeadsEnv {
  DB?: { prepare(sql: string): Stmt };
}
export interface TripDate { id: string; trip: string; name: string; start: string; end: string; decideBy: string; min: number; max: number }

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

interface FeedDates { trips: { id: string; name: Record<string, string>; departures: { id: string; place: string | null; start: string; end: string; decideBy: string; min: number; max: number }[] }[] }
/** The published dates in trips.json, soonest first. */
export const datesIn = (feed: FeedDates): TripDate[] => feed.trips
  .flatMap((t) => t.departures.map((d) => ({ id: d.id, trip: t.id, name: d.place ?? t.name.en, start: d.start, end: d.end, decideBy: d.decideBy, min: d.min, max: d.max })))
  .sort((a, b) => a.start.localeCompare(b.start));
