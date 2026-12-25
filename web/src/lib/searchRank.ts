/**
 * How the search page asks Pagefind for a query, and the order it lists the answers in.
 *
 * Pagefind returns every page that holds each typed word, or any longer word
 * beginning with it, and gives no preference to the words standing together. So
 * the page asks twice, loosely and for the exact phrase, and lists the exact
 * matches first.
 */
export interface Scored { readonly id: string; readonly score: number }

const ROMAN = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii"];

/**
 * The spellings to search for. Pagefind ignores accents but ranks an identical
 * spelling higher, so they are dropped here; it does not treat "æ" as "ae", and
 * the books and the chant texts differ, so both are tried.
 */
export function searchForms(typed: string): readonly string[] {
  const plain = typed.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/["“”„]/gu, " ").replace(/æ/gu, "ae").replace(/œ/gu, "oe")
    .replace(/\s+/gu, " ").trim()
    .replace(/\bmode ([1-8])(?=\s|$)/gu, (_, n: string) => `mode ${ROMAN[Number(n) - 1] ?? n}`);
  if (!plain) return [];
  return [...new Set([plain, plain.replace(/ae/gu, "æ").replace(/oe/gu, "œ")])];
}

/** Merge the searches of every spelling: pages with the exact words first, then the rest, each by score. */
export function exactFirst<T extends Scored>(
  loose: readonly (readonly T[])[], phrase: readonly (readonly T[])[],
): { readonly results: readonly T[]; readonly exact: number } {
  const best = new Map<string, T>();
  for (const hit of loose.flat()) if (hit.score > (best.get(hit.id)?.score ?? -Infinity)) best.set(hit.id, hit);
  // Every phrase match scores alike, so its loose score orders it.
  const exactIds = new Set<string>();
  for (const hit of phrase.flat()) {
    exactIds.add(hit.id);
    if (!best.has(hit.id)) best.set(hit.id, hit);
  }
  const ranked = [...best.values()].sort((a, b) => b.score - a.score);
  return {
    results: [...ranked.filter((hit) => exactIds.has(hit.id)), ...ranked.filter((hit) => !exactIds.has(hit.id))],
    exact: exactIds.size,
  };
}

/** What Pagefind stores for a page: its title, and every element with an id. */
export interface Titled {
  readonly meta: { readonly title?: string };
  readonly anchors?: readonly { readonly element: string; readonly text?: string }[];
}

const words = (text: string): string => ` ${text.replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;

/** Whether the page's title or one of its headings ("Introit · In voluntate") holds the typed words, together and in order. */
export function titleHolds(page: Titled, forms: readonly string[]): boolean {
  const wanted = forms.map(words).filter((form) => form.trim());
  const headings = (page.anchors ?? []).filter((a) => /^h[1-6]$/u.test(a.element)).map((a) => a.text ?? "");
  return [page.meta.title ?? "", ...headings].some((title) =>
    searchForms(title).some((form) => wanted.some((phrase) => words(form).includes(phrase))));
}
