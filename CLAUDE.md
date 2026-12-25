# CLAUDE.md: read this first

This is the website for **Crits & Crafts**: table-ready D&D 5E one-shot adventures, sold as digital packages (PDF, battle maps, handouts, playlist) with an optional printed softcover. Two people run it: Jane and Fabian.

Design and copy decisions are made in the Crits & Crafts Claude Project (with a design canvas and brand skills) that you can't see. The parts you need are copied into this repo:

- `PROJECT_BRIEF.md`: how the site is built, which file does what, known gotchas. **Read it before changing code.**
- `docs/design-direction.md`: the "Candlelit craft" design: colors, type, components, and what was decided per section.
- `docs/brand.md`: who we are, who we write for, and how we write.

## Working with the owner
- They have a UX background and are new to coding. Explain changes in plain terms (what a line does and why it goes there), not dev shorthand.
- Hand-coded HTML/CSS/JS only: no frameworks, no build step, no npm packages for the site itself.
- **Everything that goes online lives in `site/`.** Netlify publishes only that folder (set in `netlify.toml`), so briefs, docs and notes in the rest of the repo never appear on critscrafts.com. New pages, images, CSS and JS go inside `site/`; notes and briefs go in `docs/`.
- Preview runs through VS Code Live Server or Live Preview: open `site/index.html`. Pages load `site/data/products.json` with `fetch`, which doesn't work when a file is opened by double-clicking.
- Don't push to `main` unless asked; the redesign lives on the `Redesign-Crits-&-Crafts` branch.

## Rules that apply to every change

**Copy**
- Never use em dashes (—). Use a period, comma, colon or parentheses.
- US spelling. "Crits & Crafts", never "Crits and Crafts".
- No hype ("truly terrifying", "unforgettable") and no AI-sounding filler ("delve", "embark", "unleash", "elevate"). Use a concrete detail instead.
- No apologetic "just". Contractions are fine.
- Prices: € before the number (€15).
- Locked copy, never change without asking: "Hand-crafted NPCs & Monsters" and "All he wanted was the biggest pumpkin in Amberfield."
- Never claim "no AI", "human-made" or "AI-free" for a title unless all of its art is human-made. On the site this is controlled per adventure by `artist.noAiClaim` in `site/data/products.json`; leave it `false` unless the owner confirms.
- Use real, checkable numbers only. Don't invent stats, dates or quotes; use a clear `[placeholder]` instead.
- Never criticize other creators or publishers.

**Design**
- Colors and fonts come from the CSS variables in `site/css/base.css`. Don't hard-code new colors; per-adventure colors live in `site/data/products.json` under `colors`.
- Fraunces (serif) for story: headlines, read-aloud text. Barlow (sans) for structure: labels, buttons, prices. Headlines in sentence case.
- Sections alternate dark and light.
- No colored top stripes on cards, no gradient washes, no emoji. Keep ornaments minimal (see `docs/design-direction.md`).
- Every page must work at phone width (layout switches under 700px). Check both.
- Credit every piece of art to its artist.

**Content and data**
- Images: WebP, no wider than 2000px (spreads 2400px), lowercase names with hyphens (no spaces or `&`), in `site/images/<adventure>/` or `site/images/site/`. Share images (1200×630 JPG) go in `site/images/share/`.
- All adventure content lives in `site/data/products.json`; pages are built from it. Add or change adventures there, not in the HTML.
- Keep existing fields when adding new ones; other code may still read them.
- Adventure pages: on the live site they live at `/adventures/<id>/`, generated from `site/adventure.html` by `scripts/build-adventure-pages.mjs`, which Netlify runs on every deploy. Never edit or commit `site/adventures/` (it's in `.gitignore`). Link to an adventure with `adventureUrl(id)` from `js/cards.js`; locally that gives `adventure.html?id=<id>`. Each adventure's share image is `shareImage` in `products.json` (1200×630 JPG).

**Security policy**
- No inline `<script>` blocks or `onclick=` attributes: put scripts in `site/js/`. The security policy in `site/_headers` blocks inline scripts (JSON-LD data blocks are fine).
- A new outside service (payment platform, embed, font, tracker) must be added to the Content-Security-Policy line in `site/_headers`, or the browser blocks it.
