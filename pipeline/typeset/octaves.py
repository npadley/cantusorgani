"""Is a passage written in the wrong octave? Read from the source, no LilyPond.

The transcriptions write their pitches with octave marks (`c'`), and a missing
mark moves a note, or a whole verse, by an octave. The melody comparison cannot
see that: it works on the moves between notes, where an octave shift is one odd
move among hundreds.

Two things give such a passage away: the voices around it (the chant falls below
its own alto), and the leap into and out of it. For each voice in turn, with the
others left as written, this finds the reading (as written, an octave up or an
octave down, note by note) with the fewest crossed voices, gaps and leaps. Where
that is not the reading as written, and is better by a clear margin, the passage
is a suspect.

A suspect is a question, not a fault: NOH does cross its voices and leap by an
octave. Only the printed page answers it, and nothing here changes a source.
"""

from __future__ import annotations

import re
from bisect import bisect_right
from collections.abc import Sequence
from dataclasses import dataclass
from fractions import Fraction
from pathlib import Path

from pipeline.typeset.underlay import _BUSY

#: The four voices, from the top down, by the names the sources give them.
VOICES = ("chantMusic", "altoMusic", "tenorMusic", "bassMusic")
OCTAVE = 7
#: How much better the other octave must be before a passage is a suspect.
MARGIN = 5
#: Moving to another octave and back costs this much each time, so a single
#: awkward leap is not explained away.
_CHANGE = 3
#: A leap this wide or less, in steps, is ordinary.
_LEAP = 4
#: Neighbouring voices this far apart, in steps, are ordinary.
_GAP = 9

_COMMENT = re.compile(r"%\{.*?%\}|%[^\n]*", re.DOTALL)
#: Settings whose values would read as notes.
_SETTING = re.compile(r"\\(?:override|set)\s+[^\s=]+\s*=\s*(?:#'?\([^)]*\)|\S+)|\\key\s+[a-g]\w*|\\clef\s+\S+|\\(?:tweak|shape)\s+\S+\s+\S+"
                      r"|\\bar\s*\"[^\"]*\"|\\relative\s+[a-g](?:es|is)*[',]*|\"[^\"]*\"|#\([^)]*\)|\\[A-Za-z]+(?:\.[A-Za-z]+)*")
#: A duration may stand apart from its pitch (`d' 4`); one after a tie or a
#: slur is a note of its own, the last pitch again (`e2~ 4`).
_DURATION = r"(?P<duration>\d+\.*(?:\*\d+(?:/\d+)?)*)?"
_EVENT = re.compile(rf"(?<![A-Za-z#\\])(?:<(?P<chord>[^<>]*)>|(?P<pitch>[a-g](?:is|es|s)*[',]*)|(?P<rest>[rRs]))[!?]?(?:\s*{_DURATION})"
                    r"|(?<=[\s|])(?P<again>\d+\.*(?:\*\d+(?:/\d+)?)*)(?=[\s~()|]|$)")
_PITCH = re.compile(r"([a-g])(?:is|es|s)*([',]*)")
_RELATIVE = re.compile(r"\\relative\s+([a-g])(?:es|is)*([',]*)")


@dataclass(frozen=True)
class Note:
    start: Fraction
    end: Fraction
    #: Diatonic steps from middle C.
    step: int
    line: int

    @property
    def name(self) -> str:
        octave, letter = divmod(self.step, 7)
        return "cdefgab"[letter] + ("'" * (octave + 1) if octave >= 0 else "," * (-1 - octave))


@dataclass(frozen=True)
class Suspect:
    """A passage of one voice that would sit better in another octave."""
    voice: str
    #: Its first and last note, as written.
    first: Note
    last: Note
    notes: int
    #: +1: the passage reads as if it belongs an octave higher; -1: lower.
    shift: int
    #: How much better the other octave is.
    gain: int

    def __str__(self) -> str:
        where = f"line {self.first.line}" + (f"-{self.last.line}" if self.last.line != self.first.line else "")
        way = "too low" if self.shift > 0 else "too high"
        return (f"{self.voice} {where}: {self.notes} note(s), {self.first.name} to {self.last.name}, "
                f"may be an octave {way} ({self.gain})")


def _blank(match: re.Match[str]) -> str:
    """The same length and the same lines, with nothing to read. The mark at its
    end keeps a duration after a command (`f' \\normalsize4`) off the note before."""
    return re.sub(r"[^\n]", " ", match.group()[:-1]) + (match.group()[-1] if match.group()[-1] == "\n" else "|")


def _length(text: str) -> Fraction:
    base, *times = text.split("*")
    digits = base.rstrip(".")
    length = Fraction(1, int(digits)) * (2 - Fraction(1, 2 ** (len(base) - len(digits))))
    for factor in times:
        length *= Fraction(factor)
    return length


