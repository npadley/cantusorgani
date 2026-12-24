import { describe, expect, it } from "vitest";

import { annotationFor, chantEntry, chantIds, hasNotation, modeName } from "./chants";

describe("chant notation data", () => {
  it("should hold St Therese's Introit, Veni de Libano", () => {
    expect(hasNotation(59)).toBe(true);
    expect(chantEntry(59)?.gabc).toContain("VE(");
    expect(chantEntry(59)?.part).toBe("in");
  });

  it("should know nothing of a missing or empty id", () => {
    expect(hasNotation(null)).toBe(false);
    expect(hasNotation(undefined)).toBe(false);
    expect(hasNotation(-1)).toBe(false);
  });

  it("should hold hundreds of chants", () => {
    expect(chantIds().length).toBeGreaterThan(500);
  });

  it("should annotate by office part and mode", () => {
    expect(annotationFor("in", "3")).toEqual(["Intr.", "3"]);
    expect(annotationFor(null, null)).toEqual(["", ""]);
  });
});

describe("modeName", () => {
  it("prefers GregoBase's mode to a margin label that may be misread", () => expect(modeName("Intr. V", "4")).toBe("mode IV"));
  it("falls back to the margin label", () => expect(modeName("2. Grad. II", null)).toBe("mode II"));
  it("writes GregoBase's mode in Roman figures", () => {
    expect(modeName("Intr.", "8")).toBe("mode VIII");
    expect(modeName(null, "VII")).toBe("mode VII");
  });
  it("is not misled by a numeral that is not a mode", () => expect(modeName("II.", null)).toBeUndefined());
  it("is undefined where no mode is known", () => expect(modeName(null, "")).toBeUndefined());
});
