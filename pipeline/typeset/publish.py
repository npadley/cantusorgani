"""Render what is not published yet, upload it, and check it is all there.

CI runs these in three places (.github/workflows/site.yml):

    typeset-render   no secrets, no network for LilyPond (NOH_SANDBOX=1):
                     `noh typeset-render --missing-from $PUBLIC_ASSET_BASE`
                     draws every hash the committed manifest and review files
                     name that is not on R2 yet, into build/typeset/out/.
    typeset-upload   the R2 secrets, never LilyPond: `noh typeset-publish`
                     checks each file (svgcheck) and uploads it, write-if-absent.
    the build        `noh typeset-check --remote $PUBLIC_ASSET_BASE`: every file
                     the manifest names answers at its public address, so the
                     site never deploys a link to music that is not there.

A matched part that fails to render, or whose melody no longer matches its
chant (an edit went wrong), fails the render job. A file that is only on the
review list and fails is reported, and left for the admin screen.
"""

from __future__ import annotations

import hashlib
import json
import time
import urllib.error
import urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from pipeline.typeset.manifest import MANIFEST, PREFIX, REVIEW, hashes
from pipeline.typeset.match import MATCHED, PARTS_FILE, SRC, load, targets
from pipeline.typeset.render import FILES, render
from pipeline.typeset.svgcheck import WIDTHS, check_file, check_pdf
from pipeline.volumes import DATA

OUT = DATA.parent / "build" / "typeset" / "out"


#: A status that means the file is not there; anything else that is not 200 may be passing.
_ABSENT = frozenset({403, 404, 410})


def _answers(url: str, timeout: int, attempts: int, opener: Any, sleep: Any) -> bool:
    """Whether a HEAD request gets 200, retrying timeouts, connection errors and 5xx/429 a few times:
    the whole-catalogue check makes thousands of requests, and one transient failure must not read as
    a missing render. A definite 403/404/410 is not retried."""
    request = urllib.request.Request(url, method="HEAD", headers={"User-Agent": "cantusorgani-pipeline"})
    for attempt in range(attempts):
        try:
            with opener(request, timeout=timeout) as response:
                if response.status == 200:
                    return True
                if response.status in _ABSENT:
                    return False
        except urllib.error.HTTPError as error:
            if error.code in _ABSENT:
                return False
        except OSError:
            pass
        if attempt + 1 < attempts:
            sleep(2 ** attempt)
    return False


def published(base: str, digest: str, timeout: int = 20, attempts: int = 3,
              opener: Any = None, sleep: Any = None) -> bool:
    """Whether every file of a render answers at its public address."""
    opener = opener or urllib.request.urlopen
    sleep = sleep or time.sleep
    return all(_answers(f"{base.rstrip('/')}/{PREFIX}/{digest}/{name}", timeout, attempts, opener, sleep)
               for name in FILES)


def missing(base: str, wanted: dict[str, str], workers: int = 16) -> dict[str, str]:
    with ThreadPoolExecutor(max_workers=workers) as pool:
        there = dict(zip(wanted, pool.map(lambda h: published(base, h), wanted), strict=True))
    return {h: f for h, f in wanted.items() if not there[h]}


@dataclass
class RenderReport:
    rendered: list[str] = field(default_factory=list)
    failed_shown: list[str] = field(default_factory=list)
    failed_review: list[str] = field(default_factory=list)
    #: Each failed file's problems, by file.
    failures: dict[str, str] = field(default_factory=dict)
    #: Shown files whose melody has no chant of its own to be checked against.
    unchecked: list[str] = field(default_factory=list)

    @property
    def ok(self) -> bool:
        return not self.failed_shown


def melody_problem(file: str, target: str, src: Path = SRC, data: Path = DATA,
                   recorded: float | dict[str, Any] | None = None) -> str | None:
    """A matched file whose melody no longer matches its part's chant.
    `recorded`: the score parts.yml has for it, when that is what it was matched at."""
    from pipeline.typeset.events import read
    from pipeline.typeset.melody import agreement

    catalog = json.loads((data / "catalog.json").read_text(encoding="utf-8"))
    chants = json.loads((data / "chants.json").read_text(encoding="utf-8")).get("chants", {})
    found = next((t for t in targets(catalog, lambda ref: None) if t.target == target), None)
    gabc = (chants.get(str(found.chant)) or {}).get("gabc") if found and found.chant is not None else None
    if not gabc:
        return None
    events = read(src / file)
    score = agreement(events.steps, (), gabc, with_words=False).melody if events.ok else 0.0
    if isinstance(recorded, dict):
        value = recorded.get("score")
        current_gabc = hashlib.sha256(gabc.encode("utf-8")).hexdigest()
        recorded = float(value) if (
            recorded.get("gabc_sha256") == current_gabc
            and isinstance(value, int | float) and not isinstance(value, bool) and 0 <= value <= 1
        ) else None
    needs = min(MATCHED, recorded) if recorded is not None else MATCHED
    if score < needs:
        return f"{file}: its melody now matches {target}'s chant only {score:.2f} (it needs {needs}); check the edit"
    return None


