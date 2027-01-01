// Text for the PDF, including the versicle and response signs, which Liberation Serif does not have (it draws
// nothing for them). Each is drawn as the face's own V or R with a hooked stroke, so it follows the regular, italic
// and bold weights and needs no other font. Copying or searching the PDF still gives the real character.
import {
  type Color, type PDFFont, type PDFPage, PDFOperator, PDFOperatorNames, concatTransformationMatrix, popGraphicsState, pushGraphicsState, rgb,
} from 'pdf-lib';

const LETTER: Readonly<Record<string, 'V' | 'R'>> = { '℣': 'V', 'Ꝟ': 'V', '℟': 'R' };
const SIGN = /([℣℟Ꝟ])/u;

/** The stroke's hook, elbow and foot in ems from the letter's origin, y up. */
const STROKE = {
  V: [[0.193, 0.764], [0.437, 0.68], [0.116, -0.131]],
  R: [[0.218, 0.754], [0.455, 0.67], [0.149, -0.138]],
} as const;
const WEIGHT = 0.044;
const BOLD_WEIGHT = 0.08;
/** How far the italic letters lean, and how far left that puts the stroke at the baseline. */
const LEAN = 0.25;
const LEAN_SHIFT = -0.06;

export interface TextAt {
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly font: PDFFont;
  readonly color?: Color;
}

/** Like `font.widthOfTextAtSize`, with each sign as wide as its letter. */
export function widthWithSigns(font: PDFFont, text: string, size: number): number {
  if (!SIGN.test(text)) return font.widthOfTextAtSize(text, size);
  return text.split(SIGN).reduce((w, piece) => (piece === '' ? w : w + font.widthOfTextAtSize(LETTER[piece] ?? piece, size)), 0);
}

function drawSign(page: PDFPage, sign: string, letter: 'V' | 'R', at: TextAt): void {
  const code = (sign.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, '0');
  page.pushOperators(PDFOperator.of(PDFOperatorNames.BeginMarkedContentSequence, ['/Span', `<< /ActualText <FEFF${code}> >>`]));
  page.drawText(letter, at);
  const italic = /italic/i.test(at.font.name);
  const points = STROKE[letter].map(([x, y]) => `${(italic ? x + LEAN * y + LEAN_SHIFT : x).toFixed(4)} ${-y}`);
  // drawSvgPath measures y downwards from the point it is given.
  page.pushOperators(pushGraphicsState(), concatTransformationMatrix(at.size, 0, 0, at.size, at.x, at.y));
  page.drawSvgPath(`M${points.join('L')}`, {
    x: 0, y: 0, borderColor: at.color ?? rgb(0, 0, 0), borderWidth: /bold/i.test(at.font.name) ? BOLD_WEIGHT : WEIGHT,
  });
  page.pushOperators(popGraphicsState(), PDFOperator.of(PDFOperatorNames.EndMarkedContent));
}

/** Like `page.drawText` for one line, drawing the signs the font lacks. */
export function drawTextWithSigns(page: PDFPage, text: string, at: TextAt): void {
  if (!SIGN.test(text)) { page.drawText(text, at); return; }
  let { x } = at;
  for (const piece of text.split(SIGN)) {
    if (piece === '') continue;
    const letter = LETTER[piece];
    if (letter === undefined) page.drawText(piece, { ...at, x });
    else drawSign(page, piece, letter, { ...at, x });
    x += at.font.widthOfTextAtSize(letter ?? piece, at.size);
  }
}
