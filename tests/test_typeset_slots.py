"""Several transcriptions in one slot, each from the system it starts on."""

from __future__ import annotations

import json
from datetime import date
from pathlib import Path

import pytest

from pipeline.corrections import CorrectionError, correct, correct_batch, load, typeset_places
from pipeline.typeset import manifest, match, publish, slots
from pipeline.typeset.match import with_choices

DAY = date(2026, 12, 30)
SLOT = "part:s-x/alleluia:paschal"
FIRST, SECOND, OTHER = "vol-3/al_first.ly", "vol-3/al_second.ly", "vol-3/of_other.ly"
SOURCE = '\\version "2.26.0"\n\\include "noh2.ily"\n{ c\'4 }\n'


def ref(n: int) -> str:
    return f"noh3/0159/{n:03d}"


def catalog() -> dict:
    """A feast with a Paschal Alleluia on systems 0-5 and an Offertory on 6-7."""
    return {"schema_version": 2, "volumes": {}, "pieces": [{
        "id": "noh3-s-x", "volume": "noh3", "slug": "s-x", "title": "S. X", "incipit": None, "mode": None,
        "genre": "proper", "printed_pages": [1, 1], "chant": [], "systems": [ref(n) for n in range(8)], "movements": [],
        "sections": [
            {"kind": "alleluia", "variant": "paschal", "system": 0, "ref": ref(0), "placed": "label", "gregobase_id": None},
            {"kind": "offertory", "system": 6, "ref": ref(6), "placed": "label", "gregobase_id": None}]}]}


def row(file: str, start: str | None = None, end: str | None = None, target: str | None = SLOT,
        status: str = "matched") -> dict:
    return {"file": file, "target": target, "status": status,
            **({"start": start} if start else {}), **({"end": end} if end else {})}


# ---------------------------------------------------------------- rules ---


@pytest.mark.parametrize("rows", [
    [row(FIRST)],
    [row(FIRST), row(SECOND, ref(3))],
    [row(FIRST, end=ref(2)), row(SECOND, ref(3), ref(5))],
    [row(FIRST, ref(1), ref(3)), row(SECOND, ref(3))],
])
def test_slot_problems_files_that_follow_each_other_are_allowed(rows):
    assert slots.problems(catalog(), rows) == []


@pytest.mark.parametrize(("rows", "why"), [
    ([row(FIRST), row(SECOND)], "only one of them may leave out its start"),
    ([row(FIRST, ref(3)), row(SECOND, ref(3))], "start on the same system"),
    ([row(FIRST), row(SECOND, ref(0))], "start on the same system"),
    ([row(FIRST, end=ref(4)), row(SECOND, ref(3))], "overlap"),
    ([row(FIRST, ref(6))], "is not a system of"),
    ([row(FIRST, end=ref(7))], "is not a system of"),
    ([row(FIRST, ref(3), ref(3))], "must come after"),
    ([row(FIRST, ref(3), ref(1))], "must come after"),
    ([row(FIRST, end=ref(0))], "must come after"),
    ([row(FIRST, ref(3), status="proposed")], "is not matched to a part"),
    ([row(FIRST, end=ref(3), target=None, status="no-match")], "is not matched to a part"),
])
def test_slot_problems_names_each_broken_rule(rows, why):
    found = slots.problems(catalog(), rows)
    assert len(found) == 1 and why in found[0]


def test_own_systems_runs_to_the_next_start_or_the_end_given():
    rows = [row(SECOND, ref(3)), row(FIRST)]
    assert slots.own_systems(catalog()["pieces"][0], SLOT, FIRST, rows) == [ref(0), ref(1), ref(2)]
    assert slots.own_systems(catalog()["pieces"][0], SLOT, SECOND, rows) == [ref(3), ref(4), ref(5)]
    assert slots.own_systems(catalog()["pieces"][0], SLOT, FIRST, [row(FIRST, end=ref(1))]) == [ref(0)]


# --------------------------------------------------------- with_choices ---


def test_with_choices_a_chosen_file_with_a_start_joins_the_matchers_file():
    first, second = with_choices([row(FIRST), row(SECOND, target=None, status="proposed")], {SECOND: SLOT},
                                 {SECOND: {"start": ref(3)}})
    assert (first["status"], first["target"]) == ("matched", SLOT)
    assert (second["status"], second["start"]) == ("matched", ref(3))


def test_with_choices_the_matchers_file_keeps_its_place_when_it_has_the_start():
    first, second = with_choices([row(FIRST, target=None, status="proposed"), row(SECOND)], {FIRST: SLOT},
                                 {SECOND: {"start": ref(3)}})
    assert (first["status"], second["status"], second["start"]) == ("matched", "matched", ref(3))


def test_with_choices_a_chosen_file_without_a_start_still_takes_the_slot():
    first, second = with_choices([row(FIRST), row(SECOND, target=None, status="proposed")], {SECOND: SLOT}, {})
    assert (first["status"], second["status"]) == ("proposed", "matched")


# ---------------------------------------------------------- corrections ---


