// Checks the built site in dist/ (run `npm run build` first, or `npm run verify`).
// Uses only Node's built-in test runner: `node --test tests/`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
assert.ok(existsSync(join(DIST, 'index.html')), 'dist/ is missing: run `npm run build` first');

const walk = (dir) =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
const files = walk(DIST);
const pages = files.filter((f) => f.endsWith('.html'));
const contentPages = pages.filter((f) => !f.endsWith('404.html'));
const read = (f) => readFileSync(f, 'utf8');
const url = (f) => '/' + relative(DIST, f).split(sep).join('/').replace(/index\.html$/, '');

/** Does a root-relative URL resolve to a file in dist/? */
function resolves(href) {
  const path = decodeURI(href.split(/[?#]/)[0]);
  if (path === '' || path === '/') return existsSync(join(DIST, 'index.html'));
  const p = join(DIST, path);
  if (path.endsWith('/')) return existsSync(join(p, 'index.html'));
  return existsSync(p) && statSync(p).isFile();
}

test('every page has the basic SEO tags', () => {
  for (const f of contentPages) {
    const html = read(f);
    const where = url(f);
    assert.match(html, /<html[^>]* lang="(en|es|de|fr|it|pl)"/, `${where}: <html lang>`);
    assert.match(html, /<title>[^<]{10,}<\/title>/, `${where}: <title>`);
    assert.match(html, /<meta name="description" content="[^"]{30,}"/, `${where}: meta description`);
    assert.match(html, /<link rel="canonical" href="https:\/\/[^"]+\/"/, `${where}: canonical`);
    assert.equal((html.match(/<h1[\s>]/g) ?? []).length, 1, `${where}: exactly one <h1>`);
  }
});

test('JSON-LD blocks are valid JSON with a schema.org context', () => {
  for (const f of contentPages) {
    const blocks = [...read(f).matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    assert.ok(blocks.length > 0, `${url(f)}: no JSON-LD`);
    for (const [, json] of blocks) {
      const data = JSON.parse(json);
      assert.equal(data['@context'], 'https://schema.org', `${url(f)}: @context`);
    }
  }
});

test('every image has an alt attribute and a working src', () => {
  for (const f of pages) {
    for (const [tag] of read(f).matchAll(/<img\b[^>]*>/g)) {
      assert.match(tag, /\balt(="|[\s>])/, `${url(f)}: <img> without alt: ${tag.slice(0, 120)}`);
      const src = tag.match(/\bsrc="([^"]+)"/)?.[1];
      assert.ok(src, `${url(f)}: <img> without src`);
      if (src.startsWith('/')) assert.ok(resolves(src), `${url(f)}: missing image ${src}`);
    }
    for (const [, set] of read(f).matchAll(/\bsrcset="([^"]+)"/g)) {
      for (const candidate of set.split(',')) {
        const src = candidate.trim().split(/\s+/)[0];
        if (src.startsWith('/')) assert.ok(resolves(src), `${url(f)}: missing srcset image ${src}`);
      }
    }
  }
});

test('internal links point to existing pages and files', () => {
  const broken = [];
  for (const f of pages) {
    for (const [, href] of read(f).matchAll(/\b(?:href|src)="(\/(?!\/)[^"]*)"/g)) {
      if (!resolves(href)) broken.push(`${url(f)} → ${href}`);
    }
  }
  assert.deepEqual(broken, [], `Broken internal links:\n${broken.join('\n')}`);
});

test('internal links in content use a trailing slash', () => {
  const bad = [];
  for (const f of contentPages) {
    for (const [, href] of read(f).matchAll(/<a\b[^>]*\bhref="(\/(?!\/)[^"#?]*)"/g)) {
      if (!href.endsWith('/') && !/\.\w+$/.test(href)) bad.push(`${url(f)} → ${href}`);
    }
  }
  assert.deepEqual(bad, [], `Links without trailing slash (cause redirects):\n${bad.join('\n')}`);
});

test('every page has a Markdown twin without placeholders', () => {
  for (const f of contentPages) {
    const md = f.replace(/index\.html$/, 'index.md');
    assert.ok(existsSync(md), `${url(f)}: missing index.md`);
    const text = read(md);
    assert.match(text, /^# .+/, `${url(f)}: index.md has no title`);
    assert.doesNotMatch(text, /\bTODO\b/, `${url(f)}: index.md contains TODO`);
  }
});

test('llms.txt files exist and contain no placeholders', () => {
  for (const name of ['llms.txt', 'llms-full.txt']) {
    const text = read(join(DIST, name));
    assert.ok(text.length > 500, `${name} is too short`);
    assert.doesNotMatch(text, /\bTODO\b/, `${name} contains TODO`);
  }
});

test('sitemap lists only pages that exist', () => {
  const xml = read(join(DIST, 'sitemap-0.xml'));
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  assert.ok(locs.length > 10, 'sitemap is nearly empty');
  for (const p of locs) assert.ok(resolves(p), `sitemap URL has no page: ${p}`);
  const indexable = contentPages.filter((f) => !/<meta name="robots" content="noindex"/.test(read(f)));
  assert.equal(locs.length, indexable.length, 'every indexable page should be in the sitemap');
  assert.ok(!locs.some((p) => p.includes('/newsletter/')), 'newsletter confirmation pages are not in the sitemap');
  assert.match(xml, /<lastmod>\d{4}-\d{2}-\d{2}[^<]*<\/lastmod>/, 'pages carry lastmod');
});

test('redirect targets exist', () => {
  const lines = read(join(DIST, '_redirects')).split('\n').filter((l) => l.trim() && !l.startsWith('#'));
  for (const line of lines) {
    const [from, to] = line.trim().split(/\s+/);
    if (to.startsWith('/')) assert.ok(resolves(to), `_redirects: ${from} → ${to} goes to a missing page`);
  }
});

// Cloudflare counts every rule from the first dynamic one (* or :placeholder)
// onwards as dynamic and refuses the deploy past 100 of those.
test('_redirects keeps wildcard rules last (Cloudflare dynamic-rule limit)', () => {
  const froms = read(join(DIST, '_redirects')).split('\n').filter((l) => l.trim() && !l.startsWith('#')).map((l) => l.trim().split(/\s+/)[0]);
  const first = froms.findIndex((f) => /[*:]/.test(f));
  const dynamic = first === -1 ? 0 : froms.length - first;
  assert.ok(dynamic <= 100, `${dynamic} rules count as dynamic (limit 100): move ${froms[first]} and other wildcard rules to the end`);
  assert.ok(froms.length <= 2000, `${froms.length} redirect rules (limit 2000)`);
});

test('home page renders its key sections', () => {
  const html = read(join(DIST, 'index.html'));
  assert.match(html, /class="hero hero--full/, 'hero');
  assert.match(html, /class="stats"/, 'stats band');
  assert.match(html, /id="experiences"/, 'experience cards');
  assert.match(html, /class="promo"/, 'promo tile');
  assert.match(html, /class="tiles"/, 'Tenerife photo tiles');
  assert.match(html, /class="reasons/, 'why-us section');
  assert.match(html, /aria-label="[^"]*" class="cta"|class="cta"/, 'closing CTA');
  const cards = (html.match(/<li class="card"/g) ?? []).length;
  const experiences = readdirSync(new URL('../src/content/experiences/en/', import.meta.url)).filter((f) => f.endsWith('.md')).length;
  assert.equal(cards, experiences, 'one card per English experience');
});

test('Tenerife guide pages offer free route advice on WhatsApp (box, button message, hint)', () => {
  for (const p of ['/es/guias-de-escalada/tenerife/', '/es/guias-de-escalada/tenerife/mejores-vias/', '/climbing-guides/tenerife/best-climbing-routes/', '/fr/guides-escalade/tenerife/meilleures-voies/', '/es/guias/escalada-en-tenerife/', '/es/zonas-de-escalada/', '/es/zonas-de-escalada/arico/']) {
    const html = read(join(DIST, p, 'index.html'));
    assert.equal((html.match(/id="route-advice"/g) ?? []).length, 1, `${p}: one advice box`);
    assert.match(html, /data-wa-hint/, `${p}: hint bubble`);
    const float = html.match(/class="wa-float"[^>]*href="([^"]+)"/)?.[1] ?? html.match(/href="([^"]+)"[^>]*class="wa-float"/)?.[1] ?? '';
    assert.match(decodeURIComponent(float.replace(/&amp;/g, '&')), /Mi grado:|My grade:|Mon niveau :/, `${p}: floating button asks for route advice`);
  }
  // Not on the Tenerife booking pages.
  for (const p of ['/', '/es/', '/es/escalada-tenerife/']) {
    const html = read(join(DIST, p, 'index.html'));
    assert.doesNotMatch(html, /id="route-advice"|data-wa-hint/, `${p}: no route advice`);
  }
  assert.match(read(join(DIST, 'es/guias/escalada-en-tenerife/index.md')), /## ¿Escalas por tu cuenta\?/, 'Markdown twin');
});

test('considerations box shows on home, hub, booking and every experience', () => {
  // Tenerife experiences only: multi-day trips are TouristTrips too, but the box is about Tenerife days.
  const experiences = contentPages.filter((f) => /"@type":"TouristTrip"/.test(read(f)) && /data-section="tenerife"/.test(read(f))).map(url);
  assert.ok(experiences.length > 0, 'no experience pages found');
  for (const p of ['/', '/es/', '/climbing-tenerife/', '/es/escalada-tenerife/', '/book/', '/es/reservar/', ...experiences]) {
    const html = read(join(DIST, p, 'index.html'));
    assert.equal((html.match(/id="considerations"/g) ?? []).length, 1, `${p}: considerations box`);
  }
  assert.match(read(join(DIST, 'es/reservar/index.md')), /## Consideraciones/, 'Markdown twin');
});

test('courses page lists every course, with the trad course price and duration', () => {
  for (const p of ['climbing-tenerife/courses', 'es/escalada-tenerife/cursos', 'fr/escalade-tenerife/stages']) {
    const html = read(join(DIST, p, 'index.html'));
    assert.equal((html.match(/<article class="course[ "]/g) ?? []).length, 6, `${p}: six courses`);
    const trad = html.match(/<article[^>]* id="trad"[\s\S]*?<\/article>/)?.[0] ?? '';
    assert.match(trad, /€340[\s\S]*€210/, `${p}: trad prices`);
    assert.match(trad, /6 (hours|horas|Stunden|heures)/, `${p}: trad duration`);
    assert.match(read(join(DIST, p, 'index.md')), /€340.*€210/, `${p}: Markdown twin`);
  }
});

test('experience pages show "What it costs" with each option, after the value, and a matching Offer', () => {
  for (const p of ['climbing-tenerife/guided-sport-climbing', 'es/escalada-tenerife/escalada-deportiva-guiada']) {
    const html = read(join(DIST, p, 'index.html'));
    const box = html.match(/<section[^>]* id="prices"[\s\S]*?<\/section>/)?.[0] ?? '';
    assert.match(box, /€110[\s\S]*€220[\s\S]*€190[\s\S]*€175[\s\S]*€350[\s\S]*€310/, `${p}: both options with pair and solo prices`);
    assert.ok(html.indexOf('id="prices"') > html.indexOf('class="lists"'), `${p}: prices come after what's included`);
    assert.match(html, /"lowPrice":110,"highPrice":310/, `${p}: AggregateOffer`);
    assert.match(read(join(DIST, p, 'index.md')), /2 × €110 = €220 · 1 × €190/, `${p}: Markdown twin`);
  }
});

test('production build hides dev-only placeholders', () => {
  for (const f of contentPages) {
    const html = read(f);
    assert.doesNotMatch(html, /<body class="dev"/, `${url(f)}: built in dev mode`);
    // Trust-bar facts that aren't confirmed must be left out, not hidden.
    assert.doesNotMatch(html, /<li class="todo"/, `${url(f)}: trust-bar TODO leaked`);
  }
});

test('Iconoir icons render as inline SVG', () => {
  const html = read(join(DIST, 'climbing-tenerife/beginners/index.html'));
  const icons = html.match(/<svg class="icon[^"]*"[^>]*aria-hidden="true"/g) ?? [];
  assert.ok(icons.length >= 10, `expected icons on experience page, found ${icons.length}`);
  assert.doesNotMatch(html, /<svg class="icon[^>]*>\s*<\/svg>/, 'empty icon');
});

test('Markdown tables are styled content, not raw pipes', () => {
  const html = read(join(DIST, 'climbing-guides/tenerife/best-time-to-climb-tenerife/index.html'));
  assert.match(html, /<div class="prose"[^>]*>[\s\S]*<table>[\s\S]*<thead>/, 'table rendered inside .prose');
  assert.doesNotMatch(html, /\|---\|/, 'unrendered Markdown table');
});

test('page transitions are enabled', () => {
  const html = read(join(DIST, 'index.html'));
  assert.match(html, /<meta name="astro-view-transitions-enabled"/, 'ClientRouter in <head>');
  assert.match(html, /<html[^>]*data-astro-transition-scope=/, 'root page transition');
});

test('Book links go to Kinecall and FAQ accordions animate', () => {
  const html = read(join(DIST, 'index.html'));
  assert.match(html, /href="https:\/\/rocatrips-9-dtg\.kinecall\.com\/\?utm_source=rocatrips\.com/, 'Kinecall booking link');
  const js = files.filter((f) => f.endsWith('.js')).map(read).join('') + html;
  assert.match(js, /\.faq summary/, 'accordion animation script');
});

const mainNavLinks = (html) => {
  const menu = (html.match(/<nav class="menu"[^>]*aria-label="Main"[^>]*>([\s\S]*?)<\/nav>/)?.[1] ?? '').replace(/<div class="sub"[\s\S]*?<\/div>/g, '');
  return [...menu.matchAll(/<li[^>]*><a href="([^"]+)"([^>]*)>/g)].map(([, href, attrs]) => ({ href, current: /aria-current/.test(attrs) }));
};

test('main nav: experiences, climbing guides, trips, about; contact is in the footer', () => {
  const html = read(join(DIST, 'index.html'));
  assert.deepEqual(mainNavLinks(html).map((l) => l.href), ['/climbing-tenerife/', '/climbing-guides/', '/climbing-trips/', '/about/']);
  const footer = html.match(/<footer class="site-footer">([\s\S]*?)<\/footer>/)?.[1] ?? '';
  assert.match(footer, /href="\/contact\/"/, 'footer links to contact');
  assert.match(footer, /href="mailto:/, 'footer shows email');
});

test('Experiences has a submenu with "see all" and every experience', () => {
  const html = read(join(DIST, 'index.html'));
  const sub = html.match(/<div class="sub" id="sub-experiences"[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? '';
  assert.match(sub, /class="sub-back"/, 'back button');
  assert.match(sub, /<a class="sub-all"[^>]*href="\/climbing-tenerife\/"/, 'see all link');
  const links = [...sub.matchAll(/<li><a href="([^"]+)"/g)].map(([, h]) => h);
  assert.ok(links.length >= 6, `expected 6+ experiences, found ${links.length}`);
  assert.ok(links.includes('/climbing-tenerife/beginners/'), 'beginners in submenu');
});

test('Tenerife guide hub lists areas, planning topics and guides', () => {
  const html = read(join(DIST, 'climbing-guides/tenerife/index.html'));
  for (const id of ['areas', 'planning', 'guides'])
    assert.match(html, new RegExp(`<section[^>]*id="${id}"[^>]*>[\\s\\S]*?<ul class="cards"`), `#${id} section with cards`);
  assert.match(html, /href="\/climbing-areas\/"/, 'links to the crag table');
  assert.ok(!existsSync(join(DIST, 'guides/index.html')), '/guides/ hub removed');
  const redirects = read(new URL('../public/_redirects', import.meta.url));
  assert.match(redirects, /^\/guides\/ \/climbing-guides\/ 301$/m);
  // Renamed twice ("Plan your trip" → "Tenerife guide" → Climbing guides / Tenerife): old URLs go straight to the new ones.
  for (const [from, to] of [
    ['/plan-your-trip/', '/climbing-guides/tenerife/'],
    ['/plan-your-trip/where-to-stay/', '/climbing-guides/tenerife/where-to-stay/'],
    ['/tenerife-guide/', '/climbing-guides/tenerife/'],
    ['/tenerife-guide/where-to-stay/', '/climbing-guides/tenerife/where-to-stay/'],
    ['/es/planifica-tu-viaje/', '/es/guias-de-escalada/tenerife/'],
    ['/es/guia-tenerife/', '/es/guias-de-escalada/tenerife/'],
    ['/fr/preparer-votre-voyage/', '/fr/guides-escalade/tenerife/'],
    ['/fr/guide-tenerife/', '/fr/guides-escalade/tenerife/'],
  ])
    assert.ok(redirects.includes(`${from} ${to} 301`), `redirect ${from} → ${to}`);
});

test('redirects go straight to the final page (no chains)', () => {
  const rules = read(join(DIST, '_redirects')).split('\n').filter((l) => l.trim() && !l.startsWith('#')).map((l) => l.trim().split(/\s+/));
  const sources = new Set(rules.map(([from]) => from));
  // "/x → /x/" (adding the slash) is not a chain.
  const chains = rules.filter(([from, to]) => sources.has(to) || (to.replace(/\/$/, '') !== from && sources.has(to.replace(/\/$/, '')))).map(([from, to]) => `${from} → ${to}`);
  assert.deepEqual(chains, [], `Redirect chains:\n${chains.join('\n')}`);
});

test('guide pages (hubs, Tenerife crags and long-form guides) highlight Climbing guides in the nav', () => {
  for (const p of ['climbing-guides/index.html', 'climbing-guides/tenerife/index.html', 'climbing-areas/index.html', 'climbing-areas/arico/index.html', 'guides/climbing-in-tenerife/index.html']) {
    const current = mainNavLinks(read(join(DIST, p))).filter((l) => l.current).map((l) => l.href);
    assert.deepEqual(current, ['/climbing-guides/'], p);
  }
});

// ---------------------------------------------------------------------------
// Climbing guides: one hub per place under /climbing-guides/ (all languages).

const guideHubs = contentPages.filter((f) => /data-page-type="destination-hub"/.test(read(f)));
const isTripGuide = (html) => /data-page-key="(?!plan")/.test(html) && /data-section="trips"/.test(html);
const tripGuidePages = contentPages.filter((f) => /data-page-type="(destination-hub|page)"/.test(read(f)) && isTripGuide(read(f)));

test('/climbing-guides/ lists every place, in en, es and fr, with a submenu', () => {
  for (const [hub, lang] of [['climbing-guides', 'en'], ['es/guias-de-escalada', 'es'], ['fr/guides-escalade', 'fr']]) {
    const html = read(join(DIST, hub, 'index.html'));
    const hubs = guideHubs.filter((f) => new RegExp(`<html[^>]* lang="${lang}"`).test(read(f))).map(url);
    assert.equal(hubs.length, 7, `${hub}: one hub per destination`);
    for (const h of hubs) assert.ok(html.includes(`href="${h}"`), `${hub}: links to ${h}`);
    const sub = html.match(/<div class="sub" id="sub-climbing-guides"[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? '';
    for (const h of hubs) assert.ok(sub.includes(`href="${h}"`), `${hub}: submenu links to ${h}`);
  }
});

test('guides to trip destinations sell the trip: banners, form, sticky bar, popup, no Kinecall', () => {
  for (const f of tripGuidePages) {
    const html = read(f);
    const where = url(f);
    assert.equal((html.match(/data-cta="guide-banner"/g) ?? []).length, 2, `${where}: top and bottom trip banners`);
    assert.match(html, /id="get-dates"/, `${where}: #get-dates form`);
    // A trip with dates sells the date; without dates, the newsletter form asks for interest.
    if (/id="get-dates"[^>]*data-has-dates/.test(html)) assert.match(html, /data-dated[^>]*data-cta="guide-sticky"[\s\S]*?data-join="[a-z]+-\d{4}-\d\d-\d\d"/, `${where}: sticky bar sells a date`);
    else {
      assert.match(html, /data-location="guide-signup"/, `${where}: sign-up form`);
      assert.match(html, /<input type="hidden" name="trips" value="[a-z-]+"/, `${where}: trip pre-selected`);
    }
    assert.match(html, /data-guide-sticky/, `${where}: sticky bottom bar`);
    assert.match(html, /data-popup="on"/, `${where}: newsletter popup`);
    assert.match(html, /href="\/(es\/|fr\/)?(climbing-trips|viajes-de-escalada|voyages-escalade)\/[a-z-]+\/"[^>]*>/, `${where}: links to its trip`);
    assert.doesNotMatch(html, /href="https:\/\/[^"]*kinecall\.com/, `${where}: no Kinecall booking link`);
    assert.match(html, /"@type":"(TouristDestination|Article)"/, `${where}: place JSON-LD`);
  }
});

test('trip pages link to their climbing guide, when the place has one', () => {
  for (const f of tripPages) {
    const html = read(f);
    const guide = html.match(/<aside class="trip-guide"[\s\S]*?href="([^"]+)"/)?.[1];
    if (!guide) continue;
    assert.ok(resolves(guide), `${url(f)}: guide link ${guide} is broken`);
    assert.ok(guideHubs.map(url).includes(guide), `${url(f)}: guide link ${guide} is not a guide hub`);
  }
});

// German, Italian and Polish cover the Tenerife pages (experiences, guide, crags, legal),
// not the trips abroad, so only en, es and fr are required everywhere.
test('every page is translated: hreflang links to en, es and fr', () => {
  const missing = [];
  for (const f of contentPages) {
    const langs = [...read(f).matchAll(/<link rel="alternate" hreflang="(\w\w)"/g)].map(([, l]) => l);
    for (const l of ['en', 'es', 'fr']) if (!langs.includes(l)) missing.push(`${url(f)}: no ${l}`);
  }
  assert.deepEqual(missing, [], `Missing translations:\n${missing.join('\n')}`);
});

test('German, Italian and Polish are published for every Tenerife experience', () => {
  for (const l of ['de', 'it', 'pl']) {
    assert.ok(existsSync(join(DIST, l, 'index.html')), `no /${l}/ home`);
    const pages = contentPages.filter((f) => url(f).startsWith(`/${l}/`));
    assert.ok(pages.length >= 40, `only ${pages.length} ${l} pages`);
  }
});

// Analytics is off unless the build had a GTM ID (PUBLIC_GTM_ID, or
// analytics.gtmId in src/site.config.ts). Run these with the same value:
// `PUBLIC_GTM_ID=GTM-TEST123 npm run build && PUBLIC_GTM_ID=GTM-TEST123 npm test`.
const gtmId = process.env.PUBLIC_GTM_ID || readFileSync(fileURLToPath(new URL('../src/site.config.ts', import.meta.url)), 'utf8').match(/gtmId:.*\|\| '([^']*)'/)?.[1] || '';

test('analytics: tracking code and banner only when a GTM ID is set', () => {
  for (const f of contentPages) {
    const html = read(f);
    if (!gtmId) {
      assert.doesNotMatch(html, /googletagmanager\.com|data-consent-banner|data-consent="open"/, `${url(f)}: tracking without a GTM ID`);
      continue;
    }
    const head = html.slice(0, html.indexOf('</head>'));
    const consent = head.indexOf("gtag('consent', 'default'");
    assert.ok(consent > 0, `${url(f)}: consent default in <head>`);
    assert.ok(consent < head.indexOf('googletagmanager.com/gtm.js'), `${url(f)}: consent default before GTM`);
    assert.ok(head.includes(JSON.stringify(gtmId)), `${url(f)}: container ID`);
    assert.equal((html.match(/<section[^>]*data-consent-banner/g) ?? []).length, 1, `${url(f)}: one banner`);
    assert.match(html, /data-consent-banner hidden/, `${url(f)}: banner hidden until the script decides`);
    assert.match(html, /data-consent="accept"/, `${url(f)}: accept`);
    assert.match(html, /data-consent="reject"/, `${url(f)}: reject`);
    assert.match(html, /data-consent="open"/, `${url(f)}: footer cookie settings`);
  }
});

test('analytics: pages expose their key and type for events', () => {
  for (const f of contentPages) {
    assert.match(read(f), /<html[^>]* data-page-key="[^"]+" data-page-type="[^"]+"/, `${url(f)}: page data attributes`);
  }
});

test('analytics: CTA locations come from the documented list', () => {
  const allowed = new Set(['header', 'hero', 'experience-body', 'cta-band', 'home-promo', 'float', 'footer', 'content', 'trip-signup', 'popup', 'trips-band', 'trips-note', 'trips-to-tenerife', 'guide-hero', 'guide-banner', 'guide-sticky', 'guide-signup', 'trip-guide', 'route-advice', 'float-hint', 'tripadvisor', 'tripadvisor-review', 'trip-facts', 'trip-calendar', 'next-trip', 'join-form']);
  for (const f of contentPages) {
    for (const [, name] of read(f).matchAll(/data-cta="([^"]+)"/g)) assert.ok(allowed.has(name), `${url(f)}: unknown data-cta "${name}" (add it to docs/analytics.md and this list)`);
  }
});

test('analytics: every trip event has a Tag Manager tag, and sharing is not counted as a lead', () => {
  const src = (f) => readFileSync(fileURLToPath(new URL(`../${f}`, import.meta.url)), 'utf8');
  const gtm = JSON.parse(src('docs/gtm-container.json')).containerVersion;
  const events = [...src('src/lib/track-trip.ts').match(/type Step = ([^;]+);/)[1].matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
  assert.equal(events.length, 6);
  for (const e of events) {
    const tag = gtm.tag.find((t) => t.name === `GA4 - ${e}`);
    const trigger = gtm.trigger.find((t) => t.name === `CE - ${e}`);
    assert.ok(tag && trigger && tag.firingTriggerId.includes(trigger.triggerId), `${e}: tag and trigger in docs/gtm-container.json`);
    assert.ok(src('docs/analytics.md').includes(`\`${e}\``), `${e}: documented`);
  }
  for (const [, v] of JSON.stringify(gtm.tag).matchAll(/\{\{(DLV - \w+)\}\}/g)) assert.ok(gtm.variable.some((x) => x.name === v), `${v}: variable exists`);
  assert.match(src('src/components/Analytics.astro'), /'joinShare' in a\.dataset\) return/);
});

test('WhatsApp "ask us" links carry the page reference', () => {
  const html = read(join(DIST, 'climbing-tenerife/beginners/index.html'));
  const key = html.match(/data-page-key="([^"]+)"/)[1];
  assert.match(html, new RegExp(`wa\\.me/\\d+\\?text=[^"]*%5Bref%3A%20${key}%5D`), 'ref in prefilled message');
});

test('cookie policy describes the analytics cookies in every language', () => {
  for (const p of ['legal/cookies', 'es/legal/cookies', 'fr/legal/cookies']) {
    const html = read(join(DIST, p, 'index.html'));
    assert.match(html, /_ga/, `${p}: lists _ga`);
    assert.match(html, /rt-consent/, `${p}: lists rt-consent`);
  }
});

// ---------------------------------------------------------------------------
// Climbing trips section: lead capture, never "Book now" without dates.

const tripPages = contentPages.filter((f) => /data-page-type="trips"/.test(read(f)));
const tripIds = ['taghia', 'todra', 'gran-canaria', 'asturias', 'levante', 'pedriza'];

test('every trip has a page in every language, linked from its hub', () => {
  const hubs = ['climbing-trips', 'es/viajes-de-escalada', 'fr/voyages-escalade', 'de/kletterreisen', 'it/viaggi-arrampicata', 'pl/wyjazdy-wspinaczkowe'];
  for (const [hub, base] of hubs.map((h) => [h, h])) {
    const html = read(join(DIST, hub, 'index.html'));
    for (const id of tripIds) {
      assert.ok(existsSync(join(DIST, base, id, 'index.html')), `${base}/${id}/ missing`);
      assert.match(html, new RegExp(`href="/${base}/${id}/"`), `${hub}: links to ${id}`);
    }
    assert.match(html, /"@type":"ItemList"/, `${hub}: ItemList JSON-LD`);
  }
  assert.equal(tripPages.length, tripIds.length * hubs.length);
});

test('trip pages: key facts, dates block, schema, and no booking claims without dates', () => {
  for (const f of tripPages) {
    const html = read(f);
    const where = url(f);
    assert.match(html, /<section class="tf"[\s\S]*?€\d+/, `${where}: key facts with the price`);
    assert.match(html, /id="get-dates"/, `${where}: #get-dates block`);
    assert.match(html, /"@type":"TouristTrip"/, `${where}: TouristTrip`);
    assert.match(html, /"@type":"BreadcrumbList"/, `${where}: breadcrumbs`);
    assert.match(html, /data-section="trips"/, `${where}: trips section`);
    if (!/id="get-dates"[^>]*data-has-dates/.test(html)) {
      // No announced dates: no offers, no Kinecall booking, and the Tenerife alternative is shown.
      assert.doesNotMatch(html, /"@type":"Offer"/, `${where}: Offer without dates`);
      assert.doesNotMatch(html, /href="https:\/\/[^"]*kinecall\.com/, `${where}: booking link on an undated trip`);
      assert.match(html, /data-cta="trips-to-tenerife"/, `${where}: "meanwhile, climb in Tenerife" block`);
    }
  }
  const en = read(join(DIST, 'climbing-trips/taghia/index.html'));
  assert.doesNotMatch(en, />Book now</, 'no "Book now" on an undated trip');
  assert.match(en, /<a class="btn" href="#get-dates">See trip dates<\/a>/, 'header CTA leads to the dates');
});

test('sign-up forms: email first, then where/when, WhatsApp last; consents unticked; privacy link per language', () => {
  for (const [p, privacy] of [['climbing-trips/asturias/', '/legal/privacy/'], ['es/viajes-de-escalada/asturias/', '/es/legal/privacidad/'], ['fr/voyages-escalade/', '/fr/legal/confidentialite/']]) {
    const html = read(join(DIST, p, 'index.html'));
    const leads = html.split(/<div class="lead /).slice(1).map((chunk) => chunk.slice(0, chunk.indexOf('data-lead-done')));
    assert.ok(leads.length >= 2, `${p}: page form + footer form`);
    for (const lead of leads) {
      for (const [box] of lead.matchAll(/<input[^>]*name="consent(Email|Whatsapp)"[^>]*>/g)) assert.doesNotMatch(box, /\bchecked\b/, `${p}: pre-ticked consent`);
      assert.match(lead, /data-endpoint="\/api\/subscribe"/, `${p}: posts to the Worker`);
      const step1 = lead.match(/<form[^>]*data-step="1"[\s\S]*?<\/form>/)?.[0] ?? '';
      assert.match(step1, /name="email"/, `${p}: step 1 asks for the email`);
      assert.doesNotMatch(step1, /name="phone"|name="season"/, `${p}: step 1 asks only for the email`);
      assert.ok(step1.includes(`href="${privacy}"`), `${p}: privacy link ${privacy}`);
      // The button is the consent: email and button only.
      if (/data-quick/.test(lead)) assert.doesNotMatch(step1, /type="checkbox"/, `${p}: nothing to tick`);
      assert.match(lead, /<form[^>]*data-step="2"[^>]*hidden[\s\S]*?name="trips"[\s\S]*?name="season"/, `${p}: step 2 = trips + season`);
      assert.match(lead, /<form[^>]*data-step="3"[^>]*hidden[\s\S]*?name="phone"[\s\S]*?name="consentWhatsapp"/, `${p}: step 3 = WhatsApp`);
    }
  }
});

test('main nav is the same on trips pages', () => {
  for (const p of ['climbing-trips/', 'climbing-trips/taghia/']) {
    const html = read(join(DIST, p, 'index.html'));
    assert.deepEqual(mainNavLinks(html).map((l) => l.href), ['/climbing-tenerife/', '/climbing-guides/', '/climbing-trips/', '/about/'], p);
    assert.match(html, /<li class="has-sub"[^>]*>\s*<a href="\/climbing-trips\/"/, `${p}: trips item has its submenu`);
  }
});

test('one green theme everywhere: no orange, no per-section themes', () => {
  for (const p of ['', 'climbing-trips/', 'climbing-trips/taghia/', 'climbing-tenerife/beginners/']) {
    const html = read(join(DIST, p, 'index.html'));
    assert.doesNotMatch(html, /theme-(trips|tenerife)/, `/${p}: no section theme classes`);
    assert.doesNotMatch(html, /#d4521c|#b2420f|#fff4ec/i, `/${p}: no orange left`);
    assert.match(html, /<a class="brand" href="[^"]*" aria-label="Rocatrips">/, `/${p}: logo link named Rocatrips`);
    assert.match(html, /<span class="brand-name" aria-hidden="true"><span>Roca<\/span><span>Trips<\/span><\/span>/, `/${p}: stacked ROCA / TRIPS name`);
  }
  assert.match(read(join(DIST, 'climbing-trips/asturias/index.html')), /<aside class="meanwhile"/, 'Tenerife block on trip pages without dates');
  assert.match(read(join(DIST, 'climbing-tenerife/beginners/index.html')), /<aside class="tband"/, 'trips band on Tenerife pages');
});

test('newsletter popup only on trips and climbing guide pages, never on Tenerife booking or legal pages', () => {
  for (const p of ['', 'climbing-tenerife/', 'climbing-tenerife/beginners/', 'book/', 'legal/privacy/', 'contact/', 'newsletter/confirmed/']) {
    const html = read(join(DIST, p, 'index.html'));
    assert.match(html, /data-popup="off"/, `/${p}: popup flag`);
    assert.doesNotMatch(html, /<dialog[^>]*data-nl-popup/, `/${p}: popup markup`);
  }
  for (const p of ['climbing-trips/', 'climbing-trips/asturias/', 'climbing-areas/arico/', 'climbing-guides/', 'climbing-guides/tenerife/', 'climbing-guides/tenerife/where-to-stay/']) {
    const html = read(join(DIST, p, 'index.html'));
    assert.match(html, /data-popup="on"/, `/${p}: popup flag`);
    assert.equal((html.match(/<dialog[^>]*data-nl-popup/g) ?? []).length, 1, `/${p}: one popup`);
  }
});

test('Tenerife pages keep "Book now" and point to the trips with a link-only band', () => {
  const html = read(join(DIST, 'climbing-tenerife/beginners/index.html'));
  assert.match(html, /data-section="tenerife"/);
  assert.match(html, />Book now</);
  const band = html.match(/<aside class="tband[^"]*"[\s\S]*?<\/aside>/)?.[0] ?? '';
  assert.match(band, /href="\/climbing-trips\/#calendar"/, 'trips band links to the hub');
  assert.doesNotMatch(band, /<form/, 'no form competing with booking');
  assert.match(read(join(DIST, 'index.html')), /id="calendar"/, 'home shows the next trip dates');
});

test('trips with dates sell the dates: calendar, buttons that open the form, no "Notify me", no prices', () => {
  const feed = JSON.parse(read(join(DIST, 'trips.json')));
  const ids = feed.trips.flatMap((t) => t.departures.map((x) => x.id));
  for (const h of ['climbing-trips', 'es/viajes-de-escalada', 'fr/voyages-escalade', 'de/kletterreisen', 'it/viaggi-arrampicata', 'pl/wyjazdy-wspinaczkowe']) {
    const html = read(join(DIST, h, 'index.html'));
    for (const id of ids) assert.match(html, new RegExp(`id="d-${id}"[\\s\\S]*?data-join="${id}"`), `${h}: ${id} has its own button`);
  }
  for (const f of tripPages) {
    const html = read(f);
    if (!/id="get-dates"[^>]*data-has-dates/.test(html)) continue;
    const where = url(f);
    const hero = html.match(/data-cta="hero"[\s\S]*?<\/section>/)?.[0] ?? '';
    assert.match(hero, /data-join="/, `${where}: hero button opens the form`);
    assert.doesNotMatch(html, /Notify me|Price on request|Reserve your spot|Avísame del próximo viaje|Precio a consultar/, `${where}: old wording`);
    for (const c of ['cal__none', 'join__none']) assert.match(html, new RegExp(`class="${c}"[^>]*href="/[^"]+/#calendar"`), `${where}: "none of these dates" (${c}) leads to the trips calendar`);
    assert.doesNotMatch(html, /<input[^>]*name="phone"[^>]*required/, `${where}: WhatsApp is optional`);
    assert.equal((html.match(/data-join-dialog/g) ?? []).length, 1, `${where}: one form dialog`);
  }
  assert.match(read(join(DIST, 'climbing-trips/index.html')), /class="cal__none"[^>]*href="#get-dates"/, 'trips calendar: no date suits, so ask for new ones');
  // People who haven't chosen a trip are never asked to join one.
  const hub = read(join(DIST, 'climbing-trips/index.html'));
  assert.doesNotMatch(hub.match(/data-cta="hero"[\s\S]*?<\/section>/)[0], /data-join=/, 'trips page: see dates or get news, no trip pre-chosen');
  for (const p of ['climbing-trips/', 'climbing-guides/todra/', 'climbing-guides/tenerife/']) {
    const pop = read(join(DIST, p, 'index.html')).match(/<dialog[^>]*data-nl-popup[\s\S]*?<\/dialog>/)[0];
    assert.doesNotMatch(pop, /data-join=/, `/${p}: popup only asks for an email`);
    assert.equal((pop.match(/<form[^>]*data-step="1"[\s\S]*?<\/form>/)[0].match(/<input(?![^>]*(type="hidden"|name="website"))/g) ?? []).length, 1, `/${p}: popup starts with one field`);
  }
  assert.doesNotMatch(read(join(DIST, 'climbing-trips/gran-canaria/index.html')), /data-cta="next-trip"/, 'no other trip on an undated trip page');
  for (const p of ['', 'climbing-guides/', 'climbing-guides/tenerife/']) assert.match(read(join(DIST, p, 'index.html')), /data-cta="next-trip"/, `/${p}: next-trip banner`);
  assert.doesNotMatch(read(join(DIST, 'climbing-tenerife/beginners/index.html')), /data-cta="next-trip"/, 'no trip banner next to "Book now"');
});

test('AI-readable trip data: llms.txt, trips.json and Markdown twins', () => {
  const llms = read(join(DIST, 'llms.txt'));
  for (const id of tripIds) assert.ok(llms.includes(`https://rocatrips.com/climbing-trips/${id}/`), `llms.txt lists ${id}`);
  assert.match(llms, /Do not guess dates or prices/);
  assert.match(llms, /https:\/\/rocatrips\.com\/mcp/);
  const feed = JSON.parse(read(join(DIST, 'trips.json')));
  assert.deepEqual(feed.trips.map((t) => t.id).sort(), [...tripIds].sort());
  for (const t of feed.trips) {
    assert.deepEqual(Object.keys(t.url).sort(), ['de', 'en', 'es', 'fr', 'it', 'pl'], `${t.id}: URLs per language`);
    assert.equal(t.datesAnnounced, t.departures.length > 0);
    assert.match(t.signupUrl, /#get-dates$/);
  }
  const md = read(join(DIST, 'climbing-trips/taghia/index.md'));
  assert.match(md, /## Day by day/);
  assert.match(md, /#get-dates/);
  assert.match(read(join(DIST, 'llms-full.txt')), /# Climbing trip: Taghia/);
});

test('agent discovery: homepage Link headers point to an API catalog that lists /mcp and /trips.json', () => {
  const headers = read(join(DIST, '_headers'));
  const home = headers.match(/^\/\n((?:[ \t]+.*\n)+)/m)?.[1] ?? '';
  assert.match(home, /Link: <\/\.well-known\/api-catalog>; rel="api-catalog"/);
  assert.match(home, /rel="describedby"/);
  assert.match(headers, /\/\.well-known\/api-catalog\n\s+Content-Type: application\/linkset\+json/);
  const catalog = JSON.parse(read(join(DIST, '.well-known/api-catalog')));
  const items = catalog.linkset.find((l) => l.anchor.endsWith('/.well-known/api-catalog')).item.map((i) => i.href);
  assert.deepEqual(items.sort(), ['https://rocatrips.com/mcp', 'https://rocatrips.com/trips.json']);
});

test('WhatsApp messages: trip pages ask about that trip, the hub about trips, Tenerife pages unchanged', () => {
  const msg = (p) => decodeURIComponent(read(join(DIST, p, 'index.html')).match(/class="wa-float"[^>]*href="https:\/\/wa\.me\/\d+\?text=([^"]+)"/)?.[1] ?? read(join(DIST, p, 'index.html')).match(/href="https:\/\/wa\.me\/\d+\?text=([^"]+)"[^>]*class="wa-float"/)?.[1] ?? '');
  assert.match(msg('climbing-trips/taghia/'), /climbing trip "Morocco: Taghia"/);
  assert.match(msg('es/viajes-de-escalada/asturias/'), /viaje de escalada «Asturias»/);
  assert.match(msg('climbing-trips/'), /your climbing trips/);
  assert.match(msg('climbing-tenerife/beginners/'), /climbing in Tenerife/);
});

test('spam check: one quick-check popup per page with a form, and the forms bypass the page router', () => {
  for (const p of ['climbing-trips/taghia/', 'climbing-tenerife/beginners/', 'es/']) {
    const html = read(join(DIST, p, 'index.html'));
    assert.equal((html.match(/<dialog[^>]*data-verify/g) ?? []).length, 1, `${p}: one verify dialog`);
    for (const [form] of html.matchAll(/<form[^>]*data-step="\d"[^>]*>/g)) assert.match(form, /data-astro-reload/, `${p}: ClientRouter must not post the form`);
    assert.match(html, /data-turnstile="[^"]+"/, `${p}: Turnstile site key on the forms`);
  }
});

test('robots.txt declares Content Signals for every crawler', () => {
  const robots = read(join(DIST, 'robots.txt'));
  assert.match(robots, /User-agent: \*\nContent-Signal: search=yes, ai-input=yes, ai-train=yes\n/);
});
