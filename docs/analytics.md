# Analytics, consent and conversion tracking

Goal: know which pages, sources and (later) Google Ads campaigns produce **contacts** (WhatsApp, phone, email) and **bookings** (on Kinecall), so we can improve conversion and feed real conversions to Google Ads.

```
rocatrips.com ──(GTM: GA4 now, Ads later)──► GA4 property
     │  book_click + _gl + gclid/UTMs + rt_page
     ▼
kinecall.com booking pages ──(same GA4 property)──► view_item → begin_checkout → purchase
     └── Kinecall server ──(Measurement Protocol / Ads offline conversions)──► GA4 / Google Ads
```

## Turning it on

1. Create a **Google Tag Manager** web container and a **GA4** property (steps below).
2. Put the container ID in `src/site.config.ts` → `analytics.gtmId` (e.g. `'GTM-ABC1234'`) and push to `main`.

While `gtmId` is empty, the site ships no tracking code, no cookie banner and no "Cookie settings" link. To try it locally: `PUBLIC_GTM_ID=GTM-ABC1234 npm run build && npm run preview`.

## What the site does (`src/components/Analytics.astro`, `src/components/ConsentBanner.astro`)

- **Consent Mode v2, advanced.** Before GTM loads: all storage `denied` (`analytics_storage`, `ad_storage`, `ad_user_data`, `ad_personalization`), `ads_data_redaction` and `url_passthrough` on. A saved choice is re-applied immediately on later visits. GA4/Ads receive cookieless pings from people who reject, which Google uses for conversion modelling.
- **Banner:** small card, bottom-left, no overlay. Accept / Reject look the same (AEPD guidance). "Settings" shows Analytics and Advertising checkboxes. The choice is stored in `localStorage['rt-consent']` for 12 months; bump `VERSION` in `Analytics.astro` to ask everyone again (e.g. after adding a new kind of tag). "Cookie settings" in the footer reopens it.
- **Page facts** on `<html>`: `data-page-key` (translationKey), `data-page-type` (`experiences`, `areas`, `guides`, `home`, `experiences-hub`, `page`…). Pushed to `dataLayer` as `page_key`, `page_type`, `page_lang` before GTM loads, and with every event.
- **Ad-click memory:** `gclid`, `gbraid`, `wbraid` and `utm_*` from the landing URL are kept for the whole visit (and in `sessionStorage` only with advertising consent).

### dataLayer events

