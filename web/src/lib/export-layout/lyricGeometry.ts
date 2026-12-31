import { DOMParser } from '@xmldom/xmldom';
import type { Element } from '@xmldom/xmldom';
import type { Font } from '@pdf-lib/fontkit';

/**
 * Adjacent lyric syllables on a laid-out Verovio page, measured with REAL text widths from the
 * lyric font (Verovio gives lyric text no bounding box, so boxes are rebuilt from each <text>).
 * A label is text printed before a syllable but not sung: "*", "Ps.", "℣.".
 */
export interface LyricBox { readonly kind: 'syllable' | 'label'; readonly text: string; readonly system: number; readonly left: number; readonly right: number; readonly top: number; readonly bottom: number }
export interface LyricCollision { readonly system: number; readonly a: string; readonly b: string; readonly gapMm: number }

const classes = (el: Element): string[] => (el.getAttribute('class') ?? '').split(/\s+/);
const kids = (el: Element): Element[] => { const o: Element[] = []; for (let n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 1) o.push(n as Element); return o; };

interface TextBox extends Omit<LyricBox, 'kind'> {
  readonly kind: LyricBox['kind'] | 'other';
  /** Position of the element among the page's <text> elements. */
  readonly index: number;
  /** For a label: the text of the syllable it belongs to; '' when it has none. */
  readonly ownWord: string;
}
interface PageText { readonly boxes: readonly TextBox[]; readonly staffEnds: readonly number[]; readonly mmPerUnit: number }

/** The syllable printed after a label: the verse Verovio draws next to it on the same note. */
function ownWordOf(label: Element): string {
  let n = label.nextSibling;
  while (n && n.nodeType !== 1) n = n.nextSibling;
  return n && classes(n as Element).includes('verse') ? (n.textContent ?? '').trim() : '';
}

