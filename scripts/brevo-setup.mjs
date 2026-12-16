#!/usr/bin/env node
// One-time Brevo set-up for the trips newsletter (see docs/newsletter.md):
// contact attributes, one list per language, a pending opt-in list and one double
// opt-in confirmation template per language. Safe to re-run: anything that already exists (same
// name) is kept, not duplicated. Prints the IDs for wrangler.jsonc.
//
//   BREVO_API_KEY=... node scripts/brevo-setup.mjs
//   (or put BREVO_API_KEY=... in .dev.vars, which is git-ignored)
//   node scripts/brevo-setup.mjs --html <dir>   # just write the templates as files
//   node scripts/brevo-setup.mjs --update       # also rewrite existing templates' subject and HTML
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
    text: 'Thanks for telling us where you would like to climb. We set trip dates where there is interest, so your sign-up counts. Confirm your email and you will hear about new trips and dates before anyone else.',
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
    text: 'Gracias por decirnos dónde quieres escalar. Ponemos fechas donde hay interés, así que tu apunte cuenta. Confirma tu email y te enterarás de los nuevos viajes y fechas antes que nadie.',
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
    text: "Merci de nous avoir dit où vous aimeriez grimper. Nous fixons les dates là où il y a de l'intérêt : votre inscription compte. Confirmez votre email et vous connaîtrez les nouveaux voyages et dates avant tout le monde.",
    button: 'Confirmer mon email',
    ignore: "Si vous ne vous êtes pas inscrit, ignorez cet email : vous ne serez pas ajouté à la liste.",
  },
  de: {
    subject: 'Bestätige deine E-Mail für unsere Kletterreise-Termine',
    preheader: 'Ein Klick, und du erfährst neue Reisen und Termine als Erstes.',
    eyebrow: 'Marokko · Festland-Spanien · Kanaren',
    alt: 'Taghia-Schlucht, Marokko',
    home: '/de/kletterreisen/',
    footer: 'Rocatrips · Kletterreisen und geführtes Klettern auf Teneriffa',
    title: 'Ein Klick und du bist auf der Liste',
    text: 'Danke, dass du uns gesagt hast, wo du klettern möchtest. Wir legen Termine dort fest, wo es Interesse gibt, deine Anmeldung zählt also. Bestätige deine E-Mail, und du erfährst neue Reisen und Termine vor allen anderen.',
    button: 'E-Mail bestätigen',
    ignore: 'Wenn du dich nicht angemeldet hast, ignoriere diese E-Mail einfach: Du wirst nicht in die Liste aufgenommen.',
  },
  it: {
    subject: 'Conferma la tua email per ricevere le date dei viaggi',
    preheader: 'Un clic per conoscere per primo nuovi viaggi e date.',
    eyebrow: 'Marocco · Spagna continentale · Canarie',
    alt: 'Gola di Taghia, Marocco',
    home: '/it/viaggi-arrampicata/',
    footer: 'Rocatrips · Viaggi di arrampicata e arrampicata guidata a Tenerife',
    title: 'Un clic e sei nella lista',
    text: "Grazie per averci detto dove vorresti arrampicare. Fissiamo le date dove c'è interesse, quindi la tua iscrizione conta. Conferma la tua email e saprai dei nuovi viaggi e delle date prima di tutti.",
    button: 'Conferma la mia email',
    ignore: 'Se non ti sei iscritto tu, ignora questa email: non verrai aggiunto alla lista.',
  },
  pl: {
    subject: 'Potwierdź e-mail, aby otrzymywać terminy wyjazdów',
    preheader: 'Jedno kliknięcie, by pierwszy dowiadywać się o nowych wyjazdach i terminach.',
    eyebrow: 'Maroko · Hiszpania kontynentalna · Kanary',
    alt: 'Wąwóz Taghia, Maroko',
    home: '/pl/wyjazdy-wspinaczkowe/',
    footer: 'Rocatrips · Wyjazdy wspinaczkowe i wspinaczka z przewodnikiem na Teneryfie',
    title: 'Jedno kliknięcie i jesteś na liście',
    text: 'Dziękujemy, że napisałeś, gdzie chcesz się wspinać. Terminy ustalamy tam, gdzie jest zainteresowanie, więc twój zapis się liczy. Potwierdź e-mail, a o nowych wyjazdach i terminach dowiesz się przed wszystkimi.',
    button: 'Potwierdzam e-mail',
    ignore: 'Jeśli to nie ty się zapisałeś, zignoruj tę wiadomość: nie zostaniesz dodany do listy.',
  },
};
const LANGS = Object.keys(copy);
// Same look as the site (src/layouts/Base.astro): logo-green header with the volcano
// mark and ROCA / TRIPS stacked in white and mint, one accent green, ink footer,
// Archivo (falls back to Arial/Helvetica where web fonts don't load), uppercase 900
// headings. The mark is a PNG (public/email/logo-mark.png, 2x, made from
// public/brand/logo-mark.svg) because Gmail and Outlook don't show SVG.
const IMG = 'https://rocatrips.com/email/trips-header.jpg';
const MARK = 'https://rocatrips.com/email/logo-mark.png';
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
        <tr><td class="px" style="background:#00592d;padding:14px 32px;">
          <a href="https://rocatrips.com${c.home}" style="text-decoration:none;"><table role="presentation" cellpadding="0" cellspacing="0"><tr>
            <td style="padding-right:10px;line-height:0;"><img src="${MARK}" width="51" height="47" alt="" style="display:block;border:0;"></td>
            <td style="font-family:${FONT};font-weight:900;font-stretch:125%;font-size:19px;line-height:0.92;letter-spacing:0.01em;text-transform:uppercase;"><span style="color:#ffffff;">Roca</span><br><span style="color:#a6e3bd;">Trips</span></td>
          </tr></table></a>
        </td></tr>
        <tr><td style="background:#00592d;border-bottom:4px solid #0a7d46;line-height:0;">
          <img src="${IMG}" width="560" alt="${c.alt}" style="display:block;width:100%;max-width:560px;height:auto;border:0;">
        </td></tr>
        <tr><td class="px" style="background:#ffffff;padding:36px 40px 8px;">
          <p style="margin:0 0 12px;font-family:${FONT};font-size:12px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#0a7d46;">${c.eyebrow}</p>
          <h1 class="h1" style="margin:0;font-family:${FONT};font-weight:900;font-stretch:125%;font-size:30px;line-height:1.05;text-transform:uppercase;color:#0c0d0f;">${c.title}</h1>
          <p style="margin:18px 0 0;font-family:${FONT};font-size:17px;line-height:1.6;color:#16171a;">${c.text}</p>
        </td></tr>
        <tr><td class="px" style="background:#ffffff;padding:28px 40px 36px;">
          <table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:#0a7d46;">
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

