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
The agent writes a beat sheet first and agrees it with you before building. It starts from a working engine in
`template/`, agrees the look on two finished scenes before the rest, and checks every scene with captions hidden.
Objects can be drawn in code, downloaded as free open models, or built in Blender, and a film can mix them.

## brand-story-site

Builds a brand story website as a real, deployable project (Vite and three.js). A short illustrated story,
told like a motion comic and drawn in ink by code, ends on the product and hands off to a Collection page. It
has a loader, an optional age gate, caption boxes with one accent word, one hold-and-move beat, one product
choice that changes the next lines, and then the products, how to serve them, the brand story and a footer.
Props can be free 3D models, cleaned up in Blender and credited in the footer.

Ask for it in plain words, for example "make a story website for my coffee brand, like a motion comic".

## Install

**Claude Code, as a plugin:**

```
/plugin marketplace add Alex-sattva/skills
/plugin install interactive-film@alex-sattva
/plugin install brand-story-site@alex-sattva
```

**Any agent that supports the open skills format:**

```
npx skills add Alex-sattva/skills
```

**By hand:** copy `skills/interactive-film` or `skills/brand-story-site` into `~/.claude/skills/` (for you) or `.claude/skills/` (for one
project).

## What they need

A browser with WebGL 2, and Node.js. The film loads three.js from cdnjs and fonts from Google Fonts, and the
brand site installs them with npm. Both check their work with Playwright screenshots of every scene. 3D models
need Blender installed; without it, everything is drawn in code. A film is a single HTML file (published with
the Artifact tool on claude.ai, or opened in any browser); a brand site builds to static files for any host.

## License

MIT. See `LICENSE`.
