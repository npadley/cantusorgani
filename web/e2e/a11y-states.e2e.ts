// Evidence for ui/accessibility.md that needs a state rather than a layout:
//   - focus at 768 px (WCAG 2.4.7, 2.4.11): every Tab stop shows a ring and is not wholly covered;
//   - reduced motion (2.3.3): nothing on the page can animate when the reader asks for less motion;
//   - error messages (1.4.1): each one says "Error:", so it never depends on colour.
//   pnpm build && pnpm exec playwright test e2e/a11y-states.e2e.ts
import { expect, test, type Locator, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

type Route = { id: string; url: string };

const seen = new Set<string>();
const pages = (JSON.parse(readFileSync(resolve("e2e/routes.json"), "utf8")) as Route[])
  .filter(({ url }) => !seen.has(url) && seen.add(url));

const PIECE = "/piece/dominica-i-adventus/";
/** Tab stops checked per page. The long lists repeat one kind of link after this. */
const MAX_STOPS = 80;

async function open(page: Page, url: string): Promise<void> {
  page.on("pageerror", e => { throw new Error(`pageerror: ${e.message}`); });
  // The real Turnstile widget rejects the test host (error 110200); its focus is not ours to test.
  await page.route("**/challenges.cloudflare.com/**", r => r.abort());
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
}

test.describe("Focus at 768 px", () => {
  test.use({ viewport: { width: 768, height: 1024 } });
  for (const { id, url } of pages) {
    test(`${id} shows focus on every Tab stop, clear of fixed bars`, async ({ page }) => {
      test.setTimeout(60_000);
      await open(page, url);
      const problems: string[] = [];
      let stops = 0;
      const visited = await page.evaluateHandle(() => new Set<Element>());
      for (let press = 0; press < MAX_STOPS; press++) {
        await page.keyboard.press("Tab");
        const state = await page.evaluate(async (known) => {
          // Two frames: the browser has scrolled the target into view and painted its ring.
          await new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done())));
          // The skip link slides in; judge where it comes to rest.
          await Promise.all(document.getAnimations().map(a => a.finished));
          const el = document.activeElement;
          if (!el || el === document.body || known.has(el)) return { done: true, problem: null };
          known.add(el);
          if (el.closest(".cf-turnstile")) return { done: false, problem: null };
          const name = `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""} "${(el.textContent ?? "").trim().slice(0, 30)}"`;
          // A visually hidden input shows its focus on the label it draws.
          const hiddenInput = el.getBoundingClientRect().width <= 1;
          const drawn = hiddenInput ? (el.nextElementSibling ?? el.closest("label") ?? el) : el;
          const ring = [el, drawn].some(node => {
            const s = getComputedStyle(node);
            return s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 2;
          });
          if (!ring) return { done: false, problem: `no ring: ${name}` };
          // 2.4.11: some part of the control is painted on top, inside the viewport.
          const uncovered = [...drawn.getClientRects()].some(r => [0.1, 0.5, 0.9].some(fx => [0.2, 0.5, 0.8].some(fy => {
            const hit = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy);
            return !!hit && (drawn.contains(hit) || hit.contains(drawn) && hit.closest("label, a, button, summary") !== null);
          })));
          return { done: false, problem: uncovered ? null : `covered or off screen: ${name}` };
        }, visited);
        if (state.done) break;
        stops++;
        if (state.problem) problems.push(state.problem);
      }
      expect(stops, `${id} (${url}) has Tab stops`).toBeGreaterThan(3);
      expect(problems, `${id} (${url})`).toEqual([]);
    });
  }
});

/** Every element or pseudo-element that would move: a timed transition or animation, or smooth scrolling. */
async function moving(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const timed = (list: string) => list.split(",").some(t => parseFloat(t) > 0);
    const out = new Set<string>();
    for (const el of document.querySelectorAll("*")) for (const pseudo of [null, "::before", "::after"]) {
      const s = getComputedStyle(el, pseudo);
      if (pseudo && s.content === "none") continue;
      const name = `${el.tagName.toLowerCase()}.${el.getAttribute("class") ?? ""}${pseudo ?? ""}`;
      if (timed(s.transitionDuration) || timed(s.transitionDelay)) out.add(`${name} transition ${s.transitionProperty}`);
      if (s.animationName !== "none" && timed(s.animationDuration)) out.add(`${name} animation ${s.animationName}`);
      if (s.scrollBehavior === "smooth") out.add(`${name} smooth scroll`);
    }
    for (const a of document.getAnimations()) if (a.playState === "running") out.add("a running animation");
    return [...out];
  });
}

