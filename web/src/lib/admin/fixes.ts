/**
 * The change that fixed a reader's report outside the admin screen ("Already
 * fixed"). The editor names a commit or a pull request; the server asks GitHub
 * whether `main` contains it, so the public "Published change" link never
 * points at work that was not published.
 */
import { installationToken, githubConfigured } from "./github";
import type { GithubEnv } from "./github";

export type FixRef = { readonly commit: string } | { readonly pr: number };
export type FoundFix =
  | { readonly ok: true; readonly commitSha: string; readonly pr: number | null }
  | { readonly ok: false; readonly status: 422 | 502 | 503; readonly error: string };

export interface FixEnv extends GithubEnv {
  /** Browser tests only: a stand-in for GitHub on this machine (e2e/github-stub.ts). */
  readonly GITHUB_DEV_API?: string;
}

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

const COMMIT = /^[0-9a-f]{7,40}$/;
const FULL_SHA = /^[0-9a-f]{40}$/;
const PR = /^[1-9]\d{0,8}$/;

/** What the editor typed or pasted: a commit (7 to 40 characters), a pull
 * request's number, or the GitHub address of either in this repository. */
export function parseFix(given: string, repo: string): FixRef | null {
  let value = given.trim();
  const base = `https://github.com/${repo}/`;
  if (value.startsWith(base)) {
    const [kind, name = ""] = value.slice(base.length).split(/[/?#]/);
    if (kind === "pull") value = `#${name}`;
    else if (kind === "commit" && COMMIT.test(name.toLowerCase())) value = name;
    else return null;
  }
  if (value.startsWith("#")) return PR.test(value.slice(1)) ? { pr: Number(value.slice(1)) } : null;
  const commit = value.toLowerCase();
  // Seven digits or more can only be a commit: write a pull request that long as #1234567.
  if (COMMIT.test(commit)) return { commit };
  return PR.test(value) ? { pr: Number(value) } : null;
}

const refuse = (error: string): FoundFix => ({ ok: false, status: 422, error });

/** The full id of the commit that fixed it, once GitHub confirms main contains it. */
export async function findFix(env: FixEnv, fix: FixRef, fetcher: Fetch = fetch): Promise<FoundFix> {
  const dev = /^http:\/\/localhost:\d{2,5}$/.test(env.GITHUB_DEV_API ?? "") ? env.GITHUB_DEV_API : undefined;
  if (!env.GITHUB_REPO || (!dev && !githubConfigured(env))) {
    return { ok: false, status: 503, error: "GitHub is not connected to the admin screen yet, so the change cannot be checked." };
  }
  try {
    const auth: Record<string, string> = dev ? {} : { authorization: `Bearer ${await installationToken(env, fetcher)}` };
    /** GitHub's answer, or null when it has no such thing. */
    const ask = async (path: string): Promise<unknown> => {
      const response = await fetcher(`${dev ?? "https://api.github.com"}/repos/${env.GITHUB_REPO}/${path}`, { headers: {
        ...auth, accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28", "user-agent": "cantusorgani-admin",
      } });
      if (response.status === 404 || response.status === 422) return null;
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    };

    let commitSha: string;
    if ("pr" in fix) {
      const pr = await ask(`pulls/${fix.pr}`) as { merged?: boolean; merge_commit_sha?: string | null } | null;
      if (!pr) return refuse(`There is no pull request #${fix.pr}. Check the number.`);
      // An unmerged pull request names a trial merge commit, which is never published.
      if (pr.merged !== true) return refuse(`Pull request #${fix.pr} is not merged, so its fix is not on the site.`);
      commitSha = pr.merge_commit_sha ?? "";
    } else {
      const found = await ask(`commits?sha=${fix.commit}&per_page=1`) as { sha?: string }[] | null;
      commitSha = found?.[0]?.sha ?? "";
      // GitHub reads a branch's name here too: only the commit asked for will do.
      if (!commitSha.startsWith(fix.commit)) return refuse(`There is no commit ${fix.commit}. Check it on GitHub.`);
    }
    if (!FULL_SHA.test(commitSha)) throw new Error("no commit id");

    // The second page leaves out the list of changed files, which can be very long.
    const compared = await ask(`compare/${commitSha}...main?per_page=1&page=2`) as { status?: string } | null;
    if (compared?.status !== "ahead" && compared?.status !== "identical") {
      return refuse(`${"pr" in fix ? `Pull request #${fix.pr}` : `Commit ${fix.commit}`} is not on main, so its fix is not on the site.`);
    }
    return { ok: true, commitSha, pr: "pr" in fix ? fix.pr : null };
  } catch (error) {
    console.error("already fixed:", error instanceof Error ? error.message : String(error));
    return { ok: false, status: 502, error: "GitHub could not be asked about that change. Nothing was changed; try again." };
  }
}
