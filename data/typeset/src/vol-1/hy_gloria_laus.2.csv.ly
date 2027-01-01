\version "2.26.0"
\include "gregorian.ly"
\include "noh2.ily"


%Page reference: page i.305
%(volume.page)

global = {
 \key a \minor
 \cadenzaOn 
}

\header {
  title = \markup \center-column {"" \vspace #1 }
  tagline = ""
  composer = ""
}

\paper {
 #(include-special-characters)
  oddHeaderMarkup = \markup \fill-line {
    \line {}
    \center-column {
      \if \on-first-page     " "
      \unless \on-first-page ""
    }
    \line { \if \should-print-page-number \fromproperty #'page:page-number-string }
  }
  evenHeaderMarkup = \markup \fill-line {
    \line { \if \should-print-page-number \fromproperty #'page:page-number-string }
    \center-column { "" }
    \line {}
  }
}

chantText = \lyricmode {
Gló -- ri -- a, laus, et ho -- nor, ti -- bi sit Rex Chri -- ste Red -- ém -- ptor:
Cu -- i pu -- e -- rí -- le de -- cus prom -- psit Ho -- sán -- na pi -- um.
Gló -- ri -- a, laus, et ho -- nor, ti -- bi sit Rex Chri -- ste Red -- ém -- ptor:
Cu -- i pu -- e -- rí -- le de -- cus prom -- psit Ho -- sán -- na pi -- um.
"1 Is" -- ra -- el es tu Rex, Da -- ví -- dis et ín -- cly -- ta pro -- les: 
Nó -- mi -- ne qui in Dó -- mi -- ni, Rex be -- ne -- díc -- te, ve -- nis. }

chantMusic = {
\tieDown
% Chorus: Gloria, laus
 a'4 g'4 g'4 ( a'4) g'4 ( g'4) f'4 g'4 g'4 ( a'4) f'4 e'4 d'4 \divisioMinima
 g'4 g'4 e'4 \forceBreak
 g'4 g'4 ( g'4) f'4 \divisioMaxima
 f'4 ( a'4) a'4 a'4 a'4 ( g'4 f'4) g'4 g'4 ( a'4) f'4 ( e'4) d'4 ( f'4) \divisioMinima
 f'4 f'4 ( e'4) d'4 \forceBreak
 d'4 ( \once \tweak #'font-size #-4 c' ) e'4 ( f'4) d'4 d'4 \finalis
% Omnes: Gloria, laus
 a'4 g'4 g'4 ( a'4) g'4 ( g'4) f'4 g'4 g'4 ( a'4) f'4 e'4 d'4 \divisioMinima \forceBreak
 g'4 g'4 e'4 g'4 g'4 ( g'4) f'4 \divisioMaxima
 f'4 ( a'4) a'4 a'4 a'4 ( g'4 f'4) g'4 g'4 ( a'4) f'4 ( e'4) d'4 ( f'4) \divisioMinima \forceBreak
 f'4 f'4 ( e'4) d'4 d'4 ( \once \tweak #'font-size #-4 c' ) e'4 ( f'4) d'4 d'4 \finalis
% Chorus: verse 1
 a'4 g'4 a'4 a'4 ( b'\prall c''4) c''4 ( b'4) a'4 ( g'4) \divisioMinima \forceBreak

 g'4 ( a'4) c''4 c''4 ( d''4) c''4 c''4 ( \once \tweak #'font-size #-4 b' ) a'4 g'4 a'4 a'4 \divisioMaxima
 a'4 a'4 g'4 a'4 b'\prall ( c''4 ) \forceBreak
c''4 c''4 ( b'4) a'4 ( g'4) \divisioMinima
 g'4 ( a'4) c''4 c''4 ( d''4) c''4 ( b'4) a'4 g'4 ( a'4) a'4 \finalis

}

altoMusic = {
e'2 ~ e'2 r2*3/2 d'4 c'2 ~ c'2 r4 \divisioMinima
c'4 b2 c'4 ~ c'2*3/2 \divisioMaxima
f'2*3/2 e'4 ~ e'2*4/2 ~ e'2 r2 r2 \divisioMinima
c'4 ~ c'2 r4 r2 a2 ~ a2 \finalis
c'2 ~ c'2 a2*3/2 c'4 ~ c'2 ~ c'2 a4 \divisioMinima
b4 c'2 ~ c'4 ~ c'2 ~ c'4 \divisioMaxima
a2*3/2 ~ a4 c'2*4/2 ~ c'2 ~ c'2 ~ c'2 ~ \divisioMinima
c'4 a2 ~ a4 g2 ~ g2 ~ g4 f4 \finalis
e'2*3/2 ~ e'2*3/2 g'2 r2 \divisioMinima
e'2 ~ e'4 f'2*3/2 g'2 r2 e'2 \divisioMaxima
e'2*3/2 ~ e'2*3/2 ~ e'4 d'2 e'2 \divisioMinima
g'2 ~ g'4 f'2 e'2*3/2 d'2 e'4 \finalis
}

tenorMusic = {
c'2 ~ c'2 ~ c'2*3/2 b4 a2 ~ a2 ~ a4 ~ \divisioMinima
a4 g2 ~ g4 a2*3/2 \divisioMaxima
d'2*3/2 ~ d'4 c'2*4/2 ~ c'2 ~ c'2 d'2 \divisioMinima
a4 ~ a2 ~ a4 g2 ~ g2 ~ g4 f4 \finalis
e2 ~ e2 d2*3/2 e4 ~ e2 g2 f4 \divisioMinima
e4 ~ e2 ~ e4 ~ e2 f4 \divisioMaxima
r2*3/2 e4 ~ e2*4/2 f2 ~ f2 ~ f2 \divisioMinima
c4 ~ c2 ~ c4 a,2 ~ a,2 ~ a,2 \finalis
c'2*3/2 ~ c'2*3/2 d'2 ~ d'2 \divisioMinima
c'2 ~ c'4 ~ c'2*3/2 d'2 ~ d'2 c'2 \divisioMaxima
c'2*3/2 ~ c'2*3/2 a4 ~ a2 b2 \divisioMinima
c'2 a4 ~ a2 ~ a2*3/2 b2 c'4 \finalis
}

bassMusic = {
r2 b2 a2*3/2 ~ a4 ~ a2 g2 f4 \divisioMinima
e4 ~ e2 ~ e4 d2*3/2 \divisioMaxima
r2*3/2 r4 r2*4/2 b2 a2 d'2 \divisioMinima
r4 g2 f4 e2 c2 d2 \finalis
a,2 c2 d2*3/2 r4 c2 ~ c2 d4 ~ \divisioMinima
d4 c2 b,4 a,2 ~ a,4 \divisioMaxima
d2*3/2 ~ d4 c2*4/2 f,2 g,2 a,2 ~ \divisioMinima
a,4 g,2 f,4 e,2 c,2 d,2 \finalis
r2*3/2 a2*3/2 g2 b2 ~ \divisioMinima
b2 a4 ~ a2*3/2 g2 b2 c'2 \divisioMaxima
a2*3/2 g2*3/2 ~ g4 f2 e2 ~ \divisioMinima
e2 ~ e4 d2 a2*3/2 ~ a2 ~ a4 \finalis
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
        ""
        "0"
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
