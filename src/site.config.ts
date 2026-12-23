// Single source of truth for business facts. Keep these identical to the
// Google Business Profile, Tripadvisor and directory listings (entity consistency
// matters for both Google and AI assistants).
export const site = {
  name: 'Rocatrips',
  url: 'https://rocatrips.com',
  tagline: 'Guided rock climbing in Tenerife',
  description:
    'Small-group guided rock climbing days, courses and multi-pitch routes in Tenerife, Canary Islands. Gear included, all levels.',
  email: 'hello@rocatrips.com', // TODO
  phone: '+34 697 73 57 34', // international format; spaces are stripped for tel: links
  whatsapp: '34697735734', // international format, digits only. "Ask us anything" links open WhatsApp once set (contact page until then)
  address: {
    locality: 'Arico', // TODO: confirm base location
    region: 'Santa Cruz de Tenerife',
    country: 'ES',
  },
  geo: { lat: 28.166, lng: -16.48 }, // TODO: approximate Arico, replace with meeting point
  // Analytics and ads tracking (see docs/analytics.md). Everything goes through
  // one Google Tag Manager container: GA4 now, Google Ads tags later, with no
  // site code changes. While gtmId is empty the site ships no tracking code and
  // no cookie banner. The ID is public. GA4 measurement ID (set inside GTM, not here): G-VKQC0Q5NVG.
  // The PUBLIC_GTM_ID environment variable takes precedence (handy for test builds).
  analytics: {
    gtmId: (import.meta.env.PUBLIC_GTM_ID as string | undefined) || 'GTM-WH4ZK62W',
  },
  // Travelpayouts affiliate IDs for Booking.com links (see src/lib/affiliate.ts).
  // Same account and project (trs) as sarebus.com; subId tells Rocatrips
  // bookings apart in the Travelpayouts reports.
  travelpayouts: {
    marker: '808964',
    subId: 'rocatrips',
    trs: '604098',
    booking: { program: '2076', campaign: '84' },
  },
  // Trips newsletter (see docs/newsletter.md). Forms post to the Worker in
  // worker/index.ts, which adds the contact to Brevo with double opt-in.
  // The Turnstile site key is public; leave it empty to skip the spam check
  // (local dev). The secret and the Brevo API key are Worker secrets.
  newsletter: {
    endpoint: '/api/subscribe',
    turnstileSiteKey: (import.meta.env.PUBLIC_TURNSTILE_SITE_KEY as string | undefined) || '0x4AAAAAAGpRXoCvto3J0NNY',
  },
  kinecall: {
    // Experiences can override this with their own `kinecallUrl` deep link.
    bookingUrl: 'https://rocatrips-9-dtg.kinecall.com/',
  },
  // Trust facts: the "why climb with us" proof shown in the trust bar (experience
  // pages, experiences hub, home, about), in LocalBusiness JSON-LD and in llms.txt.
  // Only fill in what you can prove. Empty values are hidden on the live site and
  // show as TODO in `npm run dev`.
  trust: {
    foundedYear: 2023 as number | null, // year Rocatrips started (emitted as foundingDate)
    guidingSince: 2014, // Pablo Vicens: 12 years as a professional climbing guide (as of 2026)
    leadGuide: 'Pablo Vicens',
    qualification: 'Técnico Deportivo Superior en Escalada (TD3)',
    // Pablo Vicens is a member of the AEGM (Asociación Española de Guías de Montaña).
    association: { name: 'AEGM', memberNumber: '1681', url: 'https://www.aegm.org/', logo: '/badges/aegm.png' },
    firstAid: true, // guide holds a current first-aid certificate
    maxClimbersPerGuide: 2,
    insured: true, // civil liability + accident insurance, up to date
    activeTourismRegistered: true, // registered active-tourism company, Canary Islands
    registrationNumber: '', // TODO: Canary Islands active-tourism registration number
    climbersGuided: '', // TODO: e.g. '3,000+' (people guided, all time)
  },
  social: {
    instagram: '', // TODO
    tripadvisor: 'https://www.tripadvisor.es/Attraction_Review-g1185077-d34876203-Reviews-Rocatrips_Climbing-Arico_Tenerife_Canary_Islands.html',
    googleBusiness: '', // TODO
  },
  // "Write a review" link in the footer (Tripadvisor's review form for the listing above).
  tripadvisorReview: 'https://www.tripadvisor.es/UserReviewEdit-g1185077-d34876203-Reviews-Rocatrips_Climbing-Arico_Tenerife_Canary_Islands.html',
} as const;

// Legal identity for the Aviso Legal (required by Spanish LSSI law) and privacy policy.
export const legal = {
  holder: '', // registered owner (person or company name)
  taxId: '', // NIF / CIF
  address: '', // registered address
} as const;
