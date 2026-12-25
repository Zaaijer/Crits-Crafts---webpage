// js/rh-signup.js: moved here from rotten-harvest.html (was an inline <script>), so the
// site's security policy can block any script that isn't a file of ours.

// Wires up one signup form so it submits invisibly (into its hidden
// iframe — see the "target" attribute on the <form>) instead of opening
// Mailchimp's hosted confirmation page in a new tab, and swaps the
// visible email field for a "thanks" message right in place.
//
// Note this is an "optimistic" success message: because the iframe's
// response comes back from a different domain (list-manage.com), the
// browser won't let this script read whether Mailchimp actually accepted
// it — cross-origin pages are sandboxed from each other for security.
// So "success" here really just means "the browser accepted the form and
// sent it" (which already only happens once the email field passes its
// own required/type="email" checks) rather than "Mailchimp confirmed the
// signup." That's the standard, expected tradeoff for this pattern.
function wireInlineSignupForm(formId, successId) {
  var form = document.getElementById(formId);
  if (!form) return;

  form.addEventListener('submit', function () {
    var fieldRow = form.querySelector('.rh-email-field');
    var success = document.getElementById(successId);
    if (fieldRow) fieldRow.hidden = true;
    if (success) {
      success.hidden = false;
      // wireInlineSignupForm() is called once per form below, so this
      // fires independently the moment each form's own success state
      // shows. Guarded because fbq/gtag only exist once cookie consent
      // has been accepted (see initMetaPixel() below) — rejecting
      // cookies must never block the actual Mailchimp signup above,
      // just these two tracking calls.
      if (window.fbq) fbq('track', 'Lead');
      if (window.gtag) gtag('event', 'sign_up', { method: 'email' });
    }
    // No preventDefault() here — the submission still goes through
    // normally, it just lands in the hidden iframe instead of a new tab.
  });
}

wireInlineSignupForm('rh-hero-signup-form', 'rh-hero-signup-success');
wireInlineSignupForm('rh-final-signup-form', 'rh-final-signup-success');
