\version "2.26.0"
\include "gregorian.ly"
\include "noh2.ily"


%Page reference: page ii.162
%(volume.page)

global = {
 \key c \dorian
 \cadenzaOn 
}

\header {
  title = \markup \center-column {"Venite filii" \vspace #1 }
  tagline = ""
  composer = ""
}

\paper {
 #(include-special-characters)
  oddHeaderMarkup = \markup \fill-line {
    \line {}
    \center-column {
      \if \on-first-page     " "
      \unless \on-first-page "Venite filii"
    }
    \line { \if \should-print-page-number \fromproperty #'page:page-number-string }
  }
  evenHeaderMarkup = \markup \fill-line {
    \line { \if \should-print-page-number \fromproperty #'page:page-number-string }
    \center-column { "Venite filii" }
    \line {}
  }
}

chantText = \lyricmode {
Ve -- ní -- te fí -- li -- i, 
\set stanza = " * " au -- dí -- _ te _ me: 
ti -- mó -- rem Dó -- mi -- ni do -- cé -- bo vos. _ _ _ _ _ 
\set stanza = "℣. " 
Ac -- cé -- di -- te _ _ _ _ _ _ _ _ ad e -- _ _ _ um, _ 
et il -- lu -- mi -- ná -- mi -- ni: _ 
et fá -- ci -- es ve -- stræ 
\set stanza = " * " non con -- fun -- dén -- tur. _ _ _ _ }

chantMusic = {
 % The word slots count a tied slur group as its own group.
 \set melismaBusyProperties = #'(melismaBusy slurMelismaBusy beamMelismaBusy completionBusy)
\tieDown   c'4 ees'4 ( ees'4) f'4 ( g'4 f'4 g'4) g'4 ( ees'4 f'4) f'4 ees'4 \divisioMinima
 g'4 ( \once \tweak #'font-size #-4 bes' ) bes'4 ( g'4.) bes'4 ( a'4 bes'4)  f'4 ( bes'4 g'4) aes'4 ( bes'4 ) \forceBreak
aes'4 ( g'4) \divisioMaxima
 g'4 g'4 ( f'4) bes'4 bes'4 a'4 ( bes'4) g'4 ( ees'4) f'4 ( g'4) ees'4 d'4 ( ees'4) c'4 ( d'4 bes4) \divisioMinima
 ees'4 ( g'4 f'4.) bes'4 ( c''4 a'4 bes'4 g'4. ) \forceBreak
ees'4 ( g'4 f'4) g'4 ( f'4) ~ f'4 ( ees'4) \finalis
  ees'4 ees'4 g'4 bes'4 ( bes'4 a'4 g'4) bes'4 ( a'4 f'4) g'4 ( g'4) \divisioMinima
  ees'4 ( f'4 g'4 aes'4 g'4 f'4) g'4 ( f'4 ees'4 f'4) \divisioMinima \forceBreak

 g'4 ( bes'4) c''4 ( bes'4) c''4 ( bes'4) c''4 ( d''4 bes'4) \divisioMinima
 bes'4 c''4 ( bes'4) ees''4 ( ees''4 bes'4) c''4 ( bes'4) ees''4 ( ees''4 c''4 bes'4) bes'4. a'4 ( bes'4 a'4 g'4) \divisioMaior \forceBreak

 bes'4 bes'4 bes'4 bes'4 c''4 ( d''\prall ees''4) c''4 ( bes'4) bes'4 ( c''4 bes'4 bes'4) g'4 ( a'4 g'4) \divisioMaxima
 g'4 ( \once \tweak #'font-size #-4 bes' ) bes'4 bes'4 a'4 bes'4 g'4 \divisioMinima \forceBreak

 ees'4 ( g'4) f'4 ( bes'4 a'4 bes'4) g'4 ees'4 ( \once \tweak #'font-size #-4 f' ) ees'4 ( f'\prall g'4 f'4 g'4.) bes'4 ( c''4 a'4 bes'4 g'4.) ees'4 ( g'4 f'4) g'4 ( f'4) ~ f'4 ( ees'4) \finalis

}

altoMusic = {
c'4 ~ c'2 ~ c'2*4/2 bes2*3/2 ~ bes2 \divisioMinima
ees'2 ~ ees'2*5/4 f'2*3/2 bes2*3/2 c'2 ees'2 \divisioMaxima
r4 d'2*3/2 f'4 ~ f'2 ees'2 bes2 ~ bes4 ~ bes2*4/2 ~ bes4 \divisioMinima
ees'2 f'2*3/4 ~ f'2*4/2 ees'2*3/4 c'2 ~ c'2 bes2 ~ bes4 r4 ees'2 d'2*4/2 ees'2*3/2 d'2 ees'2 ~ ees'2*4/2 d'2*4/2 \divisioMinima
g'2 ~ g'2 ~ g'2 ~ g'2*3/2 ~ \divisioMinima
g'4 ~ g'2 ~ g'2*3/2 ~ g'2 ~ g'2*4/2 f'2*3/4 d'2*3/2 ~ d'4 \divisioMaior
g'2 f'2 ~ f'2*3/2 ees'2 d'2*4/2 c'2 bes4 \divisioMaxima
d'2 f'2*3/2 ees'2 ~ \divisioMinima
ees'2 f'2*5/2 bes2 c'2 ees'2*7/4 d'2*11/4 c'2 ~ c'2 bes2 ~ bes4 \finalis
}

tenorMusic = {
r2*3/2 aes2*4/2 ~ aes2*3/2 g2 ~ \divisioMinima
g2 ~ g2*5/4 f2*3/2 ~ f2*3/2 ees2 ~ ees2 \divisioMaxima
r4 bes2*3/2 ~ bes4 c'2 bes2 aes2 g4 f2*5/2 \divisioMinima
bes2 ~ bes2*3/4 f2*4/2 bes2*3/4 aes2 ~ aes2 ~ aes2 g4 r2*7/2 c'2*3/2 bes2 ~ bes2 c'2*4/2 bes2*4/2 \divisioMinima
d'2 ~ d'2 ~ d'2 ees'2*3/2 \divisioMinima
d'4 bes2 ~ bes2*3/2 ~ bes2 c'2*4/2 ~ c'2*3/4 ~ c'2*3/2 bes4 \divisioMaior
g2 ~ g2 ~ g2*3/2 ~ g2 ~ g2*4/2 d2 ~ d4 \divisioMaxima
g2 ~ g2*3/2 ~ g2 \divisioMinima
bes2 ~ bes2*5/2 g2 ~ g2 ~ g2*7/4 ~ g2*11/4 ~ g2 aes2 ~ aes2 g4 \finalis
}

bassMusic = {
r2*7/2 ees2*3/2 ~ ees2 \divisioMinima
d2 c2*5/4 d2*3/2 ~ d2*3/2 c2 ~ c2 \divisioMaxima
r4 bes,2*3/2 d4 ~ d2 ees2 ~ ees2 ~ ees4 bes,2*5/2 \divisioMinima
c2 d2*3/4 ~ d2*4/2 ees2*3/4 aes2 ees2 ~ ees2 ~ ees4 r4 c'2 g2*4/2 ~ g2*3/2 ~ g2 ~ g2 f2*4/2 bes2*4/2 ~ \divisioMinima
bes2 a2 g2 ~ g2*3/2 ~ \divisioMinima
g4 f2 ees2*3/2 d2 c2*4/2 d2*3/4 g2*3/2 ~ g4 \divisioMaior
ees2 d2 c2*3/2 ~ c2 g,2*4/2 ~ g,2 ~ g,4 \divisioMaxima
bes,2 d2*3/2 c2 ~ \divisioMinima
c2 d2*5/2 ~ d2 c2 ~ c2*7/4 bes,2*11/4 ~ bes,2 aes,2 ees2 ~ ees4 \finalis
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
        "Gradual"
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
