// Booking.com links in the content are written as plain hotel URLs. On the page
// they go through Travelpayouts (tp.media), so bookings earn a commission. The
// Markdown versions for AI assistants keep the plain URLs.
import { site } from '../site.config';

const BOOKING_LINK = /<a href="(https:\/\/www\.booking\.com\/[^"]+)"/g;

export const hasBookingLinks = (markdown = '') => markdown.includes('](https://www.booking.com/');

export function bookingAffiliateUrl(url: string): string {
  const { marker, subId, trs, booking } = site.travelpayouts;
  const q = new URLSearchParams({ marker: `${marker}.${subId}`, trs, p: booking.program, campaign_id: booking.campaign, u: url });
  return `https://tp.media/r?${q}`;
}

/** Rewrite the Booking.com links in rendered HTML. */
export const withAffiliateLinks = (html: string) =>
  html.replace(BOOKING_LINK, (_, url: string) =>
    `<a href="${bookingAffiliateUrl(url.replaceAll('&amp;', '&').replaceAll('&#38;', '&')).replaceAll('&', '&amp;')}" target="_blank" rel="sponsored noopener"`);
