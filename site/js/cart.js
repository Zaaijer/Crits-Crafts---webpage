/* ==========================================================
   The cart (Shopify behind our own site)

   What this file does:
   - Puts a bag icon in the top bar of every page. The bag opens
     a cart that folds out from the top right, where buyers can
     switch edition, change the number of softcovers and remove items.
   - On an adventure page, "Add to cart" adds the chosen edition.
   - "Continue to secure checkout" opens Shopify's checkout in this
     same tab. When the buyer comes back (Back button, or the link on
     Shopify's thank-you page), the cart asks Shopify whether the
     order went through.
   - Shipping costs show in the cart and under the buy button, for the
     visitor's region (guessed from the browser's time zone, changeable
     under "Other countries"), so nobody meets them for the first time
     at checkout (SHIPPING below).

   Where the data lives:
   - The cart itself lives at Shopify. This browser only remembers
     the cart's number (localStorage "cc-cart-id"), so the cart
     stays when you move between pages.
   - Which Shopify product belongs to which adventure and edition
     is set per adventure in data/products.json, under "shopify"
     (the product "handles" from Shopify).

   If Shopify can't be reached, the buy buttons keep their normal
   link (buyLink in products.json), so the site can still sell.

   Shopify's Storefront API is reached through the Headless channel
   with its PUBLIC access token (below). That token is meant to sit
   in website code: it can only read products and manage carts.
   Never put the PRIVATE token here. Products must be published to
   the Headless channel to show up. The store address must also be
   in the security policy (connect-src in site/_headers).
   ========================================================== */
