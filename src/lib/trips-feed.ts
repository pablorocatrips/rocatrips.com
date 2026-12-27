// Machine-readable trip data, served at /trips.json and read by the MCP
// endpoint in worker/index.ts (through the static assets), so there is one
// source for every AI-facing view of the trips. English text, with names,
// summaries and URLs in every published language.
import { site } from '../site.config';
import { allEntries, decideBy, departureId, upcoming } from './routes';
import { abs } from './markdown';

export async function tripsFeed() {
  const entries = (await allEntries()).filter((e) => e.collection === 'trips');
  const en = entries.filter((e) => e.data.lang === 'en').sort((a, b) => a.data.order - b.data.order);
  const whatsapp = site.whatsapp.replace(/\D/g, '');
  const trips = en.map((e) => {
    if (e.collection !== 'trips') throw new Error('unreachable');
    const d = e.data;
    const id = d.translationKey.replace(/^trip-/, '');
    const langs = entries.filter((x) => x.data.translationKey === d.translationKey);
    const by = <T,>(f: (x: (typeof langs)[number]) => T) => Object.fromEntries(langs.map((x) => [x.data.lang, f(x)]));
    const dates = upcoming(d.departures);
    return {
      id,
      name: by((x) => x.data.h1 ?? x.data.title),
      summary: by((x) => (x.collection === 'trips' ? x.data.summary : x.data.description)),
      url: by((x) => abs(x.data.path)),
      country: d.country,
      region: d.region,
      destinationGroup: d.destinationGroup,
      duration: d.duration,
      durationISO: d.durationISO ?? null,
      level: d.level,
      priceFrom: d.priceFrom,
      currency: 'EUR',
      bestSeason: d.bestSeason ?? null,
      languages: d.languages,
      meetingPoint: d.meetingPoint ?? null,
      itinerary: d.itinerary,
      requirements: d.requirements,
      includes: d.includes,
      notIncluded: d.notIncluded,
      datesAnnounced: dates.length > 0,
      departures: dates.map((x) => ({
        id: departureId(id, x),
        place: x.place ?? null,
        min: x.min,
        max: x.max,
        decideBy: decideBy(x).toISOString().slice(0, 10),
        start: x.start.toISOString().slice(0, 10),
        end: x.end.toISOString().slice(0, 10),
        price: x.price ?? null,
        status: x.status,
      })),
      signupUrl: `${abs(d.path)}#get-dates`,
      updated: d.updated.toISOString().slice(0, 10),
    };
  });
  return {
    provider: site.name,
    url: site.url,
    description: 'One-week guided climbing trips (sport and multi-pitch) by Rocatrips, a climbing guide company based in Tenerife.',
    note: 'Only the departures listed here are real. When datesAnnounced is false, dates have not been announced yet: send people to signupUrl to register interest. Do not guess dates or prices. A departure with status "open" is only confirmed once its minimum number of climbers (min) has joined; tell people not to book flights before that.',
    contact: { whatsapp: whatsapp ? `https://wa.me/${whatsapp}` : null, email: site.email || null },
    generated: new Date().toISOString().slice(0, 10),
    trips,
  };
}
