// product-loader.js — only runs on adventure.html, the one page template
// shared by every adventure. It reads which adventure to show from the URL
// (adventure.html?id=a-rotten-harvest), finds it in data/products.json and
// fills the page in.
//
// The rule throughout: if an adventure doesn't have the data for a
// section yet, that section is hidden instead of showing empty boxes.
// So older adventures with less data still get a clean page.
//
// The overall flow is at the bottom, in initProductPage(); everything above
// it is a small helper that initProductPage() calls.

// --- Small helpers ---------------------------------------------------------

// Fetches one adventure. To move to a real shop/API later, only this
// function needs to change.
async function fetchProduct(id) {
  const res = await fetch('data/products.json');
  if (!res.ok) throw new Error('Could not load product data');
  const products = await res.json();
  return products[id] || null;
}

// Sets the text of every element tagged data-field="name". Text is always
// set with textContent, so special characters can't break the page.
function setField(name, value) {
  document.querySelectorAll(`[data-field="${name}"]`).forEach(el => {
    el.textContent = value;
  });
}

// Shows an element (removes the "hidden" attribute).
function show(id) {
  const el = document.getElementById(id);
  if (el) el.hidden = false;
}

// Turns a file path from products.json into a safe CSS url().
// encodeURI handles spaces in folder names like "A Rotten Harvest".
function cssUrl(path) {
  return `url("${encodeURI(path)}")`;
}

function makeEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

// The icons used in the checklist. Fixed markup, never filled from data.
const CHECK_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#D9A441" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 12.5l5 5 10-11"></path></svg>';
const PLUS_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#D9A441" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"></circle><path d="M12 8v8M8 12h8"></path></svg>';
const BOOK_SVG = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#D9A441" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 5.5C4.5 4.5 8 4.5 12 6.5c4-2 7.5-2 10-1V19c-2.5-1-6-1-10 1-4-2-7.5-2-10-1z"></path><path d="M12 6.5V20"></path></svg>';

// --- Section by section ----------------------------------------------------

// Hero key art, plus the adventure's own accent color. The color goes into
// the --world CSS variable, which the ornament, act dots and monster
// labels use, so every adventure gets its own color automatically.
function renderHero(product) {
  const colors = product.colors || {};
  if (colors.accent) document.body.style.setProperty('--world', colors.accent);

  const bg = document.getElementById('hero-bg');
  const art = product.keyArt || (product.images && product.images.gallery[0] && product.images.gallery[0].src);
  if (art) bg.style.backgroundImage = cssUrl(art);
  if (product.keyArtMirrored) bg.classList.add('mirrored');
}

// The buy box: tags, title, the three fact tiles, checklist and price.
function renderBuyBox(product) {
  const tags = document.getElementById('tags');
  (product.tags || [product.genre]).forEach(tag => {
    tags.appendChild(makeEl('span', 'tag-pill', tag));
  });

  setField('title', product.title);
  setField('levels', product.levelRange);
  // "3–4 players" becomes "3–4", and "3–4hr session" becomes "3–4 hr"
  setField('players', product.partySize.replace(/\s*players?/i, ''));
  setField('hours', product.sessionLength.replace(/\s*hr.*$/i, ' hr'));

  const list = document.getElementById('checklist');
  (product.checklist || product.whatsIncluded).forEach(item => {
    const li = makeEl('li');
    li.innerHTML = CHECK_SVG;
    li.appendChild(document.createTextNode(item));
    list.appendChild(li);
  });
  if (product.optionalExtra) {
    const li = makeEl('li', 'opt');
    li.innerHTML = PLUS_SVG;
    const label = makeEl('span', '', `${product.optionalExtra} `);
    label.appendChild(makeEl('em', '', '(optional)'));
    li.appendChild(label);
    list.appendChild(li);
  }

  setField('price', `€${product.price}`);
  setField('price-prefix', product.pricePrefix || 'Price');

  if (product.kickstarterBackers) {
    setField('backers', product.kickstarterBackers);
    show('proof');
  }

  // Both "Get the adventure" buttons go to the real checkout, once the
  // adventure has a buyLink. Without one they stay on "#".
  setBuyLink(product.buyLink);
}

