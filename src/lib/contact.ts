// "Ask us anything" links: open a WhatsApp chat with a prefilled message when
// site.whatsapp is set; otherwise fall back to the contact page.
import { site } from '../site.config';
import type { Locale } from '../i18n';
import { byKey } from './routes';

const greeting: Record<Locale, string> = {
  en: "Hi Rocatrips! I'd like to ask about climbing in Tenerife.",
  es: '¡Hola Rocatrips! Quería preguntar sobre escalar en Tenerife.',
  de: 'Hallo Rocatrips! Ich habe eine Frage zum Klettern auf Teneriffa.',
  fr: "Bonjour Rocatrips ! J'ai une question sur l'escalade à Tenerife.",
};

export interface AskLink { href: string; external: boolean; }

/**
 * `ref` (the page's translationKey) is appended to the prefilled message as
 * "[ref: beginners]", so each WhatsApp chat shows which page it came from. The
 * tracking script adds "-ads" when the visit came from a Google Ads click.
 */
export async function askUsLink(lang: Locale, ref?: string): Promise<AskLink | undefined> {
  const number = site.whatsapp.replace(/\D/g, '');
  if (number) {
    const text = ref ? `${greeting[lang]} [ref: ${ref}]` : greeting[lang];
    return { href: `https://wa.me/${number}?text=${encodeURIComponent(text)}`, external: true };
  }
  const contact = await byKey('contact', lang);
  return contact ? { href: contact.data.path, external: false } : undefined;
}
