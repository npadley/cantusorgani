import { describe, expect, it } from "vitest";

import { allPieces } from "./catalog";
import type { Piece, PrintedPart } from "./catalog";
import { MANIFEST, exportRuns, hasTypeset, rendersFor, segments } from "./typeset";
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
    const found = segments(piece, (t) => (t === "part:dominica-x/gradual" ? [drawn("gr.ly")] : []));
    expect(found.map((s) => [s.start, s.end, s.target, s.render?.file ?? null])).toEqual([
      [0, 4, "part:dominica-x/introit", null],
      [4, 8, "part:dominica-x/gradual", "gr.ly"],
      [8, 10, "part:dominica-x/communion", null],
    ]);
  });

  it("should keep systems before the first heading as scans, and cover every system once", () => {
    const piece = proper("dominica-y", 6, [part("gradual", 2)]);
    const found = segments(piece, () => [drawn("x.ly")]);
    expect(found.map((s) => [s.start, s.end, s.render !== null])).toEqual([[0, 2, false], [2, 6, true]]);
  });

  it("should treat a piece with no heading as one segment, typeset when the piece is matched", () => {
    const piece = { ...proper("credo-z", 3, []), genre: "credo" as Piece["genre"] };
    expect(segments(piece, (t) => (t === "piece:credo-z" ? [drawn("credo.ly")] : [])))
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

describe("rendersFor", () => {
  const manifest = { ...MANIFEST, prefix: "typeset",
                     parts: [{ target: "part:dominica-i-adventus/introit", file: "vol-1/in_ad_te_levavi.csv.ly", hash: "ab12" }] };

  it("should give the render's three addresses, not yet proofread", () => {
    const [found] = rendersFor("part:dominica-i-adventus/introit", manifest, {}, []);
    expect(found).toMatchObject({ proofread: false, file: "vol-1/in_ad_te_levavi.csv.ly" });
    expect(found!.narrow).toMatch(/\/typeset\/ab12\/narrow\.svg$/);
    expect(found!.letter).toMatch(/\/typeset\/ab12\/letter\.pdf$/);
    expect(found!.a4).toMatch(/\/typeset\/ab12\/a4\.pdf$/);
  });

  it("should call it proofread only when the review confirmed this very render", () => {
    const reviewed = { "typeset:vol-1/in_ad_te_levavi.csv.ly": { was: "ab12", date: "2026-09-29" } };
    expect(rendersFor("part:dominica-i-adventus/introit", manifest, reviewed, [])[0]!.proofread).toBe(true);
    const older = { "typeset:vol-1/in_ad_te_levavi.csv.ly": { was: "0000", date: "2026-09-29" } };
    expect(rendersFor("part:dominica-i-adventus/introit", manifest, older, [])[0]!.proofread).toBe(false);
  });

  it("should hold back a part still on Parts to check, and one with no render", () => {
    const short = proper("dominica-i-adventus", 28, [part("introit", 0), part("gradual", 3)]);
    expect(rendersFor("part:dominica-i-adventus/introit", manifest, {}, [short])).toEqual([]);
    expect(rendersFor("part:elsewhere/introit", manifest, {}, [])).toEqual([]);
  });
});

describe("exportRuns", () => {
  const piece = proper("dominica-x", 10, [part("introit", 0), part("gradual", 4), part("communion", 8)]);
  const find = (t: string) => (t === "part:dominica-x/gradual" ? [drawn("gr.ly")] : []);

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

it("shows every ad libitum setting printed under one heading, in printed order", () => {
  const expected: Readonly<Record<string, readonly string[]>> = {
    "cantus-ad-libitum-gloria-i-iii": ["gloria_ad_libitum_I", "gloria_ad_libitum_II", "gloria_ad_libitum_III"],
    "cantus-ad-libitum-sanctus-i-iii": ["sanctus_ad_libitum_I", "sanctus_ad_libitum_II", "sanctus_ad_libitum_III"],
    "cantus-ad-libitum-agnus-dei-i-ii": ["agnus_dei_ad_libitum_I", "agnus_dei_ad_libitum_II"],
  };
  for (const [slug, files] of Object.entries(expected)) {
    const piece = allPieces().find((p) => p.slug === slug)!;
    const found = segments(piece);
    expect(found.map((s) => s.render?.file), slug).toEqual(files.map((f) => `vol-5/ad-libitum/${f}.ly`));
    expect(found.map((s) => s.end - s.start).reduce((a, b) => a + b, 0), slug).toBe(piece.systems.length);
  }
});

it("shows both paschal Alleluias of a feast, each from its own first system", () => {
  const expected: Readonly<Record<string, readonly (readonly [string, number])[]>> = {
    "s-joannis-a-capistrano-confessoris": [["al_ego_autem_cantabo", 5], ["al_quia_factus_es", 5]],
    "s-joannis-leonardi-confessoris": [["al_sicut_oliva", 6], ["al_in_deo_salutare", 6]],
  };
  for (const [slug, files] of Object.entries(expected)) {
    const found = segments(allPieces().find((p) => p.slug === slug)!).filter((s) => s.target === `part:${slug}/alleluia:paschal`);
    expect(found.map((s) => [s.render?.file, s.end - s.start]), slug).toEqual(files.map(([f, n]) => [`vol-3/${f}.csv.ly`, n]));
  }
});

it("shows the whole Gloria laus in printed order, from the refrain to verse 5", () => {
  const found = segments(allPieces().find((p) => p.slug === "noh1-p302")!).filter((s) => s.target === "part:noh1-p302/other:4");
  expect(found.map((s) => [s.render?.file, s.end - s.start])).toEqual([
    ["vol-1/an_coeperunt_omnes_turbae.csv.ly", 5],
    ["vol-1/hy_gloria_laus.2.csv.ly", 7],
    ["vol-1/hy_gloria_laus.3.csv.ly", 2],
    ["vol-1/hy_gloria_laus.4.csv.ly", 2],
    ["vol-1/hy_gloria_laus.5.csv.ly", 2],
    ["vol-1/hy_gloria_laus.6.csv.ly", 2],
  ]);
  for (const [i, s] of found.entries()) if (i) expect(s.start).toBe(found[i - 1]!.end);
});

it("keeps the scans of printed music that no transcription covers", () => {
  const scans = (slug: string, target: string): readonly number[] =>
    segments(allPieces().find((p) => p.slug === slug)!).filter((s) => s.target === target && !s.render).map((s) => s.end - s.start);
  expect(scans("s-raph-lis-archangeli", "part:s-raph-lis-archangeli/alleluia:paschal"), "Benedic anima mea").toEqual([6]);
  expect(scans("s-bonifatii-episc-et-mart", "part:s-bonifatii-episc-et-mart/alleluia:paschal"), "Videbitis").toEqual([6]);
});

it("does not lend a whole-piece transcription to a movement that starts after other music", () => {
  const absolution = allPieces().find((p) => p.slug === "missa-pro-defunctis-ii")!;
  expect(segments(absolution, (t) => (t.startsWith("piece:") ? [drawn("libera.ly")] : [])).some((s) => s.render)).toBe(false);
});

it("starts the Requiem Mass's Kyrie at its first system, not inside the Introit", () => {
  const found = segments(allPieces().find((p) => p.slug === "missa-pro-defunctis-i")!);
  const kyrie = found.find((s) => s.target === "part:missa-pro-defunctis-i/other:kyrie")!;
  expect(kyrie.end - kyrie.start).toBe(5);
  expect(kyrie.render?.file).toBe("vol-5/pro-defunctis/kyrie_pro_defunctis.ly");
});

describe("several transcriptions in one part", () => {
  const ref = (n: number): string => `noh1/0029/${String(n).padStart(3, "0")}`;
  const piece = proper("dominica-x", 12, [part("introit", 0), part("alleluia", 2), part("communion", 10)]);
  const files = (...list: Render[]) => (t: string) => (t === "part:dominica-x/alleluia" ? list : []);
  const from = (file: string, start?: number, end?: number): Render =>
    ({ ...drawn(file), ...(start === undefined ? {} : { start: ref(start) }), ...(end === undefined ? {} : { end: ref(end) }) });
  const shape = (find: (t: string) => readonly Render[], of = piece) =>
    segments(of, find).map((s) => [s.start, s.end, s.render?.file ?? null, s.place ?? null]);

  it("should show each from its own start, in printed order, whatever order they come in", () => {
    expect(shape(files(from("b.ly", 6), from("a.ly")))).toEqual([
      [0, 2, null, null], [2, 6, "a.ly", "1 of 2"], [6, 10, "b.ly", "2 of 2"], [10, 12, null, null]]);
  });

  it("should keep the scans before, between and after them, and cover every system once", () => {
    const found = segments(piece, files(from("a.ly", 3, 5), from("b.ly", 6, 9)));
    expect(found.map((s) => [s.start, s.end, s.render?.file ?? null])).toEqual([
      [0, 2, null], [2, 3, null], [3, 5, "a.ly"], [5, 6, null], [6, 9, "b.ly"], [9, 10, null], [10, 12, null]]);
    expect(found.flatMap((s) => Array.from({ length: s.end - s.start }, (_, i) => s.start + i))).toEqual([...Array(12).keys()]);
  });

  it("should keep the scans after a file alone in its part that ends early, and give it no number", () => {
    expect(shape(files(from("a.ly", undefined, 7)))).toEqual([
      [0, 2, null, null], [2, 7, "a.ly", null], [7, 10, null, null], [10, 12, null, null]]);
  });

  it("should leave as scans a file that starts or ends outside the systems the page borrows", () => {
    const borrowed = { ...piece, systems: piece.systems.slice(0, 6), systemAspect: piece.systemAspect.slice(0, 6), parts: piece.parts.slice(0, 2) };
    expect(shape(files(from("a.ly"), from("b.ly", 6)), borrowed)).toEqual([[0, 2, null, null], [2, 6, "a.ly", null]]);
    expect(shape(files(from("a.ly", undefined, 8)), borrowed)).toEqual([[0, 2, null, null], [2, 6, null, null]]);
  });

  it("should show a whole-piece file before the first heading only when it says where it ends", () => {
    const mass = proper("missa-x", 8, [part("communion", 5)]);
    const whole = (r: Render) => (t: string) => (t === "piece:missa-x" ? [r] : []);
    expect(shape(whole(from("libera.ly")), mass)).toEqual([[0, 5, null, null], [5, 8, null, null]]);
    expect(shape(whole(from("libera.ly", undefined, 5)), mass)).toEqual([[0, 5, "libera.ly", null], [5, 8, null, null]]);
    expect(shape(whole(from("libera.ly", undefined, 7)), mass)).toEqual([[0, 5, null, null], [5, 8, null, null]]);
  });

  it("should give the export a run for each, and scans for one only partly taken", () => {
    const find = files(from("a.ly"), from("b.ly", 6));
    expect(exportRuns(piece, 2, 10, find)).toMatchObject([
      { count: 4, key: "dominica-x:2", label: "Alleluia", letter: "l/a.ly", place: "1 of 2" },
      { count: 4, key: "dominica-x:6", label: null, letter: "l/b.ly", place: "2 of 2" }]);
    expect(exportRuns(piece, 2, 8, find).map((r) => [r.count, r.letter])).toEqual([[4, "l/a.ly"], [2, null]]);
  });

  it("should read the starts and ends the manifest gives", () => {
    const manifest = { ...MANIFEST, parts: [{ target: "part:x/alleluia", file: "a.ly", hash: "aa", end: ref(5) },
                                            { target: "part:x/alleluia", file: "b.ly", hash: "bb", start: ref(6) }] };
    expect(rendersFor("part:x/alleluia", manifest, {}, []).map((r) => [r.file, r.start, r.end]))
      .toEqual([["a.ly", undefined, ref(5)], ["b.ly", ref(6), undefined]]);
  });
});
