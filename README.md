# Skills

Agent skills for Claude Code and other agents that read `SKILL.md` files.

## interactive-film

Builds an interactive film: one HTML file that plays like a short film. The viewer moves through 10 to 16
real-time 3D scenes with a tap or the space bar. Each scene has one plain sentence on screen, a meter in the
corner (a clock, a distance, a year) runs across all of them, a few scenes can be touched, and the sound is made
live in the browser. It follows one concrete thing through a whole process: a request through the internet, a
parcel through a port, a payment through a bank.

It also has a deck mode: the same engine as a cinematic 3D slide deck that a presenter clicks through during a
talk, with speaker notes and a speaker window.

Ask for it in plain words, for example "make an interactive film about how a payment moves from a card to a bank".
The agent writes a beat sheet first and agrees it with you before building.

## Install

**Claude Code, as a plugin:**

```
/plugin marketplace add Alex-sattva/skills
/plugin install interactive-film@alex-sattva
```

**Any agent that supports the open skills format:**

```
npx skills add Alex-sattva/skills
```

**By hand:** copy `skills/interactive-film` into `~/.claude/skills/` (for you) or `.claude/skills/` (for one
project).

## What it needs

A browser with WebGL 2. The film loads three.js from cdnjs and fonts from Google Fonts. Checking the film uses
Playwright to take screenshots of every scene. On claude.ai the film is published with the Artifact tool;
elsewhere it is a single HTML file you open in a browser or put on any static host.

## License

MIT. See `LICENSE`.
