/**
 * Typeset music: where a volunteer transcription has been matched to a part of
 * a piece, the page shows it drawn by LilyPond instead of the scan (with a
 * switch back to the scans). data/typeset/manifest.json names each matched
 * part's render; cantusorgani-docs/TYPESETTING.md says how it gets there.
 *
 * A piece's systems are split into segments at its headings (movements, Proper
 * parts, a single-chant piece's one chant). Each segment is either typeset or
 * scans. A part whose start is still on "Parts to check" shows its scans until
 * it is checked: the typeset music would follow the same wrong boundary.
 *
 * Several transcriptions can share a part, each from the system it starts on.
 * The part is then cut at those systems, and what no file covers stays as scans.
 */
import manifestJson from "../../../data/typeset/manifest.json";
import reviewedJson from "../../../data/reviewed.json";
import { allPieces, assetBase, jumpTargets, movementStarts } from "./catalog";
import type { Piece } from "./catalog";
import { suspectParts } from "./admin/suspects";
import type { Reviewed } from "./admin/suspects";

interface ManifestPart {
  readonly target: string;
  readonly file: string;
  readonly hash: string;
  /** The system the file starts on, when that is not where the part starts. */
  readonly start?: string;
  /** The first system that is not in the file, when untranscribed music follows it. */
  readonly end?: string;
}
interface Manifest {
  readonly prefix: string;
  readonly credit: string;
  readonly source: string;
  readonly parts: readonly ManifestPart[];
}

export const MANIFEST = manifestJson as Manifest;
const REVIEWED = (reviewedJson as { reviewed: Reviewed }).reviewed;

export interface Render {
  /** Phone width, lines broken to fit. */
  readonly narrow: string;
  /** Tablet and desktop: the book's own line breaks. */
  readonly wide: string;
  /** The export's pages, at each paper size. */
  readonly letter: string;
  readonly a4: string;
  /** An editor has proofread it against the scan (a `reviewed` correction on typeset:<file>). */
  readonly proofread: boolean;
  readonly file: string;
  readonly hash: string;
  /** The systems it starts on and stops before, when it is only some of its part. */
  readonly start?: string;
  readonly end?: string;
}

export interface Segment {
  /** Systems start (inclusive) and end (exclusive), in piece.systems. */
  readonly start: number;
  readonly end: number;
  readonly target: string | null;
  readonly render: Render | null;
  /** "2 of 3": which of the part's transcriptions this is, when several share it. */
  readonly place?: string;
}

/** The transcriptions matched to a target, in printed order. */
export type FindRenders = (target: string) => readonly Render[];

let byTarget: ReadonlyMap<string, readonly ManifestPart[]> | null = null;
let unchecked: Set<string> | null = null;

function render(part: ManifestPart, prefix: string, reviewed: Reviewed, base: string = assetBase()): Render {
  const at = `${base}/${prefix}/${part.hash}`;
  const review = reviewed[`typeset:${part.file}`];
  return { narrow: `${at}/narrow.svg`, wide: `${at}/wide.svg`, letter: `${at}/letter.pdf`, a4: `${at}/a4.pdf`,
           proofread: review?.was === part.hash, file: part.file, hash: part.hash,
           ...(part.start ? { start: part.start } : {}), ...(part.end ? { end: part.end } : {}) };
}

function grouped(parts: readonly ManifestPart[]): ReadonlyMap<string, readonly ManifestPart[]> {
  const out = new Map<string, ManifestPart[]>();
  for (const p of parts) out.set(p.target, [...(out.get(p.target) ?? []), p]);
  return out;
}

/** The renders for a target: none when nothing is matched, or its start is still to be checked. */
export function rendersFor(target: string, manifest: Manifest = MANIFEST, reviewed: Reviewed = REVIEWED,
                          pieces: readonly Piece[] = allPieces()): readonly Render[] {
  if (manifest === MANIFEST && reviewed === REVIEWED) {
    byTarget ??= grouped(manifest.parts);
    unchecked ??= new Set(suspectParts(pieces, reviewed).flatMap((s) => s.parts.map((p) => p.target)));
  }
  const map = manifest === MANIFEST && reviewed === REVIEWED && byTarget ? byTarget
    : grouped(manifest.parts);
  const toCheck = manifest === MANIFEST && reviewed === REVIEWED && unchecked ? unchecked
    : new Set(suspectParts(pieces, reviewed).flatMap((s) => s.parts.map((p) => p.target)));
  if (toCheck.has(target)) return [];
  return (map.get(target) ?? []).map((part) => render(part, manifest.prefix, reviewed));
}

/** Pieces that print several settings under one heading. A transcription of the
 * first alone would hide the scans of the settings after it. */
const SEVERAL_SETTINGS: ReadonlySet<string> = new Set([
  "cantus-ad-libitum-gloria-i-iii", "cantus-ad-libitum-sanctus-i-iii", "cantus-ad-libitum-agnus-dei-i-ii",
]);

/** The whole-piece target of a piece that is one movement and nothing else (an
 * ad libitum Kyrie): its page heads the movement, its transcription names the piece. */
function wholePiece(piece: Piece): string | null {
  const heads = jumpTargets(piece);
  return heads.length === 1 && heads[0]!.kind === "movement" && heads[0]!.index === 0
    && !SEVERAL_SETTINGS.has(piece.slug) ? `piece:${piece.slug}` : null;
}

