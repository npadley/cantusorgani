"""Octave checks on LilyPond voices and the typeset collection."""

import re
from fractions import Fraction
from pathlib import Path

from pipeline.typeset.octaves import Suspect, check, suspects, voices

SRC = Path("data/typeset/src")
GRADUAL = "vol-1/gr_universi_qui_te_exspectant.csv.ly"

ALLOWED = {
    # The chant stays in one register throughout, with no octave break.
    ("vol-1/co_omnes_gentes.csv.ly", "chantMusic", 1,
     ("c' d' e' d' d' e' d' d' c' d' d' d' d' d' c' d' a a d' c' d' d' b c' a a d' c' d' c' "
     "c' d' e' g' f' g' g' e' f' d' d' g' g' g' g' f' e' f' g' a' g' f' d' d' d' d' e' d' "
     "d' e' g' f' f' e' g' a' g' e' e' e' d' f' e' c' c' d' e' d' d' d' e' f' g' g' a' g' "
     "e' d' d' d' c' c' d' c' d' a a c' b c' d' d' b c' a g a a d' c' d' d' e' d' d' c' c' "
     "e' g' d' d' c' c' e' g' e' f' d' d' d' d' d' c' d' e' d' d'")),
    # The bass returns to the same E after a single high G.
    ("vol-3/in_dicit_dominus_sermones.csv.ly", "bassMusic", -1, "g'"),
}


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


def passage(text: str, suspect: Suspect) -> str:
    notes = voices(text)[suspect.voice]
    start = notes.index(suspect.first)
    return " ".join(note.name for note in notes[start:start + suspect.notes])


def test_octaves_all_sources_only_allowed_passages() -> None:
    found = {}
    for path, findings in check(SRC).items():
        text = (SRC / path).read_text(encoding="utf-8")
        for suspect in findings:
            found[path, suspect.voice, suspect.shift, passage(text, suspect)] = f"{path} {suspect}"
    unexpected = [found[key] for key in found.keys() - ALLOWED]
    assert not unexpected, "check these against the scan:\n" + "\n".join(sorted(unexpected))
    assert not ALLOWED - found.keys(), "no longer suspects; drop them from ALLOWED"
