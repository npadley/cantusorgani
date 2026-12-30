"""Name the part an approved conversion belongs to, when it was approved before its source had one.

A record copies ``target`` and ``render_hash`` from ``data/typeset/manifest.json`` when it is written.
One written while its source had no part keeps nulls, and ``manifest.build_manifest`` then skips it as
``UNMATCHED_TARGET`` even once the part exists. Neither field is part of ``ConversionInputs``, so naming
them leaves the approval, its digests and the music as they were.
"""

from __future__ import annotations

from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass

from pipeline.typeset.lilypond import ROOT
from pipeline.typeset.match import SRC
from pipeline.typeset.mei.model import ConversionInputs, ConversionRecord
from pipeline.typeset.mei.review import approval_is_current


@dataclass(frozen=True)
class TargetFill:
    """What to do with one record: name ``target`` and ``render_hash``, or refuse because of ``problem``."""

    index: int  # position in the records given
    target: str
    render_hash: str
    problem: str | None = None


def _problem(
    record: ConversionRecord,
    part: Mapping[str, str],
    same_source: int,
    current_inputs: Callable[[ConversionRecord], ConversionInputs],
    current_hash: Callable[[str], str],
) -> str | None:
    if same_source > 1:
        return f"{same_source} approved records share this source"
    if record.target not in (None, part["target"]) or record.render_hash not in (None, part["hash"]):
        return f"the record already names {record.target} at {record.render_hash}"
    if not approval_is_current(record, current_inputs(record)):
        return "the approval no longer matches the source or its tools"
    if current_hash(record.source_path) != part["hash"]:
        return "the typeset manifest is behind the source; run `noh typeset-manifest`"
    return None


def target_fills(
    records: Sequence[ConversionRecord],
    matched_parts: Sequence[Mapping[str, str]],
    current_inputs: Callable[[ConversionRecord], ConversionInputs],
    current_hash: Callable[[str], str],
) -> list[TargetFill]:
    """One entry per approved record that has a part in ``matched_parts`` but does not name it so.

    ``matched_parts`` is ``data/typeset/manifest.json``'s ``parts``; ``current_hash`` gives the render hash
    of a source path as the file stands now. Records without a part, or that are not approved, are left out."""
    folder = SRC.relative_to(ROOT).as_posix()
    parts = {f"{folder}/{part['file']}": part for part in matched_parts}
    approved = [r.source_path for r in records if r.state == "approved"]
    fills: list[TargetFill] = []
    for index, record in enumerate(records):
        part = parts.get(record.source_path)
        if record.state != "approved" or part is None:
            continue
        if (record.target, record.render_hash) == (part["target"], part["hash"]):
            continue
        problem = _problem(record, part, approved.count(record.source_path), current_inputs, current_hash)
        fills.append(TargetFill(index, part["target"], part["hash"], problem))
    return fills
