// withdraw.js — the two steps of "Cancel my purchase" (withdraw.html).
//
// Step 1: the buyer fills in the form and presses Continue.
// Step 2: they see their statement and press "Confirm withdrawal". Only then
//         is the form sent, to Netlify Forms (a POST to this site, which
//         Netlify catches because of data-netlify on the form).
// Done:   the page shows the statement and the time it was received. Netlify
//         then runs netlify/functions/submission-created.mjs, which emails
//         the buyer the same statement as their confirmation.
//
// Without JavaScript the form still works: it's sent in one step and Netlify
// shows withdraw.html?sent=1.

(function () {
  const form = document.getElementById('withdraw-form');
  if (!form) return;

  const $ = id => document.getElementById(id);
  const step1 = $('wd-step-1');
  const step2 = $('wd-step-2');
  const done = $('wd-done');

  // Arrived back after a no-JavaScript send
  if (new URLSearchParams(location.search).get('sent') === '1') {
    form.hidden = true;
    $('wd-sent-nojs').hidden = false;
    return;
  }

  function value(name) {
    const el = form.elements[name];
    return el ? String(el.value || '').trim() : '';
  }

  // "30 December 2026, 14:52 (CET)" in the buyer's own time zone
  function niceTime(date) {
    return date.toLocaleString('en-GB', {
      day: 'numeric', month: 'long', year: 'numeric',
      hour: '2-digit', minute: '2-digit', timeZoneName: 'short'
    });
  }

  function statementText() {
    const order = value('order');
    const what = value('cancel').toLowerCase();
    return `I, ${value('name')}, hereby withdraw from my purchase from Crits & Crafts` +
      `${order ? ` (order ${order})` : ''}: ${what}. ` +
      `The email address I used for the order is ${value('email')}.`;
  }

  function show(el) {
    [step1, step2].forEach(s => { s.hidden = s !== el; });
    const focusTarget = el.querySelector('h2') || el;
    if (focusTarget.tabIndex < 0) focusTarget.tabIndex = -1;
    focusTarget.focus();
    el.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  // Step 1 → step 2
  form.addEventListener('submit', event => {
    event.preventDefault();
    const err = $('wd-err-1');
    const emailOk = form.elements.email.checkValidity() && value('email') !== '';
    if (!value('name') || !emailOk || !value('cancel')) {
      err.hidden = false;
      const first = !value('name') ? 'name' : !emailOk ? 'email' : null;
      if (first) form.elements[first].focus();
      else form.querySelector('input[name="cancel"]').focus();
      return;
    }
    err.hidden = true;
    $('wd-review').textContent = statementText();
    $('wd-review-email').textContent = value('email');
    show(step2);
  });

  $('wd-back').addEventListener('click', () => show(step1));

  // Step 2 → send
  $('wd-confirm').addEventListener('click', async () => {
    const button = $('wd-confirm');
    const err = $('wd-err-2');
    const now = new Date();
    $('wd-statement').value = statementText();
    $('wd-time').value = now.toISOString();
    button.disabled = true;
    button.textContent = 'Sending…';
    err.hidden = true;
    try {
      const response = await fetch('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(new FormData(form)).toString()
      });
      if (!response.ok) throw new Error(`Netlify answered ${response.status}`);
      $('wd-done-time').textContent = niceTime(now);
      $('wd-done-email').textContent = value('email');
      $('wd-done-statement').textContent = statementText();
      form.hidden = true;
      done.hidden = false;
      done.focus();
      done.scrollIntoView({ block: 'start', behavior: 'smooth' });
    } catch (error) {
      console.error('Withdrawal not sent:', error);
      err.hidden = false;
      button.disabled = false;
      button.textContent = 'Confirm withdrawal';
    }
  });
})();
