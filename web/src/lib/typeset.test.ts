import { describe, expect, it } from "vitest";

import { allPieces } from "./catalog";
import type { Piece, PrintedPart } from "./catalog";
import { MANIFEST, exportRuns, hasTypeset, renderFor, segments } from "./typeset";
import type { Render } from "./typeset";

function part(name: PrintedPart["part"], system: number, placed: PrintedPart["placed"] = "label"): PrintedPart {
  return { kind: "printed", part: name, variant: "", label: null, title: null, system, ref: `noh1/0029/${String(system).padStart(3, "0")}`,
           gregobaseId: null, placed };
}

function proper(slug: string, systems: number, parts: PrintedPart[]): Piece {
  const piece = allPieces().find((p) => p.parts.length > 0)!;
  return { ...piece, slug, label: slug, movements: [], hymns: [], chant: [],
           systems: Array.from({ length: systems }, (_, n) => `noh1/0029/${String(n).padStart(3, "0")}`),
           systemAspect: Array.from({ length: systems }, () => [1600, 400] as const), parts };
}

const drawn = (file: string): Render => ({ narrow: `n/${file}`, wide: `w/${file}`, letter: `l/${file}`, a4: `a/${file}`,
                                           proofread: false, file, hash: "a".repeat(32) });

describe("segments", () => {
  it("should split a Proper at its parts and show typeset only where a part has a render", () => {
    const piece = proper("dominica-x", 10, [part("introit", 0), part("gradual", 4), part("communion", 8)]);
    const found = segments(piece, (t) => (t === "part:dominica-x/gradual" ? drawn("gr.ly") : null));
    expect(found.map((s) => [s.start, s.end, s.target, s.render?.file ?? null])).toEqual([
      [0, 4, "part:dominica-x/introit", null],
      [4, 8, "part:dominica-x/gradual", "gr.ly"],
      [8, 10, "part:dominica-x/communion", null],
    ]);
  });

  it("should keep systems before the first heading as scans, and cover every system once", () => {
    const piece = proper("dominica-y", 6, [part("gradual", 2)]);
    const found = segments(piece, () => drawn("x.ly"));
    expect(found.map((s) => [s.start, s.end, s.render !== null])).toEqual([[0, 2, false], [2, 6, true]]);
  });

  it("should treat a piece with no heading as one segment, typeset when the piece is matched", () => {
    const piece = { ...proper("credo-z", 3, []), genre: "credo" as Piece["genre"] };
    expect(segments(piece, (t) => (t === "piece:credo-z" ? drawn("credo.ly") : null)))
      .toEqual([{ start: 0, end: 3, target: "piece:credo-z", render: drawn("credo.ly") }]);
    expect(segments({ ...piece, systems: [] })).toEqual([]);
  });

  it("should give Mass IX's four movements and its listed Ite their typeset music, in the real catalogue", () => {
    const mass = allPieces().find((p) => p.slug === "ordinarium-missae-ix")!;
    const found = segments(mass);
    // The Gloria is the row that moves its start one system up (data/sections/noh5.yml).
    expect(found.map((s) => s.target)).toEqual(["movement:ordinarium-missae-ix/kyrie", "part:ordinarium-missae-ix/other:gloria",
      "movement:ordinarium-missae-ix/sanctus", "movement:ordinarium-missae-ix/agnus", "part:ordinarium-missae-ix/other:ite"]);
    expect(found.every((s) => s.render?.wide.endsWith("/wide.svg"))).toBe(true);
    expect(hasTypeset(mass)).toBe(true);
  });
});

describe("renderFor", () => {
  const manifest = { ...MANIFEST, prefix: "typeset",
                     parts: [{ target: "part:dominica-i-adventus/introit", file: "vol-1/in_ad_te_levavi.csv.ly", hash: "ab12" }] };

  it("should give the render's three addresses, not yet proofread", () => {
    const found = renderFor("part:dominica-i-adventus/introit", manifest, {}, []);
    expect(found).toMatchObject({ proofread: false, file: "vol-1/in_ad_te_levavi.csv.ly" });
    expect(found!.narrow).toMatch(/\/typeset\/ab12\/narrow\.svg$/);
    expect(found!.letter).toMatch(/\/typeset\/ab12\/letter\.pdf$/);
    expect(found!.a4).toMatch(/\/typeset\/ab12\/a4\.pdf$/);
  });

  it("should call it proofread only when the review confirmed this very render", () => {
    const reviewed = { "typeset:vol-1/in_ad_te_levavi.csv.ly": { was: "ab12", date: "2026-09-29" } };
    expect(renderFor("part:dominica-i-adventus/introit", manifest, reviewed, [])!.proofread).toBe(true);
    const older = { "typeset:vol-1/in_ad_te_levavi.csv.ly": { was: "0000", date: "2026-09-29" } };
    expect(renderFor("part:dominica-i-adventus/introit", manifest, older, [])!.proofread).toBe(false);
  });

  it("should hold back a part still on Parts to check, and one with no render", () => {
    const short = proper("dominica-i-adventus", 28, [part("introit", 0), part("gradual", 3)]);
    expect(renderFor("part:dominica-i-adventus/introit", manifest, {}, [short])).toBeNull();
    expect(renderFor("part:elsewhere/introit", manifest, {}, [])).toBeNull();
  });
});

