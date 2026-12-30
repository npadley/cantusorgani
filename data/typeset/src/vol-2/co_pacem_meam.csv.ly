\version "2.26.0"
\include "gregorian.ly"
\include "noh2.ily"


%Page reference: page ii.94
%(volume.page)

global = {
 \key f \lydian
 \cadenzaOn 
}

\header {
  title = \markup \center-column {"Pacem meam" \vspace #1 }
  tagline = ""
  composer = ""
}

\paper {
 #(include-special-characters)
  oddHeaderMarkup = \markup \fill-line {
    \line {}
    \center-column {
      \if \on-first-page     " "
      \unless \on-first-page "Pacem meam"
    }
    \line { \if \should-print-page-number \fromproperty #'page:page-number-string }
  }
  evenHeaderMarkup = \markup \fill-line {
    \line { \if \should-print-page-number \fromproperty #'page:page-number-string }
    \center-column { "Pacem meam" }
    \line {}
  }
}

chantText = \lyricmode {
Pa -- cem me -- am 
\set stanza = " * " do vo -- bis, al -- le -- lú -- ia: 
pa -- cem re -- lín -- quo vo -- bis, 
al -- le -- lú -- ia, al -- le -- _ lú -- _ ia. }

chantMusic = {
 % The word slots count a tied slur group as its own group.
 \set melismaBusyProperties = #'(melismaBusy slurMelismaBusy beamMelismaBusy completionBusy)
\tieDown   c''4 c''4 c''4 ( b'4) a'4  c''4 c''4 ( b'4) a'4 \divisioMinima
 a'4 g'4  a'4 ( bes'4 a'4) f'4 \divisioMaxima
  bes'4 bes'4 ( bes'4 bes'4 ) \forceBreak
bes'4 ( g'4) a'4 ( c''4) bes'4  c''4 ( bes'4) g'4 \divisioMaior
  bes'4 ( \once \tweak #'font-size #-4 d'' ) d''4 d''4 ( c''4 d''4) a'4 \divisioMinima
  bes'4 g'4. f'4 ( g'4 a'4) a'4 ( g'4) ~ g'4 ( f'4 g'4) g'4 ( f'4) \finalis

}

altoMusic = {
g'2 e'2*4/2 ~ e'2 ~ e'4 ~ \divisioMinima
e'2 f'2*3/2 c'4 r4 f'2*3/2 ~ f'2 ~ f'2*3/2 d'2 ~ d'4 f'2*3/2 ~ f'2*3/2 ~ f'4 ~ f'4 d'2*3/4 ~ d'2*4/2 ~ d'2*4/2 c'2 \finalis
}

tenorMusic = {
c'2 ~ c'2*4/2 d'2 c'4 ~ \divisioMinima
c'2 ~ c'2*3/2 a4 bes4 ~ bes2*3/2 d'2 c'2*3/2 ~ c'2 bes4 ~ bes2*3/2 a2*3/2 c'4 ~ c'4 bes2*3/4 a2*3/2 ~ a4 bes2*4/2 ~ bes4 a4 \finalis
}

bassMusic = {
e2 a2*4/2 ~ a2 ~ a4 \divisioMinima
c'2 f2*3/2 ~ f4 r4 d2*3/2 ~ d2 ~ d2*3/2 g2 ~ g4 d2*3/2 f2*3/2 ~ f4 ~ f4 g2*3/4 d2*3/2 bes,4 ~ bes,2*4/2 f2 \finalis
}

voiceLines = {
\voiceLineStyle


}

\score{
  <<
    \new Lyrics
    \new GrandStaff <<
      \set GrandStaff.autoBeaming = ##f
      \set GrandStaff.instrumentName = \markup \center-column {
        "Communion"
        "V"
      }
      \new Staff = up <<
        \new Voice = "chant" {
          \voiceOne \global \chantMusic
        }
        \new Voice {
          \voiceTwo \global \altoMusic
        }
      >>

      \new Staff = down <<
        \clef bass
        \new Voice {
          \voiceOne \global \tenorMusic
        }
        \new Voice {
          \voiceTwo \global \bassMusic
        }
	\new Voice {
        \voiceThree \global \voiceLines
        }
      >>
    >>
    \context Lyrics \lyricsto chant {
      \chantText
    }
  >>
  \layout{
  }
  \midi{
    \tempo 4 = 125
  }
}
