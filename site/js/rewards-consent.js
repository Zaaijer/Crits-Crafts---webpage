// js/rewards-consent.js: moved here from rotten-harvest-rewards.html (was an inline <script>), so the
// site's security policy can block any script that isn't a file of ours.

// ---------- COOKIE CONSENT + META PIXEL + GA4 ----------
// Same logic as rotten-harvest.html — see that file for the fuller
// explanation. This page has no signup forms/Lead events, so there's
// nothing else here to gate besides the Pixel and GA4 themselves.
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
  // treatment as the Pixel above, dynamically injected for the same
  // reason fbevents.js is (a static <script src> tag in <head> would
  // load unconditionally, defeating the consent gate).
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
  if (banner) banner.hidden = false;
}

var rejectBtn = document.getElementById('rh-cookie-reject');
var acceptBtn = document.getElementById('rh-cookie-accept');
if (rejectBtn) {
  rejectBtn.addEventListener('click', function () {
    localStorage.setItem(CONSENT_KEY, 'rejected');
    if (banner) banner.hidden = true;
  });
}
if (acceptBtn) {
  acceptBtn.addEventListener('click', function () {
    localStorage.setItem(CONSENT_KEY, 'accepted');
    if (banner) banner.hidden = true;
    initMetaPixel();
  });
}
