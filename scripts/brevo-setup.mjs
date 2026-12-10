#!/usr/bin/env node
// One-time Brevo set-up for the trips newsletter (see docs/newsletter.md):
// contact attributes, one list per language and one double opt-in confirmation
// template per language. Safe to re-run: anything that already exists (same
// name) is kept, not duplicated. Prints the IDs for wrangler.jsonc.
//
//   BREVO_API_KEY=... node scripts/brevo-setup.mjs
//   (or put BREVO_API_KEY=... in .dev.vars, which is git-ignored)
//
// Optional: SENDER_EMAIL=hello@rocatrips.com to pick the sender; otherwise the
// first active Brevo sender on rocatrips.com, then the first active one.
import { readFileSync } from 'node:fs';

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

const copy = {
  en: {
    subject: 'Confirm your email to get our climbing trip dates',
    title: 'One click and you are on the list',
    text: 'Thanks for signing up for news about Rocatrips climbing trips. Confirm your email and you will hear about new trips and dates before anyone else.',
    button: 'Confirm my email',
    ignore: 'If you did not sign up, just ignore this email: you will not be added to the list.',
  },
  es: {
    subject: 'Confirma tu email para recibir las fechas de los viajes',
    title: 'Un clic y estás en la lista',
    text: 'Gracias por apuntarte a las novedades de los viajes de escalada de Rocatrips. Confirma tu email y te enterarás de los nuevos viajes y fechas antes que nadie.',
    button: 'Confirmar mi email',
    ignore: 'Si no te has apuntado tú, ignora este email: no te añadiremos a la lista.',
  },
  fr: {
    subject: 'Confirmez votre email pour recevoir les dates des voyages',
    title: 'Un clic et vous êtes sur la liste',
    text: "Merci de vous être inscrit aux nouvelles des voyages d'escalade Rocatrips. Confirmez votre email et vous connaîtrez les nouveaux voyages et dates avant tout le monde.",
    button: 'Confirmer mon email',
    ignore: "Si vous ne vous êtes pas inscrit, ignorez cet email : vous ne serez pas ajouté à la liste.",
  },
};
const html = (c, lang) => `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${c.subject}</title></head>
<body style="margin:0;padding:0;background:#f4f5f2;font-family:Helvetica,Arial,sans-serif;color:#1b1d21;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5f2;padding:32px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-top:4px solid #1f7a4f;">
        <tr><td style="padding:32px 32px 8px;font-size:22px;font-weight:900;letter-spacing:0.04em;text-transform:uppercase;">Rocatrips</td></tr>
        <tr><td style="padding:8px 32px 0;font-size:24px;font-weight:700;line-height:1.3;">${c.title}</td></tr>
        <tr><td style="padding:16px 32px 0;font-size:16px;line-height:1.6;">${c.text}</td></tr>
        <tr><td style="padding:28px 32px;">
          <a href="{{ doubleoptin }}" style="display:inline-block;background:#1f7a4f;color:#ffffff;text-decoration:none;font-weight:700;font-size:16px;padding:14px 28px;">${c.button}</a>
        </td></tr>
        <tr><td style="padding:0 32px 32px;font-size:13px;line-height:1.5;color:#6b6f76;">${c.ignore}</td></tr>
      </table>
      <p style="font-size:12px;color:#6b6f76;margin:16px 0 0;"><a href="https://rocatrips.com" style="color:#6b6f76;">rocatrips.com</a></p>
    </td></tr>
  </table>
</body></html>`;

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
