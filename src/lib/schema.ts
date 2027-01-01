// JSON-LD builders (schema.org). Only emit facts that are true and visible on the page.
import { site } from '../site.config';
import { upcoming, destinationOf, type AnyEntry } from './routes';
import { destinationPlace } from './destinations';

const abs = (path: string) => new URL(path, site.url).toString();

export function organization() {
  return {
    '@context': 'https://schema.org',
    '@type': ['LocalBusiness', 'SportsActivityLocation'],
    '@id': `${site.url}/#org`,
    name: site.name,
    description: site.description,
    url: site.url,
    email: site.email || undefined,
    telephone: site.phone || undefined,
    address: {
      '@type': 'PostalAddress',
      addressLocality: site.address.locality,
      addressRegion: site.address.region,
      addressCountry: site.address.country,
    },
    geo: { '@type': 'GeoCoordinates', latitude: site.geo.lat, longitude: site.geo.lng },
    // Guided days in Tenerife; multi-day trips in Morocco, mainland Spain and Gran Canaria.
    areaServed: [
      { '@type': 'Place', name: 'Tenerife, Canary Islands, Spain' },
      ...Object.entries(destinationPlace)
        .filter(([k]) => k !== 'tenerife')
        .map(([, p]) => ({ '@type': 'Place', name: `${p.name}, ${p.region}, ${p.country}` })),
      { '@type': 'Country', name: 'Spain' },
      { '@type': 'Country', name: 'Morocco' },
    ],
    ...(site.trust.foundedYear ? { foundingDate: String(site.trust.foundedYear) } : {}),
    sameAs: Object.values(site.social).filter(Boolean),
  };
}

export function breadcrumbList(trail: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t.name, item: abs(t.path) })),
  };
}

export function faqPage(faq: { q: string; a: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };
}

const availability = { open: 'InStock', guaranteed: 'InStock', few: 'LimitedAvailability', full: 'SoldOut' } as const;

