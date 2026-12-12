// Places with a climbing guide under /climbing-guides/. Tenerife is where the
// guided days happen (booked on Kinecall); every other place is a trip
// destination, and its guide sells that trip (lead capture, never "Book now").
export const destinations = ['tenerife', 'taghia', 'todra', 'costa-blanca', 'pedriza', 'asturias', 'gran-canaria'] as const;
export type Destination = (typeof destinations)[number];

/** The multi-day trip each guide sells (trip translationKey); Tenerife has none. */
export const destinationTrip: Record<Destination, string | null> = {
  tenerife: null,
  taghia: 'trip-taghia',
  todra: 'trip-todra',
  'costa-blanca': 'trip-levante',
  pedriza: 'trip-pedriza',
  asturias: 'trip-asturias',
  'gran-canaria': 'trip-gran-canaria',
};

/** translationKey of a place's guide hub. Tenerife's predates the others and keeps `plan`. */
export const guideHubKey = (d: Destination) => (d === 'tenerife' ? 'plan' : `guide-${d}`);

/** The destination whose trip has this translationKey (e.g. trip-levante → costa-blanca). */
export const destinationOfTrip = (tripKey: string): Destination | undefined =>
  destinations.find((d) => destinationTrip[d] === tripKey);

/** Region heading a guide is listed under on /climbing-guides/ (same groups as the trips hub). */
export const destinationGroup: Record<Destination, 'canaries' | 'spain' | 'morocco'> = {
  tenerife: 'canaries',
  'gran-canaria': 'canaries',
  'costa-blanca': 'spain',
  pedriza: 'spain',
  asturias: 'spain',
  taghia: 'morocco',
  todra: 'morocco',
};

/** For JSON-LD: the place each guide is about. `geo` only once checked against a map. */
export const destinationPlace: Record<Destination, { name: string; region: string; country: string; geo?: { lat: number; lng: number } }> = {
  tenerife: { name: 'Tenerife', region: 'Canary Islands', country: 'Spain', geo: { lat: 28.29, lng: -16.63 } },
  'gran-canaria': { name: 'Gran Canaria', region: 'Canary Islands', country: 'Spain' },
  'costa-blanca': { name: 'Costa Blanca', region: 'Alicante, Valencian Community', country: 'Spain' },
  pedriza: { name: 'La Pedriza', region: 'Sierra de Guadarrama, Madrid', country: 'Spain' },
  asturias: { name: 'Quirós and Teverga', region: 'Asturias', country: 'Spain' },
  taghia: { name: 'Taghia', region: 'High Atlas', country: 'Morocco' },
  todra: { name: 'Todra Gorge', region: 'High Atlas', country: 'Morocco' },
};
