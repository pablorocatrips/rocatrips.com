---
name: add-past-trip
description: Add a past trip report (crónica) to Rocatrips, e.g. "we went to Taghia in May, this is what we did", with photos, in en, es and fr. Covers where the files go, frontmatter, how to write the story from the user's notes, photos, links and checks. Use whenever the user tells about a trip we already ran or wants to add or edit a report under Past trips (/climbing-trips/past-trips/).
---

# Add a past trip report

Reports exist to build trust: they show possible clients that we really run these trips. Each report tells one trip we ran, in our own voice, with our photos, and sells the next edition of that trip.

The first report is the Todra Gorge, October 2025: `src/content/pages/{en,es,fr}/…/todra-2025.md`. Copy its structure.

Follow `edit-content` for the workflow: edit, `npm run build`, commit only your files, ask about deploying. Don't hand-edit `llms*.txt` or the `index.md` twins.

## 1. Collect the facts first (never invent)

The user usually writes quick notes in Spanish. Before writing, make sure you have the following. Ask in one go for whatever is missing:

- **Which trip.** Its translationKey in `src/content/trips/` (e.g. `trip-todra`, `trip-taghia`).
- **When.** Month and year. This sets the URL, the order and the date shown.
- **Names of places.** Guesthouse, routes, sectors. Check spellings against the place's climbing guide (`src/content/pages/<lang>/climbing-guides/<place>/`), e.g. "pilar de clochant" is *La Classique* on the **Pilier du Couchant**.
- **People.** First names of clients only, and only if the user confirms they agreed to be named.
- **Photos.** Usually attached to the message.

Write only what the user told us. You may tidy and structure it, but don't add routes, grades, anecdotes or claims they didn't give. Facts from the guide (route length, grade) may be linked rather than restated.

## 2. Files and URLs

One file per language, named `<place>-<year>.md` (a second trip the same year: `<place>-<year>-<month>`):

| Lang | Folder | URL |
|---|---|---|
| en | `src/content/pages/en/climbing-trips/past-trips/` | `/climbing-trips/past-trips/<place>-<year>/` |
| es | `src/content/pages/es/viajes-de-escalada/viajes-realizados/` | `/es/viajes-de-escalada/viajes-realizados/<place>-<year>/` |
| fr | `src/content/pages/fr/voyages-escalade/voyages-passes/` | `/fr/voyages-escalade/voyages-passes/<place>-<year>/` |

The hub (`index.md` in each folder, `template: reports-hub`, translationKey `past-trips`) already exists. Don't touch it unless asked.

## 3. Frontmatter

```yaml
lang: es
path: /es/viajes-de-escalada/viajes-realizados/todra-2025/
translationKey: report-todra-2025          # report-<place>-<year>, same in all languages
title: "Crónica: nuestro viaje de escalada al Todra | Rocatrips"   # ~60 chars
h1: "Así fue nuestro último viaje de escalada al Todra"
navLabel: "Crónica: gargantas del Todra"   # card title and breadcrumb
description: "…"                            # ≤170 chars, what we did, key words
summary: "Una semana en … con <names>: …"   # 1–2 sentences, shown under the h1
trip: trip-todra                            # the trip it sells; this makes it a report
tripDate: "octubre de 2025"                 # en "October 2025", es "octubre de 2025", fr "octobre 2025"
image: todra-guide-rope-above-road          # header photo
order: -202510                              # minus YYYYMM: newest first
updated: 2026-12-12
gallery:                                    # photos not already used in the text
  - …
```

- **`order: -YYYYMM`** is required. Listings sort by `order` ascending, and the trip page links the *first* report as "our last trip", so the newest must have the lowest number.
- **`tripDate`** is shown as written: as the eyebrow on the header and on cards, and inside "We ran this trip in {date}". Keep the month lower case in es and fr.
- **`trip`** must be a trip translationKey that `src/lib/destinations.ts` maps to a place (`destinationTrip`). Otherwise the trip banners and form won't appear.

## 4. Writing the story

