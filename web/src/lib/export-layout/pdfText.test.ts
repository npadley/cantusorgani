// The PDF fonts have no versicle or response sign. pdf-lib prints nothing for a character it lacks, so ℣. came out
// as a lone full stop while the preview, which borrows the sign from another font, looked right.
import { readFileSync, readdirSync } from 'node:fs';
import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, PDFRawStream, decodePDFRawStream } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { beforeAll, describe, expect, it } from 'vitest';
import { FONT_FILES, loadFontProfile } from './fonts';
import { drawTextWithSigns, widthWithSigns } from './pdfText';
import type { FontProfile } from './types';
import { createEmbeddedFonts, drawSvgOnPage } from './vectorPdf';

const FONT_DIR = new URL('../../../public/fonts/export/', import.meta.url);
const DATA = new URL('../../../../data/', import.meta.url);
const SIGNS = ['℣', '℟', 'Ꝟ'];

let fonts: FontProfile;
beforeAll(async () => {
  fonts = await loadFontProfile(async (u) => new Uint8Array(readFileSync(new URL(u.slice(u.lastIndexOf('/') + 1), FONT_DIR))));
});

/** The words pdf.js reads on page 1 with their right edges, and how many paths it draws. */
async function read(bytes: Uint8Array): Promise<{ items: { text: string; end: number }[]; paths: number }> {
  const page = await (await pdfjs.getDocument({ data: bytes.slice(), useSystemFonts: false, disableFontFace: true }).promise).getPage(1);
  const content = await page.getTextContent();
  const ops = await page.getOperatorList();
  return {
    items: content.items.flatMap((i) => ('str' in i && i.str.trim() !== '' ? [{ text: i.str, end: ((i.transform as number[])[4] ?? NaN) + i.width }] : [])),
    paths: ops.fnArray.filter((fn) => fn === pdfjs.OPS.constructPath).length,
  };
}

/** The drawing commands of every page, decompressed. */
async function drawingCommands(bytes: Uint8Array): Promise<string> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  return doc.context.enumerateIndirectObjects().map(([, o]) => (o instanceof PDFRawStream ? Buffer.from(decodePDFRawStream(o).decode()).toString('latin1') : '')).join('');
}

const svg = (text: string): string =>
  `<svg viewBox="0 0 400 100" xmlns="http://www.w3.org/2000/svg"><text x="200" y="50" text-anchor="end" font-size="0px"><tspan font-size="20px">${text}</tspan></text></svg>`;
const draw = async (text: string): Promise<Uint8Array> => {
  const doc = await PDFDocument.create({ updateMetadata: false });
  await drawSvgOnPage(doc.addPage([400, 100]), svg(text), fonts, createEmbeddedFonts(doc, fonts));
  return doc.save({ useObjectStreams: false });
};

describe('signs the PDF fonts lack', () => {
  it.each([['℣', 'V', '2123'], ['℟', 'R', '211F'], ['Ꝟ', 'V', 'A75E']])('draws %s as its letter with a stroke, before the full stop', async (sign, letter, code) => {
    const bytes = await draw(`${sign}.`);
    const { items, paths } = await read(bytes);
    expect(items.map((i) => i.text).join('')).toBe(`${letter}.`);
    expect(paths).toBe(1);
    // Copying and searching give the real sign.
    expect(await drawingCommands(bytes)).toContain(`/ActualText <FEFF${code}>`);
  });

  it('still ends a right-aligned label where Verovio put it', async () => {
    for (const label of ['.', '℣.']) expect((await read(await draw(label))).items.at(-1)?.end, label).toBeCloseTo(200, 1);
  });

  it('draws text without a sign exactly as pdf-lib does', async () => {
    const make = async (own: boolean): Promise<string> => {
      const doc = await PDFDocument.create({ updateMetadata: false });
      const font = await createEmbeddedFonts(doc, fonts).get('italic');
      const page = doc.addPage([300, 100]);
      const at = { x: 10, y: 20, size: 12, font };
      if (own) { drawTextWithSigns(page, 'Tempore Paschali', at); expect(widthWithSigns(font, 'Tempore', 12)).toBe(font.widthOfTextAtSize('Tempore', 12)); }
      else page.drawText('Tempore Paschali', at);
      return Buffer.from(await doc.save({ useObjectStreams: false })).toString('latin1');
    };
    expect(await make(true)).toBe(await make(false));
  });
});

describe('every character that can reach the PDF', () => {
  /** Characters none of the three faces has, apart from the signs drawn above. */
  const missing = (text: string): string[] => {
    const faces = Object.values(FONT_FILES).map((f) => fontkit.create(readFileSync(new URL(f, FONT_DIR))));
    return [...new Set(text)].filter((c) => c > '\u007e' && !SIGNS.includes(c) && !faces.every((f) => f.hasGlyphForCodePoint(c.codePointAt(0) ?? 0)));
  };

  it('is in the fonts or drawn as a sign: the typeset sources', () => {
    const files = readdirSync(new URL('typeset/src/', DATA), { recursive: true, encoding: 'utf8' }).filter((f) => /\.i?ly$/.test(f));
    expect(files.length).toBeGreaterThan(800);
    const text = files.map((f) => readFileSync(new URL(`typeset/src/${f}`, DATA), 'utf8').replace(/%.*$/gm, '')).join('');
    expect(text).toContain('℣');
    expect(missing(text)).toEqual([]);
  });

  it('is in the fonts or drawn as a sign: titles, rubrics and chant words', () => {
    const text = ['catalog.json', 'chants.json', 'ordinary-form-propers.json', 'good-friday.json', 'vespers/vespers-lineup.json']
      .map((f) => JSON.stringify(JSON.parse(readFileSync(new URL(f, DATA), 'utf8')))).join('');
    expect(text).toContain('℣');
    expect(missing(text)).toEqual([]);
  });

  it('finds one that is not', () => {
    expect(missing('Kýrie ✠ ℣')).toEqual(['✠']);
  });
});
