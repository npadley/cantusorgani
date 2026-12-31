import { describe, expect, it } from 'vitest';
import { lyricBoxes, lyricCollisions, slideWordlessLabels } from './__fixtures__/lyricCollisions';

/** One 200 mm system, 10 units to the mm, with text 4 mm high on one row. */
const page = (row: string, staffEnd = 2000): string =>
  '<svg viewBox="0 0 2000 500" xmlns="http://www.w3.org/2000/svg"><svg class="definition-scale" viewBox="0 0 2000 500"><g class="system">' +
  `<g class="staff"><path d="M0 200 L${staffEnd} 200"/></g>${row}</g></svg></svg>`;
const text = (x: number, s: string, end = false): string =>
  `<text x="${x}" y="100"${end ? ' text-anchor="end"' : ''} font-size="0px"><tspan font-size="40px">${s}</tspan></text>`;
const word = (x: number, s: string): string => `<g class="verse"><g class="syl">${text(x, s)}</g></g>`;
const wordless = '<g class="verse"><g class="syl"><text x="0" y="100" font-size="0px"/></g></g>';
const label = (right: number, s: string): string => `<g class="label">${text(right, s, true)}</g>`;
const at = (svg: string, s: string): number => lyricBoxes(svg).find((b) => b.text === s)?.left ?? NaN;
const wordEnd = lyricBoxes(page(word(100, 'ia.')))[0]?.right ?? NaN;

describe('labels in the overlap check', () => {
  it('reports a label printed over the word before it', () => {
    expect(lyricCollisions(page(word(100, 'ia.') + label(130, '*') + wordless))).toMatchObject([{ a: 'ia.', b: '*' }]);
  });
  it('does not report a label standing close to its own word', () => {
    expect(lyricCollisions(page(label(130, 'Ps.') + word(131, 'Be')))).toEqual([]);
  });
});

describe('slideWordlessLabels', () => {
  it('moves the label to 1 mm after the word, and changes nothing else', () => {
    const before = page(word(100, 'ia.') + label(130, '*') + wordless + word(600, 'al'));
    const after = slideWordlessLabels(before);
    expect(at(after, '*') - wordEnd).toBeCloseTo(1, 1);
    expect(after.replace(/x="[\d.]+" y="100" text-anchor/, '')).toBe(before.replace('x="130" y="100" text-anchor', ''));
  });
  it.each([
    ['is already clear', page(word(100, 'ia.') + label(300, '*') + wordless)],
    ['has a word of its own', page(word(100, 'ia.') + label(130, '*') + word(140, 'al'))],
    ['would reach the next word', page(word(100, 'ia.') + label(130, '*') + wordless + word(170, 'al'))],
    ['would reach a mark at a barline', page(word(100, 'ia.') + label(130, '*') + wordless + `<g class="dir">${text(170, '|')}</g>`)],
    ['would pass the end of the staff', page(word(100, 'ia.') + label(130, '*') + wordless, 160)],
  ])('leaves a label alone when it %s', (_why, svg) => {
    expect(slideWordlessLabels(svg)).toBe(svg);
  });
  it('leaves a label with no room for the overlap check to report', () => {
    const svg = slideWordlessLabels(page(word(100, 'ia.') + label(130, '*') + wordless + word(170, 'al')));
    expect(lyricCollisions(svg)).toMatchObject([{ a: 'ia.', b: '*' }]);
  });
});
