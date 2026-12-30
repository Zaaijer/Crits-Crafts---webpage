// world.js — fills in the "The world" page (world.html) from data/products.json.
//
// Every adventure with a "world" block appears here, in the order of the
// file. The block looks like this:
//
//   "world": {
//     "place": "Amberfield",          the place's name
//     "shield": "images/site/shields/amberfield-heraldic.svg",   its shield (SVG, 40 x 47)
//     "kind": "Village",              shown as a tag
//     "map": { "x": 36.3, "y": 39.5 },  where the pin sits, in percent of the map
//     "about": "...",                 two or three plain sentences
//     "loreShort": "...",             one canon line, shown in the card on the map
//     "lore": "...",                  the full canon quote (kept for later use)
//     "loreSource": "..."             where that quote comes from in the module
//   }
//
// The map pins (shields), the card on the map and the list under it stay in
// sync: choosing a place in one highlights it in the others. Uses makeEl(), adventureUrl() and
// fetchAllAdventures() from js/cards.js, which loads first.

const listEl = document.getElementById('places');
const mapEl = document.getElementById('map');
const layerEl = document.getElementById('map-layer');   // the part of the map that moves
const card = document.getElementById('place-card');

let places = [];   // { id, product, world }
let chips = {};    // id -> list button
let pins = {};     // id -> map pin

function statusText(product) {
  return product.status === 'remaster' ? 'Being remastered' : 'Available now';
}

function shieldImg(world, cls) {
  const img = makeEl('img', cls || '');
  img.src = world.shield;
  img.alt = '';
  img.width = 40;
  img.height = 47;
  return img;
}

// Highlight one place everywhere and show it in the card on the map
function choose(id) {
  places.forEach(p => {
    const on = String(p.id === id);
    chips[p.id].setAttribute('aria-pressed', on);
    pins[p.id].setAttribute('aria-pressed', on);
  });
  const place = places.find(p => p.id === id);
  if (!place) return;
  const { product, world } = place;
  const isRemaster = product.status === 'remaster';

  card.style.setProperty('--acc', product.colors ? product.colors.accent : '');
  card.querySelector('.pc-shield').src = world.shield;
  card.querySelector('.pc-name').textContent = world.place;
  card.querySelector('.pc-status').textContent = `${product.title} · ${statusText(product)}`;
  const img = card.querySelector('.pc-img');
  img.src = world.image || product.coverImage || product.keyArt;
  img.alt = '';
  card.querySelector('.pc-quote').textContent = `“${world.loreShort || world.lore}”`;
  card.querySelector('.pc-source').textContent = world.loreSource;
  const cta = card.querySelector('.pc-cta');
  cta.href = adventureUrl(id);
  cta.textContent = isRemaster ? 'Get notified' : 'View the adventure';
  cta.className = `btn pc-cta ${isRemaster ? 'btn-ghost' : 'btn-gold'}`;
  card.hidden = false;
}

function buildChip(place) {
  const { id, product, world } = place;
  const btn = makeEl('button', 'chip');
  btn.type = 'button';
  btn.setAttribute('aria-pressed', 'false');
  const text = makeEl('span', '');
  text.appendChild(makeEl('span', 'name', world.place));
  text.appendChild(makeEl('span', 'sub', statusText(product)));
  btn.append(shieldImg(world), text);
  btn.addEventListener('click', () => choose(id));
  return btn;
}

function buildPin(place) {
  const { id, world } = place;
  const pin = makeEl('button', 'pin');
  pin.type = 'button';
  pin.setAttribute('aria-pressed', 'false');
  pin.setAttribute('aria-label', `${world.place} on the map`);
  pin.style.left = `${world.map.x}%`;
  pin.style.top = `${world.map.y}%`;
  pin.append(shieldImg(world), makeEl('span', 'label', world.place));
  pin.addEventListener('click', () => choose(id));
  return pin;
}

async function initWorld() {
  if (!listEl || !layerEl) return;
  try {
    const data = await fetchAllAdventures();
    places = Object.entries(data)
      .filter(([, product]) => product.world && product.world.map)
      .map(([id, product]) => ({ id, product, world: product.world }));
    places.forEach(place => {
      chips[place.id] = buildChip(place);
      pins[place.id] = buildPin(place);
      listEl.appendChild(chips[place.id]);
      layerEl.appendChild(pins[place.id]);
    });
    const next = makeEl('div', 'chip-next', 'The next place is being written.');
    listEl.appendChild(next);
    // Start on the first place that's on sale, so the card always has something to show
    const first = places.find(p => p.product.status !== 'remaster') || places[0];
    if (first) choose(first.id);
  } catch (err) {
    console.error('Could not load the world data:', err);
    listEl.appendChild(makeEl('p', 'lede', 'The places could not be loaded. Try refreshing the page.'));
  }
}

// The map moves slightly against the cursor, as if you look at it through a
// window: cursor to the right, map to the left. Only with a mouse, and not for
// visitors who ask their device for less motion.
const MAP_SHIFT = 1;      // how far, in percent of the map (keep it under 1.6, see world.css)
const MAP_FOLLOW = 0.35;  // seconds it takes to catch up with the cursor (higher = calmer)

function followCursor() {
  const canHover = window.matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
  const target = { x: 0, y: 0 };   // where the map should go
  const now = { x: 0, y: 0 };      // where it is
  let last = 0;
  let running = false;

  function step(time) {
    const seconds = Math.min(0.05, (time - last) / 1000);
    last = time;
    // Each frame, cover part of the distance that's left: quick start, soft landing
    const part = 1 - Math.exp(-seconds / MAP_FOLLOW);
    now.x += (target.x - now.x) * part;
    now.y += (target.y - now.y) * part;
    const arrived = Math.abs(target.x - now.x) + Math.abs(target.y - now.y) < 0.002;
    if (arrived) { now.x = target.x; now.y = target.y; }
    layerEl.style.transform = now.x || now.y ? `translate(${now.x.toFixed(3)}%, ${now.y.toFixed(3)}%)` : '';
    running = !arrived;
    if (running) requestAnimationFrame(step);
  }

  function moveTo(x, y) {
    target.x = x;
    target.y = y;
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(step);
  }

  const area = mapEl.parentElement;   // the map and the card on top of it
  area.addEventListener('pointermove', event => {
    if (!canHover.matches || event.pointerType !== 'mouse') return;
    const box = mapEl.getBoundingClientRect();
    // From -1 (left or top edge) to 1 (right or bottom edge)
    const x = Math.max(-1, Math.min(1, (event.clientX - box.left) / box.width * 2 - 1));
    const y = Math.max(-1, Math.min(1, (event.clientY - box.top) / box.height * 2 - 1));
    moveTo(-x * MAP_SHIFT, -y * MAP_SHIFT);
  });
  area.addEventListener('pointerleave', () => moveTo(0, 0));   // back to the middle
  canHover.addEventListener('change', () => moveTo(0, 0));
}

if (mapEl && layerEl) followCursor();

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
