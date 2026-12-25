// dataLayer events for the pop-ups (see docs/analytics.md).
export const trackPopup = (event: 'popup_view' | 'popup_close', name: string, variant: string, closeMethod?: string) => {
  const w = window as unknown as { dataLayer?: Record<string, unknown>[] };
  const h = document.documentElement;
  (w.dataLayer ??= []).push({
    event, popup_name: name, popup_variant: variant, close_method: closeMethod,
    page_key: h.dataset.pageKey, page_type: h.dataset.pageType, page_lang: h.lang,
  });
};
