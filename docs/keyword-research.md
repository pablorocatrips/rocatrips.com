# Rocatrips: keyword research v0.1 (2026-11-17)

## Method and limits

Google Trends couldn't be read automatically: the explore page renders only in a browser, and repeated requests are rate-limited. So no Trends numbers are included here. Instead, keyword choices are based on **what already ranks and sells**:

- page titles and product names of the competitors and marketplaces that rank for Tenerife climbing (Ocho Escalada, Yumping, Manawa, Civitatis, Atrápalo, Picuco, GetYourGuide-type listings)
- the guide and database sites that dominate informational searches (theCrag, TheTopo, Roxtar, Desnivel, bergsteigen.com)
- German and Spanish wording used by those sites

**Next step (10 minutes in a browser):** run the Trends comparisons in section 4 and Google Search Console once the site is live, then adjust titles.

## 1. Commercial keywords (money pages)

| Keyword (EN) | ES | DE | Target page |
|---|---|---|---|
| rock climbing Tenerife | escalada Tenerife | Klettern Teneriffa | `/` and `/climbing-tenerife/` |
| guided rock climbing Tenerife | escalada guiada Tenerife | geführte Klettertour Teneriffa | `/climbing-tenerife/guided-sport-climbing/` |
| climbing for beginners Tenerife / rock climbing workshop | bautismo de escalada / taller de escalada Tenerife | Klettern für Anfänger Teneriffa / Schnupperklettern | `/climbing-tenerife/beginners/` |
| climbing course Tenerife / learn to lead | curso de escalada Tenerife / curso iniciación | Kletterkurs Teneriffa / Vorstiegskurs | `/climbing-tenerife/courses/` |
| multi-pitch climbing Tenerife | vías largas Tenerife / escalada en varios largos | Mehrseillängen Teneriffa | `/climbing-tenerife/multi-pitch/` |
| climbing guide Tenerife / private climbing guide | guía de escalada Tenerife | Kletterführer / Bergführer Teneriffa | `/climbing-tenerife/private-guiding/` |
| family climbing / kids climbing Tenerife | escalada niños / familias Tenerife | Klettern mit Kindern Teneriffa | `/climbing-tenerife/families-kids/` |
| **climbing Costa Adeje** (marketplaces sell this heavily) | escalada Costa Adeje | Klettern Costa Adeje | `/climbing-guides/tenerife/climbing-near-costa-adeje/` |
| best climbing routes Tenerife / trad climbing Tenerife / hard sport climbing Tenerife (informational; the guided multi-pitch page keeps the commercial "multi-pitch climbing Tenerife" intent) | mejores vías de escalada Tenerife / escalada clásica Tenerife / vías largas Tenerife por libre | beste Kletterrouten Teneriffa / Trad Klettern Teneriffa | `/climbing-guides/tenerife/best-climbing-routes/` (offers free route advice on WhatsApp) |
| climbing Teide | escalada Teide | Klettern Teide | `/climbing-areas/canada-del-capricho/` |

Market price signals (marketplace listings, Nov 2026): 4-hour beginner workshops from **€75** (min. 2 people), 4-hour guided trips in Adeje from **€120**, and Teide intro sessions from about **€60** (3 h). Marketplace Adeje trips start at age 12.

Gap worth considering: several marketplaces sell **climbing + abseiling (rappel) combos**. If you offer abseiling, add it to the beginner day, or as its own page, to capture those searches.

## 2. Informational keywords (resource pages, which drive AI citations)

| Query pattern | Page |
|---|---|
| Arico climbing / Arico topo | `/climbing-areas/arico/` |
| Guaria permit / escalada Guaria autorización | `/climbing-areas/guaria/` and `/climbing-guides/tenerife/climbing-rules-and-access/` |
| Cañada del Capricho escalada / reserva | `/climbing-areas/canada-del-capricho/` |
| Tenerife bouldering / Arico Nuevo boulder | `/climbing-areas/bouldering-tenerife/` |
| best time to climb Tenerife / climbing Tenerife winter / summer | `/climbing-guides/tenerife/best-time-to-climb-tenerife/`, `/guides/climbing-tenerife-in-winter/`, `/guides/climbing-tenerife-in-summer/` |
| Tenerife climbing guidebook / topo | `/climbing-guides/tenerife/topos-and-guidebooks/` |
| climbing shop Tenerife / crash pad rental Tenerife / Roxtar | `/climbing-guides/tenerife/climbing-shops-and-gear-rental/` |
| climbing gym Tenerife / rocódromo Tenerife | `/climbing-guides/tenerife/climbing-gyms/` |
| where to stay climbing Tenerife / Tenerife Climbing House | `/climbing-guides/tenerife/where-to-stay/` |
| climbing grade conversion UIAA French | `/climbing-guides/tenerife/grades-and-levels/` |
| is climbing safe for beginners / am I fit enough / minimum age | `/faq/` (FAQPage schema) |

