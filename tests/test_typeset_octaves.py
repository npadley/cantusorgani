"""Octave checks on LilyPond voices and the typeset collection."""

import re
from fractions import Fraction
from pathlib import Path

from pipeline.typeset.octaves import check, suspects, voices

SRC = Path("data/typeset/src")
GRADUAL = "vol-1/gr_universi_qui_te_exspectant.csv.ly"


def test_voices_spaced_chord_and_comments_preserves_pitches_and_timing() -> None:
    notes = voices("""bassMusic = {
        c, 4 % g'4
        %{ a4 %} <e g' c''> 2~ 4
    }""")["bassMusic"]
    assert [note.name for note in notes] == ["c,", "e", "g'", "c''", "e", "g'", "c''"]
    assert [note.start for note in notes] == [0] + [Fraction(1, 4)] * 3 + [Fraction(3, 4)] * 3
    assert notes[-1].end == 1


def test_voices_relative_chord_anchors_next_note_to_first_pitch() -> None:
    notes = voices(r"chantMusic = \relative c' { b4 <c e g> d a' }")["chantMusic"]
    assert [note.name for note in notes] == ["b", "c'", "e'", "g'", "d'", "a'"]


def test_suspects_low_chant_below_alto_flags_passage() -> None:
    found = suspects("chantMusic = { c4 d e f }\naltoMusic = { g1 }")
    assert len(found) == 1
    assert (found[0].voice, found[0].shift, found[0].notes) == ("chantMusic", 1, 4)


def test_suspects_octave_leap_above_alto_accepts_passage() -> None:
    assert not suspects("chantMusic = { c'4 c'' c' d' }\naltoMusic = { g1 }")


def test_suspects_universi_verse_lowered_flags_chant() -> None:
    text = (SRC / GRADUAL).read_text(encoding="utf-8")
    opening, marker, rest = text.partition(r"\finalis \forceBreak")
    verse, closing = rest.split("}", 1)
    lowered = re.sub(r"(?<=[a-gs])'", "", verse)
    found = suspects(opening + marker + lowered + "}" + closing)
    assert any(s.voice == "chantMusic" and s.shift == 1 and s.notes == 125 for s in found)


def test_octaves_all_sources_finds_no_suspects() -> None:
    found = [f"{path} {suspect}" for path, suspects_ in check(SRC).items() for suspect in suspects_]
    assert not found, "check these against the scan:\n" + "\n".join(found)
