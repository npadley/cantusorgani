import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { settingsFor } from './__fixtures__/catalogueSweep';
import { WASM_TIMEOUT_MS, ctxOf, errors, partOf, rectsOf, useRealVerovio } from './__fixtures__/layoutHarness';
import { lyricBoxes, lyricCollisions } from './__fixtures__/lyricCollisions';
import { renderMei } from './layout';
import type { LayoutSettings, MeiLayout, SafeBoundary } from './types';

/**
 * The paschal Alleluia "Missus est" as published. Its "*" stands on a note with no word, after "ia.". Verovio keeps no
 * room for a label without a word, so the "*" was printed over "ia.". The printed NOH has it directly after the word.
 */
const DIR = new URL('./__fixtures__/', import.meta.url);
const mei = readFileSync(new URL('al-missus-est.mei', DIR), 'utf8');
const boundaries = JSON.parse(readFileSync(new URL('al-missus-est.boundaries.json', DIR), 'utf8')) as SafeBoundary[];

const LARGE = { staff: 'large', lyrics: 'large' } as const;
/** Settings, then the systems on each page and their starts as they were before the label was moved. */
const CASES: readonly (readonly [string, Partial<LayoutSettings>, string, string])[] = [
  ['default size', {}, '5', 'start b049 b097 b147 b196'],
  ['large', LARGE, '4 2', 'start b035 b068 b101 b136 b171'],
  ['large on an iPad mini', { ...LARGE, page: 'ipad-mini', linePolicy: 'automatic' }, '3 3 3 3', 'start b015 b035 b056 b071 b088 b104 b125 b143 b162 b180 b199'],
];

describe('a "*" with no word after it', { timeout: WASM_TIMEOUT_MS }, () => {
  const { newToolkit } = useRealVerovio();
  const layOut = async (patch: Partial<LayoutSettings>): Promise<MeiLayout> => {
    const s = { ...settingsFor({ page: 'letter', ...patch }), ...patch };
    return renderMei(partOf(mei, boundaries), s, [], ctxOf(newToolkit()), rectsOf(s));
  };

  it.each(CASES)('stands just after the word before it, and moves nothing else: %s', async (_name, patch, pages, starts) => {
    const layout = await layOut(patch);
    expect(errors(layout.diagnostics)).toEqual([]);
    const boxes = lyricBoxes(layout.pages[0]?.svg ?? '');
    const star = boxes.find((b) => b.kind === 'label' && b.text === '*');
    const word = boxes.find((b) => b.kind === 'syllable' && b.text === 'ia.');
    expect((star?.left ?? NaN) - (word?.right ?? NaN)).toBeCloseTo(1, 1);
    expect(layout.pages.flatMap((p) => lyricCollisions(p.svg))).toEqual([]);
    expect(layout.pages.map((p) => p.systems.length).join(' ')).toBe(pages);
    expect(layout.pages.flatMap((p) => p.systems.map((x) => x.firstBoundaryId ?? 'start')).join(' ')).toBe(starts);
  });
});
