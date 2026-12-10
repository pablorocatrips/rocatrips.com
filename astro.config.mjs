// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const SITE = 'https://rocatrips.com';

// path → { updated, noindex } read from the content frontmatter, so the sitemap
// gets a real <lastmod> per page and leaves out noindex utility pages (e.g. the
// newsletter "subscription confirmed" pages). A plain regex is enough: `path`,
// `updated` and `noindex` are simple one-line scalars in every content file.
const pageMeta = new Map();
/** @param {string} dir */
const scan = (dir) => {
  for (const f of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, f.name);
    if (f.isDirectory()) scan(p);
    else if (f.name.endsWith('.md')) {
      const fm = readFileSync(p, 'utf8').match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
      /** @param {string} k */
      const get = (k) => fm.match(new RegExp(`^${k}:\\s*["']?([^"'\\n]+)`, 'm'))?.[1]?.trim();
      const path = get('path');
      if (path) pageMeta.set(path, { updated: get('updated'), noindex: get('noindex') === 'true' });
    }
  }
};
scan('./src/content');
/** @param {string} url */
const pathOf = (url) => new URL(url).pathname;

export default defineConfig({
  site: SITE,
  trailingSlash: 'always',
  build: { format: 'directory' },
  integrations: [
    sitemap({
      i18n: {
        defaultLocale: 'en',
        locales: { en: 'en', es: 'es', fr: 'fr' }, // German hidden for now (see hiddenLocales in src/i18n.ts)
      },
      filter: (url) => !pageMeta.get(pathOf(url))?.noindex,
      serialize: (item) => {
        const updated = pageMeta.get(pathOf(item.url))?.updated;
        return updated ? { ...item, lastmod: new Date(updated).toISOString().slice(0, 10) } : item;
      },
    }),
  ],
});