test.describe("Reduced motion", () => {
  for (const { id, url } of pages) {
    test(`${id} has nothing that moves`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await open(page, url);
      expect(await moving(page), `${id} (${url})`).toEqual([]);
    });
  }
  test("the open Choose parts sheet and Customize export have nothing that moves", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 768, height: 1024 });
    await open(page, PIECE);
    await page.getByRole("button", { name: /^Choose parts/ }).click();
    await expect(page.getByRole("dialog", { name: "Choose parts", exact: true })).toBeVisible();
    expect(await moving(page)).toEqual([]);
    await page.keyboard.press("Escape");
    await page.locator("#export-customize").click();
    await expect(page.getByRole("dialog", { name: "Customize export" })).toBeVisible();
    expect(await moving(page)).toEqual([]);
  });
  test("the check itself sees motion when the reader has not asked for less", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await open(page, PIECE);
    expect(await moving(page)).toContain("a.skip-link ui transition top");
  });
});

/** The prefix is drawn by CSS, so read it from the pseudo-element that carries it. */
async function expectMarked(message: Locator, pseudo: "::before" | "::after" = "::before"): Promise<void> {
  await expect(message).toBeVisible();
  await expect.poll(() => message.evaluate((el, p) => getComputedStyle(el, p).content, pseudo)).toMatch(/^"Error: /);
}

test.describe("Error messages say so", () => {
  test("on the corrections form and its queue, and not once the form is fine", async ({ page }) => {
    await page.route("**/api.cantusorgani.org/**", r => r.fulfill({ status: 503, body: "controlled failure" }));
    await open(page, "/corrections/?target=part:nowhere/introit");
    const status = page.locator("#form-status");
    await expect(status).toHaveText("We couldn't find that item; choose it below.");
    await expectMarked(status);
    await expect(page.locator("#queue-list")).toHaveText("The corrections queue could not be loaded just now.");
    await expectMarked(page.locator("#queue-list"));
    await page.goto("/corrections/?target=piece:dominica-i-adventus");
    await expect(page.locator("#field-now")).not.toHaveText("");
    expect(await status.evaluate(el => getComputedStyle(el, "::before").content)).toBe("none");
  });

  test("on the export bar", async ({ page }) => {
    await page.route("**/systems/**", r => r.request().url().includes("export") ? r.fulfill({ status: 503 }) : r.continue());
    await open(page, "/piece/s-matthi-apostoli/");
    await page.locator("#export-btn").click();
    await expect(page.locator("#export-status")).toHaveAttribute("data-state", "error");
    await expectMarked(page.locator("#export-status"));
    // The next ordinary message drops the mark.
    await page.unroute("**/systems/**");
    await page.locator("#export-btn").click();
    await expect(page.locator("#export-status")).toContainText("PDF ready", { timeout: 25_000 });
    await expect(page.locator("#export-status")).not.toHaveClass(/error-text/);
  });

  test("where a scan does not load", async ({ page }) => {
    await page.route("**/systems/**", r => r.abort());
    await open(page, "/piece/s-matthi-apostoli/");
    const slot = page.locator('.system-slot[data-state="error"]').first();
    await expectMarked(slot, "::after");
    expect(await slot.evaluate(el => getComputedStyle(el, "::after").content)).toContain("could not be loaded");
  });

  test("where typeset music does not load", async ({ page }) => {
    await page.route("**/typeset/**", r => r.abort());
    await open(page, PIECE);
    await expectMarked(page.locator('.typeset-segment[data-state="error"] .typeset-state').first());
  });

  test("where the chant cannot be drawn", async ({ page }) => {
    await page.route("**/vendor/exsurge/**", r => r.abort());
    await open(page, PIECE);
    await page.getByRole("checkbox", { name: "Show the chant with each part" }).check();
    await expectMarked(page.locator(".chant-error").first());
  });

  test("on the Ordinary Form calendar, only while the date is wrong", async ({ page }) => {
    await open(page, "/calendar/ordinary-form/?date=not-a-date");
    const feedback = page.locator("#date-feedback");
    await expect(feedback).not.toHaveText("");
    await expectMarked(feedback);
    await feedback.evaluate(el => { el.textContent = ""; });
    expect(await feedback.evaluate(el => getComputedStyle(el, "::before").content)).toBe("none");
  });

  test("in search", async ({ page }) => {
    await page.route("**/pagefind/fragment/**", r => r.abort());
    await open(page, "/search/");
    await page.getByRole("searchbox").fill("kyrie");
    await expectMarked(page.locator("#results .error-text, .empty.error-text").first());
  });
});
