"""typeset-mei-fill-targets names the part an approved conversion belongs to, and changes nothing else."""

from __future__ import annotations

import dataclasses
import json
from pathlib import Path
from typing import Any

import pytest

from pipeline.cli import main
from pipeline.typeset.mei.cli import fill_targets_command, manifest_command
from pipeline.typeset.mei.manifest import record_to_dict
from tests.test_mei_publish import BOUNDARIES, INPUTS, MEI, make_record, sha

SOURCE = "data/typeset/src/x.ly"
TARGET = "part:x/offertory"
HASH = "a" * 32


def fixed_inputs(_record):  # a stand-in for current_inputs_from_files
    return INPUTS


def moved_inputs(_record):
    return dataclasses.replace(INPUTS, source_sha256="changed")


class World:
    """Approved records and a matched-parts file, all fixtures (no live data)."""

    def __init__(self, tmp_path: Path) -> None:
        self.records = tmp_path / "records"
        self.records.mkdir()
        self.artifacts = tmp_path / "artifacts"
        (self.artifacts / sha(MEI)).mkdir(parents=True)
        (self.artifacts / sha(MEI) / "score.mei").write_bytes(MEI)
        (self.artifacts / sha(MEI) / "boundaries.json").write_bytes(BOUNDARIES)
        self.matched = tmp_path / "matched.json"
        self.match([{"target": TARGET, "file": "x.ly", "hash": HASH}])
        self.out = tmp_path / "manifest.json"

    def match(self, parts: list[dict[str, str]]) -> None:
        self.matched.write_text(json.dumps({"parts": parts}), encoding="utf-8")

    def add(self, name: str = "x.json", **changes: Any) -> Path:
        fields = {"source_path": SOURCE, "target": None, "render_hash": None, **changes}
        record = dataclasses.replace(make_record(sha(MEI)), **fields)
        path = self.records / name
        path.write_text(json.dumps(record_to_dict(record), indent=2, sort_keys=True) + "\n", encoding="utf-8")
        return path

    def fill(self, write: bool = True, inputs: Any = fixed_inputs, render_hash: str = HASH) -> int:
        return fill_targets_command(self.records, write, inputs, self.matched, lambda _source: render_hash)


@pytest.fixture
def world(tmp_path: Path) -> World:
    return World(tmp_path)


def test_fill_targets_missing_target_and_hash_come_from_the_manifest(world: World, capsys) -> None:
    path = world.add()
    assert world.fill() == 0
    after = json.loads(path.read_text(encoding="utf-8"))
    assert (after["target"], after["render_hash"]) == (TARGET, HASH)
    assert TARGET in capsys.readouterr().out


def test_fill_targets_changes_only_the_two_fields_byte_for_byte(world: World) -> None:
    path = world.add()
    before = path.read_text(encoding="utf-8")
    world.fill()
    expected = before.replace('"render_hash": null', f'"render_hash": "{HASH}"').replace(
        '"target": null', f'"target": "{TARGET}"')
    assert path.read_text(encoding="utf-8") == expected != before


def test_fill_targets_without_write_only_reports(world: World, capsys) -> None:
    path = world.add()
    before = path.read_bytes()
    assert world.fill(write=False) == 0
    assert path.read_bytes() == before
    assert "would fill" in capsys.readouterr().out


def test_fill_targets_refuses_a_record_whose_source_changed(world: World, capsys) -> None:
    path = world.add()
    before = path.read_bytes()
    assert world.fill(inputs=moved_inputs) == 1
    assert path.read_bytes() == before
    assert "no longer matches" in capsys.readouterr().out


def test_fill_targets_refuses_when_the_manifest_hash_is_not_the_sources(world: World, capsys) -> None:
    path = world.add()
    before = path.read_bytes()
    assert world.fill(render_hash="b" * 32) == 1
    assert path.read_bytes() == before
    assert "typeset-manifest" in capsys.readouterr().out


def test_fill_targets_one_refusal_does_not_stop_the_others(world: World) -> None:
    good, bad = world.add(), world.add("y.json", source_path="data/typeset/src/y.ly")
    world.match([{"target": TARGET, "file": "x.ly", "hash": HASH}, {"target": "part:y/tract", "file": "y.ly", "hash": HASH}])
    before = bad.read_bytes()

    def inputs(record):
        return fixed_inputs(record) if record.source_path == SOURCE else moved_inputs(record)

    assert world.fill(inputs=inputs) == 1
    assert json.loads(good.read_text(encoding="utf-8"))["target"] == TARGET
    assert bad.read_bytes() == before


@pytest.mark.parametrize("state", ["needs-review", "failed", "revoked"])
def test_fill_targets_leaves_records_that_are_not_approved(world: World, state: str) -> None:
    path = world.add(state=state)
    before = path.read_bytes()
    assert world.fill() == 0
    assert path.read_bytes() == before


def test_fill_targets_leaves_a_record_whose_source_has_no_part(world: World) -> None:
    path = world.add()
    world.match([])
    before = path.read_bytes()
    assert world.fill() == 0
    assert path.read_bytes() == before


@pytest.mark.parametrize("fields", [
    {"target": "part:elsewhere/offertory", "render_hash": HASH},
    {"target": "part:elsewhere/offertory", "render_hash": None},
    {"target": TARGET, "render_hash": "c" * 32},
])
def test_fill_targets_never_overwrites_a_different_value(world: World, fields: dict[str, Any], capsys) -> None:
    path = world.add(**fields)
    before = path.read_bytes()
    assert world.fill() == 1
    assert path.read_bytes() == before
    assert "already names" in capsys.readouterr().out


def test_fill_targets_refuses_two_approved_records_of_one_source(world: World, capsys) -> None:
    paths = [world.add(), world.add("x-2.json")]
    before = [p.read_bytes() for p in paths]
    assert world.fill() == 1
    assert [p.read_bytes() for p in paths] == before
    assert "2 approved records" in capsys.readouterr().out


def test_fill_targets_twice_changes_nothing_more(world: World, capsys) -> None:
    path = world.add()
    world.fill()
    once = path.read_bytes()
    capsys.readouterr()
    assert world.fill() == 0
    assert path.read_bytes() == once
    assert "nothing to fill" in capsys.readouterr().out


def test_fill_targets_puts_a_skipped_score_in_the_next_manifest(world: World, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("pipeline.typeset.mei.manifest.current_inputs_from_files", fixed_inputs)
    world.add()

    def built() -> list[str]:
        manifest_command(world.records, world.out, world.artifacts, world.matched)
        return [p["target"] for p in json.loads(world.out.read_text(encoding="utf-8"))["parts"]]

    assert built() == []
    world.fill()
    assert built() == [TARGET]


def test_main_fill_targets_is_registered_and_reports_by_default(tmp_path: Path, capsys) -> None:
    empty = tmp_path / "records"
    empty.mkdir()
    assert main(["typeset-mei-fill-targets", "--records", str(empty)]) == 0
    assert "nothing to fill" in capsys.readouterr().out
