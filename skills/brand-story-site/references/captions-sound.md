# Captions, voice and sound

## Caption boxes

- A comic narration box: a paper fill, a 1.5 px ink border, and a hard 4 px offset shadow. Text is in the
  caption font, bold, uppercase, small (13 px), with wide tracking. The `*keyword*` is in the accent.
- Words arrive one by one: the first at 0.55 s, then one every 0.075 s. With a voiceover, each word appears
  at its spoken time instead.
- Position comes from `pos`. Put the box where the subject isn't: if the subject sits right, use `tl` or
  `bl`. On portrait phones, boxes run full width, at the top for `tl`/`tr` and at the bottom otherwise.
- `pos: 'c'` is for the last line. It uses the display font and is set large.
- The title card is not a caption. It is the brand's two experience lines in the display font, shown on the
  panel with `title: true`.

## Voiceover (optional)

Captions-only is the default, and it is a complete experience. A voice adds a lot, but it costs money or
the client's time. Ask first.

- **The files:**
  - `public/vo/<panelId>.mp3` for each panel.
  - `public/vo/<panelId>-<productId>.mp3` for branched panels.
  - `public/vo/timestamps.json`.
- **The timestamp format** is the same shape as ElevenLabs' alignment output, so a TTS run can be dropped
  straight in:
  ```json
  { "storm": { "text": "Out past the last chart...", "words": [ { "text": "Out", "start": 0.12, "end": 0.31, "type": "word" }, { "text": " ", "start": 0.31, "end": 0.36, "type": "spacing" } ] } }
  ```
  Only `type: "word"` entries are used, in order. They must match the caption's words one for one, the
  keyword's asterisks aside.
- **To turn it on**, set `voiceover.enabled = true` in `content.js`. The director plays each panel's clip as
  the panel starts. It ducks the ambience under the voice. It stretches the panel to the clip's length plus
  1.2 s. Captions follow the audio clock.
- **Generating it.** Write the script from the captions, the branches included. State the cost and get a
  yes before calling any paid text-to-speech. Typical cost is a few dollars for a 12-panel story. Keep the
  API key out of the repo. Save the provider's word timings into `timestamps.json`. If you only have audio,
  a speech-to-text pass with word timestamps gives the same file.
- **Recorded voice.** Ask the client for one file per line, then run speech-to-text for the timings.

## Generative ambience (`src/audio.js`)

There are no audio files. One bed with four layers morphs between presets over about two seconds whenever a
panel starts. The layers are wind (band-passed noise with a wandering centre), sea (low-passed noise with a
slow swell), a drone (detuned saws and a fifth through a low-pass) and a room hum.

- **Presets:** `storm`, `wind`, `room`, `swell`, `calm`, `still`. A panel picks one with `sound`. Add
  presets for a new world, for example `market`, `forest` or `rain`, as different gains and drone pitches.
- **One-shots:**
  - `turn`: a paper swish, on every wipe.
  - `tick`: while dragging.
  - `flare`: a chord swell, when the touch beat completes.
  - `pick`: a bell, on the choice.
- **Sound is unlocked by the gate's Yes**, or by the loader's Enter. M or the bars icon toggles it. The bars
  animate while sound is on.
- Keep it quiet: master gain about 0.7, and everything under the voice when there is one.
