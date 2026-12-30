// world.js — fills in the "The world" page (world.html) from data/products.json.
//
// Every adventure with a "world" block appears here, in the order of the
// file. The block looks like this:
//
//   "world": {
//     "place": "Amberfield",          the place it starts in. Same name = same place
//     "shield": "images/site/shields/amberfield-heraldic.svg",   the place's shield (SVG, 40 x 47)
//     "map": { "x": 36.3, "y": 39.5 },  where the shield sits, in percent of the map
//     "seal": "images/site/shields/amberfield-seal.svg",         this adventure's wax seal
//     "letter": "...",                two short sentences from someone who needs help
//     "letterFrom": "Karga Hollis, mayor",   who wrote them
//     "imageFocus": "60% 38%",        which part of the picture to show (left/right, up/down)
//
//     The section under the map, about the place itself (first adventure only):
//     "kind", "lead", "about"         what it is, one line, a short text
//     "facts": [{ "label", "text" }]  two short facts
//     "rumors": ["...", x6]           six rumors, one per side of the die
//     "placeImage", "placeImageAlt", "placeImageFocus", "placeCredit"
//     "lore", ...                     kept for later use
//   }
//
// A second adventure in the same place only needs "place", "seal", "letter",
// "letterFrom" and "imageFocus": the shield and its spot come from the first one,
// and paper tabs (I, II, III) appear on the letters by themselves.
//
// The shields on the map and the names under it choose a place, the tabs choose a
// letter. Uses makeEl(), adventureUrl() and fetchAllAdventures() from js/cards.js,
// which loads first.

const listEl = document.getElementById('places');
const mapEl = document.getElementById('map');
const layerEl = document.getElementById('map-layer');   // the map, clouds, candlelight and shields
const card = document.getElementById('place-card');       // the letters
const hereEl = document.getElementById('here');             // the section about the chosen place
const hereStack = document.getElementById('here-stack');
const liveEl = document.getElementById('place-live');     // read aloud by screen readers
let letters = null;   // see foldingLetters()
let candle = null;    // see candleLight()

let places = [];      // { name, shield, map, stories, pin, spot }; stories = { id, product, world }
let tabToFocus = '';  // the letter whose tab should get the keyboard focus once it's open

function shieldImg(src, cls) {
  const img = makeEl('img', cls || '');
  img.src = src;
  img.alt = '';
  img.width = 40;
  img.height = 47;
  return img;
}

// Open a letter: highlight its place everywhere and move the candle there
function choose(id) {
  const place = places.find(p => p.stories.some(story => story.id === id));
  if (!place) return;
  places.forEach(p => {
    p.pin.setAttribute('aria-pressed', String(p === place));
    p.spot.setAttribute('aria-pressed', String(p === place));
    if (p.about) p.about.classList.toggle('on', p === place);
  });
  const { product } = place.stories.find(story => story.id === id);
  if (!card.hidden) liveEl.textContent = `Letter from ${place.name}. ${product.title}.`;   // not on the first load
  card.hidden = false;
  candle.restAt(place.map.x, place.map.y);
  letters.show(id);
  lensUpdate();   // the new place's lens takes the scroll position (it settles in softly)
}

// Choosing a place opens its first letter. Already there? Then keep the letter that's open.
function choosePlace(place) {
  if (place.pin.getAttribute('aria-pressed') !== 'true') choose(place.stories[0].id);
}

// One letter, in three parts: the parts it folds into (see "The letter" in world.css)
function buildLetter(place, story) {
  const { id, product, world } = story;
  const letter = makeEl('article', 'letter');
  letter.dataset.id = id;
  letter.dataset.seal = world.seal || place.shield;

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
  title.append(makeEl('p', 'pc-from', `From ${place.name}`), makeEl('h2', 'pc-name', product.title));
  head.append(shieldImg(place.shield, 'pc-shield'), title);

  const art = makeEl('div', 'pc-art');
  const img = makeEl('img', 'pc-img');
  img.src = world.image || product.coverImage || product.keyArt;
  img.alt = '';
  if (world.imageFocus) img.style.objectPosition = world.imageFocus;
  art.append(img);

  const cta = makeEl('a', 'btn btn-gold pc-cta', 'Take on this adventure');
  cta.href = adventureUrl(id);

  const top = part('fold-top', [head], true);
  const seal = makeEl('img', 'seal');
  seal.src = letter.dataset.seal;
  seal.alt = '';
  top.querySelector('.fold-back').append(seal);
  if (place.stories.length > 1) top.prepend(buildTabs(place, id));

  letter.append(
    top,
    part('fold-mid', [art, makeEl('p', 'pc-text', world.letter || '')], false),
    part('fold-low', [makeEl('p', 'pc-sign', world.letterFrom || ''), cta], true)
  );
  return letter;
}