- **Write in Spanish first** from the user's notes, then adapt it to English and French: natural, not literal. Keep the user's voice: first person plural, warm, honest about what went wrong ("llegamos más tarde de lo previsto…"). Small mishaps and local hospitality build trust; keep them.
- **Structure** (see the Todra report):
  1. A short intro: what kind of trip it was, or the lesson of the destination.
  2. One `##` per phase, in order, e.g. "Llegada…", "Primer día…", "Dos días de varios largos", "Descanso…", "Último día…". Each heading says when and what.
  3. The team: "con un equipo formado por Sandra, Yu y Dion".
  4. `## Lo que nos llevamos para el próximo viaje`: 2–4 bullets of practical lessons, only from what happened.
  5. A closing line linking the trip page and the place's climbing guide.
- **Link** route and sector names to the guide's sectors page, and the guesthouse to its page.
- **Clean outside links.** Strip tracking and session parameters (`aid`, `label`, `sid`, `srpvid`…) from Booking or similar URLs. Use the base URL per language: `…/riad-la-fleur.html` (en), `.es.html`, `.fr.html`. Never publish a link carrying the user's session.

## 5. Photos

- **Add files** to `src/assets/photos/` as `<place>-<what-it-shows>.jpg`. Skip near-duplicates (crops of the same shot). For each photo:
  - add alt text in `src/lib/images.ts` (`alts`, under a comment for the trip) describing what is actually in the photo;
  - credit the set in `src/assets/photos/CREDITS.md` ("supplied by Rocatrips from its own trips").
- **Inline photos, one per section**, below its paragraph, so the story is told in photos:
  `![alt text in the page's language](../../../../../assets/photos/<name>.jpg)`. On reports they display large (`.prose--report`).
- **Header (`image`).** Use a landscape action or scenery shot. **Not** a close-up selfie: the hero crops wide, and a face fills the screen. Put the team selfie inline at the summit or at the end. For portrait shots used as headers, add a crop anchor in `positions` in `images.ts`.
- **`gallery`:** the remaining good photos, without repeating the inline ones or the header.
- **Trip page and guide.** If the trip page (`gallery`, `image`) or the place's guide pages still use placeholder photos (`climber-*`, see CREDITS), offer to use the new ones there too.

## 6. What appears automatically (no code changes needed)

Once the file has `trip:` and `tripDate:`:

- **Past trips hub:** a card with the date.
- **Trip page:**
  - a green box under *Dates & prices* ("We ran this trip in October 2025. See how it went →"), linking the newest report;
- **Every other trip page** without a report of its own: the same box, linking our newest report anywhere and naming its place ("Our last climbing trip: Todra Gorge, October 2025. See how it went →"). So each new report becomes the trust link on all trips that have none yet;
  - a "From our past trips" card block with an "All our past trips" button.
- **The place's climbing guide hub** and **the trips hub:** the same card block.
- **The report itself** sells the trip like a guide page: hero buttons, the "We run guided climbing weeks" banner, the sign-up form (`#get-dates`), the sticky bar and the newsletter popup, plus Article JSON-LD and breadcrumbs (Home › Trips › Past trips › report).

Code lives in `src/pages/[...slug].astro` (reports, `lastReport`), `src/components/Departures.astro`, `src/components/Card.astro`, `src/lib/routes.ts` (`sectionOf`), `src/lib/schema.ts`, and the strings `pastTrips`, `pastTripsAll`, `lastTrip`, `lastTripOther` and `lastTripLink` in `src/i18n.ts`.

## 7. Check before committing

- `npm run build` passes. Grep `dist/` to see the report linked from the trip page, the guide hub and the hubs, in all three languages.
- Look at it: `npx astro preview --port 4329`, then take screenshots with the Playwright headless shell (`~/Library/Caches/ms-playwright/chromium_headless_shell-*/…/chrome-headless-shell --screenshot=<file> --window-size=1400,900 <url>`), desktop and 390 px wide. Check the header crop and the inline photos. Stop the preview server afterwards.
- Commit only the report files, photos, `images.ts` and `CREDITS.md`. Use a subject like "Past trips: Taghia May 2026 report".
- In the reply, list anything you assumed (names, spellings, consent) for the user to confirm.
