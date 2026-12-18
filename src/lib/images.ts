// Photo for every page. Each content entry may set `image: <photo-name>` in its
// frontmatter (a file name in src/assets/photos without extension); otherwise it
// gets the default below, by translationKey, then by collection.
//
// Tenerife landscapes and the climbing shots named after a crag (arico-*, tamadaya-*,
// el-rio-*, gorge-*, taganana-*) and pablo-vicens were supplied by Rocatrips. The remaining
// climber-*/crag-forest/basalt-wall shots are Unsplash PLACEHOLDERS, not from
// Tenerife (see src/assets/photos/CREDITS.md).
import type { ImageMetadata } from 'astro';
import type { AnyEntry } from './routes';

const files = import.meta.glob<{ default: ImageMetadata }>('../assets/photos/*.{jpg,jpeg,png,webp}', { eager: true });
const photos: Record<string, ImageMetadata> = Object.fromEntries(
  Object.entries(files).map(([p, m]) => [p.split('/').pop()!.replace(/\.\w+$/, ''), m.default]),
);

// Alt text describes what is actually in each photo (not the page topic).
const alts: Record<string, string> = {
  // Placeholders (Unsplash, not Tenerife)
  'climber-yellow': 'Climber in a yellow shirt on a steep limestone wall',
  'climber-overhang': 'Climber high on an overhanging orange rock face',
  'climber-helmet': 'Climber wearing a helmet on a vertical rock wall',
  'climber-boulder': 'Climber bouldering on a sandstone wall',
  'crag-forest': 'Granite crag above a pine forest under blue sky',
  'basalt-wall': 'Tall columnar volcanic rock wall above green slopes',
  // Rocatrips climbing days (Tenerife)
  'arico-climber-pockets': 'Climber on pocketed volcanic rock in Arico, Tenerife',
  'arico-climber-blue-sky': 'Climber high on a sunlit volcanic wall in Arico under a blue sky',
  'arico-climber-grey-wall': 'Climber on a top-rope on a tall volcanic wall in Arico',
  'arico-guide-orange-wall': 'Guide pointing out a route on an orange volcanic wall among pines in Arico',
  'arico-gorge-climber': 'Climber on a long wall above a gorge in Arico, with the belayer below',
  'arico-belayer-pines': 'Belayer watching a climber on rounded volcanic rock below pine trees in Arico',
  'arico-climber-gorge-view': 'Climber in a blue helmet on a wall above a green gorge in Arico',
  'arico-scramble': 'Two climbers in helmets scrambling up volcanic rock in Arico',
  'tamadaya-gorge-group': 'Climbers and belayers on both walls of the narrow Tamadaya gorge on a sunny day',
  'tamadaya-guide-high-five': 'Guide high-fiving a young climber on the rope in the Tamadaya gorge',
  'tamadaya-parent-belaying-kids': 'Parent in an orange helmet belaying two children climbing side by side in Tamadaya',
  'tamadaya-family-group': 'Child on the rope looking at the camera while family members belay and watch in Tamadaya',
  'tamadaya-family-break': 'Families taking a snack break at the foot of the walls in the Tamadaya gorge',
  'tamadaya-girl-climbing': 'Girl in a blue helmet climbing brown volcanic rock in Tamadaya',
  'tamadaya-reach': 'Young climber in a yellow shirt reaching for a hold in Tamadaya',
  'tamadaya-teen-climber': 'Young climber in a teal helmet on a wall beside a tree in Tamadaya',
  'tamadaya-belay-glasses': 'Smiling young climber in belay glasses giving a thumbs up in Tamadaya',
  'tamadaya-families-crag': 'Parents and children roping up at the foot of a wall in Tamadaya',
  'gorge-lead-climber': 'Climber leading on grey basalt while the belayer watches from the gorge floor',
  'gorge-belayer-blue-sky': 'Belayer feeding rope to a climber high on a basalt wall under a blue sky',
  'gorge-climber-belayer': 'Climber on a dark basalt wall with the belayer below in a sunny gorge',
  'gorge-young-belayer': 'Young climber in an orange helmet belaying a climber on a basalt wall',
  'el-rio-climber-reservoir': 'Climber in a blue helmet at El Río, with the reservoir below',
  'el-rio-orange-wall': 'Climber on a huge orange rock wall seen from above, Tenerife',
  'taganana-multipitch-climber': 'Climber on a multi-pitch route high above Taganana, with the Anaga ridges and the Atlantic behind',
  'crack-climbing-lead': 'Climber leading a crack on cams and nuts, seen from above, with the belayer at the stance below and green scrub at the foot of the wall',
  'multipitch-orange-wall-second': 'Climber seconding a pitch on a huge orange wall in Guaria, seen from the belay above, with a green gorge far below',
  'beginner-gorge-top-rope': 'Climber in a blue helmet on a top-rope on a tall volcanic wall in a sunny gorge, with the belayer and other climbers below',
  'multipitch-belay-selfie': 'Guide taking a selfie with two smiling climbers at a belay on a multi-pitch route, with an orange rock canyon behind',
  'gorge-slab-clipping': 'Smiling climber in a blue helmet clipping a quickdraw on a sunny volcanic slab, high above a narrow gorge',
  'anaga-multipitch-summit-selfie': 'Selfie of three smiling climbers coiling ropes at the top of a multi-pitch route in Anaga, with green ridges, a coastal village and the Atlantic below',
  'taganana-coast-ridges': 'The Anaga ridges and the Atlantic coast above Taganana, seen from a multi-pitch route',
  'taganana-climber-coast': 'Climber on a multi-pitch route above Taganana, with the village, the Anaga ridges and the Atlantic coast behind',
  'multipitch-belay-team': 'Guide taking a selfie at a multi-pitch belay while one climber sets off on the next pitch and another manages the ropes, with an orange rock canyon behind',
  'course-slab-gorge-pines': 'Climber in a blue helmet leading a volcanic slab in a green gorge with pines, while the belayer watches from below',
  'multipitch-course-belay-view': 'Looking straight down a huge orange wall from the belay, with the ropes running to a climber in blue far below and a deep canyon underneath',
  'gran-canaria-wall-road': 'Climber on a big volcanic wall high above a winding mountain road in the centre of Gran Canaria',
  'ifach-abseil-turquoise-sea': 'Smiling climber hanging at a belay on an orange sea cliff, with the turquoise Mediterranean far below',
  'ifach-climber-above-sea': 'Climber in a blue helmet smiling up at the camera on orange limestone, seen from the belay above, with the sea breaking at the foot of the Peñón de Ifach far below',
  'ifach-ridge-climber-calpe-bay': 'Smiling climber in a blue jacket and helmet on a ledge of the Peñón de Ifach, high above the sea, with the Bay of Calpe and the Costa Blanca mountains behind',
  'ifach-summit-calpe-bay': 'Climber with a coiled rope on the summit ridge of the Peñón de Ifach, looking over the sunlit sea, the port and the Bay of Calpe, with the Costa Blanca mountains behind',
  'levante-gully-selfie-sea': 'Selfie of two smiling climbers in helmets in a narrow limestone gully, with the sparkling Mediterranean and a headland behind',
  'levante-gully-climber-smile': 'Smiling climber in a helmet and sunglasses roped up between two orange limestone walls, with the blue Mediterranean shining behind',
  'levante-ifach-path': 'Climber walking the path below the Peñón de Ifach, with Calpe and its bay below at sunset',
  'levante-sea-cliff-belay': 'Looking down an orange sea cliff from the belay, with the ropes running down to the turquoise Mediterranean',
  'levante-abseil-sea': 'Climber abseiling a huge limestone wall above the Mediterranean on a sunny day',
  'levante-limestone-crack': 'Climber seconding a grey limestone crack among dwarf palms',
  'gran-canaria-pines-sunset': 'Canary pines and a sea of clouds at sunset in the mountains of Gran Canaria',
  'gran-canaria-group-crag': 'Group of climbers relaxing at the foot of a red volcanic wall with palm trees in Gran Canaria',
  'gran-canaria-guide-rope-cliff': 'Guide in a sun hat carrying a coiled red rope, looking across at a huge volcanic cliff above a winding road in the centre of Gran Canaria',
  'gran-canaria-guide-pointing-roque': 'Guide with a red rope pointing up at a rock tower on a ridge in the summits of Gran Canaria, with pine-covered mountains in the haze',
  'gran-canaria-ridge-climber-valley': 'Smiling climber in a pink jacket on a rocky ridge above a deep pine-covered valley and winding road in Gran Canaria, under heavy clouds',
  'gran-canaria-summit-guide': 'Guide carrying a rope pointing out a route on a rock pinnacle in the summits of Gran Canaria, on a cloudy day',
  'taghia-gorge-walls': 'Huge orange limestone walls and a deep narrow gorge in Taghia, in the High Atlas of Morocco',
  // Rocatrips trips to Taghia (Morocco)
  'taghia-lead-crack-orange': 'Climber with a rack of cams leading a crack on orange limestone in Taghia, seen from below, with the two ropes running down the wall',
  'taghia-belay-selfie-pair': 'Two climbers in helmets taking a selfie at a belay on a big wall in Taghia, with the gorge far below',
  'taghia-summit-pair-valley': 'Two climbers celebrating at the top of a route in Taghia, with the huge walls and green valley of the High Atlas behind',
  'taghia-group-ropes': 'Group of climbers carrying ropes with a local Berber host, smiling below the walls of Taghia',
  'taghia-approach-thumbs-up': 'Climber with a rope and trekking pole giving a thumbs up on the approach, below the big pink walls of Taghia',
  'taghia-valley-stream-walls': 'Rocky stream bed, green fields and pink slopes below the towering limestone walls of Taghia under a cloudy sky',
  'taghia-pink-hills-peak': 'Pink and purple hillsides and a dirt track below a huge limestone peak in Taghia',
  'taghia-peak-yellow-flowers': 'Yellow wildflowers in front of the pink slopes and a huge limestone peak in Taghia',
  'taghia-peak-garden': 'Sunlit limestone peak above a green garden of poplars, cypresses and a vine pergola in Taghia',
  'taghia-window-gorge-view': 'View from a bed through a guesthouse window onto the limestone towers of the Taghia gorge',
  'taghia-terrace-rest': 'Two climbers relaxing on a sunny guesthouse terrace in Taghia, feet up, below the big limestone walls',
  'taghia-second-from-above': 'Climber in a red helmet and pack seconding an orange limestone slab in Taghia, seen from the belay above, with the scree slope far below',
  'taghia-ledge-selfie-ropes': 'Two smiling climbers on a ledge with coiled green ropes during a multi-pitch route, with the dry ridges of the High Atlas behind',
  'taghia-berber-passage-wall': 'Hikers crossing the Berber passage, a ledge path of wooden beams and stacked juniper trunks along the foot of a huge orange limestone wall in Taghia',
  'taghia-kasbah-peak': 'Old earth-and-stone kasbah with towers below a limestone peak and green fields in the High Atlas, under a deep blue sky',
  'taghia-belay-juniper-wall': 'Climber sitting at a belay beside a twisted juniper, with a huge limestone wall of the Taghia gorge behind',
  'taghia-belay-juniper-close': 'Climber resting at a belay next to a twisted juniper growing out of the rock, above the deep Taghia gorge',
  'taghia-crag-group-selfie': 'Group selfie of five smiling climbers giving thumbs up at the foot of a limestone wall in Taghia',
  'taghia-terrace-team-ropes': 'Four climbers with ropes and packs posing on a guesthouse terrace, with the limestone towers of the Taghia gorge behind',
  // Rocatrips trips to the Todra Gorge (Morocco)
  'todra-multipitch-second-gorge': 'Climber in a blue helmet seconding a multi-pitch route on orange limestone, seen from the belay above, with the Todra Gorge and its road far below',
  'todra-window-village-view': 'Todra village and its red cliffs at sunset, seen through a coloured window marked Sahara, Todra and Atlas',
  'todra-oleander-river': 'Pink oleander, a kasbah and the Todra river below sunlit red cliffs at dusk',
  'todra-sport-wall-oleander': 'Climber high on a single-pitch limestone route in the Todra Gorge, with the belayer and a dog at the foot of the wall',
  'todra-sport-climber-wall': 'Climber in red trousers on a tall single-pitch limestone wall in the Todra Gorge',
  'todra-guide-rope-above-road': 'Rocatrips guide in a helmet coiling the rope at a belay, high above the road and parked cars in the Todra Gorge',
  'todra-guide-pointing-wall': 'Rocatrips guide in a helmet pointing up the route from a belay, with the red walls of the Todra Gorge behind',
  'todra-guide-pointing-silhouette': 'Guide pointing across the valley from the top of a route, above the road through the Todra Gorge',
  'todra-summit-rope-valley': 'Guide carrying the rope at the top of a multi-pitch route, looking down the Todra valley and its palm oasis',
  'todra-multipitch-above-road': 'Climber on a multi-pitch route seen from the belay, with the gorge road and a guesthouse far below',
  'todra-belay-pair-gorge': 'Two climbers in blue helmets at a belay high above the Todra Gorge, with the oasis and the road far below',
  'todra-belay-selfie': 'Rocatrips guide taking a selfie with two happy climbers at a belay on a multi-pitch route in the Todra Gorge',
  'todra-belay-gorge-oasis': 'Climber belaying on a rocky ledge high above the Todra Gorge, its oasis and the canyon walls',
  'todra-belay-gorge-panorama': 'Climber smiling at a belay on top of a multi-pitch route, with the Todra Gorge, its huge walls and the oasis below',
  'todra-belayer-rope-gorge': 'Climber with a rack of quickdraws handling the ropes at a belay, looking down into the Todra Gorge',
  'todra-belayer-pointing-gorge': 'Climber pointing up from a belay high on a multi-pitch route above the Todra Gorge and its palm oasis',
  'todra-lead-clipping-wall': 'Climber in a helmet leading a pocketed red limestone wall in the Todra Gorge, seen from below, with the green rope clipped to a quickdraw',
  'todra-lead-canyon-walls': 'Climber with a pack leading a route at the foot of the Todra Gorge, with the huge red canyon walls, the road and a blue sky behind',
  'todra-belay-selfie-pair': 'Two smiling climbers in helmets taking a selfie at a belay high on a wall, with the Todra Gorge road and river far below',
  'merzouga-dunes-sunrise': 'Sunrise over the Erg Chebbi dunes at Merzouga, with bare feet in the sand in the foreground',
  'merzouga-dunes-sunburst': 'The sun bursting over the Merzouga dunes at sunrise, with bare feet resting on the sand',
  'todra-belayer-smiling-gorge': 'Smiling climber at a belay with ropes and packs, above a big limestone tower in the Todra Gorge',
  'multipitch-hanging-belay': 'Climber smiling at a hanging belay on an orange wall above a pine-covered gorge in Tenerife',
  'beginner-lowering-off': 'Climber in a helmet being lowered from the top of a brown volcanic wall in a gorge with cacti',
  'family-kids-crag': 'Parent in an orange helmet handling the rope while children and adults get ready to climb at a volcanic crag',
  'sport-group-lead-climber': 'Climber in a pink top leading a bolted route in a sunny gorge while the group belays and watches',
  'sport-group-belayers': 'Smiling group of climbers belaying and giving thumbs up at the foot of a gorge wall',
  'sport-group-partner-check': 'Two climbers doing a partner check before climbing while another gives a double thumbs up',
  'sport-belayer-lead': 'Belayer paying out rope to a climber in a yellow helmet leading a bolted wall in a sunny gorge',
  'sport-gorge-cardones': 'Climber in a blue helmet starting a route beside cardón cactus in a deep volcanic gorge',
  'sport-lowering-off-smiles': 'Laughing climber being lowered off by a smiling belayer in a green volcanic gorge',
  'arico-lead-pockets': 'Climber in a blue helmet leading a pocketed orange wall in Arico, with pine trees behind',
  'arico-climber-corner': 'Climber in a blue helmet on top-rope, stepping up a tall brown volcanic wall beside a corner in Arico',
  'arico-lowering-smile': 'Smiling climber in glasses being lowered off a pocketed orange wall in Arico, with quickdraws on the bolts',
  'arico-lead-quickdraws': 'Climber in a blue helmet with quickdraws on the harness, starting a lead on a pocketed volcanic wall in Arico',
  'arico-partner-check-guide': 'Guide checking a climber\'s figure-eight knot and harness before a route in Arico',
  'arico-blue-helmet-pocket-wall': 'Climber in a blue helmet leading a pocketed volcanic wall in the Arico gorge, with Canary pines on the skyline',
  'arico-yellow-helmet-gully': 'Climber in a yellow helmet leading a shady volcanic wall in a narrow gully of the Arico gorge, under a deep blue sky with pines above',
  'arico-lead-from-below-pines': 'Looking up at a climber leading a tall orange volcanic wall in the Arico gorge, the rope running down, with pines against a blue sky',
  'multipitch-course-rope-throw': 'Climber in an orange helmet at a belay on a multi-pitch course, throwing the ropes down a green gully with cardón cactus',
  'teide-guided-belay-selfie': 'Two smiling climbers at a belay on a guided route in Las Cañadas del Teide, with the volcanic plain and crater walls behind',
  'beginner-basalt-wall-clipping': 'Beginner in a yellow helmet clipping a quickdraw on a grey basalt wall in Tenerife',
  'beginner-gorge-abseil-smile': 'Smiling beginner abseiling down smooth grey rock in a Tenerife gorge, with the group waiting below',
  'beginner-red-wall-climber': 'Climber in a white top on a pocketed red volcanic wall under a blue sky with clouds and pines',
  'arico-climber-flowering-tajinaste': 'Climber leading a pocketed wall in the Arico gorge beside a flowering tajinaste, under a blue sky',
  'guaria-orange-wall-crack': 'Climber in an orange helmet laybacking a crack on the orange wall of Guaria, in the south of Tenerife',
  'teide-guide-ridge-abseil': 'Guide in a blue jacket and orange helmet on a rock ridge in Las Cañadas, with Mount Teide and a blue sky behind',
  'pedriza-granite-slab-climber': 'Climber in blue on a steep granite slab of El Yelmo in La Pedriza, with granite domes and pine forest below',
  'pedriza-guide-selfie': 'Selfie of a smiling guide in a white helmet carrying a rope among the granite domes of La Pedriza',
  // Asturias trip (Picos de Europa and La Hermida).
  'asturias-picos-summit-team-selfie': 'Four smiling climbers with ropes at the top of a route in the Picos de Europa, with the Naranjo de Bulnes behind',
  'asturias-hermida-climber-gorge-road': 'Climber in a blue helmet on a tall limestone wall high above the Desfiladero de La Hermida, with the river and road far below',
  'asturias-sport-climber-valley-road': 'Climber on an orange limestone wall above a green valley and a winding road near La Hermida',
  'asturias-approach-naranjo-bulnes': 'Three climbers with ropes walking through green meadows towards the Naranjo de Bulnes in the Picos de Europa, in evening light',
  'asturias-picos-slab-climber': 'Climber in a blue helmet on a grey limestone slab in the Picos de Europa, seen from above with the meadows below',
  'asturias-hermida-climber-looking-up': 'Climber in a blue helmet looking up from a limestone wall high above the Desfiladero de La Hermida, with peaks and the gorge road behind',
  'levante-team-lunch-scallops': 'Six smiling climbers at a lunch table with scallops, mussels and beer on a terrace in Calpe',
  'levante-belay-team-selfie': 'Selfie of three smiling climbers in helmets at a belay on a white limestone wall on the Costa Blanca',
  'levante-rope-coiling-altea-bay': 'Climber in a blue helmet coiling the ropes at the top of a route, with the sea and the Altea bay behind',
  'pedriza-climber-granite-wall': 'Climber in a white and orange helmet looking up at a tall granite wall in La Pedriza under a deep blue sky',
  'taghia-climber-above-river': 'Climber in a white helmet on an orange limestone wall high above the river in a gorge near Taghia',
  'arico-red-helmet-pines': 'Climber in a red helmet leading a pocketed volcanic wall in the Arico gorge, with Canary pines behind',
  'tamadaya-gorge-pair': 'Two climbers waving from the floor of the narrow, high-walled Tamadaya gorge',
  'tamadaya-course-hanging-rope': 'Smiling course participant hanging on the rope against a grey volcanic wall in Tamadaya',
  'tamadaya-course-climber-gorge': 'Course participant on a top-rope smiling at the camera above the Tamadaya gorge floor',
  'tamadaya-course-pair-ropes': 'Two smiling course participants in helmets and harnesses at the foot of a wall in Tamadaya',
  'tamadaya-course-tying-in': 'Course participant tying in with a figure-eight knot while a partner flakes the rope in Tamadaya',
  'tamadaya-course-belayed-climber': 'Climber moving up a tall volcanic wall in Tamadaya while a partner belays from below',
  'pablo-vicens': 'Pablo Vicens, Rocatrips lead guide, on a big wall',
  // Tenerife landscapes
  'teide-roques-morning': 'Roques de García rock towers below Mount Teide in morning light',
  'teide-roques-sunset': 'Roques de García and Mount Teide at sunset, Teide National Park',
  'teide-portrait': 'Mount Teide rising above the Roques de García and the Ucanca plain',
  'anaga-coast-aerial': 'Aerial view of the Anaga coast at Almáciga and Roque de Benijo',
  'anaga-coast-road': 'Coastal road below the Anaga mountains near Taganana',
  'taganana-light': 'Taganana village on a ridge in the Anaga mountains at golden hour',
  'anaga-ridges': 'Green Anaga ridges dropping to the Atlantic, Tenerife',
  'anaga-valley': 'Misty green valley in the Anaga mountains',
  'masca-road': 'Winding road below the cliffs of the Teno massif near Masca',
  'mountain-road-mist': 'Mountain road through green volcanic slopes in the mist',
  'natural-pool': 'Aerial view of a swimmer in a natural rock pool on the volcanic coast',
};