/** `trips`: the trips listed on the trips hub (for its ItemList). */
export function forEntry(entry: AnyEntry, bookUrl: string, trips: AnyEntry[] = []): object[] {
  const d = entry.data;
  const out: object[] = [];
  if (entry.collection === 'trips') {
    const tr = entry.data;
    const name = d.h1 ?? d.title;
    const dates = upcoming(tr.departures);
    const offer = (dep: (typeof dates)[number]) => ({
      '@type': 'Offer',
      ...(dep.price != null || tr.priceFrom != null ? { price: dep.price ?? tr.priceFrom, priceCurrency: 'EUR' } : {}),
      availability: `https://schema.org/${availability[dep.status]}`,
      url: `${abs(d.path)}#get-dates`,
    });
    out.push({
      '@context': 'https://schema.org',
      '@type': 'TouristTrip',
      name,
      description: tr.summary,
      url: abs(d.path),
      inLanguage: d.lang,
      touristType: tr.level,
      provider: { '@id': `${site.url}/#org` },
      ...(tr.durationISO ? { duration: tr.durationISO } : {}),
      ...(tr.itinerary.length
        ? {
            itinerary: {
              '@type': 'ItemList',
              numberOfItems: tr.itinerary.length,
              itemListElement: tr.itinerary.map((day, i) => ({ '@type': 'ListItem', position: i + 1, name: day })),
            },
          }
        : {}),
      // Only real, announced dates become offers: no availability is claimed for undated trips.
      ...(dates.length ? { offers: dates.map(offer) } : {}),
    });
    for (const dep of dates) {
      out.push({
        '@context': 'https://schema.org',
        '@type': 'Event',
        name: `${name} (${dep.start.toISOString().slice(0, 10)})`,
        description: tr.summary,
        url: `${abs(d.path)}#get-dates`,
        startDate: dep.start.toISOString().slice(0, 10),
        endDate: dep.end.toISOString().slice(0, 10),
        eventStatus: 'https://schema.org/EventScheduled',
        eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
        location: { '@type': 'Place', name: `${tr.region}, ${tr.country}`, address: { '@type': 'PostalAddress', addressRegion: tr.region, addressCountry: tr.country } },
        organizer: { '@id': `${site.url}/#org` },
        offers: offer(dep),
      });
    }
  }
  if (trips.length) {
    out.push({
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: d.h1 ?? d.title,
      itemListElement: trips.map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t.data.h1 ?? t.data.title, url: abs(t.data.path) })),
    });
  }
  if (entry.collection === 'experiences') {
    const e = entry.data as Extract<AnyEntry, { collection: 'experiences' }>['data'];
    out.push({
      '@context': 'https://schema.org',
      '@type': 'TouristTrip',
      name: d.h1 ?? d.title,
      description: e.summary,
      url: abs(d.path),
      inLanguage: d.lang,
      touristType: e.level,
      provider: { '@id': `${site.url}/#org` },
      ...(e.durationISO ? { duration: e.durationISO } : {}),
      ...(e.prices.length > 0
        ? {
            // lowest: per person when two climb; highest: one climber alone.
            offers: {
              '@type': 'AggregateOffer',
              lowPrice: Math.min(...e.prices.map((p) => p.two)),
              highPrice: Math.max(...e.prices.map((p) => p.one)),
              offerCount: e.prices.length,
              priceCurrency: 'EUR',
              url: bookUrl,
              availability: 'https://schema.org/InStock',
            },
          }
        : e.priceFrom != null
        ? {
            offers: {
              '@type': 'Offer',
              price: e.priceFrom,
              priceCurrency: 'EUR',
              url: bookUrl,
              availability: 'https://schema.org/InStock',
            },
          }
        : {}),
    });
  }
  if (entry.collection === 'areas') {
    const a = entry.data as Extract<AnyEntry, { collection: 'areas' }>['data'];
    out.push({
      '@context': 'https://schema.org',
      '@type': 'TouristAttraction',
      name: d.h1 ?? d.title,
      description: a.summary,
      url: abs(d.path),
      ...(a.geo ? { geo: { '@type': 'GeoCoordinates', latitude: a.geo.lat, longitude: a.geo.lng } } : {}),
      containedInPlace: { '@type': 'Place', name: 'Tenerife' },
    });
  }
  if (entry.collection === 'guides') {
    const g = entry.data as Extract<AnyEntry, { collection: 'guides' }>['data'];
    out.push({
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: d.h1 ?? d.title,
      description: g.summary,
      datePublished: g.published.toISOString(),
      dateModified: d.updated.toISOString(),
      inLanguage: d.lang,
      author: { '@type': 'Organization', name: g.author },
      publisher: { '@id': `${site.url}/#org` },
      mainEntityOfPage: abs(d.path),
    });
  }
  // Climbing guide pages: the hub describes the place; the pages under it are articles about it.
  const dest = destinationOf(entry);
  if (entry.collection === 'pages' && dest && entry.data.template !== 'areas-hub') {
    const p = destinationPlace[dest];
    const place = {
      '@type': 'TouristDestination',
      name: p.name,
      touristType: 'Rock climbers',
      ...(p.geo ? { geo: { '@type': 'GeoCoordinates', latitude: p.geo.lat, longitude: p.geo.lng } } : {}),
      containedInPlace: { '@type': 'Place', name: `${p.region}, ${p.country}` },
    };
    if (entry.data.template === 'destination-hub') {
      out.push({ '@context': 'https://schema.org', ...place, description: entry.data.summary ?? d.description, url: abs(d.path) });
    } else {
      out.push({
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: d.h1 ?? d.title,
        description: d.description,
        dateModified: d.updated.toISOString(),
        inLanguage: d.lang,
        author: { '@id': `${site.url}/#org` },
        publisher: { '@id': `${site.url}/#org` },
        mainEntityOfPage: abs(d.path),
        about: place,
      });
    }
  }
  // Trip reports: an article about a trip we ran.
  if (entry.collection === 'pages' && entry.data.trip) {
    out.push({
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: d.h1 ?? d.title,
      description: d.description,
      dateModified: d.updated.toISOString(),
      inLanguage: d.lang,
      author: { '@id': `${site.url}/#org` },
      publisher: { '@id': `${site.url}/#org` },
      mainEntityOfPage: abs(d.path),
    });
  }
  if (d.faq.length) out.push(faqPage(d.faq));
  return out;
}