// Points both "Get the adventure" buttons (box and sticky bar) at a checkout.
// With no link they go nowhere ("#"), so nothing breaks while it's missing.
// A Payhip link (payhip.com/b/<key>) opens Payhip's checkout as a popup on
// this page; see initPayhip below. Any other link opens in a new tab.
function setBuyLink(url) {
  const key = payhipKey(url);
  ['buy-main', 'buy-sticky'].forEach(id => {
    const btn = document.getElementById(id);
    if (url) {
      btn.href = url;
      btn.target = '_blank';
      btn.rel = 'noopener';
    } else {
      btn.href = location.pathname + location.search + '#'; // this page, also under <base href="/">
      btn.removeAttribute('target');
      btn.removeAttribute('rel');
    }
    // The product key tells the popup which product to sell
    if (key) btn.dataset.payhipProduct = key;
    else delete btn.dataset.payhipProduct;
  });
  if (key) initPayhip();
}

// Gets the product key out of a Payhip link: "https://payhip.com/b/bQ2Fi" gives "bQ2Fi".
function payhipKey(url) {
  const match = /^https:\/\/payhip\.com\/b\/([A-Za-z0-9]+)/.exec(url || '');
  return match ? match[1] : null;
}

// Loads Payhip's checkout script once, and makes buy buttons that carry a
// product key open the checkout as a popup over this page.
// If the script hasn't loaded (slow connection, blocked), the click simply
// follows the link and opens the product on payhip.com in a new tab.
let payhipReady = false;
function initPayhip() {
  if (payhipReady) return;
  payhipReady = true;

  const script = document.createElement('script');
  script.src = 'https://payhip.com/payhip.js';
  script.async = true;
  document.head.appendChild(script);

  document.addEventListener('click', e => {
    const btn = e.target.closest('[data-payhip-product]');
    if (!btn) return;
    const checkout = window.Payhip && window.Payhip.Checkout;
    if (!checkout || typeof checkout.open !== 'function') return; // fall back to the link
    e.preventDefault();
    checkout.open({ product: btn.dataset.payhipProduct, method: 'overlay' });
  });
}

// The Digital / + Softcover switch in the buy box and the sticky bar.
// It only appears once the adventure has a "softcoverPrice" in products.json;
// until then the box looks exactly as before ("Starting from €15").
// Choosing an edition slides the switch, rolls the price to the new number,
// shows "+ shipping" for the softcover and changes where the buy buttons go. Both switches stay in sync.
function initEditionSwitch(product) {
  if (product.softcoverPrice == null || !product.optionalExtra) return;

  show('edition-switch');
  show('edition-switch-sticky');
  document.body.classList.add('has-editions');
  // No "Starting from" label: the switch already says which edition it is.
  document.querySelectorAll('[data-field="price-prefix"]').forEach(el => { el.hidden = true; });

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const switches = document.querySelectorAll('.seg');
  const radios = document.querySelectorAll('input[name="edition"], input[name="edition-sticky"]');
  const prices = document.querySelectorAll('[data-field="price"]');

  // Each price gets an inner <span>, so the old and new number can slide
  prices.forEach(el => {
    el.classList.add('roll');
    el.replaceChildren(makeEl('span', '', `€${product.price}`));
  });

  // The switch already offers the softcover, so the checklist doesn't list it
  const softLine = document.querySelector('#checklist li.opt');
  if (softLine) {
    // The Softcover line only shows while the softcover is chosen. It takes the
    // empty spot at the end of the list, so the box doesn't change height, and
    // fades in or out with the switch (see .soft-in in product.css).
    softLine.className = 'soft-in';
    softLine.setAttribute('aria-hidden', 'true');
    softLine.innerHTML = CHECK_SVG;
    softLine.appendChild(makeEl('span', '', product.optionalExtra));
  }

  let current = 'digital';
  const choose = (edition) => {
    if (edition === current) return;
    const soft = edition === 'softcover';
    current = edition;

    radios.forEach(radio => { radio.checked = radio.value === edition; });
    switches.forEach(sw => sw.classList.toggle('soft', soft));
    document.body.classList.toggle('soft-chosen', soft);
    if (softLine) softLine.setAttribute('aria-hidden', String(!soft));
    document.querySelectorAll('.ship-tag').forEach(tag => {
      tag.setAttribute('aria-hidden', String(!soft));
    });
    setBuyLink(soft ? product.softcoverBuyLink : product.buyLink);

    const text = `€${soft ? product.softcoverPrice : product.price}`;
    prices.forEach(el => rollPrice(el, text, soft ? 1 : -1, reduceMotion));

  };

  radios.forEach(radio => radio.addEventListener('change', () => choose(radio.value)));
}

