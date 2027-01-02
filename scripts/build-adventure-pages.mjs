// build-adventure-pages.mjs
//
// What it does, in plain terms:
// Netlify runs this script on every deploy, before it publishes the site
// (see "command" in netlify.toml). For every adventure in
// site/data/products.json it writes a page at
//   site/adventures/<id>/index.html   ->  critscrafts.com/adventures/<id>/
// Each page is a copy of site/adventure.html with that adventure's own
// title, description and share image filled in. That's what Facebook,
// WhatsApp, Discord and Google read when someone shares or finds the link,
// because they don't run the page's JavaScript.
//
// You never run this yourself and never edit the generated pages: they are
// rebuilt on every deploy and are not stored in Git (see .gitignore).
// Locally you keep using adventure.html?id=... in Live Preview, as before.
//
// It also refreshes the adventure lines in site/sitemap.xml.
//
// If something is wrong (for example products.json can't be read), the
// script stops with an error, Netlify cancels the deploy and the current
// live site stays online.

import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = join(ROOT, 'site');
const BASE_URL = 'https://critscrafts.com';
const FALLBACK_IMAGE = 'images/share/home.jpg';

const products = JSON.parse(readFileSync(join(SITE, 'data/products.json'), 'utf8'));
const template = readFileSync(join(SITE, 'adventure.html'), 'utf8');

// Make text safe to put inside an HTML attribute.
const attr = (text) => String(text)
  .replace(/&/g, '&amp;').replace(/"/g, '&quot;')
  .replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Replace the content of one tag in the template; stop if it's missing, so a
// change to adventure.html can't silently produce pages without share tags.
function setTag(html, pattern, replacement, label) {
  if (!pattern.test(html)) throw new Error(`adventure.html: could not find ${label}`);
  return html.replace(pattern, replacement);
}

// Start clean, so a removed adventure doesn't leave an old page behind.
const outDir = join(SITE, 'adventures');
rmSync(outDir, { recursive: true, force: true });

const ids = Object.keys(products);
for (const id of ids) {
  const p = products[id];
  const url = `${BASE_URL}/adventures/${id}/`;
  const title = `${p.title} · Crits & Crafts`;
  const description = p.shortHook || p.tagline || '';
  let image = p.shareImage || p.coverImage || FALLBACK_IMAGE;
  if (!existsSync(join(SITE, image))) image = FALLBACK_IMAGE;
  const imageUrl = `${BASE_URL}/${image}`;
  const isJpg = /\.jpe?g$/i.test(image);

  let html = template;

  // <base href="/"> makes every relative link on the page (css/, js/, images/,
  // data/products.json, index.html#about) work from the site root, even
  // though this page lives two folders deep.
  html = setTag(html, /<meta charset="UTF-8">/i,
    `<meta charset="UTF-8">\n<base href="/">\n<meta name="adventure-id" content="${attr(id)}">`, 'charset');

  html = setTag(html, /<title>[^<]*<\/title>/, `<title>${attr(title)}</title>`, '<title>');
  html = setTag(html, /<meta name="description" content="[^"]*">/,
    `<meta name="description" content="${attr(description)}">`, 'description');
  html = setTag(html, /<link rel="canonical" href="[^"]*">/,
    `<link rel="canonical" href="${url}">`, 'canonical');
  html = setTag(html, /<meta property="og:title" content="[^"]*">/,
    `<meta property="og:title" content="${attr(title)}">`, 'og:title');
  html = setTag(html, /<meta property="og:description" content="[^"]*">/,
    `<meta property="og:description" content="${attr(description)}">`, 'og:description');
  html = setTag(html, /<meta property="og:url" content="[^"]*">/,
    `<meta property="og:url" content="${url}">`, 'og:url');
  html = setTag(html, /<meta property="og:image" content="[^"]*">/,
    `<meta property="og:image" content="${imageUrl}">`, 'og:image');
  if (!isJpg) {
    // Only the 1200x630 share images have known sizes.
    html = html.replace(/<meta property="og:image:width"[^>]*>\n?/, '')
               .replace(/<meta property="og:image:height"[^>]*>\n?/, '');
  }

  // With <base href="/">, a bare href="#" would point to the front page.
  // Point it at this page instead.
  html = html.replace(/href="#"/g, `href="/adventures/${id}/#"`);

  // Links to the front page ("index.html", "index.html#about") become "/" and
  // "/#about". Netlify's pretty URLs shortens "index.html" links, and on these
  // pages (with <base href="/">) the shortened link pointed back at the
  // adventure page itself, so the logo didn't go home.
  html = html.replace(/href="index\.html(#[^"]*)?"/g, (m, hash) => `href="/${hash || ''}"`);

  mkdirSync(join(outDir, id), { recursive: true });
  writeFileSync(join(outDir, id, 'index.html'), html);
  console.log(`built /adventures/${id}/`);
}

// Sitemap: replace the lines between the two marker comments.
const sitemapPath = join(SITE, 'sitemap.xml');
const sitemap = readFileSync(sitemapPath, 'utf8');
const start = '<!-- adventures:start -->';
const end = '<!-- adventures:end -->';
if (!sitemap.includes(start) || !sitemap.includes(end)) {
  throw new Error('sitemap.xml: adventure markers are missing');
}
const lines = ids.map((id) => `  <url><loc>${BASE_URL}/adventures/${id}/</loc></url>`).join('\n');
writeFileSync(sitemapPath, sitemap.replace(
  new RegExp(`${start}[\\s\\S]*?${end}`),
  `${start}\n${lines}\n  ${end}`
));
console.log(`sitemap: ${ids.length} adventures`);
