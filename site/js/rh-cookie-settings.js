// js/rh-cookie-settings.js: moved here from rotten-harvest.html and
// rotten-harvest-rewards.html (was an inline <script>), so the site's
// security policy can block any script that isn't a file of ours.

// "Cookie settings" links (footer) open the cookie banner again, so
// visitors can change their choice. Rejecting after accepting removes
// the Google Analytics and Meta cookies; tracking stops on the next page.
(function () {
  var banner = document.getElementById('rh-cookie-banner');
  document.querySelectorAll('[data-cookie-settings]').forEach(function (el) {
    el.addEventListener('click', function (e) { e.preventDefault(); if (banner) banner.hidden = false; });
  });
  var reject = document.getElementById('rh-cookie-reject');
  if (reject) reject.addEventListener('click', function () {
    var host = location.hostname.replace(/^www\./, '');
    document.cookie.split(';').forEach(function (c) {
      var name = c.split('=')[0].trim();
      if (/^(_ga|_gid|_fbp|_fbc)/.test(name)) {
        ['', '; domain=' + host, '; domain=.' + host].forEach(function (d) {
          document.cookie = name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + d;
        });
      }
    });
  });
})();
