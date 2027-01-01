import { beforeAll, describe, expect, it } from "vitest";

import { findFix, parseFix } from "./fixes";
import type { GithubEnv } from "./github";
import { keyPair } from "./testing";

const SHA = "00d2e8e516f357497955c545d1dd5f0f2b2b5146";
let env: GithubEnv;
beforeAll(async () => {
  env = { GITHUB_REPO: "org/repo", GITHUB_APP_ID: "1", GITHUB_INSTALLATION_ID: "2", GITHUB_APP_PRIVATE_KEY: (await keyPair()).pem };
});

/** GitHub, answering each path that starts with a key; anything else is a 404. */
function github(answers: Record<string, unknown>) {
  const calls: { path: string; authorization: string | null }[] = [];
  const fetcher = async (url: string, init?: RequestInit) => {
    if (url.endsWith("/access_tokens")) return Response.json({ token: "private-token" });
    const path = url.replace(/^.*\/repos\/org\/repo\//, "");
    calls.push({ path, authorization: new Headers(init?.headers).get("authorization") });
    const found = Object.entries(answers).find(([start]) => path.startsWith(start))?.[1];
    return found instanceof Response ? found : found === undefined ? new Response("no", { status: 404 }) : Response.json(found);
  };
  return { calls, fetcher };
}

describe("parseFix", () => {
  it.each([
    ["00d2e8e5", { commit: "00d2e8e5" }],
    [` ${SHA.toUpperCase()} `, { commit: SHA }],
    ["1234567", { commit: "1234567" }],
    ["222", { pr: 222 }],
    ["#222", { pr: 222 }],
    ["#1234567", { pr: 1234567 }],
    [`https://github.com/org/repo/commit/${SHA}`, { commit: SHA }],
    ["https://github.com/org/repo/pull/222", { pr: 222 }],
    ["https://github.com/org/repo/pull/222/files#diff-1", { pr: 222 }],
  ])("reads %s", (given, expected) => {
    expect(parseFix(given, "org/repo")).toEqual(expected);
  });

  it.each(["", "main", "00d2e", "#0", "0", "-3", "../pulls/2", "00d2e8e5?x=1", `${SHA}0`,
    `https://github.com/other/repo/commit/${SHA}`, "https://evil.example/org/repo/pull/222",
  ])("refuses %j", (given) => {
    expect(parseFix(given, "org/repo")).toBeNull();
  });
});

describe("findFix", () => {
  it("gives a short commit's full id when main contains it", async () => {
    const g = github({ "commits?sha=00d2e8e5&": [{ sha: SHA }], [`compare/${SHA}...main`]: { status: "ahead" } });
    expect(await findFix(env, { commit: "00d2e8e5" }, g.fetcher)).toEqual({ ok: true, commitSha: SHA, pr: null });
    expect(g.calls.every((c) => c.authorization === "Bearer private-token")).toBe(true);
  });

  it("accepts the newest commit on main", async () => {
    const g = github({ commits: [{ sha: SHA }], compare: { status: "identical" } });
    expect(await findFix(env, { commit: SHA }, g.fetcher)).toMatchObject({ ok: true, commitSha: SHA });
  });

  it.each(["diverged", "behind"])("refuses a commit main does not contain (%s)", async (status) => {
    const g = github({ commits: [{ sha: SHA }], compare: { status } });
    expect(await findFix(env, { commit: "00d2e8e5" }, g.fetcher)).toMatchObject({ ok: false, status: 422, error: expect.stringMatching(/not on main/) });
  });

  it("refuses a commit that does not exist", async () => {
    expect(await findFix(env, { commit: "deadbeef" }, github({}).fetcher))
      .toMatchObject({ ok: false, status: 422, error: expect.stringMatching(/no commit deadbeef/i) });
  });

  it("refuses a branch whose name looks like a commit", async () => {
    const g = github({ commits: [{ sha: SHA }], compare: { status: "ahead" } });
    expect(await findFix(env, { commit: "deadbeef" }, g.fetcher)).toMatchObject({ ok: false, status: 422 });
  });

  it("takes a pull request's merge commit, and checks that it is on main too", async () => {
    const pr = { merged: true, merge_commit_sha: SHA, base: { ref: "main" } };
    expect(await findFix(env, { pr: 222 }, github({ "pulls/222": pr, compare: { status: "ahead" } }).fetcher))
      .toEqual({ ok: true, commitSha: SHA, pr: 222 });
    expect(await findFix(env, { pr: 222 }, github({ "pulls/222": pr, compare: { status: "diverged" } }).fetcher))
      .toMatchObject({ ok: false, status: 422 });
  });

  it("refuses a pull request that is missing, or not merged", async () => {
    expect(await findFix(env, { pr: 9 }, github({}).fetcher)).toMatchObject({ ok: false, status: 422, error: expect.stringMatching(/#9/) });
    // An open pull request has a merge_commit_sha too: a trial merge that never reaches main.
    const open = { merged: false, merge_commit_sha: SHA, base: { ref: "main" } };
    expect(await findFix(env, { pr: 9 }, github({ "pulls/9": open, compare: { status: "ahead" } }).fetcher))
      .toMatchObject({ ok: false, status: 422, error: expect.stringMatching(/not merged/) });
  });

  it("says GitHub could not be asked when it fails, never that the commit is wrong", async () => {
    const down = github({ commits: new Response("secret detail", { status: 500 }) });
    const answer = await findFix(env, { commit: "00d2e8e5" }, down.fetcher);
    expect(answer).toMatchObject({ ok: false, status: 502 });
    expect(JSON.stringify(answer)).not.toContain("secret detail");
    expect(await findFix(env, { commit: "00d2e8e5" }, async () => { throw new Error("offline"); })).toMatchObject({ ok: false, status: 502 });
  });

  it("needs the GitHub App, except with a stand-in on this machine, which never sees a token", async () => {
    const g = github({ commits: [{ sha: SHA }], compare: { status: "ahead" } });
    expect(await findFix({ GITHUB_REPO: "org/repo" }, { commit: SHA }, g.fetcher)).toMatchObject({ ok: false, status: 503 });
    const local = { ...env, GITHUB_DEV_API: "http://localhost:8798" };
    expect(await findFix(local, { commit: SHA }, g.fetcher)).toMatchObject({ ok: true });
    expect(g.calls.every((c) => c.authorization === null)).toBe(true);
    for (const elsewhere of ["https://evil.example", "http://localhost.evil.example", "http://localhost@evil.example"]) {
      expect(await findFix({ GITHUB_REPO: "org/repo", GITHUB_DEV_API: elsewhere }, { commit: SHA }, g.fetcher)).toMatchObject({ status: 503 });
    }
  });
});
