# The story

The film works because of its story structure, not its shaders. Write this part first and get the user to agree
to it before any code.

## The shape

1. **Follow one concrete thing through the whole process.** Not "how language models work", but one tired
   person's question at 3:07 AM, from their thumb to the answer and back. The thing you follow is the camera's
   reason to move. Good subjects: a question, a payment, a parcel, a drop of rain, a heartbeat, a photo being
   uploaded, a vaccine dose.
2. **A meter that runs through every scene.** Here it is a clock in the corner, like a timecode: 0.000 s in the
   bedroom, 0.004 s leaving the phone, 0.071 s at the data centre, 0.800 s when the answer is back. The meter
   turns a list of scenes into one journey, and its smallness is the point. Other meters: distance travelled,
   money left, temperature, altitude, a count. Set it per scene with `clock: [from, to]`. Stop it (it turns
   warm) when time stops mattering.
3. **Start and end in the same human place.** Scene 1 is the dark bedroom at 3:07 AM. Scene 13 is the same room at
   3:08 AM at first light, with the phone laid face down. The machine is the middle; the person is the frame.
4. **Zoom out once, near the end.** After one journey, show it happening everywhere at once (scene 12: the night
   Earth, about 29,000 questions every second). Scale lands only after the single case is understood.
5. **End by handing it to the viewer.** Scene 14 is black, two lines, silence, then an input that says "your
   turn", and "Nothing left this page." The viewer becomes the person in scene 1.

## The copy

- One line per scene, as a plain sentence a twelve-year-old can follow. "First, your words become numbers."
- At most one small line under it: a fact, a number with its source and year, or an instruction for an
  interactive scene ("Drag to look around.", "Tap a word.").
- One warm italic word per line at most, marked `*word*`. It carries the line's turn: "meaning is a *place.*"
- Concrete numbers, rounded and sourced: "About 200,000 km every second", "126 layers and 405 billion
  settings", "About 128,000 options. Every single time."
- Honest corrections are allowed and charming: "That was *one* word." then "Strictly, one token. Close enough."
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

| # | name | label | clock (s) | dur | line | small line | what we see | touch |
|---|---|---|---|---|---|---|---|---|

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

Notice the rhythm: two quiet human scenes, a fast physical journey (air, sea, building), the slow conceptual
middle where the touchable scenes sit, the way back, a time-lapse, the zoom out, home, silence.

## Shared copy

Put every piece of text the story reuses in one place in the engine (`k.QUESTION`, its words, its tokens with
their leading spaces, the full answer). Scenes read them from the kit. Then the question on the phone in scene 1,
the tokens in scene 5 and the words in scene 7 can never disagree.

## Reuse sets

Some places come back. The first scene that needs one defines it on `k.shared` and later scenes reuse it:

- the bedroom, the phone and the chat screen (scenes 1, 2, 13)
- the night globe and arc ribbons (scenes 3, 12)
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
