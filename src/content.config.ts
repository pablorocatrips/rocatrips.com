import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { destinations } from './lib/destinations';

// Places with a climbing guide (see src/lib/destinations.ts).
const destination = z.enum(destinations);

// Every routable entry carries its own URL (`path`) and a `translationKey` that
// links the same page across languages (used for hreflang + language switcher).
const base = {
  lang: z.enum(['en', 'es', 'de', 'fr', 'it', 'pl']),
  path: z.string().regex(/^\/(.*\/)?$/, 'path must start and end with "/"'),
  translationKey: z.string(),
  title: z.string(), // <title> — primary keyword first, max ~60 chars
  h1: z.string().optional(), // defaults to title
  description: z.string().max(170), // meta description
  navLabel: z.string().optional(), // short label for nav/breadcrumbs
  updated: z.coerce.date(),
  draft: z.boolean().default(false),
  order: z.number().default(100),
  // `group` is optional; when present the FAQ renders under group headings.
  faq: z.array(z.object({ q: z.string(), a: z.string(), group: z.string().optional() })).default([]),
};

const pages = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/pages' }),
  schema: z.object({
    ...base,
    // Which listing (if any) the page renders under its body.
    summary: z.string().optional(), // optional lead paragraph shown under the h1
    // guides-hub: /climbing-guides/ (one card per destination guide);
    // destination-hub: one place's guide (Tenerife, Taghia…), listing the pages under its path.
    // reports-hub: /climbing-trips/past-trips/, one card per trip report.
    template: z.enum(['home', 'experiences-hub', 'trips-hub', 'areas-hub', 'guides-hub', 'destination-hub', 'reports-hub', 'basic']).default('basic'),
    destination: destination.optional(), // on destination hubs; pages under a hub's path inherit it
    cta: z.boolean().default(true), // show the "climb with Rocatrips" block
    noindex: z.boolean().default(false), // utility pages (e.g. newsletter confirmed): noindex + left out of the sitemap
    image: z.string().optional(), // photo name in src/assets/photos (see src/lib/images.ts)
    gallery: z.array(z.string()).default([]), // photo grid under the body
    // Trip reports (past trips): the trip's translationKey and when it ran ("May 2025").
    // A report sells its trip like a guide page does, and is listed on the trip page,
    // the place's climbing guide and the past trips hub.
    trip: z.string().optional(),
    tripDate: z.string().optional(),
    // Home-style visual sections. Also emitted in the Markdown twin, so keep the
    // wording self-contained (no links inside `text`; use `href`).
    stats: z.array(z.object({ value: z.string(), label: z.string() })).default([]),
    sections: z
      .array(
        z.object({
          id: z.string(), // where the template places it: 'tenerife' | 'why-us'
          heading: z.string(),
          intro: z.string().optional(),
          items: z.array(z.object({ title: z.string(), text: z.string(), image: z.string().optional(), href: z.string().optional() })),
          link: z.object({ label: z.string(), href: z.string() }).optional(),
        }),
      )
      .default([]),
  }),
});

