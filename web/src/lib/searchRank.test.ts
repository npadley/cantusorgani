import { describe, expect, it } from "vitest";
import { exactFirst, searchForms, titleHolds } from "./searchRank";

describe("searchForms", () => {
  it("drops accents and case", () => expect(searchForms("  Vidérunt  OMNES ")).toEqual(["viderunt omnes"]));
  it("tries ae and oe with and without ligatures", () => {
    expect(searchForms("Quadragesimæ")).toEqual(["quadragesimae", "quadragesimæ"]);
    expect(searchForms("coelum")).toEqual(["coelum", "cœlum"]);
  });
  it("reads a mode's Arabic number as the Roman one the books print", () => {
    expect(searchForms("mode 2")).toEqual(["mode ii"]);
    expect(searchForms("Mode 8")).toEqual(["mode viii"]);
    expect(searchForms("mode 9")).toEqual(["mode 9"]);
  });
  it("drops quotation marks: the phrase is always tried", () => expect(searchForms('"in voluntate"')).toEqual(["in voluntate"]));
  it("is empty for a blank or unsearchable query", () => {
    expect(searchForms("  ")).toEqual([]);
    expect(searchForms('""')).toEqual([]);
  });
});

describe("exactFirst", () => {
  const hit = (id: string, score: number) => ({ id, score });
  it("puts pages holding the exact words first, each group by score", () => {
    const ranked = exactFirst([[hit("a", 9), hit("b", 5), hit("c", 3)]], [[hit("c", 1), hit("b", 1)]]);
    expect(ranked.results.map((r) => r.id)).toEqual(["b", "c", "a"]);
    expect(ranked.exact).toBe(2);
  });
  it("merges spellings without repeating a page, keeping its best score", () => {
    const ranked = exactFirst([[hit("a", 2), hit("b", 1)], [hit("b", 4), hit("c", 3)]], []);
    expect(ranked.results.map((r) => r.id)).toEqual(["b", "c", "a"]);
    expect(ranked.exact).toBe(0);
  });
  it("keeps an exact match the loose search missed", () => {
    expect(exactFirst([[]], [[hit("z", 1)]]).results.map((r) => r.id)).toEqual(["z"]);
  });
});

describe("titleHolds", () => {
  const page = (title: string, ...headings: string[]) =>
    ({ meta: { title }, anchors: headings.map((text) => ({ element: "h2", text })) });
  it("finds the words in a heading or the page's title", () => {
    expect(titleHolds(page("Dominica XXI", "Introit · Intr. V · In voluntate"), ["in voluntate"])).toBe(true);
    expect(titleHolds(page("Missa IX"), ["missa ix"])).toBe(true);
  });
  it("wants the words in order", () =>
    expect(titleHolds(page("Feria IV", "Offertory · Domine exaudi"), ["exaudi domine"])).toBe(false));
  it("wants whole words", () => expect(titleHolds(page("Missa IXa"), ["missa ix"])).toBe(false));
  it("ignores punctuation and accents", () =>
    expect(titleHolds(page("", "Gradual · Dómine, refugium"), ["domine refugium"])).toBe(true));
  it("does not read an element that is not a heading", () =>
    expect(titleHolds({ meta: {}, anchors: [{ element: "p", text: "in voluntate" }] }, ["in voluntate"])).toBe(false));
});
