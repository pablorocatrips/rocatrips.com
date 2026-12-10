// /trips.json: every climbing trip with its upcoming departures, for AI
// assistants and agents (linked from /llms.txt and the trips hub).
import type { APIRoute } from 'astro';
import { tripsFeed } from '../lib/trips-feed';

export const GET: APIRoute = async () =>
  new Response(JSON.stringify(await tripsFeed(), null, 2), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