const experiences = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/experiences' }),
  schema: z.object({
    ...base,
    summary: z.string(), // 1–2 sentence direct answer, shown at top and in cards
    level: z.enum(['beginner', 'intermediate', 'advanced', 'intermediate-advanced', 'all']),
    duration: z.string(), // e.g. "4 hours"
    durationISO: z.string().optional(), // e.g. "PT4H" for schema.org
    durationShort: z.string().optional(), // big number in the facts card, e.g. "4–6½ h" (else hours from durationISO)
    gearIncluded: z.boolean().default(true), // "All gear included" tag in the facts card
    priceFrom: z.number().nullable().default(null), // EUR per person; null = from `prices`, else on request
    // Price options shown in "What it costs" (ExpPrices.astro): `one` = one climber alone,
    // `two` = per person when two climb. `pricesNote`: a line under them (e.g. multi-day on request).
    prices: z.array(z.object({ label: z.string(), one: z.number(), two: z.number() })).default([]),
    pricesNote: z.string().optional(),
    groupSize: z.string().optional(),
    languages: z.array(z.string()).default(['English', 'Spanish']),
    meetingPoint: z.string().optional(),
    season: z.string().optional(),
    requirements: z.array(z.string()).default([]), // prerequisites ("Voraussetzungen")
    includes: z.array(z.string()).default([]),
    bring: z.array(z.string()).default([]),
    // Individual courses offered on the page (see Courses.astro). `prices`: one line per group size.
    coursesHeading: z.string().optional(), // heading above `courses` (default: "Our courses")
    courses: z
      .array(z.object({ id: z.string(), title: z.string(), text: z.string(), points: z.array(z.string()).default([]), duration: z.string().optional(), prices: z.array(z.string()).default([]), image: z.string().optional(), gallery: z.array(z.string()).default([]) }))
      .default([]),
    areas: z.array(z.string()).default([]), // area translationKeys
    related: z.array(z.string()).default([]), // experience translationKeys
    kinecallUrl: z.url().optional(), // deep link; falls back to site default
    image: z.string().optional(), // TODO: hero photo path once photos arrive
  }).transform((d) => ({ ...d, priceFrom: d.priceFrom ?? (d.prices.length ? Math.min(...d.prices.map((p) => p.two)) : null) })),
});

// Multi-day climbing trips outside Tenerife (/climbing-trips/<id>/). Their job is
// lead capture: no "Book now" until a departure with real dates exists.
const trips = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/trips' }),
  schema: z.object({
    ...base,
    summary: z.string(),
    country: z.string(),
    region: z.string(),
    destinationGroup: z.enum(['morocco', 'spain', 'canaries']),
    level: z.enum(['beginner', 'intermediate', 'advanced', 'intermediate-advanced', 'all']),
    duration: z.string(),
    durationISO: z.string().optional(),
    priceFrom: z.number().nullable().default(null), // EUR per person; null = announced with the dates
    groupSize: z.string().optional(),
    languages: z.array(z.string()).default([]),
    bestSeason: z.string().optional(),
    meetingPoint: z.string().optional(),
    image: z.string().optional(),
    gallery: z.array(z.string()).default([]),
    itinerary: z.array(z.string()).default([]), // one line per day
    requirements: z.array(z.string()).default([]),
    includes: z.array(z.string()).default([]),
    notIncluded: z.array(z.string()).default([]),
    // Only real, announced dates. Past ones are hidden at build time (weekly rebuild).
    departures: z
      .array(
        z.object({
          start: z.coerce.date(),
          end: z.coerce.date(),
          place: z.string().optional(), // when it differs from the trip page, e.g. "Chulilla (Valencia)"
          min: z.number().default(2), // climbers needed to confirm the date
          max: z.number().default(6),
          price: z.number().optional(), // EUR per person
          status: z.enum(['open', 'few', 'guaranteed', 'full']).default('open'),
          bookUrl: z.url().optional(), // "Reserve your spot" target; WhatsApp when missing
        }),
      )
      .default([]),
    related: z.array(z.string()).default([]), // trip translationKeys
  }),
});

const areas = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/areas' }),
  schema: z.object({
    ...base,
    summary: z.string(),
    region: z.string(),
    routes: z.string().optional(), // e.g. "250+ bolted routes"
    grades: z.string().optional(), // e.g. "4 to 8b"
    style: z.array(z.string()).default([]),
    approach: z.string().optional(),
    altitude: z.string().optional(),
    aspect: z.string().optional(),
    permit: z.boolean().default(false), // true → permit/reservation needed before climbing
    bestSeason: z.string().optional(),
    access: z.string().optional(), // permits / restrictions
    geo: z.object({ lat: z.number(), lng: z.number() }).optional(),
    links: z.array(z.object({ label: z.string(), url: z.url() })).default([]),
    experiences: z.array(z.string()).default([]),
    image: z.string().optional(),
    destination: destination.default('tenerife'),
  }),
});

const guides = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/guides' }),
  schema: z.object({
    ...base,
    summary: z.string(),
    published: z.coerce.date(),
    author: z.string().default('Rocatrips'),
    related: z.array(z.string()).default([]),
    image: z.string().optional(),
    destination: destination.default('tenerife'),
  }),
});

export const collections = { pages, experiences, trips, areas, guides };