def _voice(text: str, name: str) -> list[Note]:
    """The notes of `name = { ... }` in `text` (comments blanked)."""
    head = re.search(rf"^\s*{name}\s*=\s*(\\relative\s+[a-g]\w*[',]*\s*)?\{{", text, re.MULTILINE)
    if head is None:
        return []
    depth, at = 1, head.end()
    while at < len(text) and depth:
        depth += (text[at] == "{") - (text[at] == "}")
        at += 1
    previous: int | None = None
    if head.group(1) and (relative := _RELATIVE.search(head.group(1))):
        previous = _absolute(*relative.groups())
    body = _SETTING.sub(_blank, _BUSY.sub(_blank, text[head.end():at - 1]))
    first_line = text.count("\n", 0, head.end()) + 1
    now, length, last = Fraction(0), Fraction(1, 4), None
    notes: list[Note] = []
    for event in _EVENT.finditer(body):
        if event["duration"] or event["again"]:
            length = _length(event["duration"] or event["again"])
        line = first_line + body.count("\n", 0, event.start())
        pitches = _PITCH.findall(event["chord"] or event["pitch"] or "")
        steps: list[int] = []
        for letter, marks in pitches:
            reference = steps[-1] if steps and previous is not None else previous
            steps.append(_absolute(letter, marks) if reference is None else _near(reference, letter, marks))
        if event["again"] and last is not None:
            steps = last
        if steps:
            if previous is not None:
                previous = steps[0]
            last = steps
            notes += [Note(now, now + length, step, line) for step in steps]
        now += length
    return notes


def _absolute(letter: str, marks: str) -> int:
    return "cdefgab".index(letter) + 7 * (marks.count("'") - marks.count(",") - 1)


def _near(reference: int, letter: str, marks: str) -> int:
    """LilyPond's \\relative: the nearest such letter, then the marks."""
    step = reference + ("cdefgab".index(letter) - reference + 3) % 7 - 3
    return step + 7 * (marks.count("'") - marks.count(","))


def voices(text: str) -> dict[str, list[Note]]:
    """Each voice's notes, for the voices the source has."""
    clean = _COMMENT.sub(_blank, text)
    found = {name: _voice(clean, name) for name in VOICES}
    return {name: notes for name, notes in found.items() if notes}


def _strain(step: int, above: Sequence[int], below: Sequence[int]) -> int:
    """How badly a note sits among the voices sounding with it."""
    cost = 0
    for other in above:
        cost += max(0, step - other) + max(0, other - step - _GAP) // 2
    for other in below:
        cost += max(0, other - step) + max(0, step - other - _GAP) // 2
    return cost


def _sounding(notes: list[Note], starts: list[Fraction], note: Note) -> list[int]:
    """The steps of a voice while `note` begins: what it is heard against."""
    at = bisect_right(starts, note.start) - 1
    while at > 0 and notes[at - 1].start == notes[at].start:
        at -= 1
    return [n.step for n in notes[max(at, 0):at + 4] if n.start <= note.start < n.end]


def _suspects(name: str, notes: list[Note], around: list[tuple[bool, list[Note]]], margin: int) -> list[Suspect]:
    shifts = (0, 1, -1)
    heard = [(is_above, others, [n.start for n in others]) for is_above, others in around]
    costs: list[tuple[int, int, int]] = []
    for note in notes:
        above = [s for up, others, starts in heard if up for s in _sounding(others, starts, note)]
        below = [s for up, others, starts in heard if not up for s in _sounding(others, starts, note)]
        costs.append(tuple(_strain(note.step + OCTAVE * k, above, below) for k in shifts))  # type: ignore[arg-type]

    def leap(at: int, before: int, after: int) -> int:
        a, b = notes[at - 1], notes[at]
        if a.start == b.start:                              # a chord moves together
            return 0 if before == after else 1000
        return max(0, abs(b.step + OCTAVE * after - a.step - OCTAVE * before) - _LEAP) \
            + (_CHANGE if before != after else 0)

    totals = [c + (_CHANGE if k else 0) for c, k in zip(costs[0], shifts, strict=True)]
    back: list[list[int]] = []
    for at in range(1, len(notes)):
        choices = [min(range(3), key=lambda j, i=i: (totals[j] + leap(at, shifts[j], shifts[i]), j)) for i in range(3)]
        totals = [totals[j] + leap(at, shifts[j], shifts[i]) + costs[at][i] for i, j in enumerate(choices)]
        back.append(choices)
    state = min(range(3), key=lambda i: (totals[i], i))
    path = [state]
    for choices in reversed(back):
        state = choices[state]
        path.append(state)
    path.reverse()

    found: list[Suspect] = []
    at = 0
    while at < len(notes):
        end = at
        while end + 1 < len(notes) and path[end + 1] == path[at]:
            end += 1
        if shift := shifts[path[at]]:
            gain = sum(costs[i][0] - costs[i][path[at]] for i in range(at, end + 1))
            if at:
                gain += leap(at, 0, 0) - leap(at, 0, shift)
            if end + 1 < len(notes):
                gain += leap(end + 1, 0, 0) - leap(end + 1, shift, 0)
            if gain >= margin:
                found.append(Suspect(name, notes[at], notes[end], end - at + 1, shift, gain))
        at = end + 1
    return found


def suspects(text: str, margin: int = MARGIN) -> list[Suspect]:
    """The passages of a source that may be written in the wrong octave."""
    parts = voices(text)
    order = [name for name in VOICES if name in parts]
    found: list[Suspect] = []
    for at, name in enumerate(order):
        around = [(True, parts[order[at - 1]])] if at else []
        if at + 1 < len(order):
            around.append((False, parts[order[at + 1]]))
        found += _suspects(name, parts[name], around, margin)
    return found


def check(src: Path, margin: int = MARGIN) -> dict[str, list[Suspect]]:
    """Every source under `src` with a suspect passage, by its path there."""
    out: dict[str, list[Suspect]] = {}
    for path in sorted(src.rglob("*.ly")):
        if found := suspects(path.read_text(encoding="utf-8"), margin):
            out[path.relative_to(src).as_posix()] = found
    return out


__all__ = ["MARGIN", "VOICES", "Note", "Suspect", "check", "suspects", "voices"]
