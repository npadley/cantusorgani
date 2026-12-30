import { afterEach, describe, expect, it, vi } from "vitest";

import { deployState, laterDeploy, when } from "./deploys";
import type { Run } from "./deploys";

const run = (extra: Partial<Run> = {}): Run => ({
  name: "site", event: "push", status: "completed", conclusion: "success",
  html_url: "https://github.com/npadley/cantusorgani/actions/runs/1", created_at: "2026-10-03T14:02:05Z", updated_at: "2026-10-03T14:05:00Z", ...extra,
});
const MERGED = "2026-10-03 14:02:00";

describe("deployState", () => {
  it("should say a batch is live once the site workflow has deployed its merge commit", () => {
    expect(deployState([run({ name: "corrections-batch" }), run()], MERGED))
      .toMatchObject({ live: true, pending: false, words: expect.stringMatching(/^Live on the site since /) });
  });

  it("should say it is building, or not started, and to ask again", () => {
    expect(deployState([run({ status: "in_progress", conclusion: null })], MERGED))
      .toMatchObject({ live: false, pending: true, words: expect.stringContaining("building and deploying") });
    expect(deployState([], MERGED)).toMatchObject({ pending: true, words: expect.stringContaining("has not started") });
  });

  it("should point to the run when the deploy failed, and say what it can when GitHub cannot be asked", () => {
    expect(deployState([run({ conclusion: "failure" })], MERGED))
      .toMatchObject({ live: false, pending: false, href: expect.stringContaining("/runs/1") });
    expect(deployState(null, MERGED)).toMatchObject({ pending: false, href: null,
                                                      words: expect.stringContaining("a few minutes after a merge") });
  });
});

describe("a push replaced in the queue", () => {
  const replaced = run({ conclusion: "cancelled" });
  afterEach(() => vi.unstubAllGlobals());

  it("should wait for the later push that replaced it, not say it failed", () => {
    const state = deployState([replaced], MERGED, null);
    expect(state).toMatchObject({ live: false, pending: true, words: expect.stringContaining("a later change") });
    expect(state.words).not.toContain("failed");
  });

  it("should be live once a later push has deployed", () => {
    const later = run({ html_url: "https://github.com/npadley/cantusorgani/actions/runs/2" });
    expect(deployState([replaced], MERGED, later))
      .toMatchObject({ live: true, pending: false, href: later.html_url, words: expect.stringMatching(/^Live on the site/) });
  });

  it("should ask GitHub for a later deploy only when the run was replaced", async () => {
    const later = run();
    const ask = vi.fn(async (_url: string) => Response.json({ workflow_runs: [later] }));
    vi.stubGlobal("fetch", ask);
    expect(await laterDeploy([run()])).toBeNull();
    expect(await laterDeploy(null)).toBeNull();
    expect(ask).not.toHaveBeenCalled();
    expect(await laterDeploy([replaced])).toEqual(later);
    const url = new URL(ask.mock.calls[0]![0]);
    expect(url.pathname).toMatch(/\/actions\/workflows\/site\.yml\/runs$/);
    expect(Object.fromEntries(url.searchParams)).toEqual({
      branch: "main", event: "push", status: "success", created: ">2026-10-03T14:02:05Z", per_page: "1" });
  });

  it("should keep waiting when GitHub cannot be asked", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    expect(await laterDeploy([replaced])).toBeNull();
  });
});

describe("when", () => {
  it("should read the database's UTC time and GitHub's, and leave anything else as it is", () => {
    expect(when("2026-10-03 14:02:00", "en-GB")).toMatch(/^3 Oct, \d\d:02$/);
    expect(when("2026-10-03T14:05:00Z", "en-GB")).toMatch(/^3 Oct, \d\d:05$/);
    expect(when("soon")).toBe("soon");
  });
});
