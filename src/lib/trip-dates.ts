// Every published trip date, in order: the one source for the calendar, the
// next-trip banner, buttons, sticky bar and the trip plan form.
// People who have joined are counted by hand in src/data/joined.json; the status
// text follows from that number.
import type { CollectionEntry } from 'astro:content';
import joinedCounts from '../data/joined.json';
import type { Locale } from '../i18n';
import { put, tripText } from '../i18n-trips';
import { departureId, listing, upcoming } from './routes';

export interface TripDate {
  id: string; trip: CollectionEntry<'trips'>; name: string; where: string; start: Date;
  dates: string; nights: string; href: string; state: 'open' | 'on' | 'full'; status: string; cta: string; joined: number; min: number; max: number;
}

export async function tripDates(lang: Locale, tripKey?: string): Promise<TripDate[]> {
  const x = tripText[lang];
  const fmt = new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const trips = (await listing('trips', lang)).filter((e) => !tripKey || e.data.translationKey === tripKey);
  return trips.flatMap((trip) => upcoming(trip.data.departures).map((d): TripDate => {
    const id = departureId(trip.data.translationKey.replace(/^trip-/, ''), d);
    const joined = (joinedCounts as Record<string, number>)[id] ?? 0;
    const need = d.min - joined;
    const left = d.max - joined;
    const state = left <= 0 ? 'full' : need <= 0 ? 'on' : 'open';
    return {
      id, trip, joined, min: d.min, max: d.max, state, start: d.start,
      name: d.place?.split(' (')[0] ?? (trip.data.navLabel ?? trip.data.title).split(': ').pop()!,
      where: d.place ? `${d.place.match(/\((.+)\)/)?.[1] ?? trip.data.region}, ${trip.data.country}` : trip.data.country,
      dates: fmt.formatRange(d.start, d.end),
      nights: put(x.nights, { n: Math.round((+d.end - +d.start) / 864e5) }),
      href: `${trip.data.path}#get-dates`,
      status: state === 'full' ? x.stateFull : state === 'on' ? put(x.stateOn, { n: left }) : joined === 0 ? put(x.stateOpen, { min: d.min, max: d.max }) : need === 1 ? x.stateOne : put(x.stateMore, { joined, n: need }),
      cta: state === 'full' ? x.waitlist : x.cta,
    };
  })).sort((a, b) => +a.start - +b.start);
}
