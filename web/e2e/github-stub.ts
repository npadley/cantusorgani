/**
 * GitHub, for the browser tests: just enough for the admin server to check a
 * fix (src/lib/admin/fixes.ts). aaaaaaaa… is on main, and so is pull request
 * 222; bbbbbbbb… is on a branch that was never merged.
 */
import { createServer } from "node:http";

const MERGED = "a".repeat(40);
const UNMERGED = "b".repeat(40);

function answer(path: string): unknown {
  const commit = /\/commits\?sha=([0-9a-f]+)&/.exec(path)?.[1];
  if (commit) {
    const sha = [MERGED, UNMERGED].find((s) => s.startsWith(commit));
    return sha && [{ sha }];
  }
  if (path.endsWith("/pulls/222")) return { merged: true, merge_commit_sha: MERGED };
  if (path.includes(`/compare/${MERGED}...main`)) return { status: "ahead" };
  if (path.includes(`/compare/${UNMERGED}...main`)) return { status: "diverged" };
  return undefined;
}

createServer((request, response) => {
  const body = request.url === "/" ? {} : answer(request.url ?? "");
  response.writeHead(body ? 200 : 404, { "content-type": "application/json" });
  response.end(JSON.stringify(body ?? { message: "Not Found" }));
}).listen(Number(process.argv[2]), "localhost");
