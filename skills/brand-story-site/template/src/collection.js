// ============================================================================
// collection.js — the plain DOM page after the story: products, how to pour, the brand story, footer.
// Product pictures are ink renders of the same procedural bottles the story uses (made at load in main.js),
// so the page and the story look like one drawing. Swap in real product photos later if the client has them.
// ============================================================================
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const emph = s => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>');

// One line crediting every downloaded 3D model (src/models.json). CC-BY requires it; CC0 doesn't, but it's kind.
function credit(list) {
  const shown = list.filter(e => e.licence !== 'client');
  if (!shown.length) return '';
  const one = e => `${e.link ? `<a href="${esc(e.link)}" rel="noopener" target="_blank">${esc(e.title)}</a>` : esc(e.title)} by ${esc(e.author)} (${e.licenceLink ? `<a href="${esc(e.licenceLink)}" rel="noopener" target="_blank">${esc(e.licence)}</a>` : esc(e.licence)}, ${esc(e.source)})`;
  return `<p class="note credits">3D models: ${shown.map(one).join(' · ')}</p>`;
}

export function buildCollection(root, { brand, products, collection, stills, credits = [] }) {
  const f = brand.footer;
  root.innerHTML = `
  <div class="col-inner">
    <header class="col-head">
      <p class="eyebrow">${esc(brand.full)}</p>
      <h2 class="display">${esc(collection.title)}</h2>
      <p class="lede">${emph(collection.intro)}</p>
    </header>
    <section class="products" aria-label="Products">
      ${products.map((p, i) => `
      <article class="product">
        <div class="art">${stills[p.id] ? `<img src="${stills[p.id]}" alt="A drawing of the ${esc(p.name)} bottle" width="480" height="640">` : ''}</div>
        <p class="eyebrow">No. ${i + 1} · ${esc(p.kind)}</p>
        <h3 class="display">${esc(p.name)}</h3>
        <p class="notes">${esc(p.notes)}</p>
        <p class="text">${emph(p.text)}</p>
        <p class="size">${esc(p.size)}</p>
      </article>`).join('')}
    </section>
    <section class="ritual" aria-label="${esc(collection.ritualTitle)}">
      <h2 class="display">${esc(collection.ritualTitle)}</h2>
      <ol>${collection.ritual.map(r => `<li><span class="num display">${esc(r.n)}</span><h3>${esc(r.title)}</h3><p>${emph(r.text)}</p></li>`).join('')}</ol>
    </section>
    <section class="about">
      <h2 class="display">${esc(collection.storyTitle)}</h2>
      <p>${emph(collection.story)}</p>
      ${collection.cta ? `<a class="btn" href="${esc(collection.cta.url)}">${esc(collection.cta.label)}</a>` : ''}
    </section>
    <footer class="foot">
      <div class="mark display">${esc(brand.name)}</div>
      <div class="cols">
        <div><a href="mailto:${esc(f.email)}">${esc(f.email)}</a>${f.social.map(s => `<a href="${esc(s.url)}" rel="noopener" target="_blank">${esc(s.label)}</a>`).join('')}</div>
        <div>${f.legal.map(s => `<a href="${esc(s.url)}">${esc(s.label)}</a>`).join('')}</div>
        <div>Made by ${f.madeBy.map(s => `<a href="${esc(s.url)}" rel="noopener" target="_blank">${esc(s.label)}</a>`).join(' and ')}</div>
      </div>
      ${f.note ? `<p class="note">${esc(f.note)}</p>` : ''}
      ${credit(credits)}
    </footer>
  </div>`;
}
