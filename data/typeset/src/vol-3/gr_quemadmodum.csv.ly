\version "2.26.0"
\include "gregorian.ly"
\include "noh2.ily"


%Page reference: page iii.191
%(volume.page)

global = {
 \key c \dorian
 \cadenzaOn 
}

\header {
  title = \markup \center-column {"Quemadmodum" \vspace #1 }
  tagline = ""
  composer = ""
}

\paper {
 #(include-special-characters)
  oddHeaderMarkup = \markup \fill-line {
    \line {}
    \center-column {
      \if \on-first-page     " "
      \unless \on-first-page "Quemadmodum"
    }
    \line { \if \should-print-page-number \fromproperty #'page:page-number-string }
  }
  evenHeaderMarkup = \markup \fill-line {
    \line { \if \should-print-page-number \fromproperty #'page:page-number-string }
    \center-column { "Quemadmodum" }
    \line {}
  }
}

chantText = \lyricmode {
Quem -- ád -- mo -- dum 
\set stanza = " * " de -- sí -- de -- rat cer -- _ _ _ vus 
ad fon -- _ tes a -- quá -- _ _ _ _ _ _ _ _ rum: 
i -- _ ta de -- sí -- de -- rat á -- ni -- ma me -- _ a 
ad te, De -- _ us. _ _ _ 
\set stanza = "℣. " 
Si -- tí -- vit _ _ _ _ _ _ _ _ _ _ _ 
á -- ni -- ma me -- _ a _ _ 
ad De -- _ _ _ um for -- _ _ _ _ _ _ _ _ tem, 
\set stanza = " * " 
vi -- vum. _ _ _ _ _ }

chantMusic = {
 % The word slots count a tied slur group as its own group.
 \set melismaBusyProperties = #'(melismaBusy slurMelismaBusy beamMelismaBusy completionBusy)
\tieDown   c'4 ees'4 ( ees'4 f'4) ees'4 ees'4 \divisioMinima
 ees'4 f'4 ( g'4 f'4 g'4) f'4 ( ees'4) ees'4 ( ees'4 g'4 f'4) ees'4 ( ees'4) ees'4 ( c'4 bes4) c'4 ( ees'4 ees'4) g'4 ( f'4 g'4 ees'4) ees'4 \divisioMaior
 g'4 bes'4 ( g'4) bes'4 ( bes'4 bes'4) bes'4 bes'4 c''4 ( bes'4.) a'4 ( bes'4 a'4 g'4.) c''4 ( bes'4) ~ bes'4 ( bes'4) ~ bes'4 ( g'4 f'4) g'4 ( f'4) g'4 bes'4 ( bes'4) c''4 ( bes'4 a'4) bes'4 \divisioMaxima
 g'4 bes'4 ( bes'4 c''4) bes'4 bes'4 bes'4 bes'4 bes'4 ( c''4 g'4) g'4 g'4 g'4 ( f'4 g'4)  g'4. ees'4 ( f'4 g'4 aes'4) g'4 ( f'4 g'4) \divisioMaior
 bes'4 ( bes'4 \once \tweak #'font-size #-4 g' ) bes'4 ( bes'4) g'4 ( f'4) ~ f'4 ( ees'4 f'4) ees'4 ( f'\prall g'4 f'4 g'4) bes'4 ( bes'4 g'4 ees'4 f'\prall g'4 f'4) g'4 ( bes'4 g'4 g'4) ees'4 ( f'4 ees'4) \finalis
  bes'4 c''4 ( bes'4) bes'4 ( bes'4 a'4 g'4.) c''4 ( a'4) bes'4 ( c''4 a'4.) bes'4 ( c''4 bes'4.) ~ bes'4 ( c''4 bes'4 a'4 f'4 g'4) ~ g'4 ( g'4) \divisioMinima
  g'4 ( g'4 g'4) ~ g'4 ( g'4 g'4) ~ g'4 ( bes'4) c''4 ( bes'4) aes'4 ( aes'4) f'4 ( g'4 f'4) \divisioMaior
  g'4 ( aes'4 bes'4) aes'4 g'4 ( f'4) g'4 bes'4 ( bes'4 bes'4) bes'4. g'4 ( bes'4 g'4 g'4) ees'4 ( f'4 ees'4) \divisioMaxima
 ees'4 g'4 ( ees'4 g'4 f'4 ees'4.) g'4 ( ees'4) f'4 ( g'4 a'\prall bes'4) ~ bes'4 ( c''4) bes'4 \divisioMinima
 c''4 ( bes'4.) a'4 ( bes'4 a'4 g'4.) c''4 ( bes'4) ~ bes'4 ( bes'4) ~ bes'4 ( g'4 f'4) g'4 ( f'4) g'4 bes'4 ( bes'4) c''4 ( bes'4 a'4) bes'4 \divisioMaior
 bes'4 ( c''4 bes'4 g'4) g'4 ees'4 ( f'4) g'4 bes'4 ( bes'4) c''4 ( d''4 a'4 bes'4 g'4.)  f'4 ( aes'4 g'4 ees'4) \finalis

}

altoMusic = {
r4 g2*5/2 ~ \divisioMinima
g4 bes2*6/2 ~ bes2*4/2 g2 ~ g2*3/2 c'2*3/2 d'2*4/2 bes4 ~ \divisioMaior
bes4 ees'2 f'2*5/2 d'2*5/4 ~ d'2*9/4 g'2 f'2 ees'2*3/2 ~ ees'2*3/2 f'2*5/2 ~ f'4 \divisioMaxima
r4 d'2*5/2 ~ d'2 ~ d'2*3/2 ~ d'2 ees'2*3/2 c'2*11/4 d'2*3/2 \divisioMaior
ees'2*3/2 d'2*3/2 c'2*4/2 bes2 ~ bes2*3/2 ~ bes2*3/2 ees'2*4/2 d'2*4/2 bes2*3/2 r4 g'2 f'2*9/4 g'2 ~ g'2*7/4 d'2*7/4 ~ d'2*6/2 ~ d'2 g'2*3/2 f'2*3/2 ees'2*4/2 ~ ees'2 d'2*3/2 c'2*7/2 d'2*3/2 ~ d'2*3/4 ~ d'2*4/2 bes2*3/2 \divisioMaxima
r4 c'2*11/4 ees'2 ~ ees'2*3/2 f'2*4/2 \divisioMinima
d'2*5/4 ~ d'2*9/4 g'2 f'2 ees'2*3/2 ~ ees'2*3/2 f'2*5/2 ~ f'4 \divisioMaior
d'2*5/2 ees'2*3/2 f'2 ~ f'2*3/2 d'2*5/4 bes2*3/2 ~ bes4 \finalis
}

tenorMusic = {
r4 ees2*5/2 ~ \divisioMinima
ees4 d2*6/2 ees2*4/2 ~ ees2 f2*3/2 g2*3/2 bes2*4/2 g4 ~ \divisioMaior
g4 ~ g2 f2*5/2 g2*5/4 ~ g2*9/4 ~ g2 ~ g2 ~ g2*3/2 bes2*3/2 ~ bes2*5/2 ~ bes4 \divisioMaxima
r2*6/2 a2 c'2*3/2 bes2 ~ bes2*3/2 aes2*11/4 bes2*3/2 ~ \divisioMaior
bes2*3/2 ~ bes2*3/2 aes2*4/2 g2 ~ g2*3/2 f2*3/2 bes2*4/2 ~ bes2*4/2 g2*3/2 r4 ees'2 d'2*9/4 ees'2 d'2*7/4 ~ d'2*7/4 c'2*6/2 bes2 g2*3/2 ~ g2*3/2 ~ g2*4/2 f2 ~ f2*3/2 ees2*7/2 f2*3/2 g2*3/4 bes2*4/2 g2*3/2 \divisioMaxima
r4 g2*11/4 ~ g2 bes2*3/2 ~ bes2*4/2 \divisioMinima
g2*5/4 ~ g2*9/4 ~ g2 ~ g2 ~ g2*3/2 bes2*3/2 ~ bes2*5/2 ~ bes4 ~ \divisioMaior
bes2*5/2 ~ bes2*3/2 ~ bes2 ~ bes2*3/2 ~ bes2*5/4 aes2*3/2 g4 \finalis
}

bassMusic = {
r4 c2*5/2 ~ \divisioMinima
c4 bes,2*6/2 g,2*4/2 c2 ~ c2*3/2 ~ c2*3/2 bes,2*4/2 ees4 ~ \divisioMaior
ees4 c2 d2*5/2 g2*5/4 f2*9/4 ees2 d2 c2*3/2 ~ c2*3/2 d2*5/2 ~ d4 \divisioMaxima
g4 ~ g2*5/2 ~ g2 ~ g2*3/2 ~ g2 ~ g2*3/2 aes2*11/4 r2*3/2 \divisioMaior
g2*3/2 ~ g2*3/2 aes2*4/2 r2 ees2*3/2 d2*3/2 c2*4/2 bes,2*4/2 ees2*3/2 r2*15/4 c'2 g2*7/4 ~ g2*7/4 ~ g2*6/2 ~ g2 ees2*3/2 d2*3/2 c2*4/2 ~ c2 bes,2*3/2 ~ bes,2*7/2 ~ bes,2*3/2 ~ bes,2*3/4 ~ bes,2*4/2 ees2*3/2 ~ \divisioMaxima
ees4 ~ ees2*11/4 c2 ~ c2*3/2 d2*4/2 \divisioMinima
g2*5/4 f2*9/4 ees2 d2 c2*3/2 ~ c2*3/2 d2*5/2 ~ d4 \divisioMaior
g2*5/2 c2*3/2 d2 bes,2*3/2 ~ bes,2*5/4 ees2*3/2 ~ ees4 \finalis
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