/** Every text on the page, and where each system's staves end, in mm. */
function pageText(svg: string, f: Font): PageText {
  const doc = new DOMParser({ onError: () => undefined }).parseFromString(svg, 'text/xml');
  const root = doc.documentElement!;
  const inner = kids(root).find((c) => classes(c).includes('definition-scale'))!;
  const vb = (inner.getAttribute('viewBox') ?? '').split(/\s+/).map(Number);
  const mm = Number(root.getAttribute('viewBox')!.split(/\s+/)[2]) / 10 / vb[2]!;
  const boxes: TextBox[] = [];
  const staffEnds: number[] = [];
  let systems = -1;
  let index = -1;
  const walk = (el: Element, dx: number, dy: number, system: number): void => {
    const name = el.localName ?? el.nodeName;
    const cls = classes(el);
    const parent = el.parentNode as Element | null;
    if (name === 'g') {
      const t = /translate\(\s*(-?[\d.]+)[ ,]+(-?[\d.]+)?/.exec(el.getAttribute('transform') ?? '');
      if (t) { dx += Number(t[1]); dy += Number(t[2] ?? 0); }
      if (cls.includes('system') && !cls.includes('bounding-box')) system = ++systems;
    }
    if (name === 'path' && parent && classes(parent).includes('staff')) {
      const line = /^M\s*-?[\d.]+[ ,]+-?[\d.]+\s*L\s*(-?[\d.]+)/.exec(el.getAttribute('d') ?? '');
      if (line) staffEnds[system] = Math.max(staffEnds[system] ?? 0, (Number(line[1]) + dx) * mm);
    }
    if (name === 'text') {
      index++;
      const sizes = [...Array.from(el.getElementsByTagName('tspan'))].map((t) => /^([\d.]+)px$/.exec(t.getAttribute('font-size') ?? '')).filter((m) => m && Number(m[1]) > 0).map((m) => Number(m![1]));
      const content = (el.textContent ?? '').trim();
      if (content && sizes.length) {
        const size = Math.max(...sizes);
        const width = (f.layout(content).glyphs.reduce((a, g) => a + g.advanceWidth, 0) / f.unitsPerEm) * size;
        const x = Number(el.getAttribute('x')) + dx;
        const y = Number(el.getAttribute('y')) + dy;
        const anchor = el.getAttribute('text-anchor');
        const left = anchor === 'middle' ? x - width / 2 : anchor === 'end' ? x - width : x;
        const parentClasses = parent ? classes(parent) : [];
        const kind = parentClasses.includes('syl') ? 'syllable' : parentClasses.includes('label') ? 'label' : 'other';
        boxes.push({
          kind, index, ownWord: kind === 'label' && parent ? ownWordOf(parent) : '',
          text: content, system, left: left * mm, right: (left + width) * mm, top: (y - 0.8 * size) * mm, bottom: (y + 0.2 * size) * mm,
        });
      }
    }
    for (const c of kids(el)) walk(c, dx, dy, system);
  };
  walk(root, 0, 0, -1);
  return { boxes, staffEnds, mmPerUnit: mm };
}

const isLyric = (b: TextBox): b is TextBox & LyricBox => b.kind !== 'other';
const sameRow = (a: TextBox, b: TextBox): boolean => a.system === b.system && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0;
const gapBetween = (a: { left: number; right: number }, b: { left: number; right: number }): number => Math.max(a.left, b.left) - Math.min(a.right, b.right);

/** Boxes in mm (page-relative), one per syllable and label. */
export function lyricBoxes(svg: string, f: Font): LyricBox[] {
  return pageText(svg, f).boxes.filter(isLyric).map(({ kind, text, system, left, right, top, bottom }) => ({ kind, text, system, left, right, top, bottom }));
}

/**
 * Pairs on one system whose boxes overlap vertically and sit closer than `minGapMm` horizontally.
 * Labels count only when asked for: the layout moves line starts to keep syllables apart, and a label must not
 * change where a line breaks. A label is never paired with its own word, which Verovio always sets close to it.
 */
export function lyricCollisions(svg: string, f: Font, minGapMm = 0.3, labels = false): LyricCollision[] {
  const boxes = pageText(svg, f).boxes.filter((b) => b.kind === 'syllable' || (labels && b.kind === 'label'));
  const found: LyricCollision[] = [];
  boxes.forEach((a, i) => {
    for (const [k, b] of boxes.slice(i + 1).entries()) {
      if (!sameRow(a, b) || (k === 0 && a.kind === 'label' && a.ownWord !== '')) continue;
      const gap = gapBetween(a, b);
      if (gap < minGapMm) found.push({ system: a.system, a: a.text, b: b.text, gapMm: Math.round(gap * 1000) / 1000 });
    }
  });
  return found;
}

/** Room left after the word when a label is moved, like the space between two words. */
const LABEL_SPACE_MM = 1;

/**
 * Verovio spaces out the syllables with text in them. A label on a note without a word gets no room, so "ia. *" before
 * a wordless melody prints the "*" over "ia.". Move such a label to just after the word it covers, where the printed
 * books have it. A label that would then reach other text or pass the end of the staff stays where it is.
 */
export function slideWordlessLabels(svg: string, f: Font, minGapMm = 0.3): string {
  if (!svg.includes('class="label"')) return svg;
  const { boxes, staffEnds, mmPerUnit } = pageText(svg, f);
  const shifts = new Map<number, number>();
  for (const label of boxes) {
    if (label.kind !== 'label' || label.ownWord !== '') continue;
    const row = boxes.filter((b) => b !== label && sameRow(b, label));
    const covered = row.filter((b) => b.kind === 'syllable' && b.left <= label.left && gapBetween(b, label) < minGapMm);
    if (covered.length === 0) continue;
    const left = Math.max(...covered.map((b) => b.right)) + LABEL_SPACE_MM;
    const moved = { left, right: left + label.right - label.left };
    if (moved.right > (staffEnds[label.system] ?? 0) || row.some((b) => gapBetween(b, moved) < minGapMm)) continue;
    shifts.set(label.index, (left - label.left) / mmPerUnit);
  }
  if (shifts.size === 0) return svg;
  let index = -1;
  return svg.replace(/<text\b[^>]*>/g, (tag) => {
    const shift = shifts.get(++index);
    return shift === undefined ? tag : tag.replace(/(\sx=")(-?[\d.]+)"/, (_all, pre: string, x: string) => `${pre}${Math.round(Number(x) + shift)}"`);
  });
}
