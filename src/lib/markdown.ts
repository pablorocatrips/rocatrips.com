// Converts content entries to clean Markdown for AI assistants
// (/llms.txt, /llms-full.txt and the per-page index.md files).
//
// Rules:
// - Anything still marked TODO is dropped, so placeholders never reach an AI.
// - Relative links become absolute, so citations point to the real page.
// - HTML comments and tags are stripped.
import { site } from '../site.config';
import { considerations, levelLabels, routeAdvice, showsConsiderations, ui, type Locale } from '../i18n';
import { offersRouteAdvice } from './contact';
import { byKey, listing, sectionOf, upcoming, guideHub, guideHubs, type AnyEntry } from './routes';
import { destinationOfTrip } from './destinations';

export const abs = (path: string) => new URL(path, site.url).toString();

/** URL of the Markdown version of a page. */
export const mdPath = (path: string) => `${path}index.md`;

const hasTodo = (v: unknown) => typeof v === 'string' && /\bTODO\b/.test(v);
const ok = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '' && !hasTodo(v);

/** Clean a Markdown body for machine reading. */
export function cleanBody(md = ''): string {
  return `${md}\n`
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/^!\[[^\]]*\]\([^)]*\)\s*$/gm, '') // images are local asset paths; drop them
    .replace(/<span class="todo">[\s\S]*?<\/span>/g, '')
    .replace(/<[^>]+>/g, '')
    .split('\n')
    .filter((l) => !/\bTODO\b/.test(l))
    .join('\n')
    .replace(/\]\(\//g, `](${site.url}/`)
    .replace(/^(#{1,6} .+)\n+(?=#{1,6} |\s*(?![\s\S]))/gm, '') // drop headings left with no content (next is a heading or end of text)
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const isoRange = (a: Date, b: Date) => `${a.toISOString().slice(0, 10)} to ${b.toISOString().slice(0, 10)}`;

function factLines(entry: AnyEntry): string[] {
  const lang = entry.data.lang as Locale;
  const t = ui[lang];
  const facts: [string, unknown][] = [];
  if (entry.collection === 'experiences') {
    const e = entry.data;
    facts.push(
      [t.from, e.priceFrom != null ? `€${e.priceFrom} ${t.perPerson}` : t.priceOnRequest],
      // Every option spelled out, so AI answers quote the real prices.
      ...e.prices.map((p): [string, unknown] => [p.label, `2 × €${p.two} = €${p.two * 2} · 1 × €${p.one}`]),
      [t.priceOnRequest, e.pricesNote],
      [t.duration, e.duration],
      [t.level, levelLabels[lang][e.level]],
      [t.groupSize, e.groupSize],
      [t.languages, [e.languages.join(', '), t.languagesOther].filter(Boolean).join('. ')],
      [t.meetingPoint, e.meetingPoint],
      [t.season, e.season],
      [t.requirements, e.requirements.filter(ok).join('; ')],
      [t.included, e.includes.filter(ok).join(', ')],
      [t.bring, e.bring.filter(ok).join(', ')],
      [t.booking, e.kinecallUrl ?? site.kinecall.bookingUrl],
    );
  }
  if (entry.collection === 'trips') {
    const tr = entry.data;
    const next = upcoming(tr.departures);
    facts.push(
      [t.destination, `${tr.region}, ${tr.country}`],
      [t.duration, tr.duration],
      [t.level, levelLabels[lang][tr.level]],
      [t.from, tr.priceFrom != null ? `€${tr.priceFrom} ${t.perPerson}` : undefined],
      [t.groupSize, tr.groupSize],
      [t.languages, tr.languages.join(', ')],
      [t.meetingPoint, tr.meetingPoint],
      [t.season, tr.bestSeason],
      // Stated explicitly (with a date) so assistants never invent departure dates.
      [t.nextDates, next.length ? next.map((d) => isoRange(d.start, d.end)).join('; ') : `${t.datesSoon} (${t.asOf} ${tr.updated.toISOString().slice(0, 10)})`],
      [t.requirements, tr.requirements.filter(ok).join('; ')],
      [t.included, tr.includes.filter(ok).join(', ')],
      [t.notIncluded, tr.notIncluded.filter(ok).join(', ')],
      [t.getDates, `${abs(tr.path)}#get-dates`],
    );
  }
  if (entry.collection === 'areas') {
    const a = entry.data;
    facts.push(
      [t.region, a.region],
      [t.routes, a.routes],
      [t.grades, a.grades],
      [t.style, a.style.join(', ')],
      [t.approach, a.approach],
      [t.altitude, a.altitude],
      [t.aspect, a.aspect],
      [t.season, a.bestSeason],
      [a.permit ? `${t.access} (${t.permit})` : t.access, a.access],
      ['Coordinates', a.geo ? `${a.geo.lat}, ${a.geo.lng}` : undefined],
    );
  }
  return facts.filter(([, v]) => ok(v)).map(([k, v]) => `- **${k}:** ${v}`);
}

/** Full Markdown document for one page. `level` shifts headings when concatenating. */
export async function entryToMarkdown(entry: AnyEntry, { level = 1 } = {}): Promise<string> {
  const d = entry.data;
  const lang = d.lang as Locale;
  const h = (n: number) => '#'.repeat(Math.min(level + n - 1, 6));
  const out: string[] = [];

  out.push(`${h(1)} ${d.h1 ?? d.title}`, '');
  const summary = 'summary' in d ? d.summary : d.description;
  if (ok(summary)) out.push(`> ${summary}`, '');
  out.push(`URL: ${abs(d.path)}`, `Last updated: ${d.updated.toISOString().slice(0, 10)}`, `Language: ${lang}`, '');

  const facts = factLines(entry);
  if (facts.length) out.push(...facts, '');

  let body = cleanBody(entry.body);
  if (level > 1) body = body.replace(/^(#{1,6}) /gm, (_, hs: string) => `${'#'.repeat(Math.min(hs.length + level - 1, 6))} `);
  if (entry.collection === 'pages' && entry.data.stats.length) {
    out.push(...entry.data.stats.map((st) => `- **${st.value}** ${st.label.toLowerCase()}`), '');
  }

  if (entry.collection === 'experiences' && entry.data.courses.length) {
    out.push(`${h(2)} ${entry.data.coursesHeading ?? ui[lang].courses}`, '');
    for (const c of entry.data.courses) {
      out.push(`${h(3)} ${c.title}`, '');
      const meta = [c.duration, ...c.prices].filter(ok).join(' · ');
      if (meta) out.push(`**${meta}**`, '');
      out.push(c.text, '');
      if (c.points.length) out.push(...c.points.map((p) => `- ${p}`), '');
    }
  }

  if (body) out.push(body, '');

  if (entry.collection === 'trips') {
    const tr = entry.data;
    const t = ui[lang];
    out.push(`${h(2)} ${t.itinerary}`, '');
    out.push(...(tr.itinerary.length ? tr.itinerary.map((p) => `- ${p}`) : [t.itineraryLater]), '');
    const dates = upcoming(tr.departures);
    out.push(`${h(2)} ${t.departuresTitle}`, '');
    if (dates.length) {
      const status: Record<string, string> = { open: t.statusOpen, few: t.statusFew, guaranteed: t.statusGuaranteed, full: t.statusFull };
      out.push(`| ${t.dateCol} | ${t.priceCol} | ${t.statusCol} |`, '|---|---|---|');
      for (const dep of dates) out.push(`| ${isoRange(dep.start, dep.end)} | ${dep.price != null ? `€${dep.price}` : t.priceOnRequest} | ${status[dep.status]} |`);
      out.push('');
    } else {
      out.push(`${t.datesSoonTitle} (${t.asOf} ${d.updated.toISOString().slice(0, 10)}). ${t.datesSoonText}`, '');
    }
    out.push(`${t.formTitle}: ${abs(d.path)}#get-dates${site.whatsapp ? ` · WhatsApp: https://wa.me/${site.whatsapp.replace(/\D/g, '')}` : ''}`, '');
    out.push(`${t.privateDates}`, '');
  }

  if (entry.collection === 'pages' && entry.data.template === 'trips-hub') {
    const t = ui[lang];
    const trips = await listing('trips', lang);
    out.push(`${h(2)} ${t.destinations}`, '');
    for (const tr of trips) {
      const next = upcoming(tr.data.departures)[0];
      out.push(`- [${tr.data.h1 ?? tr.data.title}](${abs(tr.data.path)}): ${tr.data.country}, ${tr.data.duration}, ${levelLabels[lang][tr.data.level]}. ${t.nextDates}: ${next ? isoRange(next.start, next.end) : t.datesSoon}.`);
    }
    out.push('', `${t.formTitle}: ${abs(d.path)}#get-dates`, '');
  }

  // Climbing guides: the hub of hubs lists every place; a place's hub lists its pages.
  if (entry.collection === 'pages' && entry.data.template === 'guides-hub') {
    const hubs = await guideHubs(lang);
    out.push(`${h(2)} ${ui[lang].hubGuidesList}`, '', ...hubs.map((g) => `- [${g.data.h1 ?? g.data.title}](${abs(g.data.path)}): ${g.data.summary ?? g.data.description}`), '');
  }
  if (entry.collection === 'pages' && entry.data.template === 'destination-hub') {
    const sub = (await listing('pages', lang)).filter((p) => p.data.path !== d.path && p.data.path.startsWith(d.path));
    if (sub.length) out.push(`${h(2)} ${ui[lang].hubPlan}`, '', ...sub.map((p) => `- [${p.data.h1 ?? p.data.title}](${abs(p.data.path)}): ${p.data.description}`), '');
  }
  if (entry.collection === 'trips') {
    const dest = destinationOfTrip(d.translationKey);
    const g = dest ? await guideHub(dest, lang) : undefined;
    if (g) out.push(`${h(2)} ${ui[lang].tripGuideTitle}`, '', `[${g.data.h1 ?? g.data.title}](${abs(g.data.path)})`, '');
  }

  if (entry.collection === 'pages') {
    for (const sec of entry.data.sections) {
      out.push(`${h(2)} ${sec.heading}`, '');
      if (ok(sec.intro)) out.push(sec.intro, '');
      out.push(...sec.items.map((i) => `- **${i.title}.** ${i.text}${i.href ? ` [More](${abs(i.href)})` : ''}`), '');
    }
  }

  if (showsConsiderations(entry.collection, d.translationKey)) {
    const c = considerations[lang];
    out.push(`${h(2)} ${c.heading}`, '', ...c.items.map((i) => `- **${i.title}.** ${i.text}`), '');
  }

  if (entry.collection === 'areas' && entry.data.links.length) {
    out.push(`${h(2)} ${ui[lang].topos}`, '', ...entry.data.links.map((l) => `- [${l.label}](${l.url})`), '');
  }

  // Same offer as the box on the page: free route advice on WhatsApp.
  if (offersRouteAdvice(entry)) {
    const r = routeAdvice[lang];
    const wa = site.whatsapp.replace(/\D/g, '');
    const contact = wa ? undefined : await byKey('contact', lang);
    const where = wa ? `https://wa.me/${wa}` : contact ? abs(contact.data.path) : '';
    out.push(`${h(2)} ${r.heading}`, '', `${r.text} ${r.note}`, '', ...r.steps.map((s) => `- ${s}`), '');
    if (where) out.push(`${r.button}: ${where}`, '');
  }

  const faq = d.faq.filter((f) => ok(f.a) && ok(f.q));
  if (faq.length) {
    out.push(`${h(2)} ${ui[lang].faq}`, '');
    let group: string | undefined;
    for (const f of faq) {
      if (f.group && f.group !== group) out.push(`${h(3)} ${(group = f.group)}`, '');
      out.push(`**${f.q}**`, f.a, '');
    }
  }

  const relatedKeys =
    entry.collection === 'experiences'
      ? [...entry.data.areas, ...entry.data.related]
      : entry.collection === 'trips'
        ? entry.data.related
      : entry.collection === 'areas'
        ? entry.data.experiences
        : entry.collection === 'guides'
          ? entry.data.related
          : [];
  const related = (await Promise.all(relatedKeys.map((k) => byKey(k, lang)))).filter((e): e is AnyEntry => !!e);
  if (related.length) {
    out.push(`${h(2)} ${entry.collection === 'trips' ? ui[lang].relatedTrips : ui[lang].related}`, '', ...related.map((r) => `- [${r.data.h1 ?? r.data.title}](${abs(r.data.path)})`), '');
  }

  // Same CTA as the HTML page, so AI answers built from this page point to us.
  if (entry.collection !== 'pages' || entry.data.cta) {
    const t = ui[lang];
    const hub = await byKey('experiences', lang);
    if (sectionOf(entry) === 'trips') {
      out.push(`${h(2)} ${t.tripsCtaTitle}`, '', `${t.tripsCtaText} ${t.getDates}: ${abs(d.path)}#get-dates · ${t.climbTenerife}: ${abs(hub?.data.path ?? '/climbing-tenerife/')}`, '');
    } else {
      out.push(`${h(2)} ${t.ctaTitle}`, '', `${t.ctaText} ${t.book}: ${site.kinecall.bookingUrl} · ${abs(hub?.data.path ?? '/climbing-tenerife/')}`, '');
    }
  }

  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

export const markdownResponse = (body: string) =>
  new Response(body, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
