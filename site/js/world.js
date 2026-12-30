// world.js — fills in the "The world" page (world.html) from data/products.json.
//
// Every adventure with a "world" block appears here, in the order of the
// file. The block looks like this:
//
//   "world": {
//     "place": "Amberfield",          the place's name
//     "shield": "images/site/shields/amberfield-heraldic.svg",   its shield (SVG, 40 x 47)
//     "seal": "images/site/shields/amberfield-seal.svg",         its wax seal, on the folded letter
//     "kind": "Village",              shown as a tag
//     "map": { "x": 36.3, "y": 39.5 },  where the pin sits, in percent of the map
//     "about": "...",                 two or three plain sentences
//     "loreShort": "...",             one canon line, shown in the letter on the map
//     "lore": "...",                  the full canon quote (kept for later use)
//     "loreSource": "..."             where that quote comes from in the module
//   }
//
// The map pins (shields), the letter on the map and the list under it stay in
// sync: choosing a place in one highlights it in the others. Uses makeEl(), adventureUrl() and
// fetchAllAdventures() from js/cards.js, which loads first.

const listEl = document.getElementById('places');
const mapEl = document.getElementById('map');
const layerEl = document.getElementById('map-layer');   // the map, clouds, candlelight and shields
const card = document.getElementById('place-card');       // the letters
const liveEl = document.getElementById('place-live');     // read aloud by screen readers
let letters = null;   // see foldingLetters()
let candle = null;    // see candleLight()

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

// Choose a place: highlight it everywhere, move the candle to it and open its letter
function choose(id) {
  const place = places.find(p => p.id === id);
  if (!place) return;
  places.forEach(p => {
    const on = String(p.id === id);
    chips[p.id].setAttribute('aria-pressed', on);
    pins[p.id].setAttribute('aria-pressed', on);
  });
  const { product, world } = place;
  if (!card.hidden) liveEl.textContent = `${world.place}. ${product.title}, ${statusText(product)}.`;   // not on the first load
  card.hidden = false;
  candle.restAt(world.map.x, world.map.y);
  letters.show(id);
}

// One letter, in three parts: the parts it folds into (see "The letter" in world.css)
function buildLetter(place) {
  const { id, product, world } = place;
  const isRemaster = product.status === 'remaster';
  const letter = makeEl('article', 'letter');
  letter.dataset.id = id;
  letter.dataset.seal = world.seal || world.shield;
  letter.style.setProperty('--acc', product.colors ? product.colors.accent : '');

  const part = (name, content, hasBack) => {
    const fold = makeEl('div', `fold ${name}`);
    const front = makeEl('div', 'fold-front');
    front.append(...content);
    fold.append(front);
    if (hasBack) {
      const back = makeEl('div', 'fold-back');
      back.setAttribute('aria-hidden', 'true');
      fold.append(back);
    }
    return fold;
  };

  const head = makeEl('div', 'pc-head');
  const title = makeEl('div', '');
  title.append(makeEl('h2', 'pc-name', world.place), makeEl('p', 'pc-status', `${product.title} · ${statusText(product)}`));
  head.append(shieldImg(world, 'pc-shield'), title);

  const img = makeEl('img', 'pc-img');
  img.src = world.image || product.coverImage || product.keyArt;
  img.alt = '';

  const cta = makeEl('a', `btn pc-cta ${isRemaster ? 'btn-ghost' : 'btn-gold'}`, isRemaster ? 'Get notified' : 'View the adventure');
  cta.href = adventureUrl(id);

  const top = part('fold-top', [head], true);
  const seal = makeEl('img', 'seal');
  seal.src = letter.dataset.seal;
  seal.alt = '';
  top.querySelector('.fold-back').append(seal);

  letter.append(
    top,
    part('fold-mid', [img], false),
    part('fold-low', [makeEl('p', 'pc-quote', `“${world.loreShort || world.lore}”`), makeEl('p', 'pc-source', world.loreSource), cta], true)
  );
  return letter;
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
      card.appendChild(buildLetter(place));
    });
    const next = makeEl('div', 'chip-next', 'The next place is being written.');
    listEl.appendChild(next);
    letters = foldingLetters(card);
    candle = candleLight(mapEl, document.getElementById('candle'));
    // Start on the first place that's on sale, so the letter always has something to show
    const first = places.find(p => p.product.status !== 'remaster') || places[0];
    if (first) choose(first.id);
  } catch (err) {
    console.error('Could not load the world data:', err);
    listEl.appendChild(makeEl('p', 'lede', 'The places could not be loaded. Try refreshing the page.'));
  }
}

// --- Changing the letter ---
// The open letter folds shut, showing the wax seal of the new place, and opens
// again with the new adventure inside. The swap happens while it's shut.
// Clicking on during the change keeps it shut (or shuts it again) with the newest
// seal, and it opens once, on the last place that was clicked.
const FOLD = {
  shut: 320,    // milliseconds to fold shut
  hold: 190,    // how long the seal stays in view
  open: 350,    // milliseconds to fold open
  repeat: 0.62  // after the first time everything takes 62% of that
};

