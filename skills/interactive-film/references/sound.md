# Sound

Nothing is loaded. The whole score is made in the browser with WebAudio oscillators and filtered noise. That keeps
the file small and lets the music react to the scene.

## The graph

```
beds  ─► bedBus ─┐
one-shots ► fxBus ┼─► master (0.85, or 0 when muted) ─► compressor ─► speakers
          sends ─► convolver reverb (a 3.4 s impulse made of decaying noise) ─► master
```

- A compressor at the end (threshold -16 dB, ratio 4) keeps stacked sounds from clipping.
- Levels: the fx bus at 0.9, the reverb's wet gain at 0.55, and each bed sends 0.35 of itself to the reverb.
- The reverb impulse is generated: stereo noise with a `(1 - i/len)^2.6` decay, lightly low-passed.
- One 2-second white-noise buffer is shared by every noise source.
- Suspend the context when the tab is hidden, and resume it when the tab is visible again.

## Building blocks

- `blip(type, freq, gain, dur, { f2, attack, when, pan, rev })`: an oscillator with a fast attack and an
  exponential decay, optionally sweeping to `f2`.
- `burst(filterType, freq, Q, gain, dur, { f2, sweep, … })`: looped noise through a filter, same envelope.
- `tone`, `nz` (filtered noise), `lfo` (an oscillator wired to any parameter), `pad` (detuned pairs through a
  low-pass filter, with a slow LFO on the cut-off), `every(fn, minMs, maxMs)` (random-interval events; they stop
  when the bed dies, and skip firing while the tab is hidden or sound is muted; `minMs` can be a function, which
  lets a tempo follow a live value).

## Beds: one per scene

Each scene has a bed: a few lines that build its drone. Changing scene fades the old bed out over about 1.4 s while
the new one fades in, with a soft whoosh on every cut except into the first and last scenes. The final scene fades
over 3.2 s into silence. Each cue also resets the live `intensity` to 0.

`cue()` does nothing while the audio context is not running, but it remembers the current scene. When the context
starts (the viewer turns sound on later with `M`), the context's state-change handler starts that scene's bed.
This is what makes "Play without sound" followed by "sound on" work.

Examples from the film:

- the bedroom: a 55 Hz sine, a slightly sharp octave (110.4 Hz) that beats slowly against it, a quiet low-passed
  noise, and a faint 220 Hz sine with a very slow tremolo. Room tone at night.
- the radio send: a bright triangle pad, a sweeping band of noise, random high glints.
- the sea floor: a 37 Hz sub, a deep filtered rumble breathing on a 0.09 Hz LFO, a rare ping like sonar.
- the data centre: a 100 Hz and 120 Hz hum, fan noise, tiny random clicks.
- inside the model: a slow D minor pad, with sparse soft sine notes from the same scale.
- the hyperlapse: a pad whose filter, level and noise rise with `k.audio.set('intensity', x)`, and a step
  sequencer whose tempo follows the intensity. The sound speeds up as the picture does.

Keep it in one key (here D, with an F major colour for the Earth) so the cross-fades never clash.

## One-shots

Name them by what they mean, not how they sound: `key` (a keypress), `send`, `ping`, `tick`, `shatter`, `pluck`,
`whoosh`, `drop`, `bell` (four inharmonic partials), `exhale`, `shimmer`. Fire them with `k.audio.fx(name, opts)`
on `s.crossed(time)`, so scrubbing and the warm-up do not set them off. Interactive scenes may fire them from
input or a script, guarded by `!s._seek && s.active`.

The source also lets three beds schedule one-shots with `setTimeout` on the wall clock. Those ignore pause and
seek. Prefer `s.crossed` in new films.

## Rules

- Browsers block sound until a click, so normally the loader asks: "Play with sound" or "Play without sound". (If
  the browser already allows sound, the film starts straight away.) Add an `M` key and a button to toggle.
- Never let sound be needed to follow the story.
- Every call is wrapped in try/catch: a broken sound must never break a frame.

## From the deck

"The Last Boring Slide" takes a different route that is worth copying in parts.

- **Synthesise once, play many times.** Every sound is generated in JavaScript into audio buffers, a few at a time:
  about 3 ms of work every 16 ms, most important first, with an urgent queue for a sound needed right now. Generators
  can `yield` to spread one long sound over several slices. Each variant is seeded from its name, so every load
  sounds the same. This costs nothing at play time and allows richer sounds than live oscillators.
- **Cheap rich sounds**: modal resonators (a decaying sine stepped by one complex rotation per sample, at
  inharmonic ratios) for ticks, keys, bells and marimba; Karplus-Strong plucks; paper and creak foley from noise
  bursts through banks of band-pass filters; looping pads made by inverse FFT with random phases (mono in the bass,
  wide in the highs), so they loop seamlessly.
- **A soft limiter at the end**: compressor, then a fixed gain cut, then a tanh wave-shaper. Add a cap of 26 hits
  per 120 ms and a minimum gap per sound. Stacked sounds can never clip.
- **Stay in key.** One tuning root. Melodic cues (select, bell, shimmer, rise) snap to a seven-note scale, and the
  falling dominoes play scale degrees. Random clicks stay musical against the drones.
- **Living drones**: every held voice drifts its level on two slow sines with random phase, and every change is a
  smooth `setTargetAtTime`. Held chords never sound looped.
- **Beds that can jump**: each scene's score has `onBeat(beat, forward, instant)`. With `instant` it jumps straight
  to the beat's state, so a seek or a test never needs to replay the music.
- **Live controls**: `audio.param('wind' | 'water' | 'hum' | 'tension' | 'speed', 0..1)`, called every frame. Layers
  are created when a value rises above zero and freed when it falls. The divider drag in the "two worlds" slide
  crossfades the two worlds' sound.
- **Transition sounds in normalised time**: every curve in a transition's sound is written over 0..1 of its
  duration, so it stretches with the picture. The sound is chosen by transition name, and the incoming bed adapts
  ("slam" keeps the new bed silent until 55 % of the way in).
- **Forward-only triggers**: a one-shot fires only when a value crosses its threshold while time moves forward
  (`dt > 0 && dir > 0`), and re-arms when time goes back. This is the deck's version of `s.crossed`, and it also
  covers going backwards.
