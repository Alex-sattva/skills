# The story

The film works because of its story structure, not its shaders. Write this part first and get the user to agree
to it before any code.

## The shape

1. **Follow one concrete thing through the whole process.** Not "how language models work", but one tired
   person's question at 3:07 AM, from their thumb to the answer and back. The thing you follow is the camera's
   reason to move. Good subjects: a question, a payment, a parcel, a drop of rain, a heartbeat, a photo being
   uploaded, a vaccine dose.
   **Keep it present, not printed.** The viewer should feel the same thing travelling through nearly every
   scene. Show its actual words or form in only a few key places, often the first scene, two or three turning
   points and the ending. Everywhere else it travels as a stand-in the viewer learns early: a warm pulse, a
   spark, a coloured thread. The original shows the question's words on the phone, as tokens and as words being
   weighed. Between those, it is a pulse of radio, then light in a cable. Printing the same sentence in every
   scene turns a thread into a refrain.
   For a history told as a journey, the same rule holds: carry one object through every era. A film about how
   computers grew up follows one question, punched on a card in 1955, typed at a terminal in 1965, typed at
   home in 1977, then travelling as light. Without it, a history film becomes a slideshow of eras.
   **When there is no journey**, don't force one. A pitch, a results review or a set of separate ideas has
   nothing that travels. Use a recurring object instead (see "Moves from the deck"): something that comes back
   three or four times and pays off at the end. Or use nothing, and let the meter and the style hold it together.
2. **A meter that runs through every scene.** Here it is a clock in the corner, like a timecode: 0.000 s in the
   bedroom, 0.004 s leaving the phone, 0.071 s at the data centre, 0.800 s when the answer is back. The meter
   turns a list of scenes into one journey, and its smallness is the point. Other meters: distance travelled,
   money left, temperature, altitude, a count. Set it per scene with `clock: [from, to]`. Stop it (it turns
   warm) when time stops mattering.
3. **Start and end in the same human place.** Scene 1 is the dark bedroom at 3:07 AM. Scene 13 is the same room at
   3:08 AM at first light, with the phone laid face down. The machine is the middle; the person is the frame.
4. **Zoom out once, near the end.** After one journey, show it happening everywhere at once (scene 12: the night
   Earth, about 29,000 questions every second). Scale lands only after the single case is understood.
5. **If the film argues something, say it early.** State the thesis in the first scene or two, in plain words,
   and let the middle prove it. Land it fully by about a third of the way in, then pay it off near the end. A
   thesis that first appears two thirds of the way through turns everything before it into a list.
6. **Save the closing image.** The image the film ends on (the zoom out, the home scene) appears only there.
   A history film that showed the whole night globe in its middle took the surprise out of the same globe at
   its end.
7. **End by handing it to the viewer.** Scene 14 is black, two lines, silence, then an input that says "your
   turn", and "Nothing left this page." The viewer becomes the person in scene 1.

## The copy

- One line per scene, as a plain sentence a twelve-year-old can follow. "First, your words become numbers."
- At most one small line under it: one fact in about twelve words, with no parentheses, no source and no
  instruction ("Words that mean similar things live close together."). Sources go in `film.json` `sources`, and
  interactive scenes invite the gesture with the picture and the engine's touch mark (`references/type.md`).
- One warm italic word per line at most, marked `*word*`. It carries the line's turn: "meaning is a *place.*"
- Concrete numbers, rounded and sourced: "About 200,000 km every second", "126 layers and 405 billion
  settings", "About 128,000 options. Every single time."
- Honest corrections are allowed and charming: "That was *one* word." then "Strictly, one token. Close enough."
- Vary how lines start. No more than two lines in the whole film start with the same word. Six lines that
  start with "Then" read as a list, however good each one is.
- Text never covers the subject. Choose a position per beat (`bl` low-left default, `c`, `tl`, `br`) and use the
  soft dark scrim behind it.
- Short scenes: 9–17 seconds each, the line arriving 1–2 s in, "next" pulsing about 1.5 s before the end.

## Interactive scenes

Make a few scenes touchable, roughly one in four, each with one obvious gesture tied to the idea:

- Scene 6 "Meaning is a place": a galaxy of words where distance is meaning. Drag to orbit, wheel or pinch to fly.
  With no input it tours the question's own neighbourhoods.