// `--html <dir>`: only write the templates as files (to paste into Brevo
// by hand, or to preview in a browser). Needs no API key.
const htmlDir = process.argv.includes('--html') ? process.argv[process.argv.indexOf('--html') + 1] : undefined;
if (htmlDir) {
  const { mkdirSync, writeFileSync } = await import('node:fs');
  mkdirSync(htmlDir, { recursive: true });
  for (const lang of LANGS) writeFileSync(`${htmlDir}/optin-${lang}.html`, html(copy[lang], lang));
  console.log(`Wrote ${htmlDir}/optin-{${LANGS.join(',')}}.html`);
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
for (const lang of LANGS) {
  const name = `Trips ${lang.toUpperCase()}`;
  const found = lists.find((l) => l.name === name);
  listIds[lang] = found?.id ?? (await api('POST', '/contacts/lists', { name, folderId })).id;
  console.log(`list ${name}: ${found ? 'exists' : 'created'} (id ${listIds[lang]})`);
}
// Everyone who signed up but hasn't clicked the confirmation link yet. The Worker
// adds them here in step 1 (so steps 2-3 can save their answers) and a daily
// cron removes them once they're on a Trips list. Never send campaigns to it.
const PENDING = 'Trips pending opt-in';
const pendingFound = lists.find((l) => l.name === PENDING);
const pendingId = pendingFound?.id ?? (await api('POST', '/contacts/lists', { name: PENDING, folderId })).id;
console.log(`list ${PENDING}: ${pendingFound ? 'exists' : 'created'} (id ${pendingId})`);

// ---- Double opt-in templates ----
const senders = ((await api('GET', '/senders')).senders ?? []).filter((s) => s.active !== false);
const sender =
  senders.find((s) => s.email === process.env.SENDER_EMAIL) ??
  senders.find((s) => s.email.endsWith('@rocatrips.com')) ??
  senders[0];
if (!sender) { console.error('No active sender in Brevo: add one under Senders, domains & IPs.'); process.exit(1); }
console.log(`sender: ${sender.name} <${sender.email}>`);

const UPDATE = process.argv.includes('--update');
const templates = (await api('GET', '/smtp/templates?limit=1000')).templates ?? [];
const templateIds = {};
for (const lang of LANGS) {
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
  if (found && UPDATE) {
    await api('PUT', `/smtp/templates/${found.id}`, { subject: copy[lang].subject, htmlContent: html(copy[lang], lang) });
    console.log(`template ${name}: updated (id ${found.id})`);
  } else console.log(`template ${name}: ${found ? 'exists' : 'created'} (id ${templateIds[lang]})`);
}

console.log('\nwrangler.jsonc vars:');
console.log(`  "BREVO_LISTS": ${JSON.stringify(JSON.stringify(listIds))},`);
console.log(`  "BREVO_DOI_TEMPLATES": ${JSON.stringify(JSON.stringify(templateIds))},`);
console.log(`  "BREVO_PENDING_LIST": "${pendingId}",`);
