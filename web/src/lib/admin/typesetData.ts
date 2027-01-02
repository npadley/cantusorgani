/**
 * The typeset data the admin screen reads, built with the site: the manifest
 * (the parts shown typeset) and the review list (every other transcription),
 * both with the editors' earlier choices applied (pipeline/typeset/manifest.py),
 * and what stands reviewed. Kept apart from the queues so the corrections
 * target index can read it without the queues' pictures.
 */
import manifestJson from "../../../../data/typeset/manifest.json";
import reviewJson from "../../../../data/typeset/review.json";
import reviewedJson from "../../../../data/reviewed.json";
import type { Reviewed } from "./suspects";
import type { TargetTypeset } from "./targets";

export interface ReviewItem {
  readonly file: string;
  readonly status: string;
  readonly target: string | null;
  readonly source?: string;
  readonly hash?: string;
  readonly error?: string;
  readonly melody?: number | null;
  readonly incipit?: string;
  readonly page?: number;
  readonly note?: string;
  readonly candidates?: readonly { readonly target: string; readonly melody: number | null }[];
  /** A broken file's lines around the one LilyPond stopped at. */
  readonly excerpt?: { readonly first: number; readonly line: number; readonly lines: readonly string[] };
}
export interface ManifestPart { readonly target: string; readonly file: string; readonly hash: string }
export interface TypesetData {
  readonly prefix: string;
  readonly parts: readonly ManifestPart[];
  readonly items: readonly ReviewItem[];
}

export const TYPESET: TypesetData = {
  prefix: (manifestJson as { prefix: string }).prefix,
  parts: (manifestJson as { parts: readonly ManifestPart[] }).parts,
  items: (reviewJson as unknown as { items: readonly ReviewItem[] }).items,
};
export const REVIEWED = (reviewedJson as { reviewed: Reviewed }).reviewed;

/** The browser tests' build only: a file LilyPond cannot draw and one still to be matched, since the real data may
 *  have neither. */
const FIXTURE: TypesetData = {
  ...TYPESET,
  items: [...TYPESET.items, {
    file: "vol-5/e2e-broken-fixture.ly", status: "broken", target: null, incipit: "A broken test file",
    error: "line 12:6: error: not a note name: ea",
    excerpt: { first: 10, line: 12, lines: ["tenorMusic = {", "cis2 e2 d2 cis4", "cis2 ea,2 fis2 gis4", "}"] },
  }, {
    file: "vol-5/e2e-match-fixture.ly", status: "proposed", target: "movement:ordinarium-missae-ix/kyrie",
    hash: "e2e0".repeat(8), melody: 0.5, incipit: "An unmatched test file",
    candidates: [{ target: "movement:ordinarium-missae-ix/kyrie", melody: 0.5 }],
  }],
};

/** What this build of the site lists: the committed data, with the two test files in the browser tests' build. */
export function builtTypeset(): TypesetData {
  return process.env["E2E_TEST_PAGES"] === "1" ? FIXTURE : TYPESET;
}

/** Each file's current answer and whether it can be shown, for the admin API's checks. */
export function typesetTargets(data: TypesetData = builtTypeset()): Record<string, TargetTypeset> {
  const out: Record<string, TargetTypeset> = {};
  for (const part of data.parts) out[part.file] = { label: part.target, match: part.target, broken: null, hash: part.hash };
  for (const item of data.items) {
    out[item.file] = {
      label: item.incipit ?? item.file,
      match: item.status === "no-match" ? "none" : item.status === "other-setting" ? "other-setting" : "",
      ...(item.hash ? { hash: item.hash } : {}),
      broken: item.status === "broken" ? `LilyPond cannot draw it (${item.error ?? "an error"}).` : null,
    };
  }
  return out;
}
