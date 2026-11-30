# On-screen type

Words on screen are where a film most easily looks generated. The usual tells: five type styles in one frame,
letter-spaced monospace capitals on every label, small lines that explain, cite and instruct at once, callouts
stacked like a dashboard tooltip, straight quotes, and "click or press space". Premium title design does the
opposite: two faces, few words, sentence case, and nothing on screen that the picture already says.

## The two faces

- **The serif speaks.** The line of each scene, the loader's title and any quoted title (a book, a film) are set
  in the serif (`--f-line`, Newsreader in the template), with the one warm italic word.
- **Inter carries everything small.** The meter, its label, the small line, callouts, labels in the world,
  the help card and the loader's buttons are set in Inter (`--f-small`, `k.FONT.sans`), in sentence case.
- **Mono only inside the world.** A monospace face is for text that sits on a machine's screen in the scene (a
  terminal, a printout, a 1977 home computer). Never for the meter, labels or controls.
- No third face, no letter-spaced capitals, no bold except Inter 500 for a number.

## The small things

- **The meter label** is two or three words in sentence case: "The data centre", not "THE DATA CENTRE".
- **The small line** is one fact in at most about twelve words. No parentheses, no source, no instruction.
  "About 280 times cheaper in two years." Sources go in `film.json` `sources`, which the help card lists.
- **No instructions on screen.** An interactive scene shows the engine's touch mark (a warm dot with a ripple
  beside the nav) until the viewer touches it. The scene itself should invite the gesture: a handle that
  breathes, a slider thumb that nudges. The nav has no words: a back arrow and a ring with an arrow.
- **A callout is a number and a few words.** "$0.10" in Inter, and under it "per million tokens, August 2024".
  Two lines at most. Never stack a third line of explanation under it.
- **Labels in the world** use `k.text.mesh(…, { font: k.FONT.sans })` or `k.text.labels`, at least about 14 CSS
  pixels tall on a phone, and are rendered at enough pixels to stay sharp (`px: 128` or more for small text).
  Fewer is better: label the one thing the eye needs, not everything.
- **Punctuation is typographic.** The engine turns straight quotes in lines and small lines into curly ones
  (`k.typo(str)` does the same for a scene's own DOM and canvas text). Use real dashes and "…".

## The check

On the contact sheet, count the type styles in each frame (face × size × weight × colour that differ in kind):
more than four fails. Count the words outside the line: more than about twenty fails. Any letter-spaced
capitals, any source in brackets, any sentence that tells the viewer what to do fails.