const byKey: Record<string, string> = {
  home: 'arico-red-helmet-pines',
  experiences: 'taganana-climber-coast',
  'exp-beginners': 'beginner-gorge-top-rope',
  'exp-families': 'family-kids-crag',
  'exp-courses': 'arico-climber-corner',
  'exp-sport': 'arico-climber-blue-sky',
  'exp-multipitch': 'anaga-multipitch-summit-selfie',
  'exp-private': 'multipitch-belay-team',
  trips: 'levante-abseil-sea',
  'climbing-guides': 'taghia-gorge-walls',
  areas: 'teide-roques-sunset',
  'area-capricho': 'teide-portrait',
  'area-dws': 'natural-pool',
  'area-bouldering': 'climber-boulder',
  'area-guaria': 'guaria-orange-wall-crack',
  'area-arico': 'arico-climber-pockets',
  'area-tamadaya': 'tamadaya-gorge-group',
  'area-el-rio': 'el-rio-climber-reservoir',
  guides: 'teide-roques-morning',
  'guide-pillar': 'anaga-ridges',
  'guide-winter': 'teide-portrait',
  'guide-summer': 'anaga-coast-aerial',
  plan: 'anaga-coast-road',
  'best-time': 'teide-roques-morning',
  'getting-there': 'masca-road',
  'where-to-stay': 'taganana-light',
  'costa-adeje': 'anaga-coast-aerial',
  about: 'taganana-light',
  contact: 'anaga-coast-aerial',
  book: 'arico-climber-grey-wall',
  gallery: 'anaga-ridges',
};