def recorded_melodies(path: Path = PARTS_FILE) -> dict[tuple[str, str], float | dict[str, Any]]:
    """Recorded agreement by exact source and target, including measured editor choices.

    A primary match's confidence never applies to another target. Editor baselines
    carry the chant digest, checked by melody_problem before accepting the score.
    """
    scores: dict[tuple[str, str], float | dict[str, Any]] = {}
    for entry in load(path):
        file = str(entry["file"])
        evidence = entry.get("evidence") or {}
        value = evidence.get("melody")
        if isinstance(value, int | float) and not isinstance(value, bool) and entry.get("target"):
            scores[file, str(entry["target"])] = float(value)
        for target, baseline in (evidence.get("melody_by_target") or {}).items():
            if isinstance(baseline, dict):
                scores[file, str(target)] = baseline
    return scores


def unscored_neighbours(parts: list[dict[str, Any]], recorded: dict[tuple[str, str], Any]) -> set[str]:
    """Files that share their slot and were never compared with its chant. The
    slot has one chant, which is another file's music, so their melody cannot be
    checked against it."""
    sharing = Counter(str(p["target"]) for p in parts)
    return {str(p["file"]) for p in parts
            if sharing[str(p["target"])] > 1 and (str(p["file"]), str(p["target"])) not in recorded}


class StaleManifest(RuntimeError):
    """The manifest does not name the renders the sources make now."""


def render_missing(base: str | None, out: Path = OUT, src: Path = SRC, workers: int = 4,
                   manifest_path: Path = MANIFEST, review_path: Path = REVIEW, check_current: bool = True) -> RenderReport:
    if check_current:
        from pipeline.typeset.manifest import stale
        found = stale(manifest_path, review_path)
        if found:
            # Rendering against it would name every render wrongly (and mark
            # them all broken): refuse before drawing anything.
            raise StaleManifest(f"{', '.join(found)} not current with the sources: run `uv run noh typeset-manifest` first")
    shown = {r["hash"]: r for r in json.loads(manifest_path.read_text(encoding="utf-8"))["parts"]}
    wanted = hashes(manifest_path, review_path)
    todo = missing(base, wanted) if base else wanted
    report = RenderReport()
    melodies = recorded_melodies()
    neighbours = unscored_neighbours(list(shown.values()), melodies)
    report.unchecked = sorted(neighbours & set(todo.values()))

    def one(item: tuple[str, str]) -> tuple[str, str, list[str]]:
        digest, file = item
        result = render(src / file, out)
        problems = list(result.problems)
        if result.ok and result.hash != digest:
            problems.append(f"rendered as {result.hash}, but the manifest says {digest}: run `uv run noh typeset-manifest`")
        if result.ok and digest in shown and file not in neighbours:
            problem = melody_problem(file, shown[digest]["target"], src, recorded=melodies.get((file, shown[digest]["target"])))
            if problem:
                problems.append(problem)
        return digest, file, problems

    with ThreadPoolExecutor(max_workers=workers) as pool:
        for digest, file, problems in pool.map(one, sorted(todo.items())):
            if problems:
                report.failures[file] = "; ".join(problems)[:500]
            if not problems:
                report.rendered.append(digest)
            elif digest in shown:
                report.failed_shown.append(f"{file}: {'; '.join(problems)}")
            else:
                report.failed_review.append(f"{file}: {'; '.join(problems)}")
    return report


def publish(out: Path = OUT, creds: Any = None) -> tuple[int, int, list[str]]:
    """Check and upload every render in out/; returns (uploaded, already there, problems).
    Nothing of a render that fails a check is uploaded."""
    from pipeline.upload import UploadPlan, upload_all

    plans: list[UploadPlan] = []
    problems: list[str] = []
    for folder in sorted(p for p in out.iterdir() if p.is_dir()) if out.exists() else []:
        found = [f"{folder.name}/{n}: {p}" for n, w in WIDTHS.items() for p in check_file(folder / n, w)]
        found += [f"{folder.name}/{n}: {p}" for n in FILES if n.endswith(".pdf")
                  for p in check_pdf((folder / n).read_bytes())]
        if found:
            problems += found
            continue
        plans += [UploadPlan(key=f"{PREFIX}/{folder.name}/{n}", path=folder / n) for n in FILES]
    report = upload_all(plans, creds)
    problems += [f"{key}: {why}" for key, why in report.failed]
    return report.uploaded, report.skipped, problems


def remote_problems(base: str, manifest_path: Path = MANIFEST) -> list[str]:
    wanted = {r["hash"]: r["file"] for r in json.loads(manifest_path.read_text(encoding="utf-8"))["parts"]}
    return [f"{file}: typeset/{digest}/ is not at {base} (the typeset-upload job publishes it)"
            for digest, file in sorted(missing(base, wanted).items(), key=lambda x: x[1])]


__all__ = ["OUT", "RenderReport", "StaleManifest", "melody_problem", "missing", "publish", "published",
           "recorded_melodies", "remote_problems",
           "render_missing"]
