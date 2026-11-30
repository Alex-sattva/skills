// ============================================================================
// content.js — everything that changes from one brand to the next, in one place.
// A new site is this file + the scene files in src/scenes/. The engine reads only from here.
// The demo brand below ("Morrow") is invented. Replace all of it.
// ============================================================================

export const brand = {
  name: 'Morrow',
  full: 'Morrow Spirits',
  tagline: 'Bottled aperitifs for the long evening',
  // The title card at the start of the story: two lines, display font.
  experience: ['The Morrow', 'Experience'],
  // Age gate. On by default for alcohol, tobacco, cannabis, gambling. Set to null to turn it off.
  ageGate: { question: ['Are you of', 'legal drinking age?'], yes: 'Yes', no: 'No', refused: 'Come back when you are. We will keep the light on.' },
  // Palette: paper, ink and ONE accent. Everything on screen is made of these three.
  palette: { paper: '#efe7d8', ink: '#17130f', accent: '#b0241c' },
  // Free Google Fonts, loaded in index.html. Display for titles, caption for the story boxes, body for the rest.
  fonts: { display: '"Federo", "Didot", serif', caption: '"Archivo", system-ui, sans-serif', body: '"Archivo", system-ui, sans-serif' },
  footer: {
    email: 'hello@example.com',
    social: [{ label: 'Instagram', url: 'https://www.instagram.com/' }],
    legal: [{ label: 'Privacy', url: '#privacy' }, { label: 'Terms', url: '#terms' }],
    madeBy: [{ label: 'Your Studio', url: '#' }],
    note: 'Please enjoy responsibly.',
  },
};

// The products. `shape` drives the procedural bottle (kit.bottle): height, body radius, shoulder height (0..1), neck radius.
export const products = [
  { id: 'ember', name: 'Ember', kind: 'Blood orange aperitif', notes: 'Blood orange · rosemary · smoked salt', size: '14% ABV · 500 ml',
    text: 'Bitter, bright and a little smoky. Made for the first cold night of the year.', shape: { h: 1.0, r: .25, shoulder: .6, neck: .075 } },
  { id: 'tide', name: 'Tide', kind: 'Sea fennel spritz', notes: 'Sea fennel · grapefruit · gentian', size: '11% ABV · 500 ml',
    text: 'Salt air in a glass. Long, dry and green, best with too much ice.', shape: { h: 1.18, r: .2, shoulder: .72, neck: .065 } },
  { id: 'lantern', name: 'Lantern', kind: 'Honey and bergamot cordial', notes: 'Smoked honey · bergamot · black tea', size: '16% ABV · 500 ml',
    text: 'Slow and golden. A nightcap that tastes like the last lamp still lit.', shape: { h: .86, r: .3, shoulder: .5, neck: .085 } },
];

// The story, one entry per panel. Fields:
//   id        unique; also the voiceover file name
//   scene     which file in src/scenes/ draws it; several panels can share a scene with different `shot`s
//   shot      passed to the scene as s.shot
//   dur       seconds before autoplay moves on
//   caption   one or two plain sentences, present tense, ONE *keyword* in the accent colour.
//             An object keyed by product id branches on the viewer's choice.
//   pos       caption box position: tl tr bl br c (portrait phones always put it at the bottom, or top for `tl`/`tr`)
//   frame     optional comic panel border [x0, y0, x1, y1] in 0..1 of the screen; omit for full bleed
//   sound     ambience preset in audio.js
//   title     true: draw the brand's experience title over this panel
//   touch     { axis: 'x'|'y'|'any', hint, at: [x, y] } a hold-and-move beat; the panel waits at `holdAt` until done
//   choice    true: the viewer picks a product here; the panel waits at `holdAt`
//   end       true: last panel, shows the hand-off to the collection
export const panels = [
  { id: 'title', scene: 'sea', shot: 'title', dur: 7, title: true, caption: null, sound: 'storm' },
  { id: 'storm', scene: 'sea', shot: 'wide', dur: 8, frame: [.05, .08, .95, .92], pos: 'tl', sound: 'storm',
    caption: 'Out past the last chart, a storm has swallowed the *light*.' },
  { id: 'keeper', scene: 'shore', shot: 'back', dur: 8, pos: 'br', sound: 'wind',
    caption: 'For three nights the keeper has watched the tower stay *dark*.' },
  { id: 'climb', scene: 'stairs', shot: 'up', dur: 8, pos: 'bl', sound: 'room',
    caption: 'She climbs. Two hundred steps, one breath at a *time*.' },
  { id: 'cold', scene: 'lamp', shot: 'cold', dur: 8, pos: 'tr', sound: 'room', frame: [.07, .1, .93, .9],
    caption: 'At the top, the great lens sits cold. Something has to *turn*.' },
  { id: 'reach', scene: 'lamp', shot: 'reach', dur: 9, holdAt: 3.0, pos: 'tl', sound: 'room',
    touch: { axis: 'any', hint: 'Hold & move', at: [.5, .58] },
    caption: 'She takes the crank in both hands, and *pulls*.' },
  { id: 'flare', scene: 'lamp', shot: 'flare', dur: 7, pos: 'bl', sound: 'swell',
    caption: 'The lens wakes. Light *pours* out over the water.' },
  { id: 'sill', scene: 'lamp', shot: 'sill', dur: 8, pos: 'br', sound: 'room', frame: [.06, .1, .94, .9],
    caption: 'On the sill, three bottles catch the *glow*.' },
  { id: 'choose', scene: 'lamp', shot: 'choice', dur: 8, holdAt: 2.4, choice: true, pos: 'tl', sound: 'room',
    caption: 'One of them is *yours*. Choose.' },
  { id: 'drink', scene: 'lamp', shot: 'drink', dur: 10, pos: 'bl', sound: 'swell',
    caption: {
      ember: 'She drinks. Blood orange and rosemary, warm as a *hearth*.',
      tide: 'She drinks. Sea fennel and grapefruit, bright as *spray*.',
      lantern: 'She drinks. Smoked honey and bergamot, slow as *dusk*.',
    } },
  { id: 'break', scene: 'sea', shot: 'dawn', dur: 10, pos: 'tl', sound: 'calm',
    caption: 'The storm *breaks*. The whole sea turns to morning.' },
  { id: 'end', scene: 'sea', shot: 'end', dur: 8, end: true, pos: 'c', sound: 'calm',
    caption: 'The long evening is *yours*.' },
];

// The Collection page (plain DOM, scrolls).
export const collection = {
  title: 'The Collection',
  intro: 'Three bottled aperitifs, mixed by hand on a cold coast. Pour over ice and take your time.',
  ritualTitle: 'How to pour',
  ritual: [
    { n: 'I', title: 'Ice the glass', text: 'Fill a tumbler to the top and let it frost for a minute.' },
    { n: 'II', title: 'Pour two fingers', text: 'Over the ice, slowly. Top with soda if the night is long.' },
    { n: 'III', title: 'Light something', text: 'A candle, a fire, a lamp in the window. Then stay up.' },
  ],
  storyTitle: 'Kept for the late hours',
  story: 'Morrow is a small house of bottled aperitifs. Every bottle is made to be poured without fuss and finished without hurry.',
  cta: { label: 'Find a stockist', url: '#stockists' },
};

// Optional voiceover. Off = captions only (the default). See public/vo/README.md for the file layout.
// Never generate a paid voice without asking the client first and stating the cost.
export const voiceover = { enabled: false, dir: 'vo/', ext: '.mp3', timestamps: 'vo/timestamps.json' };