describe("exportRuns", () => {
  const piece = proper("dominica-x", 10, [part("introit", 0), part("gradual", 4), part("communion", 8)]);
  const find = (t: string) => (t === "part:dominica-x/gradual" ? drawn("gr.ly") : null);

  it("should give a typeset part's whole run its PDFs, and scans around it", () => {
    expect(exportRuns(piece, 0, 10, find).map((r) => [r.count, r.key, r.letter])).toEqual([
      [4, null, null], [4, "dominica-x:4", "l/gr.ly"], [2, null, null]]);
    expect(exportRuns(piece, 4, 8, find)[0]).toMatchObject({ count: 4, label: "Gradual", a4: "a/gr.ly" });
  });

  it("should name a typeset run's target and render hash, for finding its conversion", () => {
    expect(exportRuns(piece, 4, 8, find)[0]).toMatchObject({ target: "part:dominica-x/gradual", hash: "a".repeat(32) });
  });

  it("should use scans for a typeset part only partly inside the export", () => {
    expect(exportRuns(piece, 5, 10, find)).toEqual([{ count: 5, key: null, label: null, letter: null, a4: null, target: null, hash: null }]);
  });
});

it("shows every Credo's whole-piece transcription despite its detected movement heading", () => {
  const credos = allPieces().filter((p) => p.genre === "credo");
  expect(credos).toHaveLength(6);
  for (const credo of credos) {
    const found = segments(credo);
    expect(found, credo.title).toHaveLength(1);
    expect(found[0]!.target).toBe(`piece:${credo.slug}`);
    expect(found[0]!.render?.file).toMatch(/vol-5\/credo_[IV]+\.ly$/);
    expect(found[0]!.start).toBe(0);
    expect(found[0]!.end).toBe(credo.systems.length);
    expect(hasTypeset(credo)).toBe(true);
    expect(exportRuns(credo, 0, credo.systems.length)[0]?.letter).toContain("/letter.pdf");
  }
});

it("shows each single ad libitum Kyrie and Gloria IV, whose transcriptions name the whole piece", () => {
  const single = allPieces().filter((p) => /^cantus-ad-libitum-kyrie-|^alii-cantus-ad-libitum-gloria-/.test(p.slug));
  expect(single).toHaveLength(12);
  for (const piece of single) {
    const found = segments(piece);
    expect(found, piece.title).toHaveLength(1);
    expect(found[0]).toMatchObject({ start: 0, end: piece.systems.length, target: `piece:${piece.slug}` });
    expect(found[0]!.render?.file, piece.title).toMatch(/vol-5\/ad-libitum\//);
    expect(exportRuns(piece, 0, piece.systems.length)[0]?.target).toBe(`piece:${piece.slug}`);
  }
});

it("keeps the scans of a piece whose heading covers several settings", () => {
  for (const slug of ["cantus-ad-libitum-gloria-i-iii", "cantus-ad-libitum-sanctus-i-iii", "cantus-ad-libitum-agnus-dei-i-ii"]) {
    expect(hasTypeset(allPieces().find((p) => p.slug === slug)!), slug).toBe(false);
  }
});

it("does not lend a whole-piece transcription to a movement that starts after other music", () => {
  const absolution = allPieces().find((p) => p.slug === "missa-pro-defunctis-ii")!;
  expect(segments(absolution, (t) => (t.startsWith("piece:") ? drawn("libera.ly") : null)).some((s) => s.render)).toBe(false);
});

it("starts the Requiem Mass's Kyrie at its first system, not inside the Introit", () => {
  const found = segments(allPieces().find((p) => p.slug === "missa-pro-defunctis-i")!);
  const kyrie = found.find((s) => s.target === "part:missa-pro-defunctis-i/other:kyrie")!;
  expect(kyrie.end - kyrie.start).toBe(5);
  expect(kyrie.render?.file).toBe("vol-5/pro-defunctis/kyrie_pro_defunctis.ly");
});
