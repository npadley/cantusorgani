"""Do a transcription's words fit its chant? Counted from the source, no LilyPond.

`\\lyricsto` gives each word slot (a syllable, or a `_`) to the next note that
starts a group: a note alone, or the first under a slur. A tie into a slur
group matters. By default LilyPond carries the melisma over the tie, so the
tied group takes no slot. Volumes 1-3 were written with a slot for it, and say
so by leaving `tieMelismaBusy` out of `melismaBusyProperties`.

When there are more slots than groups, or fewer, some words are set early or
late. Equal counts are strong evidence, not proof: two faults can cancel.

A slur end typed after a command (`\\normalsize )`) is counted as written, though
LilyPond may drop it. Only `chantText` is read, not a second text such as the
`chantTextA` and `chantTextB` of an Ite.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

_COMMENT = re.compile(r"%\{.*?%\}|%[^\n]*", re.DOTALL)
_BUSY = re.compile(r"\\set\s+(?:\w+\.)?melismaBusyProperties\s*=\s*#'\(([^)]*)\)")
#: `\\override X.y = #1`, `\\key e \\minor`: neither notes nor words.
_OVERRIDE = re.compile(r"\\override\s+\S+\s*=\s*\S+|\\key\s+[a-g]\w*")
#: Settings whose values would read as notes: \\tweak #'font-size #-4, \\bar "".
_SETTING = re.compile(r"\\tweak\s+#?'?[\w.-]+\s+#-?[\d.]+|\\bar\s*\"[^\"]*\"|\\[A-Za-z]+")
_MUSIC = re.compile(r"<[^>]*>[\d.*/]*|[a-g](?:es|is)*[',]*[\d.*/]*|[rs][\d.*/]*|(?<=\s)\d+\.*(?!\S)|[()~]")
_STANZA = re.compile(r"\\set\s+stanza\s*=\s*\"[^\"]*\"|\\[A-Za-z]+(?:\.[A-Za-z]+)*")
_WORD = re.compile(r"\"[^\"]*\"|\S+")
_NOT_A_SLOT = frozenset({"--", "__", "{", "}"})


@dataclass(frozen=True)
class Underlay:
    #: Note groups that take a word slot.
    groups: int
    #: Word slots in the text, `_` included.
    slots: int

    @property
    def fits(self) -> bool:
        return self.groups == self.slots

    def __str__(self) -> str:
        return f"{self.slots} word slots for {self.groups} note groups"


def _block(text: str, name: str) -> str | None:
    """What `name = { ... }` (or `name = \\lyricmode { ... }`) holds."""
    head = re.search(rf"^\s*{name}\s*=\s*(?:\\\w+\s*)?\{{", text, re.MULTILINE)
    if head is None:
        return None
    depth, at = 1, head.end()
    while at < len(text) and depth:
        depth += (text[at] == "{") - (text[at] == "}")
        at += 1
    return text[head.end():at - 1]


def note_groups(music: str) -> int:
    """How many groups of notes in `music` (comments removed) take a word slot."""
    busy = _BUSY.search(music)
    tie_carries = busy is None or "tieMelismaBusy" in busy.group(1).split()
    notes: list[set[str]] = []
    for token in _MUSIC.findall(_SETTING.sub(" ", _OVERRIDE.sub(" ", _BUSY.sub(" ", music)))):
        if token in "()~":
            if notes:
                notes[-1].add(token)
        elif token[0] not in "rs":
            notes.append(set())
    groups = 0
    slurred = tied = False
    for marks in notes:
        if not slurred and not (tied and tie_carries):
            groups += 1
        if ")" in marks:
            slurred = False
        if "(" in marks:
            slurred = True
        tied = "~" in marks
    return groups


def word_slots(words: str) -> int:
    """How many syllables and `_` the text (comments removed) has; labels set with \\set stanza are not sung."""
    return sum(1 for word in _WORD.findall(_STANZA.sub(" ", _OVERRIDE.sub(" ", words))) if word not in _NOT_A_SLOT)


def read(text: str) -> Underlay | None:
    """The count for a source, or None when it has no `chantMusic` and `chantText`."""
    clean = _COMMENT.sub("", text)
    music, words = _block(clean, "chantMusic"), _block(clean, "chantText")
    if music is None or words is None:
        return None
    return Underlay(note_groups(music), word_slots(words))


__all__ = ["Underlay", "note_groups", "read", "word_slots"]