## 2b. Climbing guides by destination (added 2026-12-12)

Informational queries per destination; the matching trip page takes the commercial ones ("<place> climbing trip", "guided climbing week <place>"). Volumes not yet validated: check Search Console after launch.

| Destination | EN | ES | FR | Hub |
|---|---|---|---|---|
| Tenerife | climbing in Tenerife, Tenerife climbing guide | escalada en Tenerife | escalade Tenerife | `/climbing-guides/tenerife/` |
| Gran Canaria | climbing Gran Canaria, Roque Nublo climbing, Ayacata climbing | escalada Gran Canaria, escalada Roque Nublo, reserva Roque Nublo | escalade Gran Canaria | `/climbing-guides/gran-canaria/` |
| Costa Blanca | climbing Costa Blanca, Sella climbing, Peñón de Ifach climbing | escalada Costa Blanca, escalada Peñón de Ifach normas | escalade Costa Blanca, escalade Calpe | `/climbing-guides/costa-blanca/` |
| La Pedriza | climbing La Pedriza, La Pedriza climbing restrictions | escalada La Pedriza, regulación escalada Pedriza, vías clásicas Yelmo | escalade La Pedriza | `/climbing-guides/la-pedriza/` |
| Asturias | climbing Asturias, Quirós climbing, Teverga climbing | escalada Quirós, escalada Teverga, nidificación Teverga | escalade Asturies | `/climbing-guides/asturias/` |
| Taghia | climbing Taghia, Taghia best time, Taghia topo | escalada Taghia | escalade Taghia, topo Taghia | `/climbing-guides/taghia/` |
| Todra | climbing Todra Gorge, Todra climbing season | escalada garganta del Todra | escalade gorges du Todra | `/climbing-guides/todra/` |

Every hub has subpages for "best time to climb <place>", "<place> crags/sectors and classic routes", rules or access, and getting there / where to stay / guidebooks. FR matters most for Morocco, ES for the Spanish destinations.

## 3. Audience notes

- **Austria, Germany, Switzerland:** UIAA grades, "Kletterkurs", "Klettergarten" and "Mehrseillängen" vocabulary, and expectations of clear *Voraussetzungen* (requirements), *Leistungen* (included services), *Treffpunkt* (meeting point) and *Stornobedingungen* (cancellation terms). These are now on every experience page. bergsteigen.com already covers Planeta Zarza and Cañada del Capricho, so it's a link-outreach target.
- **UK and Scandinavia:** "winter sun rock", British grades, UKClimbing articles. Outreach target: UKC destination listings.
- **Holidaymakers in Costa Adeje:** "things to do", "activities", "with kids". Marketplace listings dominate, so list Rocatrips on GetYourGuide or Civitatis as well as running the site.

## 4. Google Trends checks to run (browser)

Use `trends.google.com/trends/explore`, timeframe **past 5 years**, worldwide, then repeat for **Austria, Germany, UK and Spain**:

1. `climbing tenerife` vs `escalada tenerife` vs `klettern teneriffa`. Which language market is biggest?
2. `climbing tenerife` vs `climbing costa adeje` vs `climbing teide`
3. `climbing course tenerife` vs `climbing tenerife beginners` vs `rock climbing tenerife`
4. `kletterkurs teneriffa` vs `klettern teneriffa anfänger`
5. Look at **seasonality** (expect peaks October–March) and the **Related queries → Rising** list.

Update titles and H1s with the winning variants, and schedule the seasonal articles (winter and summer) to go live about 6 weeks before each peak.
