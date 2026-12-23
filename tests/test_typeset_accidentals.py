"""The lower voices of a transcription must honour its key signature.

LilyPond note names are absolute: a plain `b` under two flats prints a natural.
Several transcriptions once had every lower voice written that way.
"""

from __future__ import annotations

import re
from pathlib import Path

import pytest

SRC = Path(__file__).parents[1] / "data/typeset/src"
MODES = {
    "lydian": 1,
    "major": 0,
    "ionian": 0,
    "mixolydian": -1,
    "dorian": -2,
    "minor": -3,
    "aeolian": -3,
    "phrygian": -4,
    "locrian": -5,
}
SHARPS = "fcgdaeb"
KEY = re.compile(r"\\key\s+([a-g])(is|es|s)?\s*\\(\w+)")
NOTE = re.compile(r"(?<![\\\w#'])([a-g])(isis|eses|is|es|s)?[,']*(?=\d|\\prall)")
#: Checked against the scan: the printed naturals are real.
PRINTED_NATURALS = {"vol-2/al_eripe_me.csv.ly"}


def key_accidentals(text: str) -> dict[str, str]:
    """The letters the first key signature alters, and how."""
    match = KEY.search(text)
    if not match:
        return {}
    letter, accidental, mode = match.groups()
    count = SHARPS.index(letter) - 1 + MODES[mode]
    count += {"is": 7, "es": -7, "s": -7, None: 0}[accidental]
    if count > 0:
        return dict.fromkeys(SHARPS[:count], "is")
    return dict.fromkeys(SHARPS[::-1][:-count], "es") if count else {}


def ignores_key(text: str) -> bool:
    """True when the lower voices use the key's altered letters, but never altered."""
    altered = key_accidentals(re.sub(r"%.*", "", text))
    hits = total = 0
    for voice in ("alto", "tenor", "bass"):
        block = re.search(rf"^{voice}Music\s*=\s*\{{(.*?)^\s*\}}", text, re.DOTALL | re.MULTILINE)
        if not block:
            continue
        for letter, accidental in NOTE.findall(re.sub(r"%.*", "", block[1])):
            if letter in altered:
                total += 1
                hits += ("es" if accidental == "s" else accidental) == altered[letter]
    return total >= 3 and hits == 0


@pytest.mark.parametrize(
    ("notes", "expected"),
    [("b2 e'2 b2", True), ("bes2 ees'2 bes2", False), ("bes2 e'2 b2", False), ("c2 d2 f2", False)],
)
def test_ignores_key_two_flats_finds_plain_letters(notes: str, expected: bool) -> None:
    text = f"\\key f \\mixolydian\naltoMusic = {{\n{notes}\n}}\n"
    assert ignores_key(text) is expected


def test_typeset_sources_lower_voices_honour_key_signature() -> None:
    bad = {
        name
        for path in SRC.rglob("*.ly")
        if ignores_key(path.read_text(encoding="utf-8"))
        and (name := path.relative_to(SRC).as_posix())
    }
    assert bad == PRINTED_NATURALS
