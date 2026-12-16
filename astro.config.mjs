// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const SITE = 'https://rocatrips.com';

// path → { updated, noindex, lang, key } read from the content frontmatter, so the
// sitemap gets a real <lastmod> per page, leaves out noindex utility pages (e.g.
// the newsletter "subscription confirmed" pages) and lists each page's
// translations as hreflang alternates. A plain regex is enough: these are simple
// one-line scalars in every content file.
/** @type {Map<string, { updated?: string, noindex: boolean, lang?: string, key?: string }>} */
const pageMeta = new Map();
// Mirrors hiddenLocales in src/i18n.ts: those pages aren't built, so no alternates.
/** @type {string[]} */
const HIDDEN_LOCALES = [];
/** @param {string} dir */
const scan = (dir) => {
  for (const f of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, f.name);
    if (f.isDirectory()) scan(p);
    else if (f.name.endsWith('.md')) {
      // \r?\n: Windows checkouts have CRLF line endings.
      const fm = readFileSync(p, 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
      /** @param {string} k */
      const get = (k) => fm.match(new RegExp(`^${k}:\\s*["']?([^"'\\r\\n]+)`, 'm'))?.[1]?.trim();
      const path = get('path');
      const lang = get('lang');
      if (path && !HIDDEN_LOCALES.includes(lang ?? '') && get('draft') !== 'true')
        pageMeta.set(path, { updated: get('updated'), noindex: get('noindex') === 'true', lang, key: get('translationKey') });
    }
  }
};
scan('./src/content');
// translationKey → [{ lang, url }] for every indexable page (hreflang alternates).
/** @type {Map<string, { lang: string, url: string }[]>} */
const byTranslation = new Map();
for (const [path, m] of pageMeta) {
  if (m.noindex || !m.key || !m.lang) continue;
  const list = byTranslation.get(m.key) ?? [];
  list.push({ lang: m.lang, url: new URL(path, SITE).toString() });
  byTranslation.set(m.key, list);
}

/** @param {string} url */
const pathOf = (url) => new URL(url).pathname;

export default defineConfig({
  site: SITE,
  trailingSlash: 'always',
  build: { format: 'directory' },
  integrations: [
    sitemap({
      filter: (url) => !pageMeta.get(pathOf(url))?.noindex,
      serialize: (item) => {
        const m = pageMeta.get(pathOf(item.url));
        if (!m) return item;
        // Translated pages have translated slugs (/es/escalada-tenerife/iniciacion/),
        // so alternates come from translationKey, not from the plugin's i18n option.
        const alts = (m.key && byTranslation.get(m.key)) || [];
        const en = alts.find((a) => a.lang === 'en');
        const links = alts.length > 1 ? [...alts, ...(en ? [{ lang: 'x-default', url: en.url }] : [])] : undefined;
        return { ...item, ...(m.updated && { lastmod: new Date(m.updated).toISOString().slice(0, 10) }), ...(links && { links }) };
      },
    }),
  ],
});
