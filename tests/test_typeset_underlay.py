"""Words against note groups, counted from a LilyPond source."""

from __future__ import annotations

import pytest

from pipeline.typeset.underlay import Underlay, note_groups, read, word_slots

TIES_TAKE_SLOTS = "\\set melismaBusyProperties = #'(melismaBusy slurMelismaBusy beamMelismaBusy completionBusy)\n"


def source(music: str, words: str) -> str:
    return f"chantText = \\lyricmode {{\n{words} }}\n\nchantMusic = {{\n{music}\n}}\n\naltoMusic = {{ c'1 }}\n"


@pytest.mark.parametrize(("music", "groups"), [
    ("d'4 e'4 f'4", 3),
    ("d'4 ( e'4 f'4) g'4", 2),
    ("d'4 r4 e'4 \\divisioMinima f'4. \\forceBreak", 3),
    ("fis'4 ( gis'\\prall a'4) ees''4", 2),
    ("d''4. 4 e''4", 3),
    ("\\key e \\minor d'4 \\once \\override NoteHead.transparent = ##t e'2", 2),
    ("d'4 ( \\once \\tweak #'font-size #-4 e' ) f'4 \\bar \"\" g'4", 3),
])
def test_note_groups_slurs_and_settings_counts_one_per_syllable(music: str, groups: int) -> None:
    assert note_groups(music) == groups


def test_note_groups_tied_slur_groups_count_only_when_the_source_says_so() -> None:
    music = "a'4 ( g'4) ~ g'4 ( f'4) e'4"
    assert note_groups(music) == 2
    assert note_groups(TIES_TAKE_SLOTS + music) == 3


def test_word_slots_labels_and_hyphens_are_not_sung() -> None:
    assert word_slots('Al -- le -- lú -- ia. _ _ \\set stanza = " * " \\set stanza = "℣. " Tu es __') == 8


def test_word_slots_an_override_is_not_a_word() -> None:
    assert word_slots("\\once \\override LyricText.self-alignment-X = #LEFT A -- men.") == 2


def test_read_words_one_slot_short_does_not_fit() -> None:
    music = TIES_TAKE_SLOTS + "a'4 ( g'4) ~ g'4 ( f'4) e'4 % f'4 a comment is not music"
    assert read(source(music, "De -- us _")) == Underlay(groups=3, slots=3)
    short = read(source(music, "De -- us"))
    assert short is not None and not short.fits
    assert str(short) == "2 word slots for 3 note groups"


def test_read_source_without_a_chant_voice_returns_none() -> None:
    assert read("altoMusic = { c'4 }") is None
