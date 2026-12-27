import { getCollection, type CollectionEntry } from 'astro:content';
import { defaultLocale, hiddenLocales, type Locale } from '../i18n';
import { destinationTrip, guideHubKey, type Destination } from './destinations';

export type Kind = 'pages' | 'experiences' | 'trips' | 'areas' | 'guides';
export type AnyEntry =
  | CollectionEntry<'pages'>
  | CollectionEntry<'experiences'>
  | CollectionEntry<'trips'>
  | CollectionEntry<'areas'>
  | CollectionEntry<'guides'>;

let cache: AnyEntry[] | null = null;
// Which climbing guide (destination) each entry belongs to; filled by allEntries().
const destOf = new WeakMap<AnyEntry, Destination>();

/** All published entries across collections. */
export async function allEntries(): Promise<AnyEntry[]> {
  if (cache) return cache;
  const published = ({ data }: { data: { draft: boolean } }) => import.meta.env.DEV || !data.draft;
  const lists = await Promise.all([
    getCollection('pages', published),
    getCollection('experiences', published),
    getCollection('trips', published),
    getCollection('areas', published),
    getCollection('guides', published),
  ]);
  const entries = (lists.flat() as AnyEntry[]).filter((e) => !hiddenLocales.includes(e.data.lang));

  // Fail the build on duplicate URLs or duplicate lang+key pairs.
  const seenPath = new Map<string, string>();
  const seenKey = new Map<string, string>();
  for (const e of entries) {
    const id = `${e.collection}/${e.id}`;
    const k = `${e.data.lang}:${e.data.translationKey}`;
    if (seenPath.has(e.data.path)) throw new Error(`Duplicate path ${e.data.path}: ${id} and ${seenPath.get(e.data.path)}`);
    if (seenKey.has(k)) throw new Error(`Duplicate translationKey ${k}: ${id} and ${seenKey.get(k)}`);
    seenPath.set(e.data.path, id);
    seenKey.set(k, id);
    if (e.data.lang !== defaultLocale && !e.data.path.startsWith(`/${e.data.lang}/`))
      throw new Error(`${id}: ${e.data.lang} paths must start with /${e.data.lang}/`);
  }
  // Destination: areas and guides say it in their frontmatter; pages either set it
  // (destination hubs) or sit under a destination hub's path and inherit it.
  const hubs = entries.filter((e): e is CollectionEntry<'pages'> => e.collection === 'pages' && e.data.template === 'destination-hub' && !!e.data.destination);
  for (const e of entries) {
    const own = 'destination' in e.data ? e.data.destination : undefined;
    const dest =
      own ??
      (e.collection === 'pages'
        ? hubs.find((h) => h.data.lang === e.data.lang && e.data.path.startsWith(h.data.path))?.data.destination
        : undefined);
    if (dest) destOf.set(e, dest as Destination);
  }
  cache = entries;
  return entries;
}

/** The climbing guide (place) an entry belongs to, if any. Call after allEntries(). */
export function destinationOf(entry: AnyEntry): Destination | undefined {
  return destOf.get(entry);
}

/** Every destination guide hub in this language (Tenerife, Taghia…), in menu order. */
export async function guideHubs(lang: Locale) {
  return (await listing('pages', lang)).filter((p) => p.data.template === 'destination-hub');
}

/** A place's guide hub in this language. */
export async function guideHub(dest: Destination, lang: Locale) {
  return byKey(guideHubKey(dest), lang);
}

/** The trip a place's guide sells, in this language (none for Tenerife). */
export async function tripFor(dest: Destination | undefined, lang: Locale) {
  const key = dest ? destinationTrip[dest] : null;
  const e = key ? await byKey(key, lang) : undefined;
  return e?.collection === 'trips' ? (e as CollectionEntry<'trips'>) : undefined;
}

export async function byKey(key: string, lang: Locale): Promise<AnyEntry | undefined> {
  const entries = await allEntries();
  return (
    entries.find((e) => e.data.translationKey === key && e.data.lang === lang) ??
    entries.find((e) => e.data.translationKey === key && e.data.lang === defaultLocale)
  );
}

