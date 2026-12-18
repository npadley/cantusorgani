#!/usr/bin/env bash
# Run the checks a pull request runs on GitHub (.github/workflows/site.yml), here.
#
#   scripts/check.sh            # everything: about 8 minutes
#   scripts/check.sh --quick    # skip the build and the browser tests: about 5 minutes
#
# Stops at the first failure and says which step. See cantusorgani-docs/OPERATIONS.md.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

QUICK=false
if [[ "${1:-}" == "--quick" ]]; then QUICK=true; fi

step() { printf '\n== %s\n' "$*"; }
trap 'printf "\nFAILED at: %s\n" "${CURRENT:-setup}" >&2' ERR

CURRENT="lint";               step "$CURRENT";  uv run ruff check pipeline tools tests
CURRENT="docs references";    step "$CURRENT";  uv run python -m tools.check_docs
CURRENT="pipeline tests";     step "$CURRENT";  uv run pytest -q -m "not slow"
CURRENT="Ordinary Form coverage current"; step "$CURRENT"; uv run noh ordinary-form --check
CURRENT="corrections applied"; step "$CURRENT"; uv run noh apply-corrections --check
CURRENT="identities current"; step "$CURRENT"; uv run noh identities check
CURRENT="identity migration"; step "$CURRENT"; uv run python -m tools.check_identity_migration
# Address verification is cheap when a build already exists; --quick never builds.
if $QUICK && [[ -f web/dist/index.html ]]; then
  CURRENT="legacy addresses (existing dist)"; step "$CURRENT"
  uv run python -m tools.check_legacy_addresses --inventory data/identities/legacy-addresses.json --dist web/dist
fi
CURRENT="typeset sources";    step "$CURRENT";  uv run noh typeset-check
CURRENT="chant notation current"; step "$CURRENT"
uv run noh chants
git diff --exit-code --stat data/chants.json || {
  echo "data/chants.json changed: commit it (it was not current)"; false; }

# A fresh checkout or worktree has no packages installed yet.
for dir in web workers/corrections; do
  [[ -d "$dir/node_modules" ]] || (cd "$dir" && pnpm install --frozen-lockfile)
done

cd web
CURRENT="site type check";    step "$CURRENT";  pnpm exec astro check
CURRENT="site tests";         step "$CURRENT";  pnpm exec vitest run
CURRENT="corrections worker tests"; step "$CURRENT"
(cd ../workers/corrections && pnpm exec tsc --noEmit && pnpm exec vitest run)

if ! $QUICK; then
  # A build needs the site's public settings. The main checkout reads them from
  # web/.env (the 1Password mount). Elsewhere (a worktree), these public
  # defaults stand in; the Turnstile key is Cloudflare's always-pass test key.
  if [[ ! -e .env ]]; then
    export PUBLIC_ASSET_BASE="${PUBLIC_ASSET_BASE:-https://images.cantusorgani.org}"
    export PUBLIC_CORRECTIONS_ENDPOINT="${PUBLIC_CORRECTIONS_ENDPOINT:-https://api.cantusorgani.org}"
    export PUBLIC_TURNSTILE_SITE_KEY="${PUBLIC_TURNSTILE_SITE_KEY:-1x00000000000000000000AA}"
  fi
  CURRENT="build and link check"; step "$CURRENT"; pnpm build
  CURRENT="legacy addresses"; step "$CURRENT"
  uv run python -m tools.check_legacy_addresses --inventory ../data/identities/legacy-addresses.json --dist dist
  CURRENT="deploy size";        step "$CURRENT";  pnpm check:deploy-size
  CURRENT="export assets";      step "$CURRENT";  pnpm check:export-assets
  CURRENT="browser tests";      step "$CURRENT";  CI=true pnpm exec playwright test < /dev/null
  CURRENT="review browser fixtures"; step "$CURRENT"
  pnpm build:e2e
  CI=true E2E_DIST=dist-e2e pnpm exec playwright test e2e/admin.e2e.ts --grep 'Review, by kind|Reviewing' < /dev/null
  CURRENT="export lazy-loading fixtures"; step "$CURRENT"
  CI=true E2E_DIST=dist-e2e pnpm exec playwright test e2e/export-customize-lazy.e2e.ts < /dev/null
fi

trap - ERR
printf '\nAll checks passed.\n'