(function () {
  var SHOP = 'critscrafts.myshopify.com';
  var API = 'https://' + SHOP + '/api/2026-10/graphql.json';
  var PUBLIC_TOKEN = '7d9c343a7b232fa2dfc413607f4580fa'; // Headless channel, storefront "critscrafts.com" 
  var CART_KEY = 'cc-cart-id';
  var MAX_SOFTCOVERS = 9;

  // Shipping (PostNL letterbox parcel, up to 3 softcovers per parcel).
  // These must match the shipping rates set in Shopify (Settings > Shipping).
  // Change them here when PostNL or Shopify prices change.
  var PER_PARCEL = 3;
  var SHIPPING = [            // one row per number of parcels: 1, 2, 3
    { nl: 4.95, eu: 6.95, world: 9.95 },
    { nl: 8.95, eu: 12.95, world: 18.95 },
    { nl: 12.95, eu: 18.95, world: 27.95 }
  ];

  var products = {};   // data/products.json
  var variants = {};   // adventure id -> { digital: {...}, softcover: {...} }
  var byVariant = {};  // Shopify variant id -> { id, edition }
  var cart = null;     // the cart as Shopify returns it
  var ready = false;   // true once the Shopify products are known
  var queue = Promise.resolve();
  var lastFocus = null;

  // ---------- Small helpers ----------
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function money(amount, currency) {
    var n = Number(amount);
    var sign = currency === 'EUR' || !currency ? '€' : currency + ' ';
    return sign + (n % 1 === 0 ? String(n) : n.toFixed(2));
  }
  // ---------- Shipping by region ----------
  // We guess the visitor's region from their browser's time zone
  // (e.g. "Europe/Amsterdam"): free, no outside service, no cookie. It only
  // picks which of three prices to show; "Other countries" lets the buyer
  // change it, and Shopify charges the real rate for their address.
  var REGION_KEY = 'cc-ship-region';
  var REGIONS = [
    { id: 'nl', name: 'Netherlands', line: 'to the Netherlands' },
    { id: 'eu', name: 'Other EU countries', line: 'within the EU' },
    { id: 'world', name: 'Rest of the world', line: 'outside the EU' }
  ];
  var EU_ZONES = /^(Europe\/(Vienna|Brussels|Sofia|Zagreb|Nicosia|Prague|Copenhagen|Tallinn|Helsinki|Mariehamn|Paris|Berlin|Busingen|Athens|Budapest|Dublin|Rome|Riga|Vilnius|Luxembourg|Malta|Warsaw|Lisbon|Bucharest|Bratislava|Ljubljana|Madrid|Stockholm)|Asia\/(Nicosia|Famagusta)|Atlantic\/(Madeira|Azores|Canary)|Africa\/Ceuta)$/;
  var region = null;
  function guessRegion() {
    try { var saved = localStorage.getItem(REGION_KEY); if (saved && SHIPPING_FOR(saved)) return saved; } catch (e) { /* ignore */ }
    var tz = '';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* ignore */ }
    if (!tz) return 'nl';                       // can't tell: show the home rate
    if (tz === 'Europe/Amsterdam') return 'nl';
    return EU_ZONES.test(tz) ? 'eu' : 'world';
  }
  function SHIPPING_FOR(id) { return REGIONS.filter(function (r) { return r.id === id; })[0]; }
  function parcelsFor(softcovers) { return Math.min(SHIPPING.length, Math.max(1, Math.ceil(softcovers / PER_PARCEL))); }
  function shipPrice(softcovers, id) { return money(SHIPPING[parcelsFor(softcovers) - 1][id || region]); }
  function setRegion(id) {
    region = id;
    try { localStorage.setItem(REGION_KEY, id); } catch (e) { /* lasts for this page */ }
    document.querySelectorAll('[data-ship-line]').forEach(function (n) { n.dispatchEvent(new Event('ship:update')); });
  }

  // A shipping line plus "Other countries", which unfolds a small table
  // right below it. build(region) returns the line's text.
  var tableCount = 0;
  function shipLine(container, softcovers, build) {
    var line = el('span', 'ship-text');
    var more = el('button', 'ship-more', 'Other countries');
    more.type = 'button';
    var table = el('div', 'ship-table');
    table.id = 'ship-table-' + (++tableCount);
    table.hidden = true;
    more.setAttribute('aria-expanded', 'false');
    more.setAttribute('aria-controls', table.id);
    function fill() {
      line.textContent = build(SHIPPING_FOR(region));
      table.innerHTML = '';
      var cap = el('p', 'st-cap', softcovers > PER_PARCEL
        ? 'Shipping for ' + softcovers + ' softcovers (' + parcelsFor(softcovers) + ' parcels)'
        : 'Shipping per parcel (up to 3 softcovers)');
      table.appendChild(cap);
      REGIONS.forEach(function (r) {
        var b = el('button', 'st-row');
        b.type = 'button';
        b.setAttribute('aria-pressed', String(r.id === region));
        b.appendChild(el('span', '', r.name));
        b.appendChild(el('span', 'st-p', shipPrice(softcovers, r.id)));
        b.addEventListener('click', function () { setRegion(r.id); more.focus(); });
        table.appendChild(b);
      });
      table.appendChild(el('p', 'st-fine', 'Prices include VAT. Shopify calculates the exact rate for your address at checkout.'));
    }
    more.addEventListener('click', function () {
      var show = table.hidden;
      table.hidden = !show;
      more.setAttribute('aria-expanded', String(show));
    });
    container.setAttribute('data-ship-line', '');
    container.addEventListener('ship:update', function () {
      fill();
      table.hidden = true;
      more.setAttribute('aria-expanded', 'false');
    });
    fill();
    container.appendChild(line);
    container.appendChild(document.createTextNode(' '));
    container.appendChild(more);
    container.appendChild(table);
  }

  function storedId() { try { return localStorage.getItem(CART_KEY); } catch (e) { return null; } }
  function storeId(id) { try { if (id) localStorage.setItem(CART_KEY, id); else localStorage.removeItem(CART_KEY); } catch (e) { /* storage unavailable: the cart lasts for this page */ } }
  function track(event, value) {
    // Only sends when the visitor accepted cookies (js/consent.js loads the trackers)
    if (window.gtag) gtag('event', event, { currency: 'EUR', value: value });
    if (window.fbq) fbq('track', event === 'add_to_cart' ? 'AddToCart' : 'InitiateCheckout', { currency: 'EUR', value: value });
  }

  // ---------- Talking to Shopify ----------
  function gql(query, variables) {
    return fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Shopify-Storefront-Access-Token': PUBLIC_TOKEN },
      body: JSON.stringify({ query: query, variables: variables || {} })
    }).then(function (r) {
      // On an error, include Shopify's own explanation in the console message
      if (!r.ok) return r.text().then(function (t) { throw new Error('Shopify answered ' + r.status + ': ' + t.slice(0, 300)); });
      return r.json();
    }).then(function (j) {
      if (j.errors && j.errors.length) throw new Error(j.errors.map(function (e) { return e.message; }).join('; '));
      return j.data;
    });
  }
  // The parts of a cart this page uses
  var CART = 'id checkoutUrl totalQuantity cost { subtotalAmount { amount currencyCode } } ' +
    'lines(first: 50) { nodes { id quantity merchandise { ... on ProductVariant { id } } cost { totalAmount { amount currencyCode } } } }';
  function mutate(name, args, vars) {
    var q = 'mutation M(' + args + ') { ' + name + ' { cart { ' + CART + ' } userErrors { message } } }';
    return gql(q, vars).then(function (d) {
      var res = d[name.split('(')[0]];
      if (res.userErrors && res.userErrors.length) throw new Error(res.userErrors[0].message);
      return res.cart;
    });
  }
  function cartCreate(lines) { return mutate('cartCreate(input: { lines: $lines })', '$lines: [CartLineInput!]', { lines: lines }); }
  function linesAdd(lines) { return mutate('cartLinesAdd(cartId: $id, lines: $lines)', '$id: ID!, $lines: [CartLineInput!]!', { id: cart.id, lines: lines }); }
  function linesUpdate(lines) { return mutate('cartLinesUpdate(cartId: $id, lines: $lines)', '$id: ID!, $lines: [CartLineUpdateInput!]!', { id: cart.id, lines: lines }); }
  function linesRemove(ids) { return mutate('cartLinesRemove(cartId: $id, lineIds: $ids)', '$id: ID!, $ids: [ID!]!', { id: cart.id, ids: ids }); }
  function fetchCart(id) { return gql('query C($id: ID!) { cart(id: $id) { ' + CART + ' } }', { id: id }).then(function (d) { return d.cart; }); }

  // Looks up the Shopify product for every adventure and edition in products.json
  function loadVariants() {
    var parts = [], keys = [];
    Object.keys(products).forEach(function (id) {
      var map = products[id].shopify;
      if (!map) return;
      ['digital', 'softcover'].forEach(function (ed) {
        var handle = String(map[ed] || '').replace(/[^a-z0-9-]/g, '');
        if (!handle) return;
        var alias = 'p' + keys.length;
        keys.push({ alias: alias, id: id, edition: ed });
        parts.push(alias + ': product(handle: "' + handle + '") { variants(first: 1) { nodes { id availableForSale price { amount currencyCode } } } }');
      });
    });
    if (!parts.length) return Promise.resolve(false);
    return gql('query P { ' + parts.join(' ') + ' }').then(function (d) {
      keys.forEach(function (k) {
        var v = d[k.alias] && d[k.alias].variants.nodes[0];
        if (!v) return;
        variants[k.id] = variants[k.id] || {};
        variants[k.id][k.edition] = { variantId: v.id, available: v.availableForSale, price: v.price };
        byVariant[v.id] = { id: k.id, edition: k.edition };
      });
      return Object.keys(variants).length > 0;
    });
  }

  // Runs cart changes one after the other, with the controls resting meanwhile
  function change(work, note) {
    queue = queue.then(function () {
      setBusy(true);
      return work().then(function (c) {
        if (c) { cart = c; storeId(c.id); }
        render();
        if (note !== undefined) say(note);
      }).catch(function (err) {
        console.error('Cart:', err);
        say('Something went wrong reaching the shop. Please try again, or email info@critscrafts.com.', true);
      }).then(function () { setBusy(false); });
    });
    return queue;
  }

  // ---------- Cart actions ----------
  function lineFor(id, edition) {
    if (!cart) return null;
    var v = variants[id] && variants[id][edition];
    if (!v) return null;
    return cart.lines.nodes.find(function (l) { return l.merchandise.id === v.variantId; }) || null;
  }
  function add(id, edition) {
    var p = products[id];
    var v = variants[id] && variants[id][edition];
    if (!v) { edition = 'digital'; v = variants[id] && variants[id].digital; }
    if (!v) return;
    open();
    if (!v.available) { say(p.title + (edition === 'softcover' ? ' (softcover)' : '') + ' is sold out at the moment.', true); return; }
    var existing = lineFor(id, edition);
    if (existing && edition === 'digital') { say(p.title + ' (digital) is already in your cart.'); return; }
    if (existing && existing.quantity >= MAX_SOFTCOVERS) { say('That is the most softcovers we can send in one order. Email us for larger orders.'); return; }
    track('add_to_cart', Number(v.price.amount));
    change(function () {
      if (existing) return linesUpdate([{ id: existing.id, quantity: existing.quantity + 1 }]);
      var line = [{ merchandiseId: v.variantId, quantity: 1 }];
      return cart ? linesAdd(line) : cartCreate(line);
    }, existing ? 'Added another softcover of ' + p.title + '.'
      : 'Added ' + p.title + (edition === 'softcover' ? ' (softcover + digital).' : ' (digital).'));
  }
  function setQty(line, q) {
    change(function () { return linesUpdate([{ id: line.id, quantity: Math.max(1, Math.min(MAX_SOFTCOVERS, q)) }]); });
  }
  function remove(line) {
    change(function () { return linesRemove([line.id]); }, '');
  }
  function setEdition(line, info, edition) {
    if (info.edition === edition) return;
    var target = variants[info.id] && variants[info.id][edition];
    if (!target || !target.available) return;
    var other = lineFor(info.id, edition);
    change(function () {
      if (other) {
        // The other edition is already in the cart: fold this line into it
        var q = edition === 'softcover' ? Math.min(MAX_SOFTCOVERS, other.quantity + line.quantity) : 1;
        return linesUpdate([{ id: other.id, quantity: q }]).then(function (c) { cart = c; return linesRemove([line.id]); });
      }
      return linesUpdate([{ id: line.id, merchandiseId: target.variantId, quantity: edition === 'digital' ? 1 : line.quantity }]);
    }, '');
  }

  // ---------- Checkout ----------
  // The checkout opens in this same tab, like most web shops: no popup
  // blockers, no window hiding behind the page, and the browser's Back
  // button brings the buyer straight back to their cart.
  // Before leaving we note the cart's number for this tab (sessionStorage),
  // so that on the way back we can tell "came back to shop" from "ordered".
  var LEFT_KEY = 'cc-checkout-cart';
  // Every order holds digital files (the softcover comes with them too). In the
  // EU a buyer only gives up the 14-day right to cancel a download if they ask
  // for delivery right away and confirm it before paying. Shopify's checkout
  // can't ask that, so the cart does: checkout only continues once it's ticked.
  var instantOk = false;
  function checkout() {
    if (!cart || !cart.checkoutUrl) return;
    if (!instantOk) {
      var err = foot.querySelector('.cf-err');
      var box = foot.querySelector('#cf-instant');
      if (err) err.hidden = false;
      if (box) box.focus();
      return;
    }
    track('begin_checkout', Number(cart.cost.subtotalAmount.amount));
    try { sessionStorage.setItem(LEFT_KEY, cart.id); } catch (e) { /* no storage: no welcome-back note */ }
    var go = foot.querySelector('.cart-checkout');
    if (go) { go.disabled = true; go.textContent = 'Opening secure checkout…'; }
    location.href = cart.checkoutUrl;
  }

  // Back from the checkout: a cart Shopify no longer knows has become an order.
  function checkReturn() {
    var left;
    try { left = sessionStorage.getItem(LEFT_KEY); sessionStorage.removeItem(LEFT_KEY); } catch (e) { return; }
    if (!left) return;
    fetchCart(left).then(function (c) {
      if (c) {                     // still a cart: they came back to keep shopping
        cart = c;
        open();
        return;
      }
      cart = null;
      storeId(null);
      open('Thank you for your order. Your download links are on their way by email.');
    }).catch(function () { render(); });
  }

  // ---------- The icon and the panel ----------
  var BAG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 8h14l-1.2 11.2a1.5 1.5 0 0 1-1.5 1.3H7.7a1.5 1.5 0 0 1-1.5-1.3L5 8z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/></svg>';
  var btn, badge, panel, scrim, list, foot, msg;

  function buildIcon(nav) {
    btn = el('button', 'cart-btn');
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Open cart');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', 'cart-panel');
    btn.innerHTML = BAG;
    badge = el('span', 'cart-count');
    btn.appendChild(badge);
    // "Browse adventures", the bag and the phone menu sit together on the right
    var right = el('div', 'nav-right');
    var browse = nav.querySelector('.nav-browse');
    var menu = nav.querySelector('.menu-btn');
    if (browse) right.appendChild(browse);
    right.appendChild(btn);
    if (menu) right.appendChild(menu);
    nav.insertBefore(right, nav.querySelector('.mobile-menu'));
    btn.addEventListener('click', function () { open(); });
  }

  function buildPanel() {
    scrim = el('div', 'cart-scrim');
    scrim.addEventListener('click', close);
    panel = el('aside', 'cart-panel');
    panel.id = 'cart-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', 'Your cart');
    panel.innerHTML =
      '<div class="cart-head"><h2>Your cart<span></span></h2>' +
      '<button type="button" class="cart-x" aria-label="Close cart"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
      '<div class="cart-msg" role="status" aria-live="polite"></div>' +
      '<div class="cart-items"></div><div class="cart-foot"></div>';
    document.body.appendChild(scrim);
    document.body.appendChild(panel);
    list = panel.querySelector('.cart-items');
    foot = panel.querySelector('.cart-foot');
    msg = panel.querySelector('.cart-msg');
    panel.querySelector('.cart-x').addEventListener('click', close);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && panel.classList.contains('open')) close(); });
  }

  function say(text, isError) {
    if (!msg) return;
    msg.textContent = text || '';
    msg.classList.toggle('on', Boolean(text));
    msg.classList.toggle('err', Boolean(isError));
  }
  function setBusy(on) { if (panel) panel.classList.toggle('busy', on); }

  function open(note) {
    if (!panel.classList.contains('open')) lastFocus = document.activeElement;
    render();
    if (note !== undefined) say(note);
    scrim.classList.add('open');
    panel.classList.add('open');
    btn.setAttribute('aria-expanded', 'true');
    // Stop the page scrolling behind the cart, keeping the scrollbar's width
    // so the page doesn't jump sideways (see css/cart.css)
    var root = document.documentElement;
    root.style.setProperty('--sbw', (window.innerWidth - root.clientWidth) + 'px');
    root.classList.add('cart-open');
    setTimeout(function () { panel.querySelector('.cart-x').focus(); }, 50);
  }
  function close() {
    scrim.classList.remove('open');
    panel.classList.remove('open');
    btn.setAttribute('aria-expanded', 'false');
    document.documentElement.classList.remove('cart-open');
    document.documentElement.style.removeProperty('--sbw');
    say('');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function render() {
    var n = cart ? cart.totalQuantity : 0;
    badge.textContent = n;
    badge.classList.toggle('on', n > 0);
    btn.setAttribute('aria-label', n ? 'Open cart, ' + n + (n === 1 ? ' item' : ' items') : 'Open cart');
    panel.querySelector('.cart-head h2 span').textContent = n ? n + (n === 1 ? ' item' : ' items') : '';
    list.innerHTML = '';
    foot.innerHTML = '';
    var lines = cart ? cart.lines.nodes : [];
    if (!lines.length) {
      var empty = el('div', 'cart-empty');
      empty.appendChild(el('p', '', ready ? 'Your cart is empty.' : 'Loading the shop…'));
      var a = el('a', 'btn btn-gold', 'Browse adventures');
      a.href = 'adventures.html';
      empty.appendChild(a);
      list.appendChild(empty);
      foot.style.display = 'none';
      return;
    }
    foot.style.display = '';
    var softCount = 0;
    lines.forEach(function (line) {
      var info = byVariant[line.merchandise.id];
      if (info && info.edition === 'softcover') softCount += line.quantity;
      list.appendChild(itemRow(line, info));
    });
    var row = el('div', 'cf-row');
    row.appendChild(el('span', 'l', 'Subtotal'));
    row.appendChild(el('span', 'v', money(cart.cost.subtotalAmount.amount, cart.cost.subtotalAmount.currencyCode)));
    foot.appendChild(row);
    if (softCount) {
      // Shipping, shown before checkout: costs people didn't see coming are
      // the number one reason they drop out of a checkout
      var ship = el('div', 'cf-ship');
      var head = el('div', 'cf-ship-row');
      var label = el('span', 'l');
      head.appendChild(label);
      var val = el('span', 'v');
      head.appendChild(val);
      ship.appendChild(head);
      shipLine(ship, softCount, function (r) {
        label.textContent = 'Shipping ' + r.line;
        val.textContent = shipPrice(softCount);
        return '';
      });
      foot.appendChild(ship);
    }
    foot.appendChild(el('p', 'cf-note', softCount
      ? 'Digital files by email right after payment. Softcover by post.'
      : 'Digital files by email right after payment. No shipping.'));
    // The "deliver right away" confirmation (see checkout())
    var consent = el('label', 'cf-consent');
    var tick = document.createElement('input');
    tick.type = 'checkbox';
    tick.id = 'cf-instant';
    tick.checked = instantOk;
    tick.setAttribute('aria-describedby', 'cf-err');
    var words = el('span', '');
    words.innerHTML = 'Send my files right away. I understand that my 14-day right to cancel the download ends once delivery starts (<a href="terms.html">terms</a>).';
    consent.append(tick, words);
    foot.appendChild(consent);
    var err = el('p', 'cf-err', 'Tick the box above to continue to checkout.');
    err.id = 'cf-err';
    err.hidden = true;
    tick.addEventListener('change', function () { instantOk = tick.checked; if (instantOk) err.hidden = true; });
    foot.appendChild(err);
    var go = el('button', 'btn btn-gold cart-checkout', 'Continue to secure checkout');
    go.type = 'button';
    go.addEventListener('click', checkout);
    foot.appendChild(go);
    var sec = el('div', 'cf-secure');
    sec.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="1.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
    sec.appendChild(document.createTextNode('Secure checkout by Shopify. No account needed. iDEAL, cards, PayPal, Shop Pay'));
    foot.appendChild(sec);
  }

  function itemRow(line, info) {
    var p = info ? products[info.id] : null;
    var row = el('div', 'cart-item');
    var img = el('img');
    img.src = p ? (p.coverImage || p.keyArt) : 'images/brand/crits-crafts-logo-white.png';
    img.alt = '';
    row.appendChild(img);
    var body = el('div');
    var top = el('div', 'ci-top');
    top.appendChild(el('span', 'ci-title', p ? p.title : 'Item'));
    top.appendChild(el('span', 'ci-price', money(line.cost.totalAmount.amount, line.cost.totalAmount.currencyCode)));
    body.appendChild(top);
    var soft = info && info.edition === 'softcover';
    body.appendChild(el('div', 'ci-sub', soft ? 'Softcover + digital files' : 'Digital: PDF, maps, handouts, playlist'));

    var ctr = el('div', 'ci-controls');
    var vs = info && variants[info.id];
    if (vs && vs.digital && vs.softcover) {
      var seg = el('div', 'ci-seg');
      seg.setAttribute('role', 'group');
      seg.setAttribute('aria-label', 'Edition for ' + p.title);
      [['digital', 'Digital'], ['softcover', 'Softcover']].forEach(function (o) {
        var b = el('button', '', o[1]);
        b.type = 'button';
        b.setAttribute('aria-pressed', String(info.edition === o[0]));
        b.disabled = info.edition !== o[0] && !vs[o[0]].available;
        b.addEventListener('click', function () { setEdition(line, info, o[0]); });
        seg.appendChild(b);
      });
      ctr.appendChild(seg);
    }
    // Digital files: one copy per order is enough. Softcovers: 1 to 9.
    if (soft) {
      var q = el('div', 'ci-qty');
      var minus = el('button', '', '−'); minus.type = 'button'; minus.setAttribute('aria-label', 'One fewer');
      var num = el('span', '', String(line.quantity));
      var plus = el('button', '', '+'); plus.type = 'button'; plus.setAttribute('aria-label', 'One more');
      minus.disabled = line.quantity <= 1;
      plus.disabled = line.quantity >= MAX_SOFTCOVERS;
      minus.addEventListener('click', function () { setQty(line, line.quantity - 1); });
      plus.addEventListener('click', function () { setQty(line, line.quantity + 1); });
      q.appendChild(minus); q.appendChild(num); q.appendChild(plus);
      ctr.appendChild(q);
    }
    var rm = el('button', 'ci-remove', 'Remove');
    rm.type = 'button';
    rm.setAttribute('aria-label', 'Remove ' + (p ? p.title : 'item'));
    rm.addEventListener('click', function () { remove(line); });
    ctr.appendChild(rm);
    body.appendChild(ctr);
    if (vs && vs.softcover && !vs.softcover.available && !soft) body.appendChild(el('div', 'ci-soldout', 'Softcover sold out at the moment.'));
    row.appendChild(body);
    return row;
  }

  // ---------- "Add to cart" on adventure pages ----------
  function hookBuyButtons() {
    var params = new URLSearchParams(location.search);
    var meta = document.querySelector('meta[name="adventure-id"]');
    var id = params.get('id') || (meta && meta.content);
    if (!id || !variants[id]) return; // no Shopify product: the buttons keep their normal link
    ['buy-main', 'buy-sticky'].forEach(function (bid) {
      var b = document.getElementById(bid);
      if (!b) return;
      b.textContent = 'Add to cart';
      b.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopImmediatePropagation();
        var r = document.querySelector('input[name="edition"]:checked');
        add(id, r ? r.value : 'digital');
      }, true);
    });
  }

  // The line under the buy button on an adventure page: the shipping price
  // for the visitor's region when the softcover is chosen, or "instant
  // download" for digital. Follows the edition switch.
  function showShipping() {
    var note = document.getElementById('buy-note');
    if (!note) return;
    document.body.classList.add('ship-known');
    var digital = el('span', 'bn-digital', 'Instant download by email.');
    var soft = el('span', 'bn-soft');
    shipLine(soft, 1, function (r) { return '+ ' + shipPrice(1) + ' shipping ' + r.line + ' ·'; });
    note.innerHTML = '';
    note.appendChild(digital);
    note.appendChild(soft);
    function update() {
      var r = document.querySelector('input[name="edition"]:checked');
      var isSoft = Boolean(r && r.value === 'softcover');
      digital.hidden = isSoft;
      soft.hidden = !isSoft;
    }
    document.querySelectorAll('input[name="edition"], input[name="edition-sticky"]').forEach(function (i) {
      i.addEventListener('change', function () { setTimeout(update, 0); });
    });
    update();
  }

  // ---------- Start ----------
  function start() {
    var nav = document.querySelector('nav.top');
    if (!nav) return;
    buildIcon(nav);
    buildPanel();
    render();
    fetch('data/products.json')
      .then(function (r) { return r.json(); })
      .then(function (data) { products = data; return loadVariants(); })
      .then(function (ok) {
        if (!ok) return;
        ready = true;
        hookBuyButtons();
        region = guessRegion();
        showShipping();
        var returning = false;
        try { returning = Boolean(sessionStorage.getItem(LEFT_KEY)); } catch (e) { /* ignore */ }
        if (returning) { checkReturn(); return; }
        var id = storedId();
        if (!id) { render(); return; }
        return fetchCart(id).then(function (c) {
          cart = c;            // null when the cart became an order or expired
          if (!c) storeId(null);
          render();
        });
      })
      .catch(function (err) {
        // Shopify unreachable: hide the bag, buy buttons keep their normal link
        console.error('Cart unavailable:', err);
        btn.hidden = true;
      });
    // Back button from the checkout: the browser may show this page from
    // its memory without running the start again ("persisted").
    window.addEventListener('pageshow', function (e) {
      if (!e.persisted || !ready) return;
      var go = foot && foot.querySelector('.cart-checkout');
      if (go) { go.disabled = false; go.textContent = 'Continue to secure checkout'; }
      checkReturn();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
