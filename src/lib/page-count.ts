// Has this visit gone past its first page? (session only, this tab). The newsletter
// popup waits for that, so people have seen something of Rocatrips before it asks.
const KEY = 'rt-pages';
const read = (): string[] => {
  try { const p = JSON.parse(sessionStorage.getItem(KEY) ?? '[]'); return Array.isArray(p) ? p : []; } catch { return []; }
};
export const countPage = () => {
  const key = document.documentElement.dataset.pageKey ?? location.pathname; // the same page in another language is not a new one
  const pages = read();
  if (pages.length >= 2 || pages.includes(key)) return;
  try { sessionStorage.setItem(KEY, JSON.stringify([...pages, key])); } catch {}
};
export const pagesSeen = () => read().length;
