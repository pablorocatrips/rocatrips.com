#!/usr/bin/env node
// Tells search engines (Bing, Yandex, Seznam, Naver...; not Google) which pages
// changed, through IndexNow (https://www.indexnow.org/documentation).
// Run by .github/workflows/deploy.yml around each deploy:
//
//   node scripts/indexnow.mjs plan urls.json          # before: live sitemap vs dist/
//   node scripts/indexnow.mjs plan urls.json --all    # before: every page
//   node scripts/indexnow.mjs submit urls.json        # after: send the list
//
// A page counts as changed when it is new, removed, or its <lastmod> (the
// `updated` date in its frontmatter) is different from the live one.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const SITE = 'https://rocatrips.com';
// Not a secret: IndexNow checks it against the public file /<KEY>.txt (public/<KEY>.txt).
export const KEY = '980058596b5e51174deebb5f92fd22a0';
const KEY_URL = `${SITE}/${KEY}.txt`;
const MAX_URLS = 10_000; // per request, set by the protocol

/** Sitemap XML → Map of URL → lastmod. */
export function parseSitemap(xml) {
  return new Map(
    [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, entry]) => [
      entry.match(/<loc>([^<]+)<\/loc>/)[1].replaceAll('&amp;', '&'),
      entry.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1] ?? '',
    ]),
  );
}

/** URLs that are new, have another lastmod, or are gone. */
export function changedUrls(before, after) {
  return [
    ...[...after].filter(([url, lastmod]) => before.get(url) !== lastmod).map(([url]) => url),
    ...[...before.keys()].filter((url) => !after.has(url)),
  ];
}

const get = (url) => fetch(url, { signal: AbortSignal.timeout(20_000) });

async function keyIsLive() {
  const res = await get(KEY_URL);
  return res.ok && (await res.text()).trim() === KEY;
}

async function plan(file, all) {
  const after = parseSitemap(readFileSync(new URL('../dist/sitemap-0.xml', import.meta.url), 'utf8'));
  let urls;
  // No key on the live site yet means IndexNow has never run: send every page.
  if (all || !(await keyIsLive())) {
    urls = [...after.keys()];
  } else {
    const res = await get(`${SITE}/sitemap-0.xml`);
    if (!res.ok) throw new Error(`Live sitemap: HTTP ${res.status}`);
    const before = parseSitemap(await res.text());
    if (!before.size) throw new Error('Live sitemap has no URLs');
    urls = changedUrls(before, after);
  }
  writeFileSync(file, JSON.stringify(urls, null, 2));
  console.log(`${urls.length} of ${after.size} pages to submit`);
  for (const url of urls.slice(0, 50)) console.log(`  ${url}`);
  if (urls.length > 50) console.log(`  ... and ${urls.length - 50} more`);
}

async function submit(file) {
  const urls = JSON.parse(readFileSync(file, 'utf8'));
  if (!urls.length) return console.log('No changed pages, nothing to submit');
  // A new deploy can take a few seconds to reach every Cloudflare location.
  for (let tries = 1; !(await keyIsLive()); tries++) {
    if (tries === 6) throw new Error(`Key file is not live: ${KEY_URL}`);
    await new Promise((r) => setTimeout(r, 5_000));
  }
  for (let i = 0; i < urls.length; i += MAX_URLS) {
    const urlList = urls.slice(i, i + MAX_URLS);
    const res = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: new URL(SITE).host, key: KEY, keyLocation: KEY_URL, urlList }),
      signal: AbortSignal.timeout(30_000),
    });
    // 200: accepted. 202: accepted, key check pending.
    if (!res.ok) throw new Error(`IndexNow: HTTP ${res.status} ${await res.text()}`);
    console.log(`Submitted ${urlList.length} URLs (HTTP ${res.status})`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [command, file, flag] = process.argv.slice(2);
  if (command === 'plan' && file) await plan(file, flag === '--all');
  else if (command === 'submit' && file) await submit(file);
  else {
    console.error('Usage: node scripts/indexnow.mjs plan <file> [--all] | submit <file>');
    process.exit(1);
  }
}
