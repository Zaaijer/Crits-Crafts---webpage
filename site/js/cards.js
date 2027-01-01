// cards.js — builds one adventure card (the book-on-a-colored-backdrop
// card from the "Candlelit craft" design). Used by the front page
// (js/home.js) and the All adventures page (js/adventures-loader.js), so a
// card looks the same everywhere and only has to be changed in one place.
//
// Everything on the card comes from that adventure's entry in
// data/products.json:
//   colors.onLight / colors.tint  the genre-tag color and the backdrop color
//   coverImage                    the art printed on the book cover
//   cardGenre, levelRange,        the genre tag and "Levels 1–4 · 3–4 players · 3–4 hr"
//   partySize, sessionLength
//   shortHook                     the one-line description
//   artistLine                    e.g. "Art by Luka Kunakh"
//   status                        "available" shows the price,
//                                 "remaster" shows "Get notified" and a
//                                 grayed-out cover
//   bundle                        what slides out from behind the book on
//                                 hover: a battle map, a handout sheet and
//                                 tokens. Anything marked "placeholder" only
//                                 shows while you work (see CARD_PREVIEW).

// The small round arrow at the end of each card. Written once here and
// reused, so every card gets the exact same icon.
const CARD_ARROW_SVG =
  '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

// Small helper: makes an element with a class name and (optionally) text.
// Setting text with textContent (never innerHTML) means a title with an
// "&" or a quote in it can't break the page.
function makeEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

// Placeholder bundle pieces show on your own computer (Live Preview runs on
// localhost / 127.0.0.1), on Netlify preview links (address contains "--")
// and with ?preview=1. On the real live site they stay hidden.
const CARD_PREVIEW = new URLSearchParams(location.search).has('preview')
  || ['localhost', '127.0.0.1', ''].includes(location.hostname)
  || location.hostname.includes('--');
const cardLive = (item) => item && (CARD_PREVIEW || !item.placeholder);

// The bundle behind the book: a map and a handout sheet that slide out on
// hover, and tokens that pop up beside the book (styles: .bundle in home.css).
function addBundle(card, book, bundle) {
  if (!bundle) return;
  let pieces = 0;
  if (bundle.handout) {
    const sheet = makeEl('div', 'sheet handout');
    sheet.setAttribute('aria-hidden', 'true');
    sheet.innerHTML = '<i class="h"></i><i></i><i class="w85"></i><i></i><i class="w70"></i><i></i><i class="w80"></i>';
    book.insertBefore(sheet, book.firstChild);
    pieces++;
  }
  if (cardLive(bundle.map)) {
    const map = makeEl('div', 'sheet map' + (bundle.map.placeholder ? ' stand-in' : ''));
    map.style.backgroundImage = `url("${encodeURI(bundle.map.image)}")`;
    book.insertBefore(map, book.firstChild);
    pieces++;
  }
  (bundle.tokens || []).filter(cardLive).slice(0, 3).forEach((token, i) => {
    const tk = makeEl('div', `tk t${i + 1}`);
    tk.style.backgroundImage = `url("${encodeURI(token.image)}")`;
    if (token.position) tk.style.backgroundPosition = token.position;
    book.appendChild(tk);
    pieces++;
  });
  if (pieces) card.classList.add('bundle');
}

// The address of an adventure's page. On the live site that's the clean
// /adventures/<id>/ page (built on every deploy); in Live Preview on your own
// computer those pages don't exist, so it links to adventure.html?id=<id>.
function adventureUrl(slug) {
  const local = ['localhost', '127.0.0.1', ''].includes(location.hostname);
  return local ? `adventure.html?id=${slug}` : `/adventures/${slug}/`;
}

function buildAdventureCard(slug, product) {
  const colors = product.colors || {};
  const isRemaster = product.status === 'remaster';

  // The whole card is one link to that adventure's page.
  const card = makeEl('a', 'card');
  card.href = adventureUrl(slug);
  // These two CSS variables color the genre tag, the arrow on hover and
  // the backdrop behind the book (see .card rules in css/home.css).
  card.style.setProperty('--acc', colors.onLight || '#7A5A1E');
  card.style.setProperty('--tint', colors.tint || '#E8E1D4');

  // --- Top: the book on its backdrop ---
  const stage = makeEl('div', 'stage');
  const book = makeEl('div', 'book');
  book.appendChild(makeEl('div', 'back'));
  book.appendChild(makeEl('div', 'edge'));
  const cover = makeEl('div', 'cover' + (isRemaster ? ' muted' : ''));
  if (product.coverImage) {
    // encodeURI keeps spaces in folder names from breaking the URL
    cover.style.backgroundImage = `url("${encodeURI(product.coverImage)}")`;
  }
  book.appendChild(cover);
  const coverText = makeEl('div', 'ctext');
  coverText.appendChild(makeEl('span', 'cb', 'Crits & Crafts'));
  coverText.appendChild(makeEl('span', 'ct', product.title));
  coverText.appendChild(makeEl('span', 'cs', 'D&D 5E one-shot'));
  book.appendChild(coverText);
  addBundle(card, book, product.bundle);
  stage.appendChild(book);
  card.appendChild(stage);

  // --- Bottom: the label with the text ---
  const body = makeEl('div', 'body');

  const tags = makeEl('div', 'tags');
  tags.appendChild(makeEl('span', 'gtag', product.cardGenre || product.genre));
  // "Levels 1–4 · 3–4 players · 3–4 hr": the three things a DM checks first.
  // partySize and sessionLength come from products.json ("3–4 players",
  // "3–4hr session"); the word "session" is dropped to keep the line short.
  const facts = [`Levels ${product.levelRange}`];
  if (product.partySize) facts.push(product.partySize);
  if (product.sessionLength) facts.push(product.sessionLength.replace(/\s*session$/i, '').replace(/(\d)hr$/, '$1 hr'));
  tags.appendChild(makeEl('span', 'lvl', facts.join(' · ')));
  body.appendChild(tags);

  body.appendChild(makeEl('h3', '', product.title));
  body.appendChild(makeEl('p', '', product.shortHook || product.tagline));

  const row = makeEl('div', 'row');
  row.appendChild(makeEl('span', '', product.artistLine || ''));
  const go = makeEl('span', 'go');
  if (isRemaster) {
    go.appendChild(makeEl('span', 'cta', 'Get notified'));
  } else {
    go.appendChild(makeEl('span', 'price', `€${product.price}`));
  }
  const arrow = makeEl('span', 'arr');
  arrow.setAttribute('aria-hidden', 'true');
  arrow.innerHTML = CARD_ARROW_SVG; // fixed icon markup from above, not data
  go.appendChild(arrow);
  row.appendChild(go);
  body.appendChild(row);

  card.appendChild(body);
  return card;
}

// Fetches every adventure from data/products.json. Shared by both pages.
async function fetchAllAdventures() {
  const res = await fetch('data/products.json');
  if (!res.ok) throw new Error('Could not load product data');
  return res.json();
}
