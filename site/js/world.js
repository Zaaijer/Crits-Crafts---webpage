// world.js — fills in the "The world" page (world.html) from data/products.json.
//
// Every adventure with a "world" block appears here, in the order of the
// file, numbered 1, 2, 3... The block looks like this:
//
//   "world": {
//     "place": "Amberfield",          the place's name
//     "kind": "Village",              shown as a tag
//     "map": { "x": 50.5, "y": 67 },  where the pin sits, in percent of the map
//     "about": "...",                 two or three plain sentences
//     "loreShort": "...",             one canon line for the list
//     "lore": "...",                  the full canon quote for the panel
//     "loreSource": "..."             where that quote comes from in the module
//   }
//
// The list, the pins and the panel stay in sync: choosing a place in one
// highlights it in the others. Uses makeEl(), adventureUrl() and
// fetchAllAdventures() from js/cards.js, which loads first.

const listEl = document.getElementById('places');
const mapEl = document.getElementById('map');
const panel = document.getElementById('place-panel');
const ARROW = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

let places = [];   // { id, n, product, world }
let rows = {};     // id -> list button
let pins = {};     // id -> map pin

function statusText(product) {
  return product.status === 'remaster' ? 'Being remastered' : 'Available now';
}

function metaText(product) {
  const bits = [];
  if (product.levelRange) bits.push(`Levels ${product.levelRange}`);
  if (product.partySize) bits.push(product.partySize);
  bits.push('one session');
  if (product.status !== 'remaster' && product.price) bits.push(`€${product.price}`);
  return bits.join(' · ');
}

// Highlight one place everywhere and show it in the panel under the map
function choose(id) {
  places.forEach(p => {
    const on = String(p.id === id);
    rows[p.id].setAttribute('aria-pressed', on);
    pins[p.id].setAttribute('aria-pressed', on);
  });
  const place = places.find(p => p.id === id);
  if (!place) return;
  const { product, world } = place;
  const isRemaster = product.status === 'remaster';

  panel.style.setProperty('--acc', product.colors ? product.colors.accent : '');
  const img = panel.querySelector('.pp-img');
  img.src = world.image || product.coverImage || product.keyArt;
  panel.querySelector('.pp-kind').textContent = world.kind || 'Place';
  panel.querySelector('.pp-status').textContent = statusText(product);
  panel.querySelector('.pp-name').textContent = world.place;
  panel.querySelector('.pp-about').textContent = world.about || '';
  panel.querySelector('.pp-quote').textContent = `“${world.lore}”`;
  panel.querySelector('.pp-source').textContent = `${world.loreSource}, from ${product.title}`;
  const cta = panel.querySelector('.pp-cta');
  cta.href = adventureUrl(id);
  cta.textContent = isRemaster ? 'Get notified' : 'View the adventure';
  cta.className = `btn pp-cta ${isRemaster ? 'btn-ghost' : 'btn-gold'}`;
  panel.querySelector('.pp-meta').textContent = `${product.title} · ${metaText(product)}`;
  // Credit the art when we know the artist (remasters keep their old art until the new art is in)
  panel.querySelector('.pp-credit').textContent = product.artist ? `Art by ${product.artist.name}` : '';
  panel.hidden = false;
}

function buildRow(place) {
  const { id, n, product, world } = place;
  const btn = makeEl('button', 'place');
  btn.type = 'button';
  btn.setAttribute('aria-pressed', 'false');
  btn.style.setProperty('--acc', product.colors ? product.colors.accent : '');
  const num = makeEl('span', 'num', String(n));
  num.setAttribute('aria-hidden', 'true');
  const text = makeEl('span', '');
  text.appendChild(makeEl('span', 'name', world.place));
  if (world.loreShort) text.appendChild(makeEl('span', 'quote', `“${world.loreShort}”`));
  text.appendChild(makeEl('span', 'sub', `${product.title} · ${statusText(product)}`));
  const arr = makeEl('span', 'arr');
  arr.innerHTML = ARROW;
  btn.append(num, text, arr);
  btn.addEventListener('click', () => choose(id));
  return btn;
}

function buildPin(place) {
  const { id, n, product, world } = place;
  const pin = makeEl('button', 'pin');
  pin.type = 'button';
  pin.setAttribute('aria-pressed', 'false');
  pin.setAttribute('aria-label', `${world.place} on the map`);
  pin.style.left = `${world.map.x}%`;
  pin.style.top = `${world.map.y}%`;
  const num = makeEl('span', 'num', String(n));
  num.style.setProperty('--acc', product.colors ? product.colors.accent : '');
  pin.append(num, makeEl('span', 'label', world.place));
  pin.addEventListener('click', () => choose(id));
  return pin;
}

async function initWorld() {
  if (!listEl || !mapEl) return;
  try {
    const data = await fetchAllAdventures();
    places = Object.entries(data)
      .filter(([, product]) => product.world && product.world.map)
      .map(([id, product], i) => ({ id, n: i + 1, product, world: product.world }));
    places.forEach(place => {
      rows[place.id] = buildRow(place);
      pins[place.id] = buildPin(place);
      listEl.appendChild(rows[place.id]);
      mapEl.appendChild(pins[place.id]);
    });
    // Start on the first place that's on sale, so the panel always has something to show
    const first = places.find(p => p.product.status !== 'remaster') || places[0];
    if (first) choose(first.id);
  } catch (err) {
    console.error('Could not load the world data:', err);
    listEl.appendChild(makeEl('p', 'lede', 'The places could not be loaded. Try refreshing the page.'));
  }
}

// The "Notify me" form: sends to Mailchimp in a hidden frame and shows a thank-you in place
const signup = document.getElementById('world-signup-form');
if (signup) {
  signup.addEventListener('submit', () => {
    const row = signup.querySelector('.field-row');
    const done = document.getElementById('world-signup-success');
    if (row) row.hidden = true;
    if (done) done.hidden = false;
    // Only counted when the visitor accepted cookies (js/consent.js loads the trackers)
    if (window.fbq) fbq('track', 'Lead');
    if (window.gtag) gtag('event', 'sign_up', { method: 'email', form: 'world' });
  });
}

initWorld();
