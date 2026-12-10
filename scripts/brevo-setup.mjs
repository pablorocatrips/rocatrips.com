#!/usr/bin/env node
// One-time Brevo set-up for the trips newsletter (see docs/newsletter.md):
// contact attributes, one list per language and one double opt-in confirmation
// template per language. Safe to re-run: anything that already exists (same
// name) is kept, not duplicated. Prints the IDs for wrangler.jsonc.
//
//   BREVO_API_KEY=... node scripts/brevo-setup.mjs
//   (or put BREVO_API_KEY=... in .dev.vars, which is git-ignored)
//   node scripts/brevo-setup.mjs --html <dir>   # just write the templates as files
//
// Optional: SENDER_EMAIL=hello@rocatrips.com to pick the sender; otherwise the
// first active Brevo sender on rocatrips.com, then the first active one.
import { readFileSync } from 'node:fs';

const copy = {
  en: {
    subject: 'Confirm your email to get our climbing trip dates',
    preheader: 'One click to hear about new trips and dates first.',
    eyebrow: 'Morocco · Mainland Spain · Canary Islands',
    alt: 'Taghia gorge, Morocco',
    home: '/climbing-trips/',
    footer: 'Rocatrips · Climbing trips and guided climbing in Tenerife',
    title: 'One click and you are on the list',
    text: 'Thanks for signing up for news about Rocatrips climbing trips. Confirm your email and you will hear about new trips and dates before anyone else.',
    button: 'Confirm my email',
    ignore: 'If you did not sign up, just ignore this email: you will not be added to the list.',
  },
  es: {
    subject: 'Confirma tu email para recibir las fechas de los viajes',
    preheader: 'Un clic para enterarte antes que nadie de los nuevos viajes y fechas.',
    eyebrow: 'Marruecos · Península · Canarias',
    alt: 'Garganta de Taghia, Marruecos',
    home: '/es/viajes-de-escalada/',
    footer: 'Rocatrips · Viajes de escalada y escalada guiada en Tenerife',
    title: 'Un clic y estás en la lista',
    text: 'Gracias por apuntarte a las novedades de los viajes de escalada de Rocatrips. Confirma tu email y te enterarás de los nuevos viajes y fechas antes que nadie.',
    button: 'Confirmar mi email',
    ignore: 'Si no te has apuntado tú, ignora este email: no te añadiremos a la lista.',
  },
  fr: {
    subject: 'Confirmez votre email pour recevoir les dates des voyages',
    preheader: 'Un clic pour connaître les nouveaux voyages et dates en premier.',
    eyebrow: 'Maroc · Espagne continentale · Canaries',
    alt: 'Gorges de Taghia, Maroc',
    home: '/fr/voyages-escalade/',
    footer: "Rocatrips · Voyages d'escalade et escalade guidée à Tenerife",
    title: 'Un clic et vous êtes sur la liste',
    text: "Merci de vous être inscrit aux nouvelles des voyages d'escalade Rocatrips. Confirmez votre email et vous connaîtrez les nouveaux voyages et dates avant tout le monde.",
    button: 'Confirmer mon email',
    ignore: "Si vous ne vous êtes pas inscrit, ignorez cet email : vous ne serez pas ajouté à la liste.",
  },
};
// Same look as the site: ink header with the triangle mark, Archivo (falls back to
// Arial/Helvetica where web fonts don't load), uppercase 900 headings, trips green.
const IMG = 'https://rocatrips.com/email/trips-header.jpg';
const FONT = "'Archivo','Helvetica Neue',Helvetica,Arial,sans-serif";
const html = (c, lang) => `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only"><title>${c.subject}</title>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100..125,400..900&display=swap" rel="stylesheet">
<style>@media (max-width:600px){.px{padding-left:24px!important;padding-right:24px!important}.h1{font-size:26px!important}}</style>
</head>
<body style="margin:0;padding:0;background:#f5f4f1;">
  <div style="display:none;max-height:0;overflow:hidden;">${c.preheader}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f4f1;">
    <tr><td align="center" style="padding:24px 12px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
        <tr><td class="px" style="background:#0c0d0f;padding:18px 32px;">
          <a href="https://rocatrips.com${c.home}" style="color:#ffffff;text-decoration:none;font-family:${FONT};font-weight:900;font-size:20px;letter-spacing:-0.01em;"><span style="color:#d4521c;">&#9650;</span>&nbsp;Rocatrips</a>
        </td></tr>
        <tr><td style="background:#0c0d0f;border-bottom:4px solid #1f7a4f;line-height:0;">
          <img src="${IMG}" width="560" alt="${c.alt}" style="display:block;width:100%;max-width:560px;height:auto;border:0;">
        </td></tr>
        <tr><td class="px" style="background:#ffffff;padding:36px 40px 8px;">
          <p style="margin:0 0 12px;font-family:${FONT};font-size:12px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#1f7a4f;">${c.eyebrow}</p>
          <h1 class="h1" style="margin:0;font-family:${FONT};font-weight:900;font-stretch:125%;font-size:30px;line-height:1.05;text-transform:uppercase;color:#0c0d0f;">${c.title}</h1>
          <p style="margin:18px 0 0;font-family:${FONT};font-size:17px;line-height:1.6;color:#16171a;">${c.text}</p>
        </td></tr>
        <tr><td class="px" style="background:#ffffff;padding:28px 40px 36px;">
          <table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:#1f7a4f;">
            <a href="{{ doubleoptin }}" style="display:inline-block;padding:16px 30px;font-family:${FONT};font-size:15px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:#ffffff;text-decoration:none;">${c.button}</a>
          </td></tr></table>
          <p style="margin:24px 0 0;font-family:${FONT};font-size:14px;line-height:1.5;color:#5d6066;">${c.ignore}</p>
        </td></tr>
        <tr><td class="px" style="background:#0c0d0f;padding:22px 40px;font-family:${FONT};font-size:13px;line-height:1.6;color:#b9bcc2;">
          ${c.footer}<br>
          <a href="https://rocatrips.com${c.home}" style="color:#ffffff;">rocatrips.com</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;

// `--html <dir>`: only write the three templates as files (to paste into Brevo
// by hand, or to preview in a browser). Needs no API key.
const htmlDir = process.argv.includes('--html') ? process.argv[process.argv.indexOf('--html') + 1] : undefined;
if (htmlDir) {
  const { mkdirSync, writeFileSync } = await import('node:fs');
  mkdirSync(htmlDir, { recursive: true });
  for (const lang of ['en', 'es', 'fr']) writeFileSync(`${htmlDir}/optin-${lang}.html`, html(copy[lang], lang));
  console.log(`Wrote ${htmlDir}/optin-{en,es,fr}.html`);
  process.exit(0);
}

const fromDevVars = () => {
  try {
    const line = readFileSync('.dev.vars', 'utf8').split('\n').find((l) => l.startsWith('BREVO_API_KEY='));
    return line?.slice('BREVO_API_KEY='.length).trim().replace(/^["']|["']$/g, '');
  } catch { return undefined; }
};
const KEY = process.env.BREVO_API_KEY || fromDevVars();
if (!KEY) { console.error('Set BREVO_API_KEY (environment or .dev.vars).'); process.exit(1); }

const api = async (method, path, body) => {
  const res = await fetch(`https://api.brevo.com/v3${path}`, {
    method,
    headers: { 'api-key': KEY, Accept: 'application/json', 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status}: ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : {};
};