/** Where each heading's music begins, with what a transcription would be matched to. */
function starts(piece: Piece): { index: number; target: string | null }[] {
  const movements = new Map(movementStarts(piece).map((m) => [m.index, m.movement]));
  return jumpTargets(piece).map((t) => ({
    index: t.index,
    target: t.kind === "part" ? t.target ?? null
      : t.kind === "movement" ? (piece.genre === "credo" ? `piece:${piece.slug}`
        : `movement:${piece.slug}/${movements.get(t.index) ?? ""}`)
      : t.kind === "chant" ? `piece:${piece.slug}` : null,
  }));
}

/** One part's systems [start, end), cut at the transcriptions that share it. A
 * file whose own start or end is not among them (a page that borrows only some
 * of the part) is left out, so its music stays as scans. */
function cut(piece: Piece, start: number, end: number, target: string, files: readonly Render[]): Segment[] {
  const at = (ref: string): number => {
    const i = piece.systems.indexOf(ref);
    return i >= start && i <= end ? i : -1;
  };
  const placed = files
    .map((file) => ({ file, from: file.start ? at(file.start) : start, stop: file.end ? at(file.end) : end }))
    .filter((p) => p.from >= 0 && p.from < end && p.stop > p.from)
    .sort((a, b) => a.from - b.from);
  const out: Segment[] = [];
  let next = start;
  const scansTo = (until: number): void => {
    if (until > next) out.push({ start: next, end: until, target, render: null });
  };
  placed.forEach((p, i) => {
    const stop = Math.min(p.stop, placed[i + 1]?.from ?? end);
    if (stop <= p.from) return;
    scansTo(p.from);
    out.push({ start: p.from, end: stop, target, render: p.file,
               ...(placed.length > 1 ? { place: `${i + 1} of ${placed.length}` } : {}) });
    next = stop;
  });
  scansTo(end);
  return out;
}

/** The music before a piece's first heading: scans, unless a whole-piece
 * transcription says it ends there or earlier (Libera me, before the Kyrie). */
function lead(piece: Piece, end: number, find: FindRenders): Segment[] {
  const files = find(`piece:${piece.slug}`).filter((f) => f.end);
  return cut(piece, 0, end, `piece:${piece.slug}`, files)
    .map((s) => (s.render ? s : { ...s, target: null }));
}

/** The piece's systems as segments, each typeset or scans, in order. */
export function segments(piece: Piece, find: FindRenders = rendersFor): readonly Segment[] {
  const n = piece.systems.length;
  if (n === 0) return [];
  const heads = starts(piece).filter((s) => s.index >= 0 && s.index < n).sort((a, b) => a.index - b.index);
  // A single-chant piece with no heading at all is one segment: the piece.
  if (heads.length === 0) {
    const whole = find(`piece:${piece.slug}`);
    return whole.length > 0 ? cut(piece, 0, n, `piece:${piece.slug}`, whole) : [{ start: 0, end: n, target: null, render: null }];
  }
  const whole = wholePiece(piece);
  const out: Segment[] = [];
  if (heads[0]!.index > 0) out.push(...lead(piece, heads[0]!.index, find));
  heads.forEach((h, i) => {
    const end = heads[i + 1]?.index ?? n;
    if (end <= h.index) return;                  // two headings on one system: the later one speaks
    const found = h.target ? find(h.target) : [];
    const instead = found.length === 0 && whole ? find(whole) : [];
    const target = instead.length > 0 ? whole : h.target;
    if (target === null) out.push({ start: h.index, end, target, render: null });
    else out.push(...cut(piece, h.index, end, target, instead.length > 0 ? instead : found));
  });
  return out;
}

/** Whether the piece shows any typeset music (for the page-wide switch). */
export function hasTypeset(piece: Piece): boolean {
  return segments(piece).some((s) => s.render);
}

export const CREDIT = MANIFEST.credit;
export const SOURCE = MANIFEST.source;

/** A run of an export's systems: typeset (when the whole of a typeset segment
 * lies inside the export) or scans. `key` names the segment on the page, whose
 * switches decide which the reader is looking at. */
export interface ExportRun {
  readonly count: number;
  readonly key: string | null;
  readonly label: string | null;
  readonly letter: string | null;
  readonly a4: string | null;
  /** The typeset segment's catalogue target and render hash, which the custom
   * export uses to find an approved conversion; null for scans. */
  readonly target: string | null;
  readonly hash: string | null;
  /** "2 of 3", when several transcriptions share the part. */
  readonly place?: string;
}

/** The runs of systems start..end (exclusive) of a piece, in order. */
export function exportRuns(piece: Piece, start: number, end: number,
                           find: FindRenders = rendersFor): readonly ExportRun[] {
  const labels = new Map(jumpTargets(piece).map((t) => [t.index, t.label]));
  const out: ExportRun[] = [];
  let scans = 0;
  const flush = (): void => {
    if (scans > 0) out.push({ count: scans, key: null, label: null, letter: null, a4: null, target: null, hash: null });
    scans = 0;
  };
  const typeset = new Map(segments(piece, find).filter((s) => s.render).map((s) => [s.start, s]));
  for (let i = start; i < end;) {
    const seg = typeset.get(i);
    if (seg?.render && seg.end <= end) {
      flush();
      out.push({ count: seg.end - seg.start, key: segmentKey(piece, seg.start), label: labels.get(seg.start) ?? null,
                 letter: seg.render.letter, a4: seg.render.a4, target: seg.target, hash: seg.render.hash,
                 ...(seg.place ? { place: seg.place } : {}) });
      i = seg.end;
      continue;
    }
    scans += 1;
    i += 1;
  }
  flush();
  return out;
}

/** How the page and the export name one segment of one piece. */
export function segmentKey(piece: Piece, start: number): string {
  const source = piece.systemSources?.[start];
  if (source) return `${source.slug}:${source.index}`;
  return `${piece.slug}:${start}`;
}