/** Same page in every available language (for hreflang + language switcher). */
export async function translations(entry: AnyEntry): Promise<AnyEntry[]> {
  const entries = await allEntries();
  return entries.filter((e) => e.data.translationKey === entry.data.translationKey);
}

export async function listing<K extends Kind>(kind: K, lang: Locale) {
  const entries = await allEntries();
  return entries
    .filter((e) => e.collection === kind && e.data.lang === lang)
    .sort((a, b) => a.data.order - b.data.order || a.data.title.localeCompare(b.data.title)) as Extract<
    AnyEntry,
    { collection: K }
  >[];
}

/** Breadcrumb trail built from URL segments that exist as pages. */
export async function breadcrumbs(entry: AnyEntry): Promise<{ name: string; path: string }[]> {
  const entries = await allEntries();
  const segs = entry.data.path.split('/').filter(Boolean);
  const trail: { name: string; path: string }[] = [];
  const homePath = entry.data.lang === defaultLocale ? '/' : `/${entry.data.lang}/`;
  const home = entries.find((e) => e.data.path === homePath);
  if (home) trail.push({ name: home.data.navLabel ?? 'Home', path: homePath });
  let acc = '/';
  for (const s of segs) {
    acc += `${s}/`;
    if (acc === homePath) continue;
    const hit = entries.find((e) => e.data.path === acc);
    if (hit) trail.push({ name: hit.data.navLabel ?? hit.data.title, path: acc });
  }
  return trail;
}

export function bookingUrl(entry: AnyEntry, fallback: string): string {
  const url = entry.collection === 'experiences' && entry.data.kinecallUrl ? entry.data.kinecallUrl : fallback;
  // UTM tags so bookings can be attributed to pages in Kinecall / analytics.
  const u = new URL(url);
  u.searchParams.set('utm_source', 'rocatrips.com');
  u.searchParams.set('utm_medium', 'website');
  u.searchParams.set('utm_campaign', entry.data.translationKey);
  return u.toString();
}

/**
 * Which business a page sells, so CTAs never mix them up:
 * - tenerife: guided days, booked on Kinecall ("Book now")
 * - trips: multi-day trips, lead capture ("Notify me of the next trip")
 * - neutral: everything else (Tenerife areas, guides, planning, about, legal…)
 * Guides to the trip destinations (Taghia, Todra…) sell their trip, so they are `trips`.
 */
export type Section = 'tenerife' | 'trips' | 'neutral';
export function sectionOf(entry: AnyEntry): Section {
  if (entry.collection === 'trips' || entry.data.translationKey === 'trips') return 'trips';
  if (entry.collection === 'pages' && (entry.data.trip || entry.data.template === 'reports-hub')) return 'trips';
  const dest = destinationOf(entry);
  if (dest && dest !== 'tenerife') return 'trips';
  if (entry.collection === 'experiences' || ['home', 'experiences', 'book'].includes(entry.data.translationKey)) return 'tenerife';
  return 'neutral';
}

type Departure = CollectionEntry<'trips'>['data']['departures'][number];
/** Departures that haven't started yet, soonest first (evaluated at build time). */
/** Stable id of one trip date, e.g. "chulilla-2027-02-13". Leads are stored under it. */
export const departureId = (trip: string, d: Departure) =>
  `${d.place ? d.place.split(' (')[0].toLowerCase().replace(/[^a-z]+/g, '-') : trip}-${d.start.toISOString().slice(0, 10)}`;
/** We confirm or cancel 30 days before the start. */
export const decideBy = (d: Departure) => new Date(+d.start - 30 * 864e5);

export function upcoming(departures: Departure[], now = new Date()): Departure[] {
  const today = new Date(now.toISOString().slice(0, 10));
  return departures.filter((d) => d.start >= today).sort((a, b) => +a.start - +b.start);
}