// ---- Attributes (names and types must match worker/index.ts) ----
const ATTRIBUTES = {
  LANG: 'text', TRIPS: 'text', SEASON: 'text', SOURCE_PAGE: 'text',
  WHATSAPP: 'text', CONSENT_TS: 'text', WA_CONSENT_TS: 'text', WA_CONSENT: 'boolean',
};
const existingAttrs = new Set(((await api('GET', '/contacts/attributes')).attributes ?? []).map((a) => a.name));
for (const [name, type] of Object.entries(ATTRIBUTES)) {
  if (existingAttrs.has(name)) { console.log(`attribute ${name}: exists`); continue; }
  await api('POST', `/contacts/attributes/normal/${name}`, { type });
  console.log(`attribute ${name}: created (${type})`);
}

// ---- Lists, in a "Trips" folder ----
const folders = (await api('GET', '/contacts/folders?limit=50')).folders ?? [];
const folderId = folders.find((f) => f.name === 'Trips')?.id ?? (await api('POST', '/contacts/folders', { name: 'Trips' })).id;
const lists = (await api('GET', '/contacts/lists?limit=50')).lists ?? [];
const listIds = {};
for (const lang of ['en', 'es', 'fr']) {
  const name = `Trips ${lang.toUpperCase()}`;
  const found = lists.find((l) => l.name === name);
  listIds[lang] = found?.id ?? (await api('POST', '/contacts/lists', { name, folderId })).id;
  console.log(`list ${name}: ${found ? 'exists' : 'created'} (id ${listIds[lang]})`);
}

// ---- Double opt-in templates ----
const senders = ((await api('GET', '/senders')).senders ?? []).filter((s) => s.active !== false);
const sender =
  senders.find((s) => s.email === process.env.SENDER_EMAIL) ??
  senders.find((s) => s.email.endsWith('@rocatrips.com')) ??
  senders[0];
if (!sender) { console.error('No active sender in Brevo: add one under Senders, domains & IPs.'); process.exit(1); }
console.log(`sender: ${sender.name} <${sender.email}>`);

const templates = (await api('GET', '/smtp/templates?limit=1000')).templates ?? [];
const templateIds = {};
for (const lang of ['en', 'es', 'fr']) {
  const name = `Trips double opt-in ${lang.toUpperCase()}`;
  const found = templates.find((t) => t.name === name);
  templateIds[lang] = found?.id ?? (await api('POST', '/smtp/templates', {
    templateName: name,
    tag: 'optin', // marks it as a double opt-in template
    subject: copy[lang].subject,
    htmlContent: html(copy[lang], lang),
    sender: { name: sender.name || 'Rocatrips', email: sender.email },
    isActive: true,
  })).id;
  console.log(`template ${name}: ${found ? 'exists' : 'created'} (id ${templateIds[lang]})`);
}

console.log('\nwrangler.jsonc vars:');
console.log(`  "BREVO_LISTS": ${JSON.stringify(JSON.stringify(listIds))},`);
console.log(`  "BREVO_DOI_TEMPLATES": ${JSON.stringify(JSON.stringify(templateIds))},`);
