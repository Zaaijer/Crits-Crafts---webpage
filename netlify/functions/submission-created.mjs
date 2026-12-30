// submission-created.mjs — Netlify runs this automatically every time a
// form on critscrafts.com is submitted (the file name is the trigger:
// "submission-created"). Nobody can open it as a web page.
//
// For the "withdrawal" form (withdraw.html, "Cancel my purchase") it emails
// the buyer a confirmation with their statement and the time we received it,
// as EU law asks (Dutch civil code 6:230oa), and sends us a separate notice
// with a short to-do list.
// Other forms are ignored.
//
// It sends through our Google Workspace mailbox, with no extra packages: a
// short SMTP conversation over an encrypted connection (smtp.gmail.com:465).
//
// Settings, in Netlify: Project configuration > Environment variables
//   SMTP_USER  the Google Workspace login that sends (e.g. karolina@critscrafts.com)
//   SMTP_PASS  an app password for that login (Google account > Security >
//              App passwords; needs 2-step verification). Never commit it.
//   MAIL_FROM  optional, the "from" address; default info@critscrafts.com
//              (must be the login itself or one of its aliases)
//   NOTIFY_TO  optional, where our notice of each request goes; default SMTP_USER

import tls from 'node:tls';

const SHOP = 'Crits & Crafts';
const RETURN_ADDRESS = 'Crits & Crafts, Kalandermolen 29, 3146 SK Maassluis, the Netherlands';

export default async (request) => {
  let payload;
  try {
    ({ payload } = await request.json());
  } catch {
    return new Response('Bad request', { status: 400 });
  }
  if (!payload || payload.form_name !== 'withdrawal') return new Response('Not ours');

  const data = payload.data || {};
  const clean = (v, max = 500) => String(v || '').replace(/[\r\n]+/g, ' ').trim().slice(0, max);
  const name = clean(data.name, 120);
  const email = clean(data.email, 200);
  const order = clean(data.order, 60);
  const cancel = clean(data.cancel, 60);
  const note = String(data.note || '').trim().slice(0, 2000);

  // Rebuild the statement here instead of trusting the copy sent by the page
  const statement = `I, ${name}, hereby withdraw from my purchase from ${SHOP}` +
    `${order ? ` (order ${order})` : ''}: ${cancel.toLowerCase()}. ` +
    `The email address I used for the order is ${email}.`;

  if (!name || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)) {
    console.error('Withdrawal without a usable name or email; no confirmation sent.');
    return new Response('Missing details');
  }

  // When Netlify received it, in Dutch time (the buyer's page shows their own time)
  const received = new Date(payload.created_at || Date.now());
  const when = received.toLocaleString('en-GB', {
    timeZone: 'Europe/Amsterdam', day: 'numeric', month: 'long', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit', timeZoneName: 'short'
  });

  const text = [
    `Hi ${name},`,
    '',
    'We received your request to cancel your purchase. This email is your confirmation.',
    '',
    'Your statement:',
    `"${statement}"`,
    '',
    `Received: ${when}`,
    `Order: ${order || 'not given (we will find it by your email address)'}`,
    `What you cancel: ${cancel}`,
    ...(note ? ['', 'Your note:', note] : []),
    '',
    'What happens next',
    `- Softcover: send the book back within 14 days to ${RETURN_ADDRESS}. You pay the return postage. We refund the book and the original shipping within 14 days of your request, and may wait until the book is back with us.`,
    '- Digital files: we will check your order and email you within 2 working days.',
    '',
    'Was a book damaged or wrong, or a file not working? That is not a cancellation: reply to this email (with a photo for a book) and we will send a new copy, fix the file or refund you, at no cost to you.',
    '',
    'Questions? Reply to this email.',
    '',
    'Jane & Fabian',
    SHOP,
    'https://critscrafts.com'
  ].join('\r\n');

  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.MAIL_FROM || 'info@critscrafts.com';
  if (!user || !pass) {
    console.error('SMTP_USER or SMTP_PASS is not set; withdrawal confirmation NOT sent to', email);
    return new Response('Mail not configured');
  }

  const smtp = {
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT || 465),
    user, pass, from
  };

  // 1. The buyer's confirmation (the one the law asks for)
  let buyerOk = false;
  try {
    await sendMail({ ...smtp, to: email, subject: 'Your cancellation request was received', text });
    buyerOk = true;
    console.log('Withdrawal confirmation sent to', email);
  } catch (error) {
    // Logged in Netlify (Logs > Functions). We still have the request in Netlify Forms.
    console.error('Withdrawal confirmation FAILED for', email, error);
  }

  // 2. A separate notice for us, so it lands in our inbox (a copy of the
  //    buyer's email would only show up under Sent, because it comes from
  //    our own address). Reply-To is the buyer, so "Reply" answers them.
  const notifyTo = process.env.NOTIFY_TO || user;
  const refundBy = new Date(received.getTime() + 14 * 24 * 60 * 60 * 1000).toLocaleDateString('en-GB', {
    timeZone: 'Europe/Amsterdam', day: 'numeric', month: 'long', year: 'numeric'
  });
  const notice = [
    'New cancellation request through critscrafts.com/withdraw.html',
    '',
    `Name: ${name}`,
    `Email: ${email}`,
    `Order: ${order || 'not given (search Shopify by email address)'}`,
    `Cancels: ${cancel}`,
    `Received: ${when}`,
    ...(note ? [`Note: ${note}`] : []),
    '',
    'Statement:',
    `"${statement}"`,
    '',
    buyerOk
      ? 'The buyer got an automatic confirmation by email.'
      : 'WARNING: the automatic confirmation to the buyer could NOT be sent. Reply to this email to confirm it by hand, today.',
    '',
    'To do',
    '- Find the order in Shopify (Orders, search by order number or email).',
    `- Softcover: refund the book and the original shipping by ${refundBy} (14 days after the request). You may wait until the book is back.`,
    '- Digital files only: check whether delivery already started, and email the buyer within 2 working days.',
    '',
    'Reply to this email to answer the buyer directly.'
  ].join('\r\n');
  try {
    await sendMail({
      ...smtp, to: notifyTo, replyTo: email,
      subject: `Cancellation: ${name}${order ? ` (${order})` : ''}, ${cancel.toLowerCase()}`,
      text: notice
    });
    console.log('Withdrawal notice sent to', notifyTo);
  } catch (error) {
    console.error('Withdrawal notice to us FAILED', error);
  }

  return buyerOk ? new Response('Sent') : new Response('Mail failed', { status: 500 });
};

