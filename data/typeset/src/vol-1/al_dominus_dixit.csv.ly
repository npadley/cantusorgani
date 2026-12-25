\version "2.26.0"
\include "gregorian.ly"
\include "noh2.ily"


%Page reference: page i.52
%(volume.page)

global = {
 \key f \mixolydian
 \cadenzaOn 
}

\header {
  title = \markup \center-column {"Dominus dixit" \vspace #1 }
  tagline = ""
  composer = ""
}

\paper {
 #(include-special-characters)
  oddHeaderMarkup = \markup \fill-line {
    \line {}
    \center-column {
      \if \on-first-page     " "
      \unless \on-first-page "Dominus dixit"
    }
    \line { \if \should-print-page-number \fromproperty #'page:page-number-string }
  }
  evenHeaderMarkup = \markup \fill-line {
    \line { \if \should-print-page-number \fromproperty #'page:page-number-string }
    \center-column { "Dominus dixit" }
    \line {}
  }
}

chantText = \lyricmode {
Al -- le -- _ lú -- _ ia, _ 
\set stanza = " * " 
al -- le -- _ lú -- _ ia. _ 
_ _ _ _ _ _ _ 
\set stanza = "℣. " 
Dó -- _ mi -- nus di -- xit ad _ _ _ me: 
Fí -- li -- us me -- us es _ _ _ _ tu, 
e -- go hó -- _ _ _ _ _ _ _ _ _ _ _ di -- e 
\set stanza = " * " 
gé -- nu -- i _ te. _ _ _ _ _ _ _ _ _ _ _ _ }

chantMusic = {
 % The word slots count a tied slur group as its own group.
 \set melismaBusyProperties = #'(melismaBusy slurMelismaBusy beamMelismaBusy completionBusy)
\tieDown  ees'4 ( f'4 g'4) g'4 ( f'4) g'4 ( a'\prall bes'4 a'4) g'4 ( bes'4) bes'4 ( bes'4) bes'4 ( c''4 bes'4 g'4) ~ g'4 ( f'4) \divisioMaior
 ees'4 ( f'4 g'4) g'4 ( f'4) g'4 ( a'\prall bes'4 a'4 ) \forceBreak
g'4 ( bes'4) bes'4 ( bes'4) bes'4 ( c''4 bes'4 g'4) ~ g'4 ( f'4) \divisioMaior
 a'4 ( bes'4.) f'4 ( g'4 f'4 ees'4.) g'4 ( a'\prall bes'4) ~ bes'4 ( a'4) f'4 ( bes'4 g'4) a'4 ( g'4) ~ g'4 ( f'4) \finalis \forceBreak

 bes'4. a'4 ( c''4 bes'4) bes'4 bes'4 bes'4 ( a'4) a'4 a'4 ( bes'4 c''4) ~ c''4 ( bes'4 g'4) bes'4 ( g'4) a'4 ( bes'4) a'4 \divisioMaior
 a'4 a'4 ( g'4) bes'4 ( d''4 c''4) bes'4 \forceBreak
 a'4 ( bes'4) g'4 ( f'4) bes'4 ( bes'4 a'4 f'4.)  g'4 ( aes'4 g'4 ees'4.) f'4 ( aes'4 g'4 f'4) g'4 ( f'4) f'4 \divisioMaxima
 f'4 ( g'4 f'4 bes'4) bes'4 \divisioMinima
 bes'4 ( g'4 bes'4 a'4 f'4. ) \forceBreak
g'4 ( bes'4 g'4 ees'4.)  aes'4 ( g'4 f'4 g'4) bes'4 ( bes'4 bes'4) c''4 ( d''4 bes'4 g'4) \divisioMinima
 aes'4 ( c''4 aes'4) c''4 ( bes'4 aes'4) bes'4 ( f'4.)  g'4 ( f'4) aes'4 ( f'4.) aes'4 ( g'4 f'4) g'4 ( ees'4 ) \forceBreak
f'4 ( ees'4) ees'4 \divisioMaior
 g'4 ( ees'4 f'4) f'4 ( g'4) bes'4 ( a'4) bes'4 ( g'4 bes'4) a'4 ( bes'4 g'4 f'4) \divisioMinima
 ees'4 ( g'4) bes'4 ( g'4 f'4.) ees'4 ( g'4 a'\prall bes'4 a'4 ) \forceBreak
bes'4 ( a'4 g'4 a'4.) f'4 ( a'4 g'4) a'4 ( f'4 ees'4) f'4 ( g'4 f'4) \divisioMinima
  bes'4 ( bes'4 g'4 f'4) g'4 ( aes'4 f'4 ees'4.)  bes'4 ( bes'4 g'4 f'4) g'4 ( a'4 g'4) ~ g'4 ( f'4) \finalis

}

