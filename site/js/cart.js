/* ==========================================================
   The cart (Shopify behind our own site)

   What this file does:
   - Puts a bag icon in the top bar of every page. The bag opens
     a cart that folds out from the top right, where buyers can
     switch edition, change the number of softcovers and remove items.
   - On an adventure page, "Add to cart" adds the chosen edition.
   - "Checkout" opens Shopify's checkout in a popup window
     (a new tab on phones). When that window closes, the cart
     asks Shopify whether the order went through.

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

  var products = {};   // data/products.json
  var variants = {};   // adventure id -> { digital: {...}, softcover: {...} }
  var byVariant = {};  // Shopify variant id -> { id, edition }
  var cart = null;     // the cart as Shopify returns it
  var ready = false;   // true once the Shopify products are known
  var queue = Promise.resolve();
  var lastFocus = null;
  var checkoutWindow = null;
  var checkoutPending = false;

  // ---------- Small helpers ----------
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function money(amount, currency) {
    var n = Number(amount);
    var sign = currency === 'EUR' || !currency ? '€' : currency + ' ';
    return sign + (n % 1 === 0 ? String(n) : n.toFixed(2));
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
  function checkout() {
    if (!cart || !cart.checkoutUrl) return;
    track('begin_checkout', Number(cart.cost.subtotalAmount.amount));
    var url = cart.checkoutUrl;
    var phone = window.matchMedia('(max-width: 700px)').matches;
    if (phone) {
      checkoutWindow = window.open(url, '_blank');
    } else {
      // A fixed-size window in the middle of the browser window. Its frame and
      // corners belong to the visitor's browser and can't be styled.
      var w = 500, h = Math.min(760, screen.availHeight - 80);
      var left = Math.max(0, Math.round((window.screenX || 0) + (window.outerWidth - w) / 2));
      var top = Math.max(0, Math.round((window.screenY || 0) + (window.outerHeight - h) / 2));
      checkoutWindow = window.open(url, 'cc-checkout', 'popup=yes,width=' + w + ',height=' + h + ',left=' + left + ',top=' + top);
    }
    // A popup blocker stopped the window: go to the checkout in this tab instead
    if (!checkoutWindow) { location.href = url; return; }
    checkoutPending = true;
    if (!phone) showWaiting();
    var timer = setInterval(function () {
      if (checkoutWindow && checkoutWindow.closed) {
        clearInterval(timer);
        hideWaiting();
        checkBack(true);
      }
    }, 700);
  }

  // While the checkout window is open: the cart folds away, the page stays
  // dimmed, and a small card in the middle can bring the window back.
  var waiting;
  function showWaiting() {
    panel.classList.remove('open');
    btn.setAttribute('aria-expanded', 'false');
    if (!waiting) {
      waiting = el('div', 'co-wait');
      waiting.setAttribute('role', 'dialog');
      waiting.setAttribute('aria-modal', 'true');
      waiting.setAttribute('aria-label', 'Checkout in progress');
      waiting.innerHTML = '<h2>Your checkout is open</h2><p>Finish your order in the checkout window. Your cart stays here until the order is placed.</p>';
      var show = el('button', 'btn btn-gold', 'Show checkout window');
      show.type = 'button';
      show.addEventListener('click', function () { if (checkoutWindow && !checkoutWindow.closed) checkoutWindow.focus(); });
      var cancel = el('button', 'co-wait-cancel', 'Close checkout');
      cancel.type = 'button';
      cancel.addEventListener('click', function () { if (checkoutWindow && !checkoutWindow.closed) checkoutWindow.close(); });
      waiting.appendChild(show);
      waiting.appendChild(cancel);
      document.body.appendChild(waiting);
    }
    scrim.classList.add('open', 'deep');
    waiting.classList.add('open');
    setTimeout(function () { waiting.querySelector('.btn').focus(); }, 50);
  }
  function hideWaiting() {
    if (waiting) waiting.classList.remove('open');
    scrim.classList.remove('open', 'deep');
    document.documentElement.classList.remove('cart-open');
    document.documentElement.style.removeProperty('--sbw');
  }

  // After the checkout window closes (or the buyer comes back to this tab):
  // a cart that Shopify no longer knows has become an order.
  function checkBack(windowClosed) {
    if (!checkoutPending || !cart) return;
    var id = cart.id;
    fetchCart(id).then(function (c) {
      if (c) {                     // still a cart: not paid (yet)
        cart = c;
        render();
        if (windowClosed) { checkoutPending = false; open(); }
        return;
      }
      checkoutPending = false;
      cart = null;
      storeId(null);
      render();
      open('Thank you for your order. Your download links are on their way by email.');
    }).catch(function () { /* try again on the next return */ });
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
    scrim.addEventListener('click', function () {
      if (waiting && waiting.classList.contains('open')) { if (checkoutWindow && !checkoutWindow.closed) checkoutWindow.focus(); return; }
      close();
    });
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
    var soft = false;
    lines.forEach(function (line) {
      var info = byVariant[line.merchandise.id];
      if (info && info.edition === 'softcover') soft = true;
      list.appendChild(itemRow(line, info));
    });
    var row = el('div', 'cf-row');
    row.appendChild(el('span', 'l', 'Subtotal'));
    row.appendChild(el('span', 'v', money(cart.cost.subtotalAmount.amount, cart.cost.subtotalAmount.currencyCode)));
    foot.appendChild(row);
    foot.appendChild(el('p', 'cf-note', soft
      ? 'Prices include VAT. Shipping for your softcovers is added at checkout, as one parcel. Digital files arrive by email right after payment.'
      : 'Prices include VAT. Your files arrive by email right after payment.'));
    var go = el('button', 'btn btn-gold cart-checkout', 'Checkout');
    go.type = 'button';
    go.addEventListener('click', checkout);
    foot.appendChild(go);
    var sec = el('div', 'cf-secure');
    sec.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="1.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
    sec.appendChild(document.createTextNode('Secure checkout by Shopify. iDEAL, cards, PayPal, Shop Pay'));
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
    // Coming back to this tab after the checkout
    window.addEventListener('focus', function () { checkBack(false); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) checkBack(false); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
