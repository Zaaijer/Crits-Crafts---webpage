# Crits & Crafts — Project Brief

## What this is
The website for Crits & Crafts: table-ready D&D 5E one-shot adventures, sold digitally (PDF packages) with an optional printed softcover. Hand-coded HTML/CSS/JS, no framework and no build step. Hosted on Netlify.

## Who's building it
A solo project by someone with UX design experience who is new to coding. Not aiming to become a professional developer: prefers understanding *what* code does over memorizing syntax, and likes changes explained in plain terms (e.g. "this is CSS, not JavaScript", "here's why this line goes at the bottom of the file"). Please default to that teaching style rather than terse dev-to-dev shorthand, unless told otherwise.

## Design direction: "Candlelit craft" (redesign, December 2026)
The full design lives on the "Candlelit craft" design canvas in the Crits & Crafts Claude Project, with a written handoff in the project doc *Website design direction: Candlelit craft*. In short:
- **Brand:** a Creator brand first (hand-made, artists named and credited, the craft visible), with a Magician side (immersive, candlelit, one shared world called Vertellen). Essence: *Immersive. Crafted. Complete.*
- **Palette:** warm near-black `--ink #15110D`, paper `--page #F2EFE9`, one gold accent `--gold #D9A441` (on dark only), antique gold `--antique #7A5A1E` for gold text on light backgrounds. Each adventure has its own accent, backdrop tint and text color, set in `data/products.json` under `colors`.
- **Type:** Fraunces (serif) tells the story: headlines, read-aloud text. Barlow (sans) gives the structure: labels, buttons, prices. Both self-hosted in `fonts/` (no Google Fonts requests). Headlines in sentence case.
- **Rhythm:** sections alternate dark and light.
- **Ornaments:** a minimal abstract sword (dot = pommel, line, ring = guard, line = blade) used upright next to section titles and on its side next to labels; the rapier divider between sections; a fading line with a centered ring, grips and dots (the divider's pieces) on top of the buy box. Keep them minimal; don't add decoration back.
- **Never:** colored top stripes on cards (reads as AI-made UI), em dashes in copy, "no AI" claims for a title before all of its art is human-made.

## How the site is put together
Everything that is published lives in the `site/` folder; the page table below is relative to it. Netlify publishes only `site/` (see `netlify.toml`). Briefs and notes live in `docs/` (older task briefs in `docs/briefs/`). To preview, open `site/index.html` with Live Server or Live Preview.

| Page | What it is | Styles | Scripts |
|---|---|---|---|
| `index.html` | Front page | `css/base.css`, `css/home.css` | `js/main.js`, `js/cards.js`, `js/home.js` |
| `adventures.html` | All adventures, with search and genre filters | `css/base.css`, `css/home.css` | `js/main.js`, `js/cards.js`, `js/adventures-loader.js` |
| `adventure.html?id=…` | One template for every adventure page | `css/base.css`, `css/product.css` | `js/main.js`, `js/product-loader.js` |
| `rotten-harvest.html`, `rotten-harvest-rewards.html` | Kickstarter campaign pages (old design, untouched) | `css/style.css` | — |

- **All adventure content lives in `data/products.json`.** Cards and adventure pages are built from it. To add an adventure, add an entry there; you don't touch the HTML. Sections whose data an adventure doesn't have yet are hidden automatically.
- Useful fields: `status` ("available" shows the price, "remaster" shows "Get notified" and a grayed cover), `colors`, `coverImage`, `keyArt`, `setup`, `night`, `box`, `cast`, `people`, and `artist.noAiClaim` (only set to `true` once every illustration in that adventure is human-made). `softcoverPrice` (a number, or `null`) turns on the Digital / + Softcover switch on the adventure page; `softcoverBuyLink` is where the buttons go when the softcover is chosen. Leave `softcoverPrice` at `null` until the real price is known, so no made-up price shows. `battleMap` (heading, text, specs, name, area, and `images` with eight keys such as `gridless-dawn-int` or `gridded-night-roof`) adds the battle maps section; when it's there, the location spotlight is skipped. All eight images must be the same crop of the same map. `lookInside` (heading, text, and `spreads`, each with label, title, caption, pages and one spread image) adds the Look inside section and its full-size reader. `reviews` (heading, note, items with quote, name, detail) and `faq` (heading, askLink, items with q and a) add the DM quotes and the questions. Any item with `"placeholder": true` shows on your own computer (Live Preview on localhost / 127.0.0.1), on Netlify preview links (address contains "--") and with `&preview=1`, but stays hidden on the real live site, so unconfirmed text never reaches visitors.
- `js/site-gate.js` is a temporary "coming soon" password gate (not real security). Remove its `<script>` line from each page at launch.
- **Images** live in `site/images/`: `site/` for the new pages (maps, spreads, key art), one folder per adventure (`rotten-harvest/`, `aurora-dawn/`, `carnival/`), `brand/` for the logos and `share/` for the 1200×630 JPG previews used when someone shares a link. All are WebP, at most 2000px wide (spreads 2400px). The full-size originals are not in the site; keep them in your own storage. Old originals removed on 24 Dec 2026 are still in the Git history.
- **`site/_headers`** sends security instructions (HTTPS only, no framing by other sites, no camera/microphone/location) and lets browsers keep images for 7 days and fonts for a year. If you replace an image, give it a new file name so returning visitors don't see the old one.
- **`site/404.html`** is shown by Netlify for any address that doesn't exist. Its links start with `/` because it can appear at any depth; they only work on Netlify, not in Live Preview.
- **`site/robots.txt` and `site/sitemap.xml`** tell search engines what to read. Add new pages and adventures to the sitemap.
- **Icons and share tags:** every page links `favicon.ico`, `favicon.svg` and `apple-touch-icon.png` (a draft: the gold sword mark) and has a canonical address and Open Graph share tags. The adventure page updates its title, description and share tags from `products.json`, but Facebook and other sites that don't run JavaScript only see the general tags in `adventure.html`.
- **Clean adventure addresses:** on every deploy Netlify runs `node scripts/build-adventure-pages.mjs` (set in `netlify.toml`). For each adventure in `products.json` it writes `site/adventures/<id>/index.html`: a copy of `adventure.html` with `<base href="/">` (so all relative links work two folders deep), the adventure's id in a `<meta name="adventure-id">` tag, and its own title, description, canonical address and share image (`shareImage`). It also refreshes the adventure lines in `sitemap.xml` between the `adventures:start/end` markers. Old `adventure.html?id=…` links redirect there (first rule in `_redirects`). Locally nothing changes: Live Preview uses `adventure.html?id=…`, and card links (`adventureUrl()` in `cards.js`) point there on your own computer. If the script fails, Netlify cancels the deploy and the live site stays as it was. To test it locally: `node scripts/build-adventure-pages.mjs`, then open `site/adventures/<id>/` with a server started in `site/`.
- **Security policy:** the Content-Security-Policy line in `site/_headers` lists every outside address the browser may load from (Google Analytics, Meta Pixel, Google Fonts on the Kickstarter page, Mailchimp's signup form). Everything else, including any inline `<script>`, is blocked. The Kickstarter pages' scripts now live in `js/rh-signup.js`, `js/rh-consent.js`, `js/rewards-consent.js` and `js/rh-cookie-settings.js`. Adding a payment platform's overlay, a video embed or another outside service means adding its address to that line.
- **Product data for Google:** the adventure page adds schema.org Product data (name, image, price, availability) from `products.json` (`addProductData` in `js/product-loader.js`); the front page has Organization data in its head. Check it with Google's Rich Results Test once live.
- **`site/help.html`** (Buyer help): download email, downloading again, formats, VTT, refunds, softcover shipping, Kickstarter backers. Items in [brackets] depend on the payment platform. Linked from every footer.
- **`site/hnipop3bdt3g3z4ixahbgb2ye93qp8.html`** is a domain verification file (most likely Meta's). Don't delete or rename it.
- **Cookie banner and tracking (`site/js/consent.js`):** every page in the new design loads this one script. It shows the banner once per visitor, and only after Accept loads Google Analytics 4 (`G-JC21VLYSG4`) and the Meta Pixel (`1683971676620176`). The choice is saved under the same name as on the Kickstarter page (`rh-cookie-consent`), so visitors choose once for the whole site. Any element with `data-cookie-settings` (the footer's "Cookie settings" link) reopens the banner. Clicks on Lemon Squeezy links are counted as `begin_checkout` (GA4) and `InitiateCheckout` (Meta). New pages: add `<script src="js/consent.js"></script>` before `</body>`.
- **Footer:** every page shows the business details (KvK, btw-id, address, email, phone) and links to the legal pages, as Dutch rules require.
- If `products.json` fails to load, the pages show a short message with a reload link instead of an empty grid.

## Known technical gotchas already solved (don't reintroduce)
1. **SVG gradients on horizontal lines**: a perfectly horizontal `<line>` has a zero-height bounding box, which can make `objectBoundingBox`-relative gradients fail to render. Use `gradientUnits="userSpaceOnUse"` with real coordinates.
2. **Full-width SVG elements and mobile distortion**: full-width decorative SVGs use CSS `aspect-ratio` (not a fixed `height`) so circles and diamonds don't warp on narrow screens.
3. **The `hidden` attribute vs. CSS display**: `css/base.css` has `[hidden]{display:none !important}`, because a class with `display:flex` would otherwise override `hidden` and the scripts rely on it.
5. **Moving or renaming images**: search `site/` (HTML, CSS, JS and `products.json`) for the old path and update every reference. Paths in CSS start with `../images/`, everywhere else with `images/`.
4. **Opening a page by double-clicking the file** breaks the data loading (`fetch` doesn't work on `file://`). Always preview through Live Server or the real site.

## Not yet built / open decisions
- Real images still to come: the artist sketch and finished piece for the front page slider, the photo of Jane & Fabian, character art for NPCs & Monsters, the artist's logo or signature, photos or renders of each printed book.
- Pages that don't exist yet: the world map (its link points to `#`).
- **Legal pages are drafts:** `privacy.html`, `cookies.html` and `terms.html` carry a visible "Draft for review" note and [bracketed] items. Have them checked, fill in the brackets, then remove the note.
- **Footer placeholders:** the business address and phone number in every footer are still `[business address]` and `[phone number]`. Required before launch (KvK).
- Checkout: adventures with a `buyLink` go to Lemon Squeezy. Leaning toward Shopify long-term (see the `Shopify` branch); revisit when physical books are sold.
- Where softcover shipping costs are shown to buyers.

## Workflow context
- Tracked in Git and pushed to GitHub with a normal add/commit/push loop. The redesign lives on the `Redesign-Crits-&-Crafts` branch until it's merged into `main`.
- VS Code + Live Server for local preview.

## Card bundle (js/cards.js, css/home.css)
`addBundle()` in js/cards.js adds the map, handout and tokens from each adventure's `bundle` field. The hover positions are in the "Bundle on hover" block at the end of css/home.css. Placeholder pieces follow the same preview rule as reviews (`CARD_PREVIEW`). To use real tokens, replace the token `image` paths and remove `"placeholder": true`.