function foldingLetters(box) {
  const calm = window.matchMedia('(prefers-reduced-motion:reduce)');
  const find = id => box.querySelector(`.letter[data-id="${id}"]`);
  const wait = ms => new Promise(done => setTimeout(done, ms));
  let shown = null;      // the letter you see
  let wanted = null;     // the place that was clicked last
  let busy = false;
  let speed = 1;
  let opening = null;    // the movements of a letter that's opening right now
  let turnedBack = false; // true when a click made it close again halfway

  const setSeal = (letter, id) => { letter.querySelector('.seal').src = find(id).dataset.seal; };

  // Fold one letter 'shut' or 'open'. The two flaps start one after the other.
  function fold(letter, way) {
    const shutting = way === 'shut';
    const total = FOLD[way] * speed;
    const each = total * 0.72;
    const late = total - each;
    const flap = (el, angle, delay) => {
      const turn = [{ transform: 'rotateX(0deg)' }, { transform: `rotateX(${angle}deg)` }];
      const shade = [{ filter: 'brightness(1)' }, { filter: 'brightness(.62)' }];
      if (!shutting) { turn.reverse(); shade.reverse(); }
      const timing = { duration: each, delay, fill: 'both', easing: shutting ? 'cubic-bezier(.45,0,.6,1)' : 'cubic-bezier(.25,.4,.25,1)' };
      return [el.animate(turn, timing), el.querySelector('.fold-front').animate(shade, timing)];
    };
    return [
      ...flap(letter.querySelector('.fold-low'), 178, shutting ? 0 : late),
      ...flap(letter.querySelector('.fold-top'), -176, shutting ? late : 0)
    ];
  }
  const finished = moves => Promise.all(moves.map(move => move.finished));

  async function change() {
    busy = true;
    let shut = false;   // is the letter lying folded?
    let moves = [];
    while (shown !== wanted || shut) {
      const old = find(shown);
      if (!shut) {
        setSeal(old, wanted);
        old.classList.add('folding');
        moves = fold(old, 'shut');
        await finished(moves);
      }
      // Show the seal. Another click in the meantime: new seal, and wait again.
      let sealed;
      do {
        sealed = wanted;
        await wait(FOLD.hold * speed);
      } while (sealed !== wanted);

      const next = find(sealed);
      setSeal(next, sealed);
      turnedBack = false;
      opening = fold(next, 'open');
      next.classList.add('open', 'folding');
      if (next !== old) old.classList.remove('open', 'folding');
      moves.forEach(move => move.cancel());
      moves = opening;
      shown = sealed;
      await finished(moves);
      opening = null;
      shut = turnedBack;
      if (!shut) {
        moves.forEach(move => move.cancel());
        next.classList.remove('folding');
      }
    }
    speed = FOLD.repeat;
    busy = false;
  }

  function show(id) {
    wanted = id;
    if (busy) {
      setSeal(find(shown), id);
      if (opening && !turnedBack && id !== shown) {
        turnedBack = true;
        opening.forEach(move => move.reverse());
      }
      return;
    }
    if (id === shown) return;
    if (shown && !calm.matches) { change(); return; }
    // First letter on the page, or a visitor who asks for less motion: no folding
    if (shown) find(shown).classList.remove('open');
    find(id).classList.add('open');
    shown = id;
  }

  return { show };
}

// --- Candlelight ---
// The light rests on the chosen place. With a mouse it follows the cursor over
// the map and goes back to that place when the cursor leaves. On touch screens it
// glides from place to place. With reduced motion it jumps there and stays.
const CANDLE_FOLLOW = 0.16;  // seconds to catch up with the cursor (higher = calmer)
const CANDLE_RETURN = 0.4;   // seconds to glide back to the chosen place

function candleLight(map, light) {
  const calm = window.matchMedia('(prefers-reduced-motion:reduce)');
  const rest = { x: 50, y: 50 };    // the chosen place, in percent of the map
  let cursor = null;                // where the mouse is, or null when it's not on the map
  let now = null;                   // where the light is
  let last = 0;
  let running = false;

  const place = () => { light.style.transform = `translate(${now.x.toFixed(2)}cqw, ${now.y.toFixed(2)}cqh)`; };

  function step(time) {
    const goal = cursor || rest;
    const seconds = Math.min(0.05, (time - last) / 1000);
    last = time;
    // Each frame, cover part of the distance that's left: quick start, soft landing
    const part = 1 - Math.exp(-seconds / (cursor ? CANDLE_FOLLOW : CANDLE_RETURN));
    now.x += (goal.x - now.x) * part;
    now.y += (goal.y - now.y) * part;
    running = Math.abs(goal.x - now.x) + Math.abs(goal.y - now.y) > 0.03;
    if (!running) now = { ...goal };
    place();
    if (running) requestAnimationFrame(step);
  }

  function go() {
    if (!now || calm.matches) { now = { ...rest }; place(); return; }
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(step);
  }

  const area = map.parentElement;   // the map and the letter on top of it
  area.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || calm.matches) return;
    const box = map.getBoundingClientRect();
    const percent = (at, start, size) => Math.max(0, Math.min(100, (at - start) / size * 100));
    cursor = { x: percent(event.clientX, box.left, box.width), y: percent(event.clientY, box.top, box.height) };
    go();
  });
  area.addEventListener('pointerleave', () => { cursor = null; go(); });

  return {
    restAt(x, y) { rest.x = x; rest.y = y; go(); }
  };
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