// Slides the old price out and the new one in. direction 1 = up, -1 = down.
function rollPrice(el, text, direction, reduceMotion) {
  const old = el.lastElementChild;
  if (reduceMotion || !old || !el.animate) {
    el.replaceChildren(makeEl('span', '', text));
    return;
  }
  const next = makeEl('span', '', text);
  el.appendChild(next);
  const timing = { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' };
  old.animate([
    { transform: 'translateY(0)', opacity: 1 },
    { transform: `translateY(${-direction * 100}%)`, opacity: 0 },
  ], timing).onfinish = () => old.remove();
  next.animate([
    { transform: `translateY(${direction * 100}%)`, opacity: 0 },
    { transform: 'translateY(0)', opacity: 1 },
  ], timing);
}

// "The setup": a heading, the read-aloud box, a short line, and the acts.
// Older adventures without a "setup" block fall back to their "hook" and
// "pacing" fields, so they still get this section.
function renderSetup(product) {
  const setup = product.setup || {};
  setField('setup-heading', setup.heading || product.tagline);
  setField('setup-readaloud', setup.readAloud || product.hook.join(' '));
  setField('setup-body', setup.body || '');

  const acts = document.getElementById('acts');
  (setup.acts || product.pacing || []).forEach((name, i) => {
    const act = makeEl('div');
    act.appendChild(makeEl('b', '', name));
    act.appendChild(document.createTextNode(setup.acts ? `Act ${i + 1}` : `Part ${i + 1}`));
    acts.appendChild(act);
  });
}

// "What kind of night is this?" — uses the "night" list if there is one,
// otherwise turns the older "profile" numbers into the same kind of bars.
function renderNight(product) {
  const describe = n => (n >= 75 ? 'High' : n >= 60 ? 'Medium-high' : n >= 40 ? 'Medium' : 'Low');
  const rows = product.night || (product.profile ? [
    { label: 'Investigation', level: product.profile.investigation },
    { label: 'Roleplay', level: product.profile.social },
    { label: 'Combat', level: product.profile.combat },
    { label: 'Tension', level: product.profile.tension }
  ].map(r => ({ ...r, value: describe(r.level) })) : []);

  const container = document.getElementById('night-bars');
  rows.forEach(row => {
    const bar = makeEl('div', 'bar');
    const labels = makeEl('div', 'l');
    labels.appendChild(makeEl('span', '', row.label));
    labels.appendChild(makeEl('span', '', row.value));
    const track = makeEl('div', 't');
    const fill = makeEl('div', 'f');
    fill.style.width = `${row.level}%`;
    track.appendChild(fill);
    bar.appendChild(labels);
    bar.appendChild(track);
    container.appendChild(bar);
  });

  if (product.prepTime) {
    setField('prep-time', product.prepTime);
  } else {
    document.getElementById('prep-row').hidden = true;
  }
  if (!rows.length) document.getElementById('night-panel').hidden = true;
}

// Artist credits: the key-art credit, the "Illustrated by hand" block and
// the "All art by" lines. All of these only appear when the adventure has
// an "artist" in its data.
function renderArtist(product) {
  const artist = product.artist;
  if (!artist) return;
  setField('artist-name', artist.name);
  show('key-art-credit');
  show('spot-credit');
  show('cast-credit');

  // Only say "No AI-generated art" when that is true for this adventure.
  // Set "noAiClaim": true in products.json once all of its art is human-made.
  let line = `Every illustration is by ${artist.name}.`;
  if (artist.noAiClaim) line += ' No AI-generated art.';
  document.getElementById('collab-line').textContent = line;
  if (artist.portfolio) {
    const link = document.getElementById('collab-portfolio');
    link.href = artist.portfolio;
    setField('portfolio-label', `See ${artist.shortName || artist.name}'s portfolio`);
    link.hidden = false;
  }
  show('collab');
}

// "What's in the box": the package image and the numbered list.
function renderBox(product) {
  const box = product.box || {};
  const img = document.getElementById('box-image');
  if (box.image) {
    img.src = encodeURI(box.image);
    img.alt = `Everything in the ${product.title} package`;
  } else {
    document.getElementById('box-image-wrap').hidden = true;
  }
  setField('box-heading', box.heading || 'Everything for the evening.');
  const list = document.getElementById('box-items');
  (box.items || product.whatsIncluded).forEach((item, i) => {
    const li = makeEl('li');
    li.appendChild(makeEl('span', '', String(i + 1).padStart(2, '0')));
    li.appendChild(document.createTextNode(item));
    list.appendChild(li);
  });
}

// One location, shown large over its art.
function renderSpotlight(product) {
  const spot = product.locationsSpotlight;
  if (!spot || !spot.image) return; // no art yet: skip the section
  setField('spot-label', spot.moreCount ? `Location · 1 of ${spot.moreCount + 1}` : 'Location');
  setField('spot-name', spot.name);
  setField('spot-desc', spot.description);
  document.getElementById('spot-image').style.background = `${cssUrl(spot.image)} center / cover no-repeat`;
  show('spot');
}

// Look inside: real spreads from the module. Tabs switch the spread shown;
// clicking it opens a full-size reader. On desktop the reader shows whole
// spreads; on phones (under 700px) it shows one page at a time, so the text
// is big enough to read, and you swipe or tap the arrows to turn the page.
function renderLookInside(product) {
  const look = product.lookInside;
  if (!look || !look.spreads || !look.spreads.length) return;
  const spreads = look.spreads;

  setField('look-heading', look.heading);
  setField('look-text', look.text);

  const tabs = document.getElementById('look-tabs');
  const book = document.getElementById('look-book');
  const img = document.getElementById('look-img');
  let current = 0;

  const showSpread = (i) => {
    const previous = current;
    current = i;
    tabs.querySelectorAll('button').forEach((tab, n) => tab.setAttribute('aria-selected', String(n === i)));
    const spread = spreads[i];
    document.getElementById('look-caption').textContent = spread.caption;
    document.getElementById('look-pages').textContent = spread.pages;
    img.alt = `${spread.caption}, pages ${spread.pages} of the module`;
    if (img.getAttribute('src') === spread.image) return;
    if (!img.getAttribute('src')) { img.src = spread.image; return; }
    turnPage(spread.image, i > previous ? 1 : -1);
  };

  // Turns the page from the current spread to the next one, like a book:
  // forward, the right page turns over to the left; back, the left page turns
  // over to the right. The turning page is made of narrow strips hinged to each
  // other; giving the outer strips a bit more angle than the inner ones bends
  // the page into a curve, which straightens again as it lands. Each strip
  // darkens a little as it tilts away. Reduced motion: a plain swap.
  let flip = null;
  let flipFrame = null;
  const STRIPS = 10, TURN_MS = 800, CURL = 38; // curl: extra degrees at the outer edge
  const turnPage = (nextSrc, direction) => {
    const oldSrc = img.getAttribute('src');
    if (flip) { cancelAnimationFrame(flipFrame); flip.remove(); flip = null; }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { img.src = nextSrc; return; }

    const loader = new Image();
    loader.src = nextSrc;
    const ready = loader.decode ? loader.decode().catch(() => {}) : Promise.resolve();
    ready.then(() => {
      const W = img.clientWidth, H = img.clientHeight, half = W / 2, sw = half / STRIPS;
      const forward = direction > 0;
      const size = `${W}px ${H}px`;
      const face = (cls, src, x) => {
        const el = makeEl('div', cls);
        el.style.backgroundImage = `url("${src}")`;
        el.style.backgroundSize = size;
        el.style.backgroundPosition = `${-x}px 0`;
        const shade = makeEl('span', 'sh');
        el.appendChild(shade);
        return [el, shade];
      };

      const layer = makeEl('div', 'flip');
      // the half of the old spread that doesn't move
      const [still] = face('half ' + (forward ? 'l' : 'r'), oldSrc, forward ? 0 : half);
      layer.appendChild(still);

      // the turning page: strip 0 sits at the spine, each next strip hangs off the last
      const strips = [];
      let parent = layer;
      for (let i = 0; i < STRIPS; i++) {
        const strip = makeEl('div', 'strip');
        strip.style.width = `${sw + 1}px`; // 1px overlap hides the seams between strips
        if (forward) {
          strip.style.left = i === 0 ? `${half}px` : `${sw}px`;
          strip.style.transformOrigin = 'left center';
        } else {
          strip.style.left = i === 0 ? `${half - sw - 1}px` : `${-sw}px`;
          strip.style.transformOrigin = 'right center';
        }
        // front: the old page at this spot; back: the new page where it lands
        const frontX = forward ? half + i * sw : half - (i + 1) * sw - 1;
        const backX = forward ? half - (i + 1) * sw - 1 : half + i * sw;
        const [front, frontShade] = face('f', oldSrc, frontX);
        const [back, backShade] = face('k', nextSrc, backX);
        strip.append(front, back);
        parent.appendChild(strip);
        strips.push({ strip, frontShade, backShade });
        parent = strip;
      }

      book.appendChild(layer);
      flip = layer;
      img.src = nextSrc; // the new spread lies underneath

      const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
      const sign = forward ? -1 : 1;
      const start = performance.now();
      const step = (now) => {
        const p = ease(Math.min(1, (now - start) / TURN_MS));
        const base = 180 * p;
        const curl = Math.sin(Math.PI * p) * CURL; // strongest halfway, flat at both ends
        let before = 0;
        strips.forEach(({ strip, frontShade, backShade }, i) => {
          const angle = Math.max(0, Math.min(180, base + curl * (i / (STRIPS - 1) - 0.35)));
          strip.style.transform = `rotateY(${sign * (angle - before)}deg)`;
          before = angle;
          const dark = Math.sin((angle * Math.PI) / 180) * 0.32;
          frontShade.style.opacity = dark;
          backShade.style.opacity = dark;
        });
        if (p < 1) {
          flipFrame = requestAnimationFrame(step);
        } else {
          layer.remove();
          if (flip === layer) flip = null;
        }
      };
      flipFrame = requestAnimationFrame(step);
    });
  };

  if (spreads.length > 1) {
    spreads.forEach((spread, i) => {
      const tab = makeEl('button');
      tab.type = 'button';
      tab.setAttribute('role', 'tab');
      tab.appendChild(makeEl('small', '', spread.label));
      tab.appendChild(document.createTextNode(spread.title));
      tab.addEventListener('click', () => { cancelAutoTurn(); showSpread(i); });
      tabs.appendChild(tab);
    });
  } else {
    tabs.hidden = true;
  }
  showSpread(0);

  // The section opens on the first spread. The first time the book is well in
  // view, it waits a moment and then turns to the second spread by itself, once.
  // Clicking a tab before that cancels it. The next spread is loaded in the
  // background as the section comes near, so the turn doesn't have to wait.
  let autoTurn = null;
  let autoObserver = null;
  const cancelAutoTurn = () => {
    clearTimeout(autoTurn);
    autoTurn = null;
    if (autoObserver) { autoObserver.disconnect(); autoObserver = null; }
  };
  if (spreads.length > 1 && 'IntersectionObserver' in window) {
    const preload = new IntersectionObserver((entries) => {
      if (!entries.some(e => e.isIntersecting)) return;
      preload.disconnect();
      spreads.slice(1).forEach(spread => { new Image().src = spread.image; });
    }, { rootMargin: '600px 0px' });
    preload.observe(book);

    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      autoObserver = new IntersectionObserver((entries) => {
        if (!entries.some(e => e.isIntersecting)) return;
        autoObserver.disconnect();
        autoObserver = null;
        autoTurn = setTimeout(() => { autoTurn = null; if (current === 0) showSpread(1); }, 900);
      }, { threshold: 0.6 });
      autoObserver.observe(book);
    }
  }

  // ----- the reader -----
  const reader = document.getElementById('reader');
  const stage = document.getElementById('reader-stage');
  const readerImg = document.getElementById('reader-img');
  const prev = document.getElementById('reader-prev');
  const next = document.getElementById('reader-next');
  const hint = document.getElementById('reader-hint');
  const phone = () => window.matchMedia('(max-width: 700px)').matches;
  let position = 0; // desktop: spread number; phone: page number (2 per spread)

  const draw = () => {
    const onPhone = phone();
    const total = onPhone ? spreads.length * 2 : spreads.length;
    const spread = spreads[onPhone ? Math.floor(position / 2) : position];
    if (readerImg.getAttribute('src') !== spread.image) readerImg.src = spread.image;
    readerImg.alt = `${spread.caption}, pages ${spread.pages} of the module`;
    stage.classList.toggle('page', onPhone);
    stage.classList.toggle('right', onPhone && position % 2 === 1);
    document.getElementById('reader-label').textContent = spread.label;
    document.getElementById('reader-title').textContent = `${spread.caption} · pages ${spread.pages}`;
    prev.disabled = position === 0;
    next.disabled = position === total - 1;
    hint.textContent = onPhone
      ? `Page ${position + 1} of ${total} · swipe to turn the page`
      : `${position + 1} of ${total} · Esc to close · arrow keys to turn the page`;
  };
  const go = (step) => {
    const total = phone() ? spreads.length * 2 : spreads.length;
    position = Math.max(0, Math.min(total - 1, position + step));
    draw();
  };
  const open = () => {
    position = phone() ? current * 2 : current;
    reader.hidden = false;
    document.body.classList.add('reader-open');
    draw();
    document.getElementById('reader-close').focus();
  };
  const close = () => {
    reader.hidden = true;
    document.body.classList.remove('reader-open');
    book.focus();
  };

  book.addEventListener('click', () => { cancelAutoTurn(); open(); });
  document.getElementById('reader-close').addEventListener('click', close);
  prev.addEventListener('click', () => go(-1));
  next.addEventListener('click', () => go(1));
  reader.addEventListener('click', (e) => { if (e.target === reader || e.target === stage) close(); });
  document.addEventListener('keydown', (e) => {
    if (reader.hidden) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft') go(-1);
    if (e.key === 'ArrowRight') go(1);
    if (e.key === 'Tab') { // keep keyboard focus inside the reader
      const items = [...reader.querySelectorAll('button:not([disabled])')];
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  let startX = null; // swipe on phones
  stage.addEventListener('touchstart', (e) => { if (e.touches.length === 1) startX = e.touches[0].clientX; }, { passive: true });
  stage.addEventListener('touchend', (e) => {
    if (startX === null) return;
    const dx = e.changedTouches[0].clientX - startX;
    startX = null;
    if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
  });

  show('look');
}

// Placeholder entries (marked "placeholder": true in products.json) show while
// you work: on your own computer (Live Preview runs on localhost / 127.0.0.1),
// on Netlify preview links (their address contains "--"), or with &preview=1
// in the address. On the real live site they stay hidden, so unconfirmed text
// never reaches visitors.
const PREVIEW = new URLSearchParams(location.search).has('preview')
  || ['localhost', '127.0.0.1', ''].includes(location.hostname)
  || location.hostname.includes('--');
const live = (items) => (items || []).filter(item => PREVIEW || !item.placeholder);

// From other tables: quotes from DMs who ran the adventure, as three cards.
function renderReviews(product) {
  const reviews = product.reviews;
  const items = live(reviews && reviews.items);
  if (!items.length) return;
  setField('reviews-heading', reviews.heading);
  setField('reviews-note', reviews.note);
  const grid = document.getElementById('reviews-grid');
  items.forEach(item => {
    const card = makeEl('figure', 'rv-card');
    card.appendChild(makeEl('blockquote', '', item.quote));
    const who = makeEl('figcaption');
    who.appendChild(makeEl('b', '', item.name));
    if (item.detail) who.appendChild(makeEl('span', '', item.detail));
    card.appendChild(who);
    grid.appendChild(card);
  });
  show('reviews');
}

// Before you buy: questions with answers that open and close. The first one
// starts open, so visitors see that the answers are real.
function renderFaq(product) {
  const faq = product.faq;
  const items = live(faq && faq.items);
  if (!items.length) return;
  setField('faq-heading', faq.heading);
  if (faq.askLink || PREVIEW) {
    document.getElementById('faq-ask-link').href = faq.askLink || (location.pathname + location.search + '#');
    show('faq-ask');
  }
  const list = document.getElementById('faq-list');
  const PLUS = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#D9A441" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path class="v" d="M12 5v14"/><path d="M5 12h14"/></svg>';
  items.forEach((item, i) => {
    const wrap = makeEl('div', 'acc-item' + (i === 0 ? ' open' : ''));
    const button = makeEl('button', 'acc-q');
    button.type = 'button';
    button.id = `faq-q-${i}`;
    button.setAttribute('aria-expanded', String(i === 0));
    button.setAttribute('aria-controls', `faq-a-${i}`);
    button.appendChild(makeEl('span', '', item.q));
    const toggle = makeEl('span', 'acc-tog');
    toggle.innerHTML = PLUS;
    button.appendChild(toggle);
    const answer = makeEl('div', 'acc-a');
    answer.id = `faq-a-${i}`;
    answer.setAttribute('role', 'region');
    answer.setAttribute('aria-labelledby', button.id);
    const inner = makeEl('div');
    inner.appendChild(makeEl('p', '', item.a));
    answer.appendChild(inner);
    button.addEventListener('click', () => {
      const open = !wrap.classList.contains('open');
      wrap.classList.toggle('open', open);
      button.setAttribute('aria-expanded', String(open));
    });
    wrap.append(button, answer);
    list.appendChild(wrap);
  });
  show('faqs');
}

// Battle maps: one map in eight versions (dawn or night, gridless or gridded,
// interior or exterior). Each switch fades the map to the matching image.
// The first time the map is well in view, it shows each switch once (night,
// then the grid, then the roofs). Clicking any switch stops that tour.
// When an adventure has a battleMap, this section replaces the spotlight.
function renderBattleMap(product) {
  const bm = product.battleMap;
  if (!bm || !bm.images) return false;

  setField('maps-heading', bm.heading);
  setField('maps-text', bm.text);
  setField('maps-name', bm.name);
  const specs = document.getElementById('maps-specs');
  (bm.specs || []).forEach(text => {
    const li = makeEl('li');
    li.innerHTML = CHECK_SVG;
    li.appendChild(makeEl('span', '', text));
    specs.appendChild(li);
  });

  const stage = document.getElementById('map-stage');
  const vignette = stage.querySelector('.map-vig');
  const images = {};
  Object.entries(bm.images).forEach(([key, src]) => {
    const img = document.createElement('img');
    img.src = src;
    img.alt = '';
    img.decoding = 'async';
    img.loading = 'lazy'; // the 8 versions only download when the section comes near
    stage.insertBefore(img, vignette);
    images[key] = img;
  });

  const state = { time: 'dawn', grid: 'gridless', roof: 'int' };
  const words = { dawn: 'at dawn', night: 'at night', gridless: 'without a grid', gridded: 'with a grid', int: 'with the interiors visible', roof: 'with the rooftops on' };
  let shown = images['gridless-dawn-int'];
  if (!shown) return false;
  shown.classList.add('on');

  const update = () => {
    const next = images[`${state.grid}-${state.time}-${state.roof}`];
    if (next && next !== shown) {
      Object.values(images).forEach(img => img.classList.remove('top'));
      next.classList.add('top', 'on'); // the new version fades in on top
      const previous = shown;
      shown = next;
      setTimeout(() => { if (previous !== shown) previous.classList.remove('on'); }, 950);
    }
    document.querySelectorAll('#map .sw').forEach(sw => {
      const value = state[sw.dataset.k];
      sw.querySelectorAll('button').forEach((button, i) => {
        const on = button.dataset.v === value;
        button.setAttribute('aria-pressed', String(on));
        if (on) sw.classList.toggle('b', i === 1); // slides the highlight
      });
    });
    stage.setAttribute('aria-label', `${bm.name}${bm.area ? ', ' + bm.area : ''}: battle map ${words[state.time]}, ${words[state.grid]}, ${words[state.roof]}`);
  };

  let tour = [];
  document.querySelectorAll('#map .sw button').forEach(button => {
    button.addEventListener('click', () => {
      tour.forEach(clearTimeout);
      tour = [];
      state[button.closest('.sw').dataset.k] = button.dataset.v;
      update();
    });
  });
  update();

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduceMotion && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      observer.disconnect();
      [['time', 'night', 700], ['grid', 'gridded', 2100], ['roof', 'roof', 3500]].forEach(([k, v, ms]) => {
        tour.push(setTimeout(() => { state[k] = v; update(); }, ms));
      });
    }, { threshold: 0.6 });
    observer.observe(stage);
  }

  show('maps');
  return true;
}

