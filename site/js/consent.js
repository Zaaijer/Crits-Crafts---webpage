// consent.js: the cookie banner and the two trackers (Google Analytics 4
// and the Meta Pixel), shared by every page in the new design.
//
// How it works, in plain terms:
// - Nothing is tracked until a visitor clicks Accept. The tracker scripts
//   are only added to the page from inside loadTrackers() below.
// - The choice is saved in the visitor's browser (localStorage) under the
//   same name the Kickstarter page uses, so a visitor chooses once for the
//   whole site, not once per page.
// - Any link or button with the attribute data-cookie-settings (the
//   "Cookie settings" link in the footer) opens the banner again, so people
//   can change their mind. Rejecting after accepting also removes the
//   tracker cookies.
// - Clicks on a buy button (any link to Lemon Squeezy) are counted as
//   "begin_checkout" in GA4 and "InitiateCheckout" in Meta, but only if the
//   visitor accepted.

(function () {
  var CONSENT_KEY = 'rh-cookie-consent'; // shared with rotten-harvest.html
  var SCRIPT_SRC = document.currentScript ? document.currentScript.src : location.href;
  var GA_ID = 'G-JC21VLYSG4';
  var PIXEL_ID = '1683971676620176';

  // localStorage can throw in some private-browsing modes; then we simply
  // don't remember the choice and ask again next visit.
  function getChoice() { try { return localStorage.getItem(CONSENT_KEY); } catch (e) { return null; } }
  function saveChoice(value) { try { localStorage.setItem(CONSENT_KEY, value); } catch (e) {} }

  var loaded = false;
  function loadTrackers() {
    if (loaded) return;
    loaded = true;

    // Meta Pixel (Meta's own snippet, unchanged)
    !function (f, b, e, v, n, t, s) {
      if (f.fbq) return; n = f.fbq = function () {
        n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
      };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0';
      n.queue = []; t = b.createElement(e); t.async = !0;
      t.src = v; s = b.getElementsByTagName(e)[0];
      s.parentNode.insertBefore(t, s);
    }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    fbq('init', PIXEL_ID);
    fbq('track', 'PageView');

    // Google Analytics 4
    var ga = document.createElement('script');
    ga.async = true;
    ga.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    document.head.appendChild(ga);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { dataLayer.push(arguments); };
    gtag('js', new Date());
    gtag('config', GA_ID);
  }

  // Removes the cookies GA4 (_ga, _ga_…) and Meta (_fbp, _fbc) set, on this
  // domain and its parent, when someone switches from Accept to Reject.
  function removeTrackerCookies() {
    var host = location.hostname.replace(/^www\./, '');
    document.cookie.split(';').forEach(function (c) {
      var name = c.split('=')[0].trim();
      if (/^(_ga|_gid|_fbp|_fbc)/.test(name)) {
        ['', '; domain=' + host, '; domain=.' + host].forEach(function (d) {
          document.cookie = name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + d;
        });
      }
    });
  }

  // --- The banner (built here, so pages only need the <script> tag) ---
  var banner = document.createElement('div');
  banner.className = 'consent';
  banner.setAttribute('role', 'region');
  banner.setAttribute('aria-label', 'Cookie choice');
  banner.hidden = true;
  banner.innerHTML =
    // Each sentence on its own line (see .consent-line in css/base.css)
    '<p><span class="consent-line">We\'d like to use cookies to see which pages and ads bring DMs here.</span> ' +
    '<span class="consent-line">Nothing is tracked until you choose. <a href="cookies.html">Cookie policy</a></span></p>' +
    '<div class="consent-actions">' +
    '<button type="button" class="btn btn-ghost" data-choice="rejected">Reject</button>' +
    '<button type="button" class="btn btn-gold" data-choice="accepted">Accept</button>' +
    '</div>';
  // Work out the cookie policy's address from where this script lives
  // (js/consent.js sits one folder below the pages), so the link also works
  // on the 404 page, which can appear at any depth.
  banner.querySelector('a').href = new URL('../cookies.html', SCRIPT_SRC).href;

  function showBanner() { banner.hidden = false; }
  function hideBanner() { banner.hidden = true; }

  banner.addEventListener('click', function (e) {
    var btn = e.target.closest('button[data-choice]');
    if (!btn) return;
    var choice = btn.getAttribute('data-choice');
    var before = getChoice();
    saveChoice(choice);
    hideBanner();
    if (choice === 'accepted') loadTrackers();
    else if (before === 'accepted') removeTrackerCookies(); // trackers stop on the next page load
  });

  function start() {
    document.body.appendChild(banner);
    var choice = getChoice();
    if (choice === 'accepted') loadTrackers();
    else if (choice !== 'rejected') showBanner();

    // "Cookie settings" links in the footer
    document.querySelectorAll('[data-cookie-settings]').forEach(function (el) {
      el.addEventListener('click', function (e) { e.preventDefault(); showBanner(); });
    });

    // Count clicks on buy buttons (only sent if the trackers are loaded)
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a[href*="payhip.com"], a[href*="lemonsqueezy.com"]');
      if (!a) return;
      if (window.gtag) gtag('event', 'begin_checkout', { link_url: a.href });
      if (window.fbq) fbq('track', 'InitiateCheckout');
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