altoMusic = {
r2*3/2 d'2 ~ d'2*4/2 ~ d'2 g'2 f'2*3/2 d'2*3/2 \divisioMaior
bes2*3/2 c'2 d'2*4/2 ees'2 ~ ees'2 f'2*3/2 c'2 ~ c'4 \divisioMaior
d'2*5/4 c'2*9/4 ees'2 f'2*3/2 ~ f'2 d'2 c'2 ~ c'4 \finalis
f'2*13/4 ~ f'2*3/2 g'2 ~ g'2*4/2 ~ g'2 ~ g'2 ~ g'4 \divisioMaior
f'4 d'2 ~ d'2*4/2 ~ d'2*4/2 f'2*3/2 ~ f'2*3/4 ees'2*9/4 ~ ees'2*4/2 d'2*3/2 \divisioMaxima
c'2*5/2 \divisioMinima
bes2*4/2 c'2*3/4 d'2*9/4 ees'2*4/2 f'2*3/2 ~ f'2*4/2 ~ \divisioMinima
f'2*3/2 ~ f'2*3/2 ~ f'2*5/4 bes2 ees'2*5/4 ~ ees'2*3/2 d'2 bes2 ~ bes4 \divisioMaior
c'2*3/2 ees'2 f'2 ~ f'2*3/2 ~ f'2*4/2 \divisioMinima
ees'2 d'2 ~ d'2*3/4 ees'2*5/2 f'2*3/2 ~ f'2*3/4 c'2*3/2 bes2*3/2 c'2*3/2 bes2*4/2 ~ bes2*3/2 ~ bes2*3/4 ees'2*4/2 ~ ees'2 c'2 ~ c'4 \finalis
}

tenorMusic = {
r2*3/2 bes2 ~ bes2*4/2 ~ bes2 ~ bes2 ~ bes2*3/2 a2*3/2 \divisioMaior
g2*3/2 ~ g2 ~ g2*4/2 ~ g2 c'2 bes2*3/2 ~ bes2 a4 \divisioMaior
g2*5/4 ~ g2*9/4 bes2 c'2*3/2 bes2 ~ bes2 ~ bes2 a4 \finalis
d'2*13/4 ~ d'2*3/2 ~ d'2 ~ d'2*4/2 ~ d'2*4/2 ~ d'4 ~ \divisioMaior
d'4 bes2 ~ bes2*4/2 ~ bes2*4/2 d'2*3/2 c'2*3/4 bes2*3/2 g2*3/4 aes2*4/2 bes2*3/2 \divisioMaxima
d'2*5/2 ~ \divisioMinima
d'2*4/2 ~ d'2*3/4 f2*3/2 c2*3/4 ees2*4/2 d2*3/2 bes2*4/2 \divisioMinima
c'2*3/2 g2*3/2 f2*5/4 ees2 ~ ees2*5/4 f2*3/2 ~ f2 aes2 g4 \divisioMaior
ees2*3/2 g2 ~ g2 f2*3/2 bes2*4/2 \divisioMinima
g2 ~ g2 a2*3/4 bes2*5/2 ~ bes2*3/2 c'2*3/4 bes2*3/2 g2*3/2 a2*3/2 f2*4/2 ees2*3/2 g2*3/4 ~ g2*4/2 bes2 ~ bes2 a4 \finalis
}

bassMusic = {
r2*5/2 a2*4/2 g2 ees2 d2*3/2 ~ d2*3/2 \divisioMaior
g,2*3/2 a,2 bes,2*4/2 c2 ~ c2 d2*3/2 f2 ~ f4 \divisioMaior
bes,2*5/4 c2*9/4 ~ c2 d2*3/2 ~ d2 ees2 f2 ~ f2*15/4 c'2*3/2 bes2 a2*4/2 g2*4/2 d'4 \divisioMaior
r2*3/2 a2*4/2 g2*4/2 d2*3/2 ~ d2*3/4 ees2*3/2 ~ ees2*3/4 c2*4/2 bes,2*3/2 \divisioMaxima
r2*5/2 \divisioMinima
g,2*4/2 a2*3/4 d2*3/2 c2*3/4 ~ c2*4/2 d2*3/2 ~ d2*4/2 ~ \divisioMinima
d2*3/2 ~ d2*3/2 ~ d2*5/4 ~ d2 c2*5/4 ~ c2*3/2 bes,2 ees2 ~ ees4 \divisioMaior
c2*3/2 ~ c2 d2 ~ d2*3/2 ~ d2*4/2 \divisioMinima
c2 bes,2 ~ bes,2*3/4 c2*5/2 d2*3/2 ~ d2*3/4 f2*3/2 ~ f2*3/2 ~ f2*3/2 d2*4/2 ees2*3/2 ~ ees2*3/4 c2*4/2 ~ c2 f2 ~ f4 \finalis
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
        "Alleluia"
        "VIII"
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
