Optional voiceover. Leave this folder empty for captions only.

To add a voice: put one file per panel here, named after the panel id (`storm.mp3`, `keeper.mp3`, ...),
plus `timestamps.json` with word timings in this shape (the same shape as ElevenLabs alignment output):

    { "storm": { "text": "...", "words": [ { "text": "Out", "start": 0.12, "end": 0.31, "type": "word" }, ... ] } }

Branched panels use `<panel>-<product>.mp3` and the key `<panel>-<product>`.
Then set `voiceover.enabled = true` in `src/content.js`.
