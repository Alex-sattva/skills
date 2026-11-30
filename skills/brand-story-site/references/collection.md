# Collection page, age gate, footer

## The Collection page

A plain DOM page that scrolls on paper. It is reached from the top bar's Collection toggle, or from
"Explore the collection" on the last panel. It is ordinary HTML on purpose: readable, accessible and
indexable, and it works even if WebGL doesn't.

The sections, in order:

1. A head: eyebrow (`brand.full`), a big display title, and a one-line intro.
2. Product cards in a responsive grid. Each card has an ink still, "No. n · kind", the name in the display
   font, the flavour notes, two plain sentences, and the size and strength.
3. "How to pour" (the ritual): three numbered steps with Roman numerals in the accent. Write the brand's own
   serving steps. Don't borrow another brand's.
4. The brand story: an ink-black block with paper text and one call to action (stockists, the shop, a
   mailing list).
5. The footer: a huge brand wordmark, then the email, social links, legal links, "Made by …", and a
   responsibility note.

**Product stills.** At load, `main.js` renders each product's bottle with the same ink pass into a
480×640 image. So the page matches the story, and no image files are needed. If the client has product
photography, put the files in `public/` and use them in `collection.js` instead. Keep the ink border and
frame around them.

## Age gate

- It is on by default (`brand.ageGate`). Use it for alcohol, tobacco and vaping, cannabis, betting, and
  anything with a legal age. `null` turns it off.
- Yes stores `age-ok` in localStorage, inside a try/catch, and starts the story with sound. No shows a kind
  refusal and stays on the gate.
- It is a courtesy gate, not age verification. Some markets need more (a date of birth, or a country
  selector). Ask the client what their legal team requires. Don't promise compliance.
- Keep the responsibility note in the footer for alcohol ("Please enjoy responsibly", or the market's own
  required wording).

## Meta and sharing

- Set `<title>`: `main.js` writes `brand.full | brand.tagline`. Set `<meta name="description">` and
  `theme-color` in `index.html`.
- Add Open Graph and Twitter tags (`og:title`, `og:description`, `og:image` 1200×630, `og:url`) once the
  domain is known. A good og:image is a contact-sheet frame of the climax panel, cropped.
- Add a favicon: an SVG of the brand mark in ink on paper.
- Analytics, cookie banners and tracking are the client's call. Add them only when asked, and only with
  the consent banner their market needs.
