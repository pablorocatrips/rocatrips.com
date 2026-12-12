// /llms-full.txt: every English page as Markdown in one file, so an assistant
// can load the whole site in a single request. Order: experiences → trips → areas →
// climbing guides (every place) → long-form guides → other pages (most useful first, in case of truncation).
import type { APIRoute } from 'astro';
import { listing, destinationOf } from '../lib/routes';
import { entryToMarkdown } from '../lib/markdown';
import { destinations } from '../lib/destinations';
import { site } from '../site.config';

export const GET: APIRoute = async () => {
  const [experiences, trips, areas, guides, pages] = await Promise.all([
    listing('experiences', 'en'),
    listing('trips', 'en'),
    listing('areas', 'en'),
    listing('guides', 'en'),
    listing('pages', 'en'),
  ]);
  const legal = (p: (typeof pages)[number]) => p.data.path.startsWith('/legal/');
  // Climbing guide pages, grouped by place (destinations order), each hub first.
  const rank = (p: (typeof pages)[number]) => destinations.indexOf(destinationOf(p)!) * 2 + (p.data.template === 'destination-hub' ? 0 : 1);
  const plan = pages.filter((p) => !!destinationOf(p) && p.data.template !== 'areas-hub').sort((a, b) => rank(a) - rank(b));
  const rest = pages.filter((p) => !plan.includes(p) && !legal(p));
  const ordered = [...rest.filter((p) => p.data.path === '/'), ...experiences, ...trips, ...areas, ...plan, ...guides, ...rest.filter((p) => p.data.path !== '/')];

  const docs = await Promise.all(ordered.map((e) => entryToMarkdown(e, { level: 2 })));
  const body = [
    `# ${site.name}: full site content`,
    '',
    `> ${site.description}`,
    '',
    `Source: ${site.url}. Generated ${new Date().toISOString().slice(0, 10)}. Each section below is one page; cite the URL given in each section.`,
    '',
    ...docs.flatMap((d) => [d, '---', '']),
  ].join('\n');

  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