// Paper tabs I, II, III: one for each letter from the same place
function buildTabs(place, id) {
  const tabs = makeEl('div', 'tabs');
  tabs.setAttribute('role', 'group');
  tabs.setAttribute('aria-label', `Letters from ${place.name}`);
  place.stories.forEach((story, i) => {
    const tab = makeEl('button', 'tab');
    tab.type = 'button';
    tab.setAttribute('aria-label', `Letter ${i + 1} of ${place.stories.length}: ${story.product.title}`);
    if (story.id === id) tab.setAttribute('aria-current', 'true');
    tab.append(makeEl('span', '', ['I', 'II', 'III', 'IV', 'V'][i] || String(i + 1)));
    tab.addEventListener('click', event => {
      if (event.detail === 0) tabToFocus = story.id;   // pressed with the keyboard
      choose(story.id);
    });
    tabs.append(tab);
  });
  return tabs;
}

function buildSpot(place) {
  const spot = makeEl('button', 'spot');
  spot.type = 'button';
  spot.setAttribute('aria-pressed', 'false');
  spot.append(shieldImg(place.shield), makeEl('span', '', place.name));
  spot.addEventListener('click', () => choosePlace(place));
  return spot;
}

function buildPin(place) {
  const pin = makeEl('button', 'pin');
  pin.type = 'button';
  pin.setAttribute('aria-pressed', 'false');
  pin.setAttribute('aria-label', `${place.name} on the map`);
  pin.style.left = `${place.map.x}%`;
  pin.style.top = `${place.map.y}%`;
  pin.append(shieldImg(place.shield), makeEl('span', 'label', place.name));
  pin.addEventListener('click', () => choosePlace(place));
  return pin;
}

// The section under the map: picture, text, two facts and a rumor to roll for.
// All places lie on top of each other, so the page doesn't jump when you switch.
function buildAbout(place) {
  const { info } = place;
  const box = makeEl('article', 'here-place');

  // The picture as seen through a lens: round glass, a gold ring with tick marks, the shield as clasp
  const pic = makeEl('figure', 'here-pic');
  const lens = makeEl('div', 'lens');
  const glass = makeEl('div', 'lens-glass');
  const img = makeEl('img', '');
  img.src = info.placeImage;
  img.alt = info.placeImageAlt || '';
  img.loading = 'lazy';
  if (info.placeImageFocus) img.style.objectPosition = info.placeImageFocus;
  glass.append(img);
  lens.append(glass, buildLensRing(), shieldImg(place.shield, 'lens-clasp'));
  pic.append(lens, makeEl('figcaption', 'credit', info.placeCredit || ''));

  const text = makeEl('div', 'here-text');
  const head = makeEl('div', 'here-head');
  const name = makeEl('div', '');
  name.append(makeEl('h2', '', place.name), makeEl('p', '', info.kind || ''));
  head.append(shieldImg(place.shield), name);

  const facts = makeEl('dl', 'here-facts');
  (info.facts || []).forEach(fact => {
    const row = makeEl('div', '');
    row.append(makeEl('dt', '', fact.label), makeEl('dd', '', fact.text));
    facts.append(row);
  });

  text.append(head, makeEl('p', 'here-lead', info.lead || ''), makeEl('p', '', info.about), facts);
  if (info.rumors && info.rumors.length === 6) text.append(buildRumor(place.name, info.rumors));
  box.append(pic, text);
  return box;
}