// --- A minimal SMTP client (implicit TLS, AUTH PLAIN, one plain-text message) ---
function sendMail({ host, port, user, pass, from, to, replyTo, subject, text }) {
  return new Promise((resolve, reject) => {
    const socket = tls.connect({ host, port, servername: host });
    socket.setEncoding('utf8');
    socket.setTimeout(15000, () => { socket.destroy(); reject(new Error('SMTP timeout')); });
    socket.on('error', reject);

    // Collect the server's replies in order; each command waits for the next one
    let buffer = '';
    const replies = [];
    const waiters = [];
    const deliver = () => { while (replies.length && waiters.length) waiters.shift()(replies.shift()); };
    socket.on('data', chunk => {
      buffer += chunk;
      let lines = buffer.split('\r\n');
      let start = 0;
      for (let i = 0; i < lines.length - 1; i++) {
        // A reply is complete at the line with a 3-digit code followed by a space
        if (/^\d{3} /.test(lines[i])) {
          replies.push(lines.slice(start, i + 1).join('\n'));
          start = i + 1;
        }
      }
      buffer = lines.slice(start).join('\r\n');
      deliver();
    });
    const next = () => new Promise(r => { waiters.push(r); deliver(); });
    const expect = async (codes, command) => {
      if (command !== undefined) socket.write(command + '\r\n');
      const reply = await next();
      if (!codes.includes(reply.slice(0, 3))) throw new Error(`SMTP ${command ? command.split(' ')[0] : 'greeting'}: ${reply}`);
      return reply;
    };

    const date = new Date().toUTCString().replace('GMT', '+0000');
    const id = `<${Date.now()}.${Math.random().toString(36).slice(2)}@critscrafts.com>`;
    const message = [
      `From: "${SHOP}" <${from}>`,
      `To: <${to}>`,
      `Reply-To: <${replyTo || from}>`,
      `Subject: ${subject}`,
      `Date: ${date}`,
      `Message-ID: ${id}`,
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset=utf-8',
      'Content-Transfer-Encoding: 8bit',
      '',
      // Lines that start with a dot get an extra dot (SMTP's rule)
      text.split('\r\n').map(l => (l.startsWith('.') ? '.' + l : l)).join('\r\n')
    ].join('\r\n');

    (async () => {
      await expect(['220']);
      await expect(['250'], 'EHLO critscrafts.com');
      await expect(['235'], 'AUTH PLAIN ' + Buffer.from(`\u0000${user}\u0000${pass}`).toString('base64'));
      await expect(['250'], `MAIL FROM:<${from}>`);
      await expect(['250', '251'], `RCPT TO:<${to}>`);
      await expect(['354'], 'DATA');
      await expect(['250'], message + '\r\n.');
      socket.write('QUIT\r\n');
      socket.end();
      resolve();
    })().catch(error => { socket.destroy(); reject(error); });
  });
}