const byCollection: Record<string, string[]> = {
  areas: ['teide-roques-morning', 'basalt-wall', 'anaga-valley', 'teide-portrait', 'masca-road'],
  guides: ['teide-roques-morning', 'anaga-ridges', 'teide-portrait'],
  experiences: ['arico-climber-blue-sky', 'gorge-climber-belayer'],
  trips: ['taghia-gorge-walls', 'levante-abseil-sea', 'gran-canaria-wall-road'],
  pages: ['anaga-valley', 'mountain-road-mist', 'anaga-coast-road', 'anaga-ridges', 'taganana-light'],
};

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

// Photos shown on an area or experience page (in this order) and, all together, on /gallery/.
export const areaPhotos: Record<string, string[]> = {
  'area-arico': ['arico-climber-pockets', 'arico-climber-blue-sky', 'arico-climber-grey-wall', 'arico-guide-orange-wall', 'arico-gorge-climber', 'arico-belayer-pines', 'arico-climber-gorge-view', 'arico-scramble', 'arico-lead-pockets',
    'arico-climber-corner', 'arico-lowering-smile', 'arico-lead-quickdraws', 'arico-partner-check-guide', 'arico-red-helmet-pines', 'arico-climber-flowering-tajinaste', 'arico-blue-helmet-pocket-wall', 'arico-yellow-helmet-gully', 'arico-lead-from-below-pines'],
  'area-tamadaya': [
    'tamadaya-gorge-group', 'tamadaya-guide-high-five', 'tamadaya-parent-belaying-kids', 'tamadaya-family-group',
    'tamadaya-family-break', 'tamadaya-girl-climbing', 'tamadaya-reach', 'tamadaya-teen-climber',
    'tamadaya-belay-glasses', 'tamadaya-families-crag', 'tamadaya-gorge-pair',
    'tamadaya-course-hanging-rope', 'tamadaya-course-climber-gorge', 'tamadaya-course-pair-ropes', 'tamadaya-course-tying-in', 'tamadaya-course-belayed-climber',
  ],
  'area-el-rio': ['el-rio-climber-reservoir', 'el-rio-orange-wall'],
  // Experience pages with their own photo grid (not added to /gallery/ again).
  'exp-sport': ['sport-group-lead-climber', 'teide-guided-belay-selfie', 'sport-group-belayers', 'sport-group-partner-check',
    'sport-belayer-lead', 'sport-gorge-cardones', 'sport-lowering-off-smiles', 'arico-lead-pockets'],
  'exp-multipitch': ['anaga-multipitch-summit-selfie', 'multipitch-course-rope-throw', 'taganana-multipitch-climber', 'multipitch-orange-wall-second', 'multipitch-hanging-belay', 'multipitch-belay-selfie', 'taganana-climber-coast', 'multipitch-belay-team'],
  'exp-courses': ['course-slab-gorge-pines', 'multipitch-course-rope-throw', 'gorge-slab-clipping', 'gorge-belayer-blue-sky', 'gorge-climber-belayer', 'sport-group-partner-check'],
  'exp-beginners': ['gorge-slab-clipping', 'beginner-gorge-abseil-smile', 'beginner-basalt-wall-clipping', 'beginner-red-wall-climber', 'arico-climber-flowering-tajinaste', 'arico-scramble', 'gorge-young-belayer', 'sport-lowering-off-smiles'],
  // Costa Blanca climbing guide: Calpe and the Peñón de Ifach.
  'guide-costa-blanca': ['ifach-climber-above-sea', 'levante-rope-coiling-altea-bay', 'levante-belay-team-selfie', 'ifach-abseil-turquoise-sea', 'ifach-summit-calpe-bay', 'levante-ifach-path', 'levante-limestone-crack', 'levante-sea-cliff-belay', 'levante-abseil-sea'],
  // About page: our guides.
  about: ['teide-guide-ridge-abseil', 'pedriza-guide-selfie'],
  // La Pedriza climbing guide.
  'guide-pedriza': ['pedriza-climber-granite-wall', 'pedriza-granite-slab-climber'],
  // Gran Canaria climbing guide.
  'guide-gran-canaria': ['gran-canaria-guide-rope-cliff', 'gran-canaria-ridge-climber-valley', 'gran-canaria-guide-pointing-roque', 'gran-canaria-summit-guide', 'gran-canaria-group-crag', 'gran-canaria-pines-sunset'],
  // Taghia climbing guide: photos from our trips there.
  'guide-taghia': ['taghia-climber-above-river', 'taghia-summit-pair-valley', 'taghia-lead-crack-orange', 'taghia-second-from-above', 'taghia-terrace-team-ropes', 'taghia-belay-selfie-pair', 'taghia-approach-thumbs-up',
    'taghia-berber-passage-wall', 'taghia-valley-stream-walls', 'taghia-group-ropes', 'taghia-peak-yellow-flowers', 'taghia-pink-hills-peak', 'taghia-window-gorge-view'],
  'taghia-routes': ['taghia-climber-above-river', 'taghia-lead-crack-orange', 'taghia-second-from-above', 'taghia-belay-juniper-wall', 'taghia-belay-selfie-pair', 'taghia-summit-pair-valley', 'taghia-approach-thumbs-up', 'taghia-berber-passage-wall', 'taghia-pink-hills-peak'],
  'taghia-travel': ['taghia-window-gorge-view', 'taghia-kasbah-peak', 'taghia-terrace-rest', 'taghia-peak-garden', 'taghia-group-ropes'],
  // Todra Gorge climbing guide: photos from our trips there.
  'guide-todra': ['todra-belay-selfie', 'todra-lead-canyon-walls', 'todra-multipitch-second-gorge', 'todra-belay-pair-gorge', 'todra-sport-wall-oleander', 'todra-summit-rope-valley',
    'todra-guide-rope-above-road', 'todra-sport-climber-wall', 'todra-belayer-smiling-gorge', 'todra-window-village-view'],
  'todra-routes': ['todra-lead-clipping-wall', 'todra-sport-climber-wall', 'todra-sport-wall-oleander', 'todra-multipitch-above-road', 'todra-multipitch-second-gorge', 'todra-guide-pointing-wall', 'todra-belay-gorge-oasis'],
  'exp-families': ['family-kids-crag', 'tamadaya-parent-belaying-kids', 'tamadaya-family-group', 'tamadaya-family-break', 'tamadaya-families-crag', 'tamadaya-belay-glasses'],
};
export const galleryPhotos = [
  ...areaPhotos['area-arico'],
  ...areaPhotos['area-tamadaya'],
  'gorge-lead-climber', 'gorge-belayer-blue-sky', 'gorge-climber-belayer', 'gorge-young-belayer',
  ...areaPhotos['area-el-rio'],
  'sport-group-lead-climber', 'sport-group-belayers', 'sport-group-partner-check',
  'sport-belayer-lead', 'sport-gorge-cardones', 'sport-lowering-off-smiles',
  'taganana-multipitch-climber',
  'multipitch-hanging-belay',
  'beginner-lowering-off',
  'gorge-slab-clipping',
  'course-slab-gorge-pines',
  'pablo-vicens',
];

