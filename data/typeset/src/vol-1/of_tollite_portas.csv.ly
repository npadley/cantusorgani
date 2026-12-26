\version "2.26.0"
\include "gregorian.ly"
\include "noh2.ily"


%Page reference: page i.47
%(volume.page)

global = {
 \key fis \minor
 \cadenzaOn 
}

\header {
  title = \markup \center-column {"Tollite portas" \vspace #1 }
  tagline = ""
  composer = ""
}

\paper {
 #(include-special-characters)
  oddHeaderMarkup = \markup \fill-line {
    \line {}
    \center-column {
      \if \on-first-page     " "
      \unless \on-first-page "Tollite portas"
    }
    \line { \if \should-print-page-number \fromproperty #'page:page-number-string }
  }
  evenHeaderMarkup = \markup \fill-line {
    \line { \if \should-print-page-number \fromproperty #'page:page-number-string }
    \center-column { "Tollite portas" }
    \line {}
  }
}

chantText = \lyricmode {
Tol -- _ li -- te 
\set stanza = " * " por -- _ _ _ tas, prín -- _ ci -- pes, ve -- _ _ _ stras: 
et e -- le -- vá -- _ _ mi -- ni, 
por -- _ _ tæ æ -- ter -- ná -- _ les, 
et in -- tro -- í -- _ bit _ 
Rex _ gló -- ri -- æ. _ _ _ _ _ _ _ _ _ _ _ _ }

chantMusic = {
 % The word slots count a tied slur group as its own group.
 \set melismaBusyProperties = #'(melismaBusy slurMelismaBusy beamMelismaBusy completionBusy)
\tieDown  cis'4 ( e'4) fis'4 ( gis'4 fis'4) fis'4 fis'4  fis'4 ( gis'\prall a'4) b'4 ( gis'4) a'4 ( fis'4) ~ fis'4 ( \once \tweak #'font-size #-4 e' ) fis'4 \divisioMinima
 fis'4 a'4 ( a'4 a'4) a'4 a'4 ( cis''4 b'4 ) \forceBreak
b'4 ( a'4) ~ a'4 ( a'4) ~ a'4 ( fis'4 e'4) fis'4 ( gis'\prall a'4 fis'4) fis'4 \divisioMaxima
 fis'4 ( gis'4 e'4) a'4 a'4 ( b'4 fis'4) a'4 ( a'4 a'4) cis''4 ( b'4 a'4) ~ a'4 ( gis'4 fis'4 ) \forceBreak
gis'4 ( fis'4) fis'4 \divisioMaior
 fis'4 ( gis'\prall a'4) b'4 ( a'4) ~ a'4 ( gis'4 fis'4) fis'4 a'4 ( fis'4 a'4) e'4 ( fis'4 \once \tweak #'font-size #-4 e' ) a'4 ( b'4) d''4 ( cis''4 b'4) b'4 ( a'4) \divisioMaxima
 a'4 ( fis'4) a'4 ( b'4 ) \forceBreak
b'4 ( a'4) a'4 ( fis'4) b'4 ( a'4 gis'4 fis'4) fis'4 ( a'4 fis'4) ~ fis'4 ( e'4) \divisioMaior
 e'4 ( fis'4) a'4 ( a'4 b'4) cis''4 ( d''4 b'4 a'4) a'4 ( gis'4) a'4 ( a'4) a'4 ( fis'4) \divisioMinima \forceBreak

 a'4 b'4 ( a'4) ~ a'4 ( a'4) ~ a'4 ( a'4) ~ a'4 ( fis'4) b'4 ( a'4) gis'4 ( a'4 fis'4.) b'4 ( a'4) a'4 ( a'4) ~ a'4 ( e'4) fis'4. \finalis

}

altoMusic = {
cis'2*7/2 d'2*6/2 cis'2*3/2 ~ cis'4 ~ \divisioMinima
cis'4 d'2*4/2 e'2*3/2 fis'2 ~ fis'2 cis'2*3/2 ~ cis'2*4/2 ~ cis'4 \divisioMaxima
d'2*4/2 ~ d'2*3/2 e'2*5/2 ~ e'2*4/2 cis'2 ~ cis'4 ~ \divisioMaior
cis'2*4/2 ~ cis'2*5/2 ~ cis'2*3/2 e'2*3/2 ~ e'2 d'2*3/2 cis'2 \divisioMaxima
fis'2*4/2 e'2 d'2*6/2 ~ d'2 b2 ~ b4 \divisioMaior
cis'2 ~ cis'2*3/2 fis'2*4/2 e'2 cis'2 ~ cis'2 \divisioMinima
fis'2*3/2 e'2 ~ e'2 d'2*4/2 e'2*11/4 ~ e'2 cis'2 ~ cis'2*3/4 \finalis
}

tenorMusic = {
a2*7/2 gis2*6/2 b2*3/2 a4 ~ \divisioMinima
a4 ~ a2*4/2 ~ a2*3/2 ~ a2 b2 cis'2*3/2 b2*4/2 a4 \divisioMaxima
b2*4/2 a2*3/2 ~ a2*5/2 b2*4/2 ~ b2 a4 ~ \divisioMaior
a2*4/2 ~ a2*5/2 ~ a2*3/2 gis2*3/2 a2 ~ a2*3/2 ~ a2 ~ \divisioMaxima
a2*4/2 ~ a2 ~ a2*6/2 ~ a2 ~ a2 gis4 \divisioMaior
a2 ~ a2*3/2 ~ a2*4/2 cis'2 b2 a2 \divisioMinima
b2*3/2 ~ b2 a2 ~ a2*4/2 ~ a2*11/4 b2 gis2 a2*3/4 \finalis
}

bassMusic = {
fis2*7/2 ~ fis2*6/2 ~ fis2*3/2 ~ fis4 ~ \divisioMinima
fis4 b,2*4/2 cis2*3/2 d2 ~ d2 fis2*3/2 ~ fis2*4/2 ~ fis4 \divisioMaxima
b,2*4/2 ~ b,2*3/2 cis2*5/2 ~ cis2*4/2 fis2 ~ fis4 \divisioMaior
r2*4/2 gis2*5/2 fis2*3/2 ~ fis2*3/2 ~ fis2 ~ fis2*3/2 ~ fis2 \divisioMaxima
d2*4/2 cis2 b,2*6/2 d2 e2 ~ e4 \divisioMaior
r2 gis2*3/2 fis2*4/2 ~ fis2 ~ fis2 ~ fis2 \divisioMinima
d2*3/2 cis2 ~ cis2 b,2*4/2 cis2*11/4 ~ cis2 fis2 ~ fis2*3/4 \finalis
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
        "Offertory"
        "II"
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
