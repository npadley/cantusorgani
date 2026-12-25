import { expect, test, type Page } from "@playwright/test";

test("finds chant lyrics beyond the incipit and shows their highlighted excerpt", async ({ page }) => {
  await page.goto("/search/");
  await page.getByRole("searchbox").fill("irri");
  const result = page.locator('#results a[href="/piece/dominica-i-adventus/"]');
  await expect(result).toBeVisible();
  await expect(result.locator(".excerpt")).toContainText(/irr[íi]deant/i);
  await expect(result.locator("mark")).toContainText(/irr[íi]deant/i);
});

test("finds a Credo's inner verse from its typeset source and still searches titles", async ({ page }) => {
  await page.goto("/search/");
  await page.getByRole("searchbox").fill("baptisma");
  const result = page.locator('#results a[href="/piece/alii-cantus-ad-libitum-credo-v/"]');
  await expect(result).toBeVisible();
  await expect(result.locator(".excerpt")).toContainText(/bapt[íi]sma/i);
  await expect(result.locator("mark")).toContainText(/bapt[íi]sma/i);
  await page.getByRole("searchbox").fill("Credo VI");
  await expect(page.locator('#results a[href="/piece/alii-cantus-ad-libitum-credo-vi/"]')).toBeVisible();
  await page.getByRole("searchbox").fill("");
  await expect(page.locator("#results li")).toHaveCount(0);
  await expect(page.locator("#fallback")).toBeVisible();
});

test("counts results, loads another slice and focuses its first link", async ({ page }) => {
  await page.goto("/search/");
  const input = page.getByRole("searchbox");
  await input.fill("Alleluia");
  await expect(page.locator("#results > p")).toContainText("Showing 25 of");
  await expect(page.locator("#results li")).toHaveCount(25);
  await expect(input).toBeFocused();
  await expect(page.locator("#search-status")).toHaveText(/\d+ results for “Alleluia”\./);
  await page.getByRole("button", { name: "Show 25 more", exact: true }).click();
  const next = page.locator("#results li").nth(25);
  await expect(next).toBeVisible();
  await expect(next.locator("a")).toBeFocused();
  await expect(page.locator("#results > p")).not.toContainText("Showing 25 of");
});

/** Types a query and waits for its results; returns the links in order. */
async function search(page: Page, query: string): Promise<string[]> {
  await page.getByRole("searchbox").fill(query);
  await expect(page.locator("#search-status")).toContainText(`for “${query}”.`);
  return page.locator("#results li a").evaluateAll((links) => links.map((a) => a.getAttribute("href") ?? ""));
}

const PENTECOST_21 = "/piece/dominica-xxi-post-pentecosten/";

for (const query of ["in voluntate", "voluntate", "in voluntate tua", "In voluntáte", "IN VOLUNTATE"]) {
  test(`ranks the introit In voluntate first for “${query}”`, async ({ page }) => {
    await page.goto("/search/");
    const links = await search(page, query);
    expect(links.slice(0, 3)).toContain(PENTECOST_21);
    // The three pages that print the introit come before pages that only share a word with it.
    expect(links.slice(0, 3).sort()).toEqual(["/day/tempora/Pent21-0/", "/ordinary-form/ot-27/", PENTECOST_21]);
    await expect(page.locator("#results li").first().locator("mark").filter({ hasText: /volunt[aá]te/i }).first()).toBeVisible();
  });
}

test("shows only the exact matches of a phrase first, and the rest on request", async ({ page }) => {
  await page.goto("/search/");
  const links = await search(page, "in voluntate");
  expect(links.length).toBeLessThan(25);
  await expect(page.locator("#results > p")).toContainText(`Showing ${links.length} exact matches of`);
  await page.getByRole("button", { name: /^Show \d+ more$/ }).click();
  await expect.poll(() => page.locator("#results li").count()).toBeGreaterThan(links.length);
});

test("does not match the site's own buttons and notices", async ({ page }) => {
  await page.goto("/search/");
  for (const query of ["volunteers", "proofread"]) {
    const links = await search(page, query);
    expect(links.filter((href) => /^\/(piece|day|vespers|ordinary-form)\//.test(href)), query).toEqual([]);
  }
});

test("finds a Mass by its number and a chant by its mode", async ({ page }) => {
  await page.goto("/search/");
  expect((await search(page, "missa ix"))[0]).toBe("/kyriale/ix/");
  for (const query of ["mode ii", "mode II", "mode 2"]) {
    await search(page, query);
    const marks = page.locator("#results li").first().locator("mark");
    await expect(marks.filter({ hasText: /^mode$/i }).first(), query).toBeVisible();
    await expect(marks.filter({ hasText: /^II\b/ }).first(), query).toBeVisible();
  }
});

test("accents and ligatures do not change the results", async ({ page }) => {
  await page.goto("/search/");
  for (const [plain, marked] of [["viderunt omnes", "Vidérunt omnes"], ["quadragesimae", "Quadragesimæ"]] as const) {
    expect(await search(page, marked)).toEqual(await search(page, plain));
  }
});

test("a page headed by the words comes before one that sings them under another title", async ({ page }) => {
  await page.goto("/search/");
  const links = await search(page, "exaudi domine");
  const sungOnly = links.indexOf("/piece/feria-iv-hebdomad-sanct/");
  expect(links.indexOf("/piece/dominica-v-post-pentecosten/")).toBeGreaterThanOrEqual(0);
  if (sungOnly >= 0) expect(links.indexOf("/piece/dominica-v-post-pentecosten/")).toBeLessThan(sungOnly);
});