export interface Photo { src: ImageMetadata; alt: string; position?: string; textRight?: boolean; }

// Photos whose subject is on the left: page heroes put the title on the right
// instead, so it doesn't cover the climber.
const textRight = new Set(['ifach-ridge-climber-calpe-bay', 'anaga-multipitch-summit-selfie', 'beginner-gorge-top-rope', 'pedriza-climber-granite-wall']);

// Where to anchor a photo when a wide hero crops it (CSS object-position).
// Portrait shots need this to keep the important part in frame.
const positions: Record<string, string> = {
  'taganana-multipitch-climber': 'center 35%',
  'multipitch-orange-wall-second': 'center 72%',
  'multipitch-belay-selfie': 'center 45%',
  'taganana-climber-coast': 'center 71%',
  'taganana-coast-ridges': 'center 22%',
  'pedriza-climber-granite-wall': 'center 55%',
  'asturias-hermida-climber-looking-up': 'center 88%',
  'asturias-hermida-climber-gorge-road': 'center 85%',
  'beginner-gorge-top-rope': 'center 20%',
  'anaga-multipitch-summit-selfie': 'center 45%',
  'levante-abseil-sea': 'center 38%',
  'course-slab-gorge-pines': 'center 60%',
  'arico-climber-corner': 'center 40%',
  'arico-red-helmet-pines': 'center 60%',
  'ifach-ridge-climber-calpe-bay': 'center 42%',
  'todra-belay-pair-gorge': 'center 62%',
  'todra-belayer-rope-gorge': 'center 62%',
  'todra-belayer-pointing-gorge': 'center 60%',
  'todra-belay-gorge-panorama': 'center 55%',
};

// Unknown names fail the build, so a renamed or deleted photo can't slip through.
export function photo(name: string): Photo {
  const src = photos[name];
  if (!src) throw new Error(`Unknown photo "${name}": no file src/assets/photos/${name}.jpg`);
  if (!(name in alts)) throw new Error(`Photo "${name}" has no alt text in src/lib/images.ts`);
  return { src, alt: alts[name], position: positions[name], textRight: textRight.has(name) };
}

export function photoFor(entry: AnyEntry): Photo {
  const d = entry.data as { image?: string; translationKey: string };
  if (d.image) return photo(d.image);
  const key = byKey[d.translationKey];
  if (key) return photo(key);
  const pool = byCollection[entry.collection] ?? byCollection.pages;
  return photo(pool[hash(d.translationKey) % pool.length]);
}