| Event | When | Parameters |
|---|---|---|
| `virtual_page_view` | Every page change after the first (the site uses Astro's ClientRouter, so pages swap without a full reload) | `page_location`, `page_title`, `page_referrer`, `page_key`, `page_type`, `page_lang` |
| `book_click` | Click on any link to `*.kinecall.com`, or on a WhatsApp link on a Tenerife climbing guide page (not the trips sign-up's) | `cta_location`, `link_url`, `contact_method: whatsapp` (WhatsApp only), page params |
| `generate_lead` | Click on WhatsApp (except where it is a `book_click`, above), `tel:` or `mailto:` links, anywhere (including Markdown content) | `contact_method` (`whatsapp` / `phone` / `email`), `cta_location`, `link_url`, page params |
| `generate_lead` (newsletter) | Step 1 of the trips sign-up accepted (the email). Pushed by `LeadForm.astro`; never includes the email or phone | `contact_method: newsletter`, `cta_location` (`trip-signup` / `guide-signup` / `popup` / `footer`), `trip` (pre-selected trip, if any), page params |
| `newsletter_details` | Step 2 of the trips sign-up saved (trips and season) | `trip`, `season`, `cta_location`, page params |
| `newsletter_whatsapp` | Step 3 saved: WhatsApp number given with consent | `cta_location`, page params |
| `trip_calendar_view` | Trip dates come on screen (once per page view) | `cta_location: trip-calendar`, page params |
| `trip_cta_click` | "Send me the plan" opens the form | `trip` (date id, e.g. `todra-2027-04-24`), `trip_status` (`open` / `on` / `full`, or `other` with a trip id like `todra-other`: wants this trip on other dates; not sent for now, "None of these dates work for me" links to the trips calendar), `cta_location`, page params |
| `trip_form_start` | First field changed in the trip plan form | same, plus `form_location` (`join-dialog`) |
| `trip_form_error` | The form shows an error | same, plus `error_field` (`email`, `phone`, or a server code such as `rate`) |
| `generate_lead` (trip plan) | The form was accepted | `contact_method: trip_lead`, `trip`, `trip_status`, `cta_location` (the button that opened the form), `form_location`, page params |
| `trip_share` | "Invite friends on WhatsApp" after sending the form. Not a `generate_lead` | `trip`, `trip_status`, `cta_location`, `form_location`, page params |
| `popup_view` | A pop-up appears | `popup_name` (`newsletter` / `whatsapp_hint`), `popup_variant` (newsletter: the trip id, `tenerife` or `general`; hint: `routes`), page params |
| `popup_close` | The visitor closes it | same, plus `close_method` (`button` / `backdrop` / `escape` / `cta`: they pressed its trip button) |
| `consent_update` | Visitor makes a choice | `consent_analytics`, `consent_ads` |

`cta_location`: `header`, `hero`, `experience-body`, `cta-band`, `home-promo`, `float` (WhatsApp button), `footer`, `content`, plus for the trips section: `trip-signup` (sign-up form on trip pages and the trips hub), `popup` (newsletter popup), `trips-band` ("climbing trips" band on home and Tenerife experience pages), `trips-note` (one-line "trips beyond Tenerife" note at the end of Tenerife guide pages and guides), `trips-to-tenerife` ("meanwhile, climb in Tenerife" block on trip pages), and for the climbing guides to trip destinations (Taghia, Todra…): `guide-hero` (hero buttons), `guide-banner` ("we run trips here" banners, top and bottom), `guide-signup` (sign-up form in the bottom banner, trip pre-selected), `guide-sticky` (mobile bottom bar: trip photo, place, "Notify me"), `trip-guide` ("planning it yourself?" link from a trip page to its guide), and on the Tenerife climbing guide pages (hub, sub pages, long-form guides, crags): `route-advice` ("climbing on your own? we'll tell you which routes" box) and `float-hint` (speech bubble above the WhatsApp button; pops up on every Tenerife guide page after a little scrolling, until closed with ✕ for the visit). There the WhatsApp button itself (`float`) also asks for route advice. The footer's Tripadvisor links are labelled `tripadvisor` (read reviews) and `tripadvisor-review` (write one); they do not send an event yet. For trip dates: `trip-facts` (dates and button in the facts card at the top of a trip page), `trip-calendar` (a date in the calendar), `next-trip` (strip under the header), `join-form`. Name, email and phone are never sent. Add `data-cta="name"` to any element to label the links inside it.

### Attribution passed on

- **Booking links:** at click time the page's own `utm_source=rocatrips.com…` is replaced by `rt_page=<translationKey>` (so it doesn't overwrite the visitor's real source in GA4), and the landing `gclid`/`gbraid`/`wbraid`/`utm_*` are added. The GA4 linker adds `_gl` (cross-domain). Without JavaScript the static UTM link still works.
- **WhatsApp:** the prefilled message ends with `[ref: <page>]`, or `[ref: <page>-ads]` when the visit came from a Google Ads click. In WhatsApp Business, label chats by ref; leads that become customers can later be uploaded to Google Ads as offline conversions.

## GTM setup

IDs: container `GTM-WH4ZK62W`, GA4 measurement ID `G-VKQC0Q5NVG`.

**Quick start:** [gtm-container.json](gtm-container.json) holds everything below, ready to import: GTM → Admin → **Import container** → choose the file → workspace *Default Workspace* → **Merge**, *Overwrite conflicting tags, triggers and variables* → Confirm. Then **Preview** to test, and **Submit → Publish**. To regenerate it with other IDs, edit the IDs at the top of the JSON (`G-…` appears in every GA4 tag).


Variables (Data Layer Variable): `page_key`, `page_type`, `page_lang`, `cta_location`, `contact_method`, `link_url`, `page_location`, `page_title`, `page_referrer`, `popup_name`, `popup_variant`, `close_method`, `trip`, `trip_status`, `form_location`, `error_field`.

Tags:

| Tag | Trigger | Notes |
|---|---|---|
| Google tag (GA4 `G-…`) | Initialization – All Pages | Config parameters: `page_key`, `page_type`, `page_lang`. Built-in consent checks. |
| Conversion Linker | All Pages | Needed for Ads later; enable "linking across domains" for `kinecall.com` |
| GA4 Event `page_view` | Custom Event `virtual_page_view` | Pass `page_location`, `page_title`, `page_referrer`, page params |
| GA4 Event `book_click` | Custom Event `book_click` | `cta_location`, `link_url`, `contact_method`, page params |
| GA4 Event `generate_lead` | Custom Event `generate_lead` | `contact_method`, `cta_location`, `link_url`, page params |
| GA4 Events `trip_calendar_view`, `trip_cta_click`, `trip_form_start`, `trip_form_error`, `trip_share` | Custom Event of the same name (one tag each) | Parameters as in the events table above |
| GA4 Event `popup_view` | Custom Event `popup_view` | `popup_name`, `popup_variant`, page params |
| GA4 Event `popup_close` | Custom Event `popup_close` | `popup_name`, `popup_variant`, `close_method`, page params |

> **Avoid double page views:** in GA4 → Data streams → Enhanced measurement → Page views → Show advanced settings, turn **off** "Page changes based on browser history events". The site already sends `virtual_page_view` for every in-site navigation; with that option on, each navigation would count twice. Full page loads send exactly one `page_view` (from the Google tag); hash links (`#section`) send none.

"Outbound clicks" in enhanced measurement can stay on: it sends a separate `click` event, which isn't a key event, so it doesn't double the conversions.

Each click on a Book/contact link sends one event (middle-click "open in new tab" included; a repeat click on the same button within 2 s is ignored). For the key events `book_click` and `generate_lead`, consider counting method **Once per session** in GA4 (Admin → Key events) so one eager visitor clicking several buttons counts as one lead.

Later, for Google Ads: add a *Google Ads Conversion Tracking* tag on `book_click`/`generate_lead` (secondary) and import the Kinecall `purchase` as the **primary** conversion; enable Enhanced Conversions on Kinecall. No site code change needed.

## GA4 setup

- Data retention: 14 months. Google Signals: off until Ads starts.
- Admin → Data streams → Configure tag settings → **Configure your domains**: `rocatrips.com`, `kinecall.com` (cross-domain). **List unwanted referrals**: `rocatrips.com`, `kinecall.com`.
- Define internal traffic (your IPs) and activate the filter.
- Custom dimensions (event scope): `page_key`, `page_type`, `page_lang`, `cta_location`, `contact_method`, `popup_name`, `popup_variant`, `close_method`, `trip`, `trip_status`, `form_location`, `error_field`.
- **Key events:** `generate_lead`, `book_click`, `begin_checkout`, `purchase` (from Kinecall; `purchase` is the one that matters).
- Link Google Ads and Search Console when available.

### Funnels (Explore → Funnel exploration, open funnel)

1. **Booking:** session start → `page_view` with `page_type = experiences` → `book_click` → `view_item` (Kinecall) → `begin_checkout` → `add_payment_info` → `purchase`. Break down by `session source / medium`, `page_lang`, device.
2. **Contact:** session start → `page_view` → `generate_lead`. Break down by `contact_method` and `cta_location`.
3. **Trip plans:** `trip_calendar_view` → `trip_cta_click` → `trip_form_start` → `generate_lead` with `contact_method = trip_lead`. Break down by `trip`, `cta_location`, `page_lang` and device. `trip_form_error` by `error_field` shows what stops people.
4. **Landing pages:** Landing page report with key events, to see which pages earn bookings and leads.

## Kinecall spec (to build in the Kinecall codebase)

Kinecall bookings are on another domain (`rocatrips-9-dtg.kinecall.com`), so they need their own tags, consent banner and, ideally, a server-side confirmation.

1. **Per-tenant tracking settings:** `gtmId` (or `ga4MeasurementId` + `adsConversionId/label`). Load GTM on the tenant's public booking pages with the **same Consent Mode v2 defaults** and its own consent banner (consent is per domain). Configure the GA4 tag with the same cross-domain list so the `_gl` parameter continues the GA client and session from rocatrips.com.
2. **Store attribution on the booking:** from the landing URL keep `gclid`, `gbraid`, `wbraid`, `utm_*`, `rt_page`, plus the GA `client_id` and `session_id` (from the `_ga` / `_ga_<id>` cookies after the linker runs), landing URL and timestamp.
3. **Client-side ecommerce events** (GA4 schema, `currency: 'EUR'`, `items: [{ item_id, item_name, price, quantity }]`):
   - `view_item` on the experience/booking page,
   - `begin_checkout` when a date/slot is chosen,
   - `add_payment_info` when payment starts,
   - `purchase` on confirmation with `transaction_id` = booking id and `value`.
4. **Server-side purchase (source of truth):** when payment is confirmed, send a GA4 **Measurement Protocol** `purchase` with the stored `client_id`/`session_id` and the same `transaction_id` (GA4 deduplicates). This counts bookings even when the tab is closed or tags are blocked. Send `refund` on cancellations.
5. **Google Ads (phase 2):** upload confirmed bookings as offline conversions with the stored `gclid`/`gbraid`/`wbraid`, plus Enhanced Conversions for Leads (SHA-256 hashed email/phone) when there's no click id. Only for bookings whose visitor gave advertising consent (`ad_user_data` granted).
6. **Reporting:** booking export / webhook including `rt_page`, `utm_*` and `gclid`, so bookings can also be matched to WhatsApp refs.
