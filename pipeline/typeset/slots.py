"""Which systems of its slot each transcription is.

A slot is a target's run of systems. Several transcriptions can share one, each
from the system it starts on (`start` on typeset:<file>, data/corrections.yml).
A file without a start begins where the slot does. It runs to the next file's
start or the end of the slot, or stops before its `end`: the first system that
is not in it, given when music nobody has transcribed follows. Systems no file
covers stay as scans.
"""

from __future__ import annotations

import itertools
from collections import defaultdict
from collections.abc import Iterable, Mapping, Sequence
from typing import Any

from pipeline import sections


def scan_span(piece: Mapping[str, Any], target: str) -> list[str]:
    """Whole matched span, including every system up to the next boundary."""
    systems = list(piece.get("systems") or [])
    if target == f"piece:{piece['slug']}":
        return systems
    boundaries = {int(s["system"]) for s in sections.printed(piece)}
    boundaries.update(systems.index(m["ref"]) for m in piece.get("movements", []) if m["ref"] in systems)
    start = next((int(s["system"]) for s in sections.printed(piece)
                  if sections.target(piece["slug"], s) == target), None)
    if start is None:
        start = next((systems.index(m["ref"]) for m in piece.get("movements", [])
                      if target == f"movement:{piece['slug']}/{m['movement']}" and m["ref"] in systems), None)
    if start is None or not 0 <= start < len(systems):
        return []
    end = min((b for b in boundaries if b > start), default=len(systems))
    return systems[start:end]


def slug_of(target: str) -> str:
    return target.split(":", 1)[1].split("/")[0]


def own_systems(piece: Mapping[str, Any], target: str, file: str, rows: Iterable[Mapping[str, Any]]) -> list[str]:
    """The systems `file` is, of the slot it shares with the other `rows` of that target."""
    slot = scan_span(piece, target)
    mine = [r for r in rows if r.get("target") == target]
    at = {str(r["file"]): slot.index(r["start"]) if r.get("start") in slot else 0 for r in mine}
    if file not in at:
        return slot
    end = next((r.get("end") for r in mine if r["file"] == file), None)
    stops = [n for n in at.values() if n > at[file]] + ([slot.index(end)] if end in slot else [])
    return slot[at[file]:min(stops, default=len(slot))]


def _slot_problems(target: str, rows: Sequence[Mapping[str, Any]], slot: list[str]) -> list[str]:
    outside = [f"{r['file']}: {name} {r[name]} is not a system of {target}"
               for r in rows for name in ("start", "end") if r.get(name) and r[name] not in slot]
    if outside:
        return outside
    unplaced = [str(r["file"]) for r in rows if not r.get("start")]
    if len(unplaced) > 1:
        return [f"{' and '.join(unplaced)} are matched to {target}; only one of them may leave out its start"]
    placed = sorted(((slot.index(r["start"]) if r.get("start") else 0,
                      slot.index(r["end"]) if r.get("end") else None, str(r["file"])) for r in rows),
                    key=lambda p: (p[0], p[2]))
    out = [f"{file}: its end must come after its start, in {target}"
           for start, end, file in placed if end is not None and end <= start]
    if out:
        return out
    for (start, end, file), (after, _, other) in itertools.pairwise(placed):
        if start == after:
            out.append(f"{file} and {other} start on the same system of {target}")
        elif end is not None and end > after:
            out.append(f"{file} and {other} overlap in {target}: the first ends after the second starts")
    return out


def problems(catalog: Mapping[str, Any], rows: Iterable[Mapping[str, Any]]) -> list[str]:
    """Every rule the files' starts and ends break. `rows`: parts.yml with the
    editors' choices (match.with_choices). Files alone in their slot with
    neither are left out: which part they are is checked elsewhere."""
    out: list[str] = []
    slots: dict[str, list[Mapping[str, Any]]] = defaultdict(list)
    for r in rows:
        if r.get("status") == "matched" and r.get("target"):
            slots[str(r["target"])].append(r)
        elif r.get("start") or r.get("end"):
            out.append(f"{r['file']} has a start or end but is not matched to a part")
    pieces = {str(p["slug"]): p for p in catalog.get("pieces", [])}
    for target, files in slots.items():
        if len(files) == 1 and not files[0].get("start") and not files[0].get("end"):
            continue
        piece = pieces.get(slug_of(target))
        out += _slot_problems(target, files, scan_span(piece, target) if piece else [])
    return out


__all__ = ["own_systems", "problems", "scan_span", "slug_of"]
