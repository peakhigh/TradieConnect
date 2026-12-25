/**
 * Search tokens for service requests. The same rules build
 * `serviceRequests.searchKeywords` on write (PostRequestScreen, and the
 * onCreate function as a backstop) and split what tradies type in the
 * Explorer, so a word in a description is always findable.
 */

/** Lowercase words of 2+ letters/digits, punctuation stripped, de-duplicated. */
export function tokenize(text: string): string[] {
  if (!text) return [];
  const words = text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 2);
  return Array.from(new Set(words));
}

/** Keywords stored on a request: trade words, description words, postcode. */
export function buildSearchKeywords(trades: string[], description: string, postcode: string): string[] {
  const tokens = [...trades.flatMap(tokenize), ...tokenize(description)];
  const pc = (postcode || '').trim();
  if (pc) tokens.push(pc);
  // Keep the array bounded: Firestore indexes every element.
  return Array.from(new Set(tokens)).slice(0, 80);
}
