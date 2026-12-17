// "Half day (about 4 hours) or full day (about 6½ hours)" → "Half day or full day".
// For short labels on the page (eyebrows); llms.txt and the markdown copies keep the full text.
export const withoutBrackets = (text: string) => text.replace(/\s*\([^)]*\)/g, '').trim();
