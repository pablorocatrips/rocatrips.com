// How the guide's qualification is named on the page. Few people outside Spain
// know "TD3" (Técnico Deportivo Superior en Escalada, the top level of Spain's
// state qualification for climbing guides), so a plain title carries the
// meaning and the official name follows as the proof. Used by ExpFacts (guide row) and TrustBar.
import type { Locale } from '../i18n';

// The official name of the qualification, the same in every language.
const OFFICIAL = 'Técnico Deportivo Superior en Escalada (TD3)';

export const qualification: Record<Locale, { title: string; diploma: string }> = {
  en: { title: 'Top-qualified local climbing guide', diploma: OFFICIAL },
  es: { title: 'Guía de escalada local con la máxima titulación', diploma: OFFICIAL },
  de: { title: 'Einheimischer Kletterführer mit höchster Qualifikation', diploma: OFFICIAL },
  fr: { title: "Guide d'escalade local au plus haut diplôme", diploma: OFFICIAL },
  it: { title: 'Guida di arrampicata locale con la massima qualifica', diploma: OFFICIAL },
  pl: { title: 'Miejscowy przewodnik wspinaczkowy z najwyższymi uprawnieniami', diploma: OFFICIAL },
};
