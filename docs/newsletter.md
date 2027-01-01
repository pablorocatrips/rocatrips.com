# Trips newsletter and WhatsApp updates

How the climbing trips section captures leads, and the manual routine behind it. Cost: €0 (Brevo free plan, Cloudflare Workers free plan, Turnstile, WhatsApp Business app).

## How it works

1. People sign up on a trip page, the trips hub, the footer or the popup (`src/components/LeadForm.astro`). The form has three short steps:
   1. **Email** + email consent. Sent straight away, so the lead is kept even if they stop here.
   2. **Where and when:** trips and season on one screen (optional, "Skip").
   3. **WhatsApp number** with its own consent box (optional, last, "No thanks").

   Steps 2 and 3 update the same contact, using a token that step 1 returns (signed with `SIGNUP_SECRET`, valid 2 hours), so nobody can attach details to someone else's email. People can also ask an AI assistant to sign them up through the MCP endpoint (`/mcp`).
2. The form posts to `/api/subscribe`, a small Cloudflare Worker (`worker/index.ts`) that runs on the same deploy as the site. It checks the spam guard (Turnstile + honeypot + 5 sign-ups per minute per IP), validates the input, and sends the contact to Brevo with **double opt-in**:
   - Step 1 creates the contact on the **"Trips pending opt-in"** list, then asks Brevo for **one** confirmation email. Brevo itself only creates a double opt-in contact when the link is clicked, so without this steps 2-3 had nothing to update and each one sent another confirmation email (and overwrote the answers before it).
   - Steps 2-3 only update the contact. They never send an email.
   - The same address again within 10 minutes (e.g. the popup and a page form in one visit) gets no second email. Someone already on a Trips list gets no email at all; their new trips are added to the ones they had.
3. Brevo emails a confirmation link. Only people who click it join the language list. They land on `/newsletter/confirmed/` (or its es/fr version). Every day at 04:17 UTC the Worker's cron takes confirmed contacts off the pending list, so what stays there is people who never clicked. **Never send campaigns to the pending list.**
4. If they left a phone number **and** ticked the separate WhatsApp box, Brevo stores it in `WHATSAPP` with `WA_CONSENT = true`. The success screen asks them to save our number and send a "hi", because WhatsApp broadcasts only reach people who have our number saved.

Two sections, two jobs (see `sectionOf()` in `src/lib/routes.ts`):

| | Tenerife guiding | Climbing trips |
|---|---|---|
| Main button | "Book now" → Kinecall | "Notify me of the next trip" (header: "Notify me") → sign-up form. The copy says interest sets the dates: the more sign-ups a trip gets, the sooner we schedule it. |
| Popup | never | yes (also on areas, guides, Plan your trip) |
| Conversion | `book_click` | `generate_lead` with `contact_method: newsletter` |

**When the popup opens** (`NewsletterPopup.astro`): never on the first page of a visit; from the second page on, after 8 s or on exit intent (desktop). It waits while a sign-up form is on screen and stays shut on a page where they pressed a sign-up button. Closed: 30 days away.

A trip only shows "Reserve your spot" once it has a departure with real dates.

## One-time set-up

### Brevo (free plan)

1. Create an account at brevo.com.
2. **Contacts → Settings → Contact attributes**: create these attributes (`FIRSTNAME` already exists, and so may `WHATSAPP`):

   | Attribute | Type |
   |---|---|
   | `LANG` | Text |
   | `TRIPS` | Text (comma-separated trip ids, e.g. `taghia,asturias`) |
   | `SEASON` | Text |
   | `SOURCE_PAGE` | Text (page key, or `mcp` for AI assistants) |
   | `WHATSAPP` | Text (E.164, e.g. `+34600123456`) |
   | `WA_CONSENT` | Boolean |
   | `CONSENT_TS` | Text (ISO date-time of the email sign-up) |
   | `WA_CONSENT_TS` | Text (ISO date-time of the WhatsApp consent) |

3. **Contacts → Lists**: create one list per language ("Trips EN", "Trips ES", "Trips FR", "Trips DE", "Trips IT", "Trips PL") and "Trips pending opt-in". Note their IDs. (`scripts/brevo-setup.mjs` does steps 2-4 for you and prints the IDs; `--update` also rewrites the opt-in templates after you change them in the script.)
4. **Campaigns → Templates**: create one **double opt-in confirmation** template per language (Brevo has a "Double opt-in" template type; it must contain the `{{ doubleoptin }}` link). Note their IDs.
5. **SMTP & API → API keys**: create a key.
6. Verify the sender domain (rocatrips.com) so emails don't go to spam.

