// IndexNow (scripts/indexnow.mjs): key file in the build and changed-page detection.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KEY, parseSitemap, changedUrls } from '../scripts/indexnow.mjs';

const dist = (f) => readFileSync(new URL(`../dist/${f}`, import.meta.url), 'utf8');

test('the IndexNow key file is published', () => {
  assert.equal(dist(`${KEY}.txt`).trim(), KEY);
});

test('every page in the built sitemap is read, with its lastmod', () => {
  const xml = dist('sitemap-0.xml');
  const pages = parseSitemap(xml);
  assert.ok(pages.size > 0);
  assert.equal(pages.size, xml.split('<url>').length - 1);
  for (const [url, lastmod] of pages) assert.ok(lastmod, `${url}: no lastmod`);
  // The script reads sitemap-0.xml only: fail if the sitemap is ever split.
  assert.equal(dist('sitemap-index.xml').split('<sitemap>').length - 1, 1);
});

test('only new, updated and removed pages are submitted', () => {
  const before = new Map([['/same/', '1'], ['/edited/', '1'], ['/gone/', '1']]);
  const after = new Map([['/same/', '1'], ['/edited/', '2'], ['/new/', '1']]);
  assert.deepEqual(changedUrls(before, after), ['/edited/', '/new/', '/gone/']);
  assert.deepEqual(changedUrls(before, before), []);
});