// The lens ring, drawn in a box of 100 by 100: a thin outer line, a ring of tick marks (a long one
// every tenth), the gold ring and a thin inner line, and the small ring with two dots at the top.
// Only the tick marks (.lens-ticks) turn when the picture zooms; css/world.css does the moving.
function buildLensRing() {
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs, parent) => {
    const node = document.createElementNS(NS, tag);
    Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
    if (parent) parent.append(node);
    return node;
  };
  const ring = el('svg', { class: 'lens-ring', viewBox: '0 0 100 100', 'aria-hidden': 'true' });
  el('circle', { class: 'lr-thin', cx: 50, cy: 50, r: 49.4 }, ring);
  const ticks = el('g', { class: 'lens-ticks' }, ring);
  for (let i = 0; i < 120; i++) {
    const angle = (i / 120) * Math.PI * 2 - Math.PI / 2;
    const long = i % 10 === 0;
    const from = long ? 45.6 : 46.4, to = 48.6;
    el('line', {
      class: long ? 'lr-tick long' : 'lr-tick',
      x1: 50 + from * Math.cos(angle), y1: 50 + from * Math.sin(angle),
      x2: 50 + to * Math.cos(angle), y2: 50 + to * Math.sin(angle)
    }, ticks);
  }
  el('circle', { class: 'lr-gold', cx: 50, cy: 50, r: 43.4 }, ring);
  el('circle', { class: 'lr-inner', cx: 50, cy: 50, r: 42.2 }, ring);
  el('circle', { class: 'lr-knob', cx: 50, cy: 0.6, r: 1.6 }, ring);
  el('circle', { class: 'lr-dot', cx: 46, cy: 0.75, r: 0.45 }, ring);
  el('circle', { class: 'lr-dot', cx: 54, cy: 0.75, r: 0.45 }, ring);
  return ring;
}

// A rumor with a six-sided die: every side is one of the place's six rumors
const PIPS = {   // where the dots sit on each side, in a square of 24 by 24
  1: [[12, 12]],
  2: [[8.5, 8.5], [15.5, 15.5]],
  3: [[8, 8], [12, 12], [16, 16]],
  4: [[8.5, 8.5], [15.5, 8.5], [8.5, 15.5], [15.5, 15.5]],
  5: [[8, 8], [16, 8], [12, 12], [8, 16], [16, 16]],
  6: [[8.5, 7.8], [15.5, 7.8], [8.5, 12], [15.5, 12], [8.5, 16.2], [15.5, 16.2]]
};

function buildRumor(placeName, rumors) {
  const calm = window.matchMedia('(prefers-reduced-motion:reduce)');
  const box = makeEl('div', 'rumor');
  const text = makeEl('p', 'rumor-text', rumors[0]);
  text.setAttribute('aria-live', 'polite');

  const button = makeEl('button', 'rumor-roll');
  button.type = 'button';
  const svg = (tag, attrs) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.entries(attrs).forEach(([key, value]) => el.setAttribute(key, value));
    return el;
  };
  const die = svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' });
  const dots = svg('g', {});
  die.append(svg('rect', { x: 3, y: 3, width: 18, height: 18, rx: 3.5 }), dots);
  const showSide = side => dots.replaceChildren(...PIPS[side].map(([cx, cy]) => svg('circle', { cx, cy, r: 1.3 })));
  button.append(die, makeEl('span', '', 'Roll for another rumor'));

  let side = 1;
  let timers = [];
  showSide(side);
  button.addEventListener('click', () => {
    timers.forEach(clearTimeout);   // clicked again while rolling: start over
    // Any side except the one that's showing, so every roll brings something new
    side = (side + Math.floor(Math.random() * 5)) % 6 + 1;
    const land = () => { showSide(side); text.textContent = rumors[side - 1]; rolled.textContent = `You rolled a ${side}`; };
    if (calm.matches) { land(); return; }
    die.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 420, easing: 'cubic-bezier(.2,.7,.2,1)' });
    timers = [90, 180, 270].map(ms => setTimeout(() => showSide(1 + Math.floor(Math.random() * 6)), ms));
    timers.push(setTimeout(() => { land(); text.animate([{ opacity: 0 }, { opacity: 1 }], 260); }, 360));
  });

  // The die and button, with a small line after a roll that says what came up
  const row = makeEl('div', 'rumor-row');
  const rolled = makeEl('span', 'rumor-rolled', '');
  row.append(button, rolled);
  box.append(makeEl('p', 'rumor-label', `Heard in ${placeName}`), text, row);
  return box;
}