### Cloudflare Turnstile (spam check)

Widget for `rocatrips.com` (mode: Managed). The **site key** is in `src/site.config.ts`; the **secret key** is a Worker secret (below).

How it works for visitors (`src/lib/human-check.ts`):
1. When a sign-up form comes near the screen, Turnstile runs invisibly and its token is swapped at `/api/verify` for a signed "verified" pass (2 hours).
2. The pass is kept in `sessionStorage` (`rt-human`): every sign-up in the session uses it, so submitting is instant and Turnstile isn't loaded again.
3. Only if Cloudflare wants a click does a small "Quick check" popup open (`VerifyDialog.astro`); the sign-up continues by itself once it's solved.

### Wire it up

- `src/site.config.ts` → `newsletter.turnstileSiteKey`: the public site key.
- `wrangler.jsonc` → `vars`:
  - `BREVO_LISTS`: `{"en":3,"es":4,"fr":5,"de":…,"it":…,"pl":…}` (your list IDs, one per site language)
  - `BREVO_DOI_TEMPLATES`: `{"en":7,"es":8,"fr":9,"de":…,"it":…,"pl":…}` (your template IDs)
  - `BREVO_PENDING_LIST`: `"9"` (the "Trips pending opt-in" list ID)
- Secrets (once), in the Cloudflare account that GitHub Actions deploys to (the one serving rocatrips.com). Check with `npx wrangler whoami` first: secrets put into another account land on a different `rocatrips` Worker and the live site keeps failing (the "Quick check" says it couldn't complete even though Turnstile shows Success). From the dashboard instead: Workers & Pages → rocatrips → Settings → Variables and Secrets.

  ```sh
  npx wrangler secret put BREVO_API_KEY
  npx wrangler secret put TURNSTILE_SECRET
  npx wrangler secret put SIGNUP_SECRET   # any long random string; signs the step 2-3 tokens
  npx wrangler secret put NOTIFY_EMAILS   # who gets an email per sign-up, comma-separated
  ```

**Leads panel:** `admin.rocatrips.com` is a separate Worker (`worker/admin.ts`, `wrangler.admin.jsonc`), kept apart from the public site so scripts loaded by Tag Manager can't reach the leads. Each person has their own login, stored as a hash in the secret `ADMIN_USER_<NAME>`:

  ```sh
  node scripts/admin-user.mjs add enrique      # new login, or a new password: copied to the clipboard, never shown
  node scripts/admin-user.mjs remove enrique   # ends their access and their sessions
  node scripts/admin-user.mjs add enrique --local   # only for wrangler dev on this computer (.dev.vars)
  ```

  Add `--profile <name>` to use a wrangler login profile. Sessions last 7 days and end on sign-out, a new password or removal. Sign-ins, failed tries and changes are logged for 90 days ("Recent activity" in the panel). Locally: `npx wrangler dev -c wrangler.admin.jsonc`.

**Team emails:** every trip lead and newsletter sign-up sends a plain-text email to `NOTIFY_EMAILS` through Brevo, from `NOTIFY_FROM` (`wrangler.jsonc`; must be an active Brevo sender). Replying writes to the visitor. The same address signing up for the newsletter again within 10 minutes sends nothing. These emails count towards Brevo's daily sending limit. Unset `NOTIFY_EMAILS` to turn them off.

Until these are set, the form answers "something went wrong" (the Worker can't reach Brevo). With `TURNSTILE_SECRET` unset the spam check is skipped.

**Brevo's quirk, for the record:** an unconfirmed double opt-in contact does not exist in Brevo until the click, so `PUT /v3/contacts/{email}` returns 404 for it. Before 2026-12-16 the Worker answered that 404 by repeating the opt-in call, which sent a confirmation email per form step and kept only the last step's answers. The pending list fixes both (see "How it works").

### Local testing

The real Turnstile key refuses `localhost`, so build with Cloudflare's test keys:

```sh
PUBLIC_TURNSTILE_SITE_KEY=1x00000000000000000000AA npm run build   # always passes, invisible
# or 3x00000000000000000000FF to force the "Quick check" popup
printf 'DRY_RUN=1\nTURNSTILE_SECRET=1x0000000000000000000000000000000AA\n' > .dev.vars
npx wrangler dev                                                    # http://localhost:8787
```

`DRY_RUN=1` accepts sign-ups without calling Brevo.

MCP: `npx @modelcontextprotocol/inspector` → Streamable HTTP → `http://localhost:8787/mcp`.

## Trips with dates

A trip with a departure in its Markdown files sells that date everywhere (calendar, next-trip strip, hero, sticky bar, popup). Buttons marked `data-join` open the "Send me the plan" form (`JoinForm.astro`), which posts an email and an optional WhatsApp number to `/api/trip-lead`. The form asks for one thing at a time. People who like the trip but not its dates use the button under the dates (or the link in the form) and are saved under `<place>-other`, with the time that would suit them in the notes. They are also added to Brevo through the same double opt-in as the newsletter, with the trip in `TRIPS`; their phone and preferred time stay in the panel; leads are stored in the D1 database and listed in `/admin/`. The newsletter form is for people who only want to hear about new dates: popup, trips page, trips without dates and the footer. All of them save the email first and then ask, optionally, for places and season, and for a WhatsApp number. Outside the footer there is no consent box for the email: the text by the button says what it is for, and Brevo's confirmation email still applies. WhatsApp always has its own box.

When someone joins, raise the number for that date in `src/data/joined.json`. The status text (group size, X to go, confirmed, full) follows from it in every language; the button stays "Send me the plan" until the trip is full. Wording: `src/i18n-trips.ts`.

## Routine (by hand)

### Weekly: WhatsApp opt-ins

1. In Brevo, filter contacts with `WA_CONSENT` is true, added since last week.
2. Save each number on the business phone (name it e.g. "Ana · Taghia").
3. Add it to the WhatsApp Business **broadcast list** for that destination or interest (max 256 per list; make "Morocco", "Spain", "Canaries", "Any").
4. Anyone who replies "STOP" / "BAJA": remove them from the lists and set `WA_CONSENT` to false in Brevo.

### After each Tenerife guiding day

Past clients are the best trip leads: send them the trips page link (`/climbing-trips/`) with a short "want to hear about our trips?" message. Never add them to the list yourself; they sign up on the site.

### When dates are decided

1. Add the departure to the trip's file in `src/content/trips/{en,es,fr,de,it,pl}/<id>.md` (all six languages):

   ```yaml
   departures:
     - start: 2027-04-10
       end: 2027-04-16
       price: 950            # optional, EUR per person
       status: open          # open | few | guaranteed | full
       bookUrl: https://...  # optional; WhatsApp is used when missing
   ```

   Also set `priceFrom` if there is one, and update `updated:`.
2. Deploy (push to `main`). The page, the hub card, the JSON-LD, `llms.txt` and `trips.json` all update. Past departures disappear automatically (the site rebuilds every Monday).
3. Brevo: send a campaign to the matching segment (`TRIPS` contains the trip id, or `any`), in each language list. Send it a few days before posting on social media, so the list really hears first.
4. WhatsApp: send the same news to the matching broadcast list.

### When a departure is confirmed

Create a WhatsApp group with the people booked, for logistics. Delete it after the trip.

## Writing rules for trip content

These keep AI assistants (and Google) from making things up:

- State facts plainly: "Accommodation is not included", "Some previous sport climbing experience".
- Only real dates go in `departures`. No placeholder or "approximate" dates.
- Availability always comes with a date ("as of 2026-12-10" is printed automatically from `updated`).
- Best seasons in the trip files are general climbing-season knowledge: confirm them.

## Files

- `src/content/trips/`: one file per trip and language
- `src/components/LeadForm.astro`, `NewsletterPopup.astro`, `Departures.astro`, `Meanwhile.astro`, `TripsBand.astro`
- `worker/index.ts` (routes, Brevo, MCP), `worker/signup.ts` (validation, unit-tested in `tests/worker.test.mjs`)
- `src/lib/trips-feed.ts` → `/trips.json`, also read by the MCP tools
- Privacy and cookie pages: `src/content/pages/*/legal/`