@pytest.fixture
def tree(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> dict[str, Path]:
    """Two Alleluias, the first matched and the second proposed, and an Offertory."""
    src = tmp_path / "src"
    (src / "vol-3").mkdir(parents=True)
    for name in (FIRST, SECOND, OTHER):
        (src / name).write_text(SOURCE + f"% {name}\n")
    include = tmp_path / "include"
    include.mkdir()
    (include / "noh2.ily").write_text("a = 1\n")
    parts = tmp_path / "parts.yml"
    parts.write_text(f"- {{file: {FIRST}, target: '{SLOT}', status: matched, evidence: {{melody: 1.0}}}}\n"
                     f"- {{file: {SECOND}, target: null, status: proposed, evidence: {{}}}}\n"
                     f"- {{file: {OTHER}, target: 'part:s-x/offertory', status: matched, evidence: {{}}}}\n")
    base = tmp_path / "catalog.base.json"
    base.write_text(json.dumps(catalog()))
    monkeypatch.setattr(match, "PARTS_FILE", parts)
    monkeypatch.setattr(match, "SRC", src)
    return {"src": src, "parts": parts, "include": include, "base": base, "path": tmp_path / "corrections.yml"}


def record(tree: dict[str, Path], file: str, field: str, value: str) -> None:
    correct(f"typeset:{file}", field, value, today=DAY, base_path=tree["base"], path=tree["path"])


def test_correct_records_a_match_and_then_its_start(tree):
    record(tree, SECOND, "match", SLOT)
    record(tree, SECOND, "start", ref(3))
    assert typeset_places(load(tree["path"])) == {SECOND: {"start": ref(3)}}


def test_correct_refuses_a_start_outside_the_slot_and_saves_nothing(tree):
    record(tree, SECOND, "match", SLOT)
    before = tree["path"].read_bytes()
    with pytest.raises(CorrectionError, match="is not a system of"):
        record(tree, SECOND, "start", ref(7))
    assert tree["path"].read_bytes() == before


def test_correct_refuses_a_start_for_a_file_without_a_part(tree):
    with pytest.raises(CorrectionError, match="is not matched to a part"):
        record(tree, SECOND, "start", ref(3))


def test_correct_refuses_a_second_file_that_starts_where_the_first_does(tree):
    record(tree, SECOND, "match", SLOT)
    record(tree, SECOND, "start", ref(3))
    with pytest.raises(CorrectionError, match="start on the same system"):
        record(tree, FIRST, "start", ref(3))


def test_correct_batch_checks_the_slot_once_every_entry_is_in(tree):
    batch = {"batch": "b-slots-1", "entries": [
        {"target": f"typeset:{f}", "field": field, "value": value, "source": "editor"}
        for f, field, value in ((OTHER, "match", SLOT), (SECOND, "match", SLOT), (SECOND, "start", ref(3)))]}
    assert len(correct_batch(batch, today=DAY, base_path=tree["base"], path=tree["path"])) == 3
    batch = {"batch": "b-slots-2", "entries": [
        {"target": f"typeset:{SECOND}", "field": "start", "value": ref(7), "source": "editor"}]}
    before = tree["path"].read_bytes()
    with pytest.raises(CorrectionError, match="nothing was recorded"):
        correct_batch(batch, today=DAY, base_path=tree["base"], path=tree["path"])
    assert tree["path"].read_bytes() == before


# ------------------------------------------------------------- manifest ---


def test_build_lists_a_shared_slot_in_printed_order_with_its_starts(tree):
    record(tree, SECOND, "match", SLOT)
    record(tree, SECOND, "start", ref(3))
    record(tree, FIRST, "end", ref(2))
    shown, _ = manifest.build(tree["src"], tree["parts"], tree["include"], corrections=load(tree["path"]))
    assert [(p["file"], p.get("start"), p.get("end")) for p in shown["parts"]] == [
        (FIRST, None, ref(2)), (SECOND, ref(3), None), (OTHER, None, None)]
    assert "start" not in shown["parts"][0] and "end" not in shown["parts"][2]


# --------------------------------------------------------- melody check ---


def test_unscored_neighbours_are_the_shared_slots_files_without_a_recorded_melody():
    parts = [{"target": SLOT, "file": FIRST}, {"target": SLOT, "file": SECOND}, {"target": "part:s-x/offertory", "file": OTHER}]
    assert publish.unscored_neighbours(parts, {(FIRST, SLOT): 1.0}) == {SECOND}
    assert publish.unscored_neighbours(parts, {}) == {FIRST, SECOND}


# --------------------------------------------- what keys on the render hash ---


def test_mei_manifest_and_stale_check_keep_both_scores_of_a_shared_slot(tmp_path):
    from pipeline.typeset.mei.manifest import build_manifest_report
    from pipeline.typeset.mei.stale import stale_entries
    from tests.test_mei_publish import BOUNDARIES, INPUTS, make_record, sha

    records, parts = [], []
    for file, digest in ((FIRST, "a" * 32), (SECOND, "b" * 32)):
        mei = f'<?xml version="1.0"?><mei><!-- {file} --><measure xml:id="m001"/></mei>\n'.encode()
        folder = tmp_path / sha(mei)
        folder.mkdir()
        (folder / "score.mei").write_bytes(mei)
        (folder / "boundaries.json").write_bytes(BOUNDARIES)
        records.append(make_record(sha(mei), source_path=f"data/typeset/src/{file}", target=SLOT, render_hash=digest))
        parts.append({"target": SLOT, "file": file, "hash": digest})
    built, excluded = build_manifest_report(records, parts, tmp_path, lambda _record: INPUTS)
    assert [(p.target, p.render_hash) for p in built.parts] == [(SLOT, "a" * 32), (SLOT, "b" * 32)]
    assert excluded == {}
    assert stale_entries(records, lambda _record: INPUTS, parts) == []
