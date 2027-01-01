// Music takes on the page behind it in the dark theme: no black box around a scan, no black patch behind a typeset
// word, and the ink stays pure white. Light and print keep the image exactly as it is.
//   pnpm build && pnpm exec playwright test e2e/dark-music.e2e.ts
import { expect, test, type Locator, type Page } from "@playwright/test";

type Rgb = [number, number, number];
const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];

/** Ink in the left half. The right half is a scan's white paper, or the white patch typesetting puts behind a word. */
const drawing = (paper: boolean) => `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="200" viewBox="0 0 800 200">
  ${paper ? '<rect width="800" height="200" fill="#fff"/>' : ""}
  <rect x="100" y="50" width="200" height="100" fill="#000"/><rect x="500" y="50" width="200" height="100" fill="#fff"/></svg>`;

async function open(page: Page, url: string): Promise<void> {
  const svg = (paper: boolean) => ({ contentType: "image/svg+xml", body: drawing(paper) });
  await page.route("**/systems/**", r => r.fulfill(svg(true)));
  await page.route("**/typeset/**", r => r.fulfill(svg(false)));
  await page.goto(url);
}

/** The colours drawn at the ink, the patch and the image's corner, read from a real screenshot. */
async function drawn(page: Page, image: Locator): Promise<{ ink: Rgb; patch: Rgb; corner: Rgb; page: Rgb }> {
  await image.scrollIntoViewIfNeeded();
  await expect.poll(() => image.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
  await image.evaluate(i => i.scrollIntoView({ block: "center" }));
  const box = await image.boundingBox();
  if (!box) throw new Error("the music is not on the page");
  const shot = (await page.screenshot()).toString("base64");
  const reader = await page.context().newPage();
  try {
    return await reader.evaluate(async ({ shot, box }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${shot}`;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = img.width; canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("no canvas");
      ctx.drawImage(img, 0, 0);
      const at = (x: number, y: number): [number, number, number] => {
        const d = ctx.getImageData(Math.round(x), Math.round(y), 1, 1).data;
        return [d[0] ?? -1, d[1] ?? -1, d[2] ?? -1];
      };
      // A slot may be a different shape from the test drawing (object-fit: contain), so place points by the drawing.
      const scale = Math.min(box.width / 800, box.height / 200);
      const left = box.x + (box.width - 800 * scale) / 2, top = box.y + (box.height - 200 * scale) / 2;
      const y = top + 100 * scale;
      return { ink: at(left + 200 * scale, y), patch: at(left + 600 * scale, y), corner: at(left + 20 * scale, y), page: at(box.x - 4, box.y + box.height / 2) };
    }, { shot, box });
  } finally { await reader.close(); }
}

const music = [
  { name: "a scan on a piece page", url: "/piece/s-matthi-apostoli/", image: "img.system:visible" },
  { name: "typeset music", url: "/piece/dominica-i-adventus/", image: "img.typeset-music:visible" },
  { name: "a scan on a Vespers page", url: "/vespers/2026-11-01/i/", image: ".lineup img.system:visible" },
];
const themes = [
  { name: "dark system theme", colorScheme: "dark", invert: false, dark: true },
  { name: "Invert on a light system", colorScheme: "light", invert: true, dark: true },
  { name: "light system theme", colorScheme: "light", invert: false, dark: false },
  { name: "Invert on a dark system", colorScheme: "dark", invert: true, dark: false },
] as const;

for (const { name, url, image } of music) for (const theme of themes) {
  test(`${name}, ${theme.name}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme.colorScheme });
    await open(page, url);
    if (theme.invert) await page.locator("#polarity").click();
    const seen = await drawn(page, page.locator(image).first());
    expect(seen.ink, "ink").toEqual(theme.dark ? WHITE : BLACK);
    expect(seen.patch, "patch").toEqual(theme.dark ? seen.page : WHITE);
    if (theme.dark) {
      expect(seen.page, "the page is not black").not.toEqual(BLACK);
      expect(seen.corner, "corner").toEqual(seen.page);
    }
  });
}

for (const { name, url, image } of music) {
  test(`${name} prints black on white after Invert`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await open(page, url);
    await page.locator("#polarity").click();
    const target = page.locator(image).first();
    await expect(target).toBeVisible();
    await page.emulateMedia({ colorScheme: "light", media: "print" });
    // Print has no page margin on screen to sample, so compare the image alone.
    const { ink, patch, corner } = await drawn(page, target);
    expect({ ink, patch, corner }).toEqual({ ink: BLACK, patch: WHITE, corner: WHITE });
    expect(await target.evaluate(el => getComputedStyle(el).mixBlendMode)).toBe("normal");
  });
}
