// dataLayer events for the trip dates (see docs/analytics.md). Never pass names, emails or phones.
type Step = 'trip_calendar_view' | 'trip_cta_click' | 'trip_form_start' | 'trip_form_error' | 'trip_share' | 'generate_lead';
export const trackTrip = (event: Step, extra: Record<string, string | undefined> = {}) => {
  const w = window as unknown as { dataLayer?: Record<string, unknown>[] };
  const h = document.documentElement;
  // Every field is sent each time (undefined when unused): Tag Manager keeps the last value otherwise.
  (w.dataLayer ??= []).push({
    event, trip: undefined, trip_status: undefined, cta_location: undefined, form_location: undefined, error_field: undefined,
    contact_method: undefined, link_url: undefined, ...extra,
    page_key: h.dataset.pageKey, page_type: h.dataset.pageType, page_lang: h.lang,
  });
};