// Group the adventures by the place they start in, in the order of the file
function groupByPlace(data) {
  const byName = new Map();
  Object.entries(data).filter(([, product]) => product.world).forEach(([id, product]) => {
    const { world } = product;
    if (!byName.has(world.place)) byName.set(world.place, { name: world.place, stories: [] });
    const place = byName.get(world.place);
    place.shield = place.shield || world.shield;
    place.map = place.map || world.map;
    place.info = place.info || (world.about && world.placeImage ? world : null);
    place.stories.push({ id, product, world });
  });
  return [...byName.values()].filter(place => place.map && place.shield);
}

async function initWorld() {
  if (!listEl || !layerEl) return;
  try {
    places = groupByPlace(await fetchAllAdventures());
    places.forEach(place => {
      place.pin = buildPin(place);
      place.spot = buildSpot(place);
      layerEl.append(place.pin);
      listEl.append(place.spot);
      if (place.info) {
        place.about = buildAbout(place);
        hereStack.append(place.about);
        hereEl.hidden = false;
      }
      place.stories.forEach(story => card.append(buildLetter(place, story)));
    });
    card.classList.toggle('has-tabs', places.some(place => place.stories.length > 1));
    letters = foldingLetters(card, id => {
      // The pressed tab folded away with the old letter: carry on from the same tab in the new one
      if (tabToFocus === id) card.querySelector(`.letter[data-id="${id}"] .tab[aria-current]`).focus();
      tabToFocus = '';
    });
    candle = candleLight(mapEl, document.getElementById('candle'));
    // Start with the first letter open, so there's always something to read
    if (places[0]) choose(places[0].stories[0].id);
  } catch (err) {
    console.error('Could not load the world data:', err);
    listEl.append(makeEl('p', 'lede', 'The places could not be loaded. Try refreshing the page.'));
  }
}

// --- Changing the letter ---
// The open letter folds shut, showing the wax seal of the new letter, and opens
// again with the new adventure inside. The swap happens while it's shut.
// Clicking on during the change keeps it shut (or shuts it again) with the newest
// seal, and it opens once, on the last one that was clicked.
const FOLD = {
  shut: 320,    // milliseconds to fold shut
  hold: 190,    // how long the seal stays in view
  open: 350,    // milliseconds to fold open
  repeat: 0.62  // after the first time everything takes 62% of that
};

// onOpen(id) runs each time a letter has finished opening.
function foldingLetters(box, onOpen) {
  const calm = window.matchMedia('(prefers-reduced-motion:reduce)');
  const find = id => box.querySelector(`.letter[data-id="${id}"]`);
  const wait = ms => new Promise(done => setTimeout(done, ms));
  let shown = null;      // the letter you see
  let wanted = null;     // the letter that was clicked last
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
    onOpen(shown);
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
    onOpen(id);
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
    if (event.target.closest('.places, .all-link')) { cursor = null; go(); return; }   // under the map: back to the chosen place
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

// The lens under the map follows the scroll: as it passes through the screen, the picture comes
// slowly a little closer and the ring of tick marks turns a few degrees clockwise; scrolling back
// turns it back. --lens is 0 when the lens comes into view at the bottom and 1 when it leaves at
// the top; css/world.css turns that into the zoom and the turn, with a soft delay so it never jumps.
function lensOnScroll() {
  const calm = window.matchMedia('(prefers-reduced-motion:reduce)');
  let queued = false;
  const update = () => {
    queued = false;
    if (calm.matches) return;
    document.querySelectorAll('.here-place.on .lens').forEach(lens => {
      const box = lens.getBoundingClientRect();
      const through = (window.innerHeight - box.top) / (window.innerHeight + box.height);
      lens.style.setProperty('--lens', Math.max(0, Math.min(1, through)).toFixed(3));
    });
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  queue();
  return queue;
}
const lensUpdate = lensOnScroll();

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