// NPCs & Monsters: the first character is shown large (the boss), then the
// rest, then a "+N more" tile.
function renderCast(product) {
  const cast = product.cast;
  if (!cast || !cast.items || !cast.items.length) return;
  const grid = document.getElementById('cast-grid');

  cast.items.forEach((member, i) => {
    const tile = makeEl('div', 'stile' + (i === 0 ? ' boss' : ''));
    const art = makeEl('div', 'sart' + (member.monster ? ' m' : ''));
    if (member.image) {
      art.classList.add('has-img');
      art.style.backgroundImage = cssUrl(member.image);
    } else {
      art.textContent = `${member.monster ? 'Monster art' : 'Portrait'}: ${member.name}`;
    }
    const overlay = makeEl('div', 'sov');
    overlay.appendChild(makeEl('span', 'stag' + (member.monster ? ' m' : ''), member.type));
    overlay.appendChild(makeEl('span', 'snm', member.name));
    tile.appendChild(art);
    tile.appendChild(overlay);
    grid.appendChild(tile);
  });

  if (cast.moreCount) {
    const tile = makeEl('div', 'stile');
    const more = makeEl('div', 'shid');
    more.innerHTML = BOOK_SVG;
    more.appendChild(makeEl('b', '', `+${cast.moreCount} more`));
    more.appendChild(makeEl('span', '', 'NPCs and monsters waiting in the book'));
    tile.appendChild(more);
    grid.appendChild(tile);
  }
  show('cast');
}

