// js/rh-consent.js: moved here from rotten-harvest.html (was an inline <script>), so the
// site's security policy can block any script that isn't a file of ours.

// ---------- COOKIE CONSENT + META PIXEL + GA4 ----------
// The Pixel base snippet (fbq shim + init + PageView) and the GA4
// snippet (gtag.js load + config) only run from inside this function —
// nothing tracking-related happens at parse time in <head> anymore.
// Safe to call more than once (the Pixel shim's own `if(f.fbq)return`
// and GA4's `if(!window.gtag)` both no-op a second call), so both the
// "already consented on a past visit" path and the "just clicked
// Accept" path can call it without needing to track whether it already
// ran. Both trackers live in this one function (rather than, say,
// separate initMetaPixel()/initGA4() functions each called from both
// sites) specifically so they can never end up out of sync — accepting
// always fires both together, rejecting always skips both.
var CONSENT_KEY = 'rh-cookie-consent';

function initMetaPixel() {
  !function(f,b,e,v,n,t,s)
  {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
  n.callMethod.apply(n,arguments):n.queue.push(arguments)};
  if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
  n.queue=[];t=b.createElement(e);t.async=!0;
  t.src=v;s=b.getElementsByTagName(e)[0];
  s.parentNode.insertBefore(t,s)}(window, document,'script',
  'https://connect.facebook.net/en_US/fbevents.js');
  fbq('init', '1683971676620176');
  fbq('track', 'PageView');

  // Google Analytics 4 — same "only from here, only after consent"
  // treatment as the Pixel above. gtag.js is injected dynamically
  // (rather than a static <script src> tag) for the same reason the
  // Pixel's fbevents.js is: a static tag in <head> would load
  // unconditionally, defeating the consent gate.
  if (!window.gtag) {
    var gaScript = document.createElement('script');
    gaScript.async = true;
    gaScript.src = 'https://www.googletagmanager.com/gtag/js?id=G-JC21VLYSG4';
    document.head.appendChild(gaScript);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { dataLayer.push(arguments); };
  }
  gtag('js', new Date());
  gtag('config', 'G-JC21VLYSG4');
}

var consent = localStorage.getItem(CONSENT_KEY);
var banner = document.getElementById('rh-cookie-banner');

if (consent === 'accepted') {
  initMetaPixel();
} else if (consent !== 'rejected') {
  // No stored choice yet — ask, once. Both 'accepted' and 'rejected'
  // skip this and never show the banner again on a later visit.
  if (banner) banner.hidden = false;
}

var rejectBtn = document.getElementById('rh-cookie-reject');
var acceptBtn = document.getElementById('rh-cookie-accept');
if (rejectBtn) {
  rejectBtn.addEventListener('click', function () {
    localStorage.setItem(CONSENT_KEY, 'rejected');
    if (banner) banner.hidden = true;
    // Deliberately no Pixel call here — rejecting means the Pixel
    // never loads at all, not even a partial/base load.
  });
}
if (acceptBtn) {
  acceptBtn.addEventListener('click', function () {
    localStorage.setItem(CONSENT_KEY, 'accepted');
    if (banner) banner.hidden = true;
    initMetaPixel();
  });
}
