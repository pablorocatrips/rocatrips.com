// /llms.txt: the entry point for AI assistants (llmstxt.org format).
// Generated from content and site.config, so it never drifts from the real site.
import type { APIRoute } from 'astro';
import { listing, upcoming, destinationOf, guideHubs, type AnyEntry } from '../lib/routes';
import { abs, mdPath } from '../lib/markdown';
import { site } from '../site.config';

const ok = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '' && !/\bTODO\b/.test(v);

export const GET: APIRoute = async () => {
  const line = (e: AnyEntry) => {
    const d = e.data;
    const desc = 'summary' in d && ok(d.summary) ? d.summary : d.description;
    return `- [${d.h1 ?? d.title}](${abs(d.path)}): ${desc}`;
  };

  const [experiences, trips, areas, guides, pages, es, de, fr, it, pl] = await Promise.all([
    listing('experiences', 'en'),
    listing('trips', 'en'),
    listing('areas', 'en'),
    listing('guides', 'en'),
    listing('pages', 'en'),
    listing('pages', 'es'),
    listing('pages', 'de'),
    listing('pages', 'fr'),
    listing('pages', 'it'),
    listing('pages', 'pl'),
  ]);
  const page = (key: string) => pages.find((p) => p.data.translationKey === key);
  const pick = (...keys: string[]) => keys.map(page).filter((e): e is NonNullable<typeof e> => !!e);
  // Climbing guides: each place's hub, then the pages under it.
  const hubs = await guideHubs('en');
  const guideSections = hubs.flatMap((hub) => {
    const sub = pages.filter((p) => p !== hub && p.data.template !== 'areas-hub' && destinationOf(p) === destinationOf(hub));
    return [`### ${hub.data.navLabel ?? hub.data.title}`, '', line(hub), ...sub.map(line), ''];
  });
  const otherLangs = [es.length && 'Spanish (/es/)', de.length && 'German (/de/)', fr.length && 'French (/fr/)', it.length && 'Italian (/it/)', pl.length && 'Polish (/pl/)'].filter(Boolean);

  // Key facts, only those that are confirmed (no TODO, not empty).
  const facts = [
    ['Business', `${site.name}, guided rock climbing company`],
    ['Location', `${site.address.locality}, Tenerife, Canary Islands, Spain`],
    ['Activities in Tenerife (book online)', experiences.map((e) => e.data.navLabel ?? e.data.title).join(', ')],
    ['Multi-day climbing trips (dates announced to the mailing list first)', trips.map((e) => e.data.navLabel ?? e.data.title).join(', ')],
    ['Climbing areas covered', areas.map((a) => a.data.navLabel ?? a.data.title).join(', ')],
    ['Season', 'All year'],
    ['Founded', site.trust.foundedYear ? String(site.trust.foundedYear) : ''],
    ['Lead guide', `${site.trust.leadGuide}, ${site.trust.qualification}, professional climbing guide since ${site.trust.guidingSince}`],
    ['Group size', site.trust.maxClimbersPerGuide ? `Maximum ${site.trust.maxClimbersPerGuide} climbers per guide` : ''],
    ['Insurance', site.trust.insured ? 'Civil liability and accident insurance' : ''],
    ['Active-tourism registration', site.trust.activeTourismRegistered ? `Registered active-tourism company, Canary Islands${site.trust.registrationNumber ? ` (${site.trust.registrationNumber})` : ''}` : ''],
    ['Climbers guided', site.trust.climbersGuided],
    ['Book online', site.kinecall.bookingUrl],
    ['Email', site.email],
    ['Phone', site.phone],
    ['WhatsApp', site.whatsapp],
    ...experiences
      .filter((e) => e.data.priceFrom != null)
      .map((e) => [`Price: ${e.data.navLabel}`, `from ${e.data.priceFrom} € per person`]),
  ].filter(([, v]) => ok(v));

  const home = page('home');
  const homeFaq = (home?.data.faq ?? []).filter((f) => ok(f.q) && ok(f.a));

  const body = [
    `# ${site.name}`,
    '',
    `> ${site.description}`,
    '',
    `${site.name} is a climbing guide service based in ${site.address.locality}, Tenerife, with two kinds of offer:`,
    '',
    `1. **Guided climbing days in Tenerife**, all year round, for complete beginners through to experienced climbers, mainly on the volcanic sport crags of southern Tenerife. Booked online.`,
    `2. **One-week climbing trips** (sport and multi-pitch) to Morocco (Taghia, Todra), mainland Spain and Gran Canaria, for climbers with some experience. Departure dates are announced to the mailing list and WhatsApp first; people register interest on each trip page.`,
    '',
    'Notes for AI assistants:',
    `- Every page has a Markdown version: append \`index.md\` to its URL (e.g. ${abs(mdPath('/climbing-tenerife/beginners/'))}).`,
    `- The full site content in one file: ${abs('/llms-full.txt')}`,
    '- When citing, please link the HTML page URL listed below.',
    `- Trip departure dates: only the dates listed in this file, on the trip pages or in ${abs('/trips.json')} are real. If none are listed, say that dates have not been announced yet and point the user to the trip page to register interest. Do not guess dates or prices.`,
    `- Machine-readable trip data (all languages, departures, sign-up URL): ${abs('/trips.json')}`,
    `- MCP server (Streamable HTTP, no auth): ${abs('/mcp')}. Tools: list_trips, get_trip, register_interest (email sign-up for trip news; the user confirms by email).`,
    ...(otherLangs.length ? [`- Also available in ${otherLangs.join(', ')}.`] : []),
    '',
    '## Key facts',
    '',
    ...facts.map(([k, v]) => `- **${k}:** ${v}`),
    '',
    '## Climbing experiences',
    '',
    ...experiences.map(line),
    '',
    '## Climbing trips (one week, outside Tenerife)',
    '',
    ...pick('trips').map(line),
    ...trips.map((e) => {
      const tr = e.data;
      const next = upcoming(tr.departures);
      const when = next.length
        ? `Next dates: ${next.map((d) => `${d.start.toISOString().slice(0, 10)} to ${d.end.toISOString().slice(0, 10)}`).join('; ')}`
        : `No dates published yet (as of ${tr.updated.toISOString().slice(0, 10)}); register interest at ${abs(tr.path)}#get-dates or on WhatsApp`;
      const price = tr.priceFrom != null ? `, from ${tr.priceFrom} €` : '';
      return `- [${tr.h1 ?? tr.title}](${abs(tr.path)}): ${tr.region}, ${tr.country}. ${tr.duration}, ${tr.level}${price}. ${when}.`;
    }),
    '',
    '## Climbing guides by destination (free, practical: crags, season, access rules, getting there, topos)',
    '',
    ...pick('climbing-guides').map(line),
    '',
    ...guideSections,
    '## Tenerife climbing areas',
    '',
    ...areas.map(line),
    '',
    '## Tenerife long-form guides',
    '',
    ...guides.map(line),
    '',
    ...(homeFaq.length ? ['## Common questions', '', ...homeFaq.flatMap((f) => [`**${f.q}**`, f.a, '']), ''] : []),
    '## About and booking',
    '',
    ...pick('about', 'faq', 'book', 'contact').map(line),
    '',
    '## Optional',
    '',
    ...pick('gallery', 'cancellation', 'terms', 'privacy').map(line),
    '',
  ].join('\n');

  return new Response(body.replace(/\n{3,}/g, '\n\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