// "Made by people": who wrote, illustrated and mapped this adventure.
function renderPeople(product) {
  if (!product.people || !product.people.length) return;
  setField('people-heading', product.peopleHeading || 'The people behind this adventure.');
  const container = document.getElementById('people');
  product.people.forEach(person => {
    const block = makeEl('div');
    block.appendChild(makeEl('span', 'role', person.role));
    block.appendChild(makeEl('div', 'name', person.name));
    block.appendChild(makeEl('p', '', person.note));
    container.appendChild(block);
  });
  setField('track-record', product.trackRecord || '');
  show('people-section');
}

// The buy bar at the bottom slides in once the main "Get the adventure"
// button has scrolled up out of view.
function initStickyBar(product) {
  setField('sticky-line', product.stickyLine ? `· ${product.stickyLine}` : '');
  const mainButton = document.getElementById('buy-main');
  const bar = document.querySelector('.sticky');
  const update = () => {
    bar.classList.toggle('visible', mainButton.getBoundingClientRect().bottom < 0);
  };
  window.addEventListener('scroll', update, { passive: true });
  update();
}

function showNotFound() {
  document.getElementById('product-content').hidden = true;
  document.getElementById('product-not-found').hidden = false;
}

// Shown when data/products.json itself couldn't be loaded (a network hiccup,
// or the file opened by double-clicking). Reuses the "not found" block with
// different words, so the visitor gets a way forward instead of a blank page.
function showLoadError() {
  const box = document.getElementById('product-not-found');
  box.querySelector('h1').textContent = 'This page didn\'t load properly';
  box.querySelector('p').innerHTML = 'Something went wrong while loading the adventure. <a href="">Reload the page</a> to try again.';
  showNotFound();
}