- Scene 7 "Attention": tap a word and see which other words it looks at.
- Scene 9 "The dice": a temperature slider, from "careful" to "wild", reshapes a landscape of probability bars.
- Scene 14: type a line of your own.

An interactive scene must also play well untouched (autoplay, people who just press space). Call
`k.ui.interacted()` when the viewer does something.

## The beat sheet

Before any code, write a table like this and agree it with the user:

| # | name | label | clock (s) | dur | line | small line | the carried thing | hero image | how we get here | touch |
|---|---|---|---|---|---|---|---|---|---|---|

- **the carried thing:** where the followed thing is in this scene, and whether it is shown in full or as its
  stand-in ("the question, punched into the card: words" or "a warm spark rising from a phone: stand-in").
  Leave it blank in at most two scenes.
- **hero image:** the one picture that explains the line with the words hidden ("a room-sized wall of glowing
  tubes, a person dwarfed in front"). If you can't name it in one phrase, the scene isn't ready.
- **how we get here:** the cut into this scene: `push` (deeper), `handoff` (a screen or object in the old scene
  opens into this place; name it), `match` (the same shape carries across; name it), or `pullback` (we back out
  to a bigger place). At least a third are not `push`.

Above the table, write one line of **style**: what everything is made of ("glowing, light-drawn machines in a
dark world; solid lit objects only for furniture"). Every scene follows it. Mixed styles (glowing outlines here,
lit solid objects there, flat interface, then thin line art) read as several films.

### Story checks (run them before showing the sheet)

1. If the story is a journey, the carried thing is named in all but at most two rows, and its words or form
   are readable in only a few of them (marked in the row). If it isn't a journey, this check is skipped.
2. The thesis, if there is one, is stated by scene 2 and fully landed by about a third of the way in.
3. Every hero image is one phrase, and explains the line on its own.
4. At least a third of the cuts are `handoff`, `match` or `pullback`, and each names what it uses.
5. No more than two lines start with the same word.
6. The closing image does not appear earlier.
7. One style line, and no row that breaks it.


The worked example, "The Longest Second":

| # | name | label | clock | dur | line | small | touch |
|---|---|---|---|---|---|---|---|
| 1 | 3:07 AM | YOUR ROOM | 0 | 14 | "3:07 AM." then "Stop. Let's slow this *down.*" | Everything that happens next takes less than a second. | |
| 2 | The send | THE AIR | 0 → .004 | 9 | Your question leaves as a radio wave. | | |
| 3 | The sea floor | THE SEA FLOOR | .004 → .071 | 11 | Then as light, through a glass thread on the ocean floor. | About 200,000 km every second. | |
| 4 | The building | THE BUILDING | .071 → .074 | 10 | It arrives in a building that hums like a city. | | |
| 5 | Words become numbers | INSIDE THE CHIP | .074 → .081 | 10 | First, your words become numbers. | Thousands of numbers for every word. | |
| 6 | Meaning is a place | INSIDE THE MODEL | .081 → .110 | 13 | In here, meaning is a *place.* | Words that mean similar things live close together. Drag to look around. | drag, zoom |
| 7 | Attention | ATTENTION | .110 → .290 | 13 | Every word looks at every other word. | That's how it works out what you mean. Tap a word. | tap |
| 8 | The descent | | .290 → .705 | 11 | Then it passes through layer after layer. Each one understands a little more. | One big open model has 126 layers and 405 billion settings. | |
| 9 | The dice | THE LAST LAYER | .705 → .724 | 13 | It doesn't know the answer. It weighs its whole vocabulary and picks one word. | About 128,000 options. Every single time. | slider |
| 10 | One word | THE WAY BACK | .724 → .8 | 11 | That was *one* word. | Strictly, one token. Close enough. | |
| 11 | The hyperlapse | | .8 (stopped) | 17 | The answer is *212* words. | | |
| 12 | Night Earth | EARTH | .8 (stopped) | 11 | Right now it's doing this for about *29,000* people every second. | ChatGPT alone. 2.5 billion messages a day, 2025. | |
| 13 | 3:08 AM | YOUR ROOM | .8 (stopped) | 13 | 3:08 AM. | | |
| 14 | Black | | hidden | 40 | two lines: "It's still sand." "But it *stayed up* with you." | then "your turn" | type |

That example predates the new columns. Here is one that has them: the second cut of "The Long Rhyme", a
history of computers that argues language models today are where computers were in the 1960s. Its carried
thing is the viewer's question. Its words appear only in rows marked *words*; elsewhere it is warm light.

Style: real objects in the dark, lit warm by their own screens and lamps; the machine's insides in cool light.

| # | line (shortened) | the carried thing | hero image | how we get here |
|---|---|---|---|---|
| 1 | Tonight you asked a machine something in plain *English.* | typed on a laptop: *words* | the laptop on a dark desk | — |
| 2 | The first computers filled whole *rooms.* | absent: no one could ask it anything | a wall of glowing tubes | push |
| 3 | To ask it a question, you punched it into cards, and *waited.* | punched into the front card: *words* | the card, then a clock running all night | push |
| 4 | By the sixties, many people shared one giant machine through *terminals.* | typed on one terminal: *words* | the core and its ring of terminals | handoff, out of the printout |
| 5 | Then it shrank onto a chip, and came *home.* | on the home computer's screen: *words* | the home computer, filling the frame | match, on the glowing core |
| 6 | Windows and a mouse meant *everyone* could use it. | a warm line in a document window | the windowed desktop | handoff, out of that screen |
| 7 | Soon it fit in your pocket, and the work moved to the *cloud.* | a warm spark from a phone | night Earth from low orbit, never the whole globe | pullback |
| 8 | In 2022, a machine learned to answer in plain *English.* | its tokens: *words* | the words landing in a galaxy of meaning | push |
| 9 | But look where it *lives.* / We're back in *1965.* | one warm thread into the data centre | today's data centre with the 1965 mainframe over it | pullback, out of the model |
| 13 | It ends up *everywhere.* | one warm spark among countless lights | the whole globe, its only appearance | pullback |
| 14 | Someone, somewhere, asks it a *question.* | spoken aloud: *words* | the desk from scene 1, years later | handoff, out of the spark |

Notice the rhythm: two quiet human scenes, a fast physical journey (air, sea, building), the slow conceptual
middle where the touchable scenes sit, the way back, a time-lapse, the zoom out, home, silence.

## Shared copy

Put every piece of text the story reuses in one place in the engine (`k.QUESTION`, its words, its tokens with
their leading spaces, the full answer). Scenes read them from the kit. Then the question on the phone in scene 1,
the tokens in scene 5 and the words in scene 7 can never disagree.

## Reuse sets

Some places come back. The first scene that needs one defines it on `k.shared` and later scenes reuse it:

- the bedroom, the phone and the chat screen (scenes 1, 2, 13)
- the night globe and arc ribbons (scenes 3, 12). Scene 3 sees only a strip of the sea floor and a curve of
  coast; the whole globe is saved for scene 12
- token chips and number columns (scenes 5, 14), the gradient backdrop (scenes 5, 6, 7)
- the glass floor stack and light pillars (scenes 8, 11), the bar geometry (scenes 9, 11), the attention arcs
  (scenes 7, 14)

Returning to a set the viewer already knows is cheaper to build and reads as a callback.

## Moves from the deck

"The Last Boring Slide" adds a few story moves that work in either mode:

- **Start in the wrong register, then break it.** Open as the dullest possible version (a stock slide, a template,
  Arial) and let it fall apart into the real thing. End in the dull register again, with one small twist (the
  question slide tilts by one degree). The contrast is the payoff.
- **Put the argument in the camera.** Do not chart "a one-degree error grows". Fly along the one-degree line past
  10 m, the Moon and the nearest star on a log-distance ride, with plain callouts ("The Moon: 6,700 km").
- **Let the picture be the data.** A fan with 26 blades beside a one-blade sliver for "26 % versus under 1 %". Dominoes
  each 1.5 times bigger than the last, until step 30 is 1.28 km tall.
- **A recurring object.** The Figma-style selection box appears all through the deck: hunting a star, wrapping "What
  do you want?", marking "You are here". The ending quotes the opening.
- **The corner meter can carry a joke.** The deck's page numbers run in Fibonacci (233, 610, 1,597), quietly echoing
  the talk's theme of growth. A film's clock and a deck's page counter do the same job.
- **A recap that reuses the real thing.** Hang the last frame of every scene on one curve and ride back down it.
- **Be honest in small print.** Mark illustrations as illustrations, round numbers, and put caveats and sources in
  the notes ("Be honest about the error bars").
- **Small, recoverable interactions.** A divider the viewer can drag relaxes back to its scripted place after 2.6 s or
  at the next beat, so a presenter can ignore it entirely.
