// "Ask us anything" links: open a WhatsApp chat with a prefilled message when
// site.whatsapp is set; otherwise fall back to the contact page.
import { site } from '../site.config';
import { routeAdvice, type Locale } from '../i18n';
import { byKey, destinationOf, sectionOf, type AnyEntry } from './routes';

const greeting: Record<Locale, string> = {
  en: "Hi Rocatrips! I'd like to ask about climbing in Tenerife.",
  es: '¡Hola Rocatrips! Quería preguntar sobre escalar en Tenerife.',
  de: 'Hallo Rocatrips! Ich habe eine Frage zum Klettern auf Teneriffa.',
  fr: "Bonjour Rocatrips ! J'ai une question sur l'escalade à Tenerife.",
  it: 'Ciao Rocatrips! Ho una domanda sull\'arrampicata a Tenerife.',
  pl: 'Cześć Rocatrips! Mam pytanie o wspinaczkę na Teneryfie.',
};

// Trips section: ask about the trip on the page, or about the trips in general.
const tripGreeting: Record<Locale, (name: string) => string> = {
  en: (n) => `Hi Rocatrips! I'd like to ask about the climbing trip "${n}".`,
  es: (n) => `¡Hola Rocatrips! Quería preguntar por el viaje de escalada «${n}».`,
  de: (n) => `Hallo Rocatrips! Ich habe eine Frage zur Kletterreise „${n}“.`,
  fr: (n) => `Bonjour Rocatrips ! J'ai une question sur le voyage d'escalade « ${n} ».`,
  it: (n) => `Ciao Rocatrips! Ho una domanda sul viaggio di arrampicata «${n}».`,
  pl: (n) => `Cześć Rocatrips! Mam pytanie o wyjazd wspinaczkowy „${n}”.`,
};
const tripsGreeting: Record<Locale, string> = {
  en: "Hi Rocatrips! I'd like to ask about your climbing trips.",
  es: '¡Hola Rocatrips! Quería preguntar por vuestros viajes de escalada.',
  de: 'Hallo Rocatrips! Ich habe eine Frage zu euren Kletterreisen.',
  fr: "Bonjour Rocatrips ! J'ai une question sur vos voyages d'escalade.",
  it: 'Ciao Rocatrips! Ho una domanda sui vostri viaggi di arrampicata.',
  pl: 'Cześć Rocatrips! Mam pytanie o wasze wyjazdy wspinaczkowe.',
};

/** Every page of the Tenerife climbing guide (hub, sub pages, long-form guides, crag
 *  table, crags): they offer free route advice to climbers who climb on their own. */
export function offersRouteAdvice(entry: AnyEntry): boolean {
  return destinationOf(entry) === 'tenerife';
}

/** What a WhatsApp chat started on this page is about: a trip (its name), the trips,
 *  route advice in Tenerife ('routes'), or Tenerife in general (undefined). */
export function askTopic(entry: AnyEntry): string | undefined {
  if (offersRouteAdvice(entry)) return 'routes';
  if (entry.collection === 'trips') return entry.data.navLabel ?? entry.data.title;
  return sectionOf(entry) === 'trips' ? 'trips' : undefined;
}

export interface AskLink { href: string; external: boolean; }

/**
 * `ref` (the page's translationKey) is appended to the prefilled message as
 * "[ref: beginners]", so each WhatsApp chat shows which page it came from.
 * `topic` (see askTopic): trips pages ask about that trip or the trips; Tenerife
 * guide pages ask for route advice (a short questionnaire, the ref on its own line);
 * other Tenerife pages keep the Tenerife greeting. The
 * tracking script adds "-ads" when the visit came from a Google Ads click.
 */
export async function askUsLink(lang: Locale, ref?: string, topic?: string): Promise<AskLink | undefined> {
  const number = site.whatsapp.replace(/\D/g, '');
  if (number) {
    const hello =
      !topic ? greeting[lang]
      : topic === 'routes' ? routeAdvice[lang].message
      : topic === 'trips' ? tripsGreeting[lang]
      : tripGreeting[lang](topic);
    const text = ref ? `${hello}${hello.includes('\n') ? '\n\n' : ' '}[ref: ${ref}]` : hello;
    return { href: `https://wa.me/${number}?text=${encodeURIComponent(text)}`, external: true };
  }
  const contact = await byKey('contact', lang);
  return contact ? { href: contact.data.path, external: false } : undefined;
}