// Updates the page's description and share tags with this adventure's own
// text and image. Google reads these after the page has loaded; Facebook and
// other sites that don't run JavaScript keep seeing the general tags in
// adventure.html.
function setPageMeta(id, product) {
  const set = (selector, attr, value) => {
    const el = document.querySelector(selector);
    if (el && value) el.setAttribute(attr, value);
  };
  const url = `https://critscrafts.com/adventures/${encodeURIComponent(id)}/`;
  const description = product.shortHook || product.tagline || '';
  const image = product.coverImage ? `https://critscrafts.com/${product.coverImage}` : '';
  set('meta[name="description"]', 'content', description);
  set('link[rel="canonical"]', 'href', url);
  set('meta[property="og:title"]', 'content', document.title);
  set('meta[property="og:description"]', 'content', description);
  set('meta[property="og:url"]', 'content', url);
  set('meta[property="og:image"]', 'content', image);
  addProductData(id, product, url, image, description);
}

// Product data for search engines (schema.org "Product", as JSON-LD).
// It's invisible on the page; Google reads it and can show the price and
// availability in search results. Built from products.json, so a new
// adventure gets it automatically. Only adventures on sale ("available")
// get offers with a price; remasters are listed without one.
function addProductData(id, product, url, image, description) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    description: description,
    sku: id,
    url: url,
    brand: { '@type': 'Brand', name: 'Crits & Crafts' },
    category: 'Tabletop role-playing game adventure (D&D 5E)'
  };
  if (image) data.image = [image];
  if (product.status === 'available' && typeof product.price === 'number') {
    const offer = (name, price) => ({
      '@type': 'Offer',
      name: name,
      price: price.toFixed(2),
      priceCurrency: 'EUR',
      availability: 'https://schema.org/InStock',
      url: url
    });
    data.offers = [offer('Digital adventure', product.price)];
    if (typeof product.softcoverPrice === 'number') {
      data.offers.push(offer('Softcover bundle', product.softcoverPrice));
    }
  }
  const tag = document.createElement('script');
  tag.type = 'application/ld+json';
  tag.textContent = JSON.stringify(data);
  document.head.appendChild(tag);
}

// --- The main flow ---------------------------------------------------------
async function initProductPage() {
  // Which adventure? On the live site the page at /adventures/<id>/ names it
  // in a <meta name="adventure-id"> tag; in Live Preview it's ?id= in the URL.
  const idMeta = document.querySelector('meta[name="adventure-id"]');
  const id = new URLSearchParams(window.location.search).get('id') || (idMeta && idMeta.content);
  if (!id) return showNotFound();

  let product;
  try {
    product = await fetchProduct(id);
  } catch (err) {
    // fetch() fails if the page is opened by double-clicking the file
    // instead of through Live Server or the real site, or on a network error.
    return showLoadError();
  }
  if (!product) return showNotFound();

  document.title = `${product.title} · Crits & Crafts`;
  setPageMeta(id, product);
  renderHero(product);
  renderBuyBox(product);
  initEditionSwitch(product);
  renderSetup(product);
  renderNight(product);
  renderArtist(product);
  renderBox(product);
  renderLookInside(product);
  renderReviews(product);
  if (!renderBattleMap(product)) renderSpotlight(product);
  renderCast(product);
  renderPeople(product);
  renderFaq(product);

  document.getElementById('product-content').hidden = false;
  initStickyBar(product);
}

initProductPage();
