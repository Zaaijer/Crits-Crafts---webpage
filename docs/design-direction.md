# Design direction: "Candlelit craft"

The design behind the redesigned site, written for whoever builds it next. The mockups live on the "Candlelit craft" design canvas in the Crits & Crafts Claude Project; the decisions and their reasons are logged in the project doc *Website design direction: Candlelit craft*. This file is the coding-side copy. Last synced: 21 December 2026.

## The idea in one paragraph
The old site was built from a "AAA game launch" brief: cinematic, dark, all-caps. The brand now describes a **Creator** brand first (hand-made work, named artists, the craft visible) with a **Magician** side (immersive, candlelit, one shared world). Direction: evolve, don't replace. Keep the dark base, the single gold accent and the rapier divider; add paper, people, artists and the world.

## Tokens (in `css/base.css`)
| Token | Value | Use |
|---|---|---|
| `--ink` | `#15110D` | Dark background |
| `--ink-raised`, `--ink-raised-2` | `#1E1914`, `#27211A` | Panels and cards on dark |
| `--page` | `#F2EFE9` | Light sections |
| `--gold` | `#D9A441` | The one accent, on dark only |
| `--antique` | `#7A5A1E` | Gold for text on light backgrounds (gold itself fails contrast there) |
| `--ember` | `#8C3B2A` | Quiet secondary, use rarely |
| `--world` | per adventure | Set by `js/product-loader.js` from `colors.accent` |

Per adventure, in `data/products.json` → `colors`:
| Adventure | `accent` (on dark) | `onLight` (text on light) | `tint` (book backdrop) |
|---|---|---|---|
| A Rotten Harvest | `#C8642B` | `#A94F1E` | `#EBD9C8` |
| Murder on the Aurora Dawn | `#4F87B0` (was `#3E6A8A`; lightened to 4.9:1 on dark for text) | `#2F5873` | `#D6DEE3` |
| The Carnival of Forgotten Smiles | `#7A3E6E` | `#6A3260` | `#E2D5DE` |

**Type:** Fraunces tells the story (headlines, read-aloud text, prices), Barlow gives the structure (labels, buttons, specs). Self-hosted in `fonts/`. Headlines in sentence case; small spaced capitals only for eyebrow labels and tags.

## Components and rules
- **Sword ornament** (abstract sword: dot = pommel, line, ring = guard, line = blade). Upright next to a section title, with the dot level with the label and the ring level with the heading (`.ttl` in `css/home.css`, used on "The adventures" and "All adventures"). On its side after a label: dot, short line, ring, longer line (`.orn-h`, used on "About us"). Straight lines, no fades.
- **Rapier divider** between "One world, many stories" and the closing band.
- **Buy box ornament:** a 2px line in the adventure's color along the top edge that fades out at both corners, with the section divider's pieces centered on it: a hollow ring (the guard), short grip lines and a dot on each side. Everything uses `var(--world)`, so each adventure gets its own color.
- **Tags:** outlined pills, small spaced capitals. Gold on dark (adventure page); the adventure's `onLight` color on light (cards).
- **Round arrow button:** marks something clickable (cards, "Meet the artists"). Fills with the adventure's color on hover.
- **Text over art:** always a dark gradient behind it.
- **Icons:** thin line icons, 1.5px stroke, round caps, gold on dark. Crop each icon to its drawn shape so groups center optically.
- **Never:** colored top stripes on cards, gradient washes, emoji, fades on the ornament lines.

## Front page (`index.html`)
Sections alternate dark and light:
1. **Hero (dark):** "Table-ready stories that are worth telling.", a serif italic read-aloud line, two buttons, and a proof row (500+ backers, 3 funded Kickstarters, 100% human art in every new title).
2. **The adventures (light):** "Pick your next night." with the upright sword. Three identical cards built from the data: a 3D book in front of the adventure's tint, a light label overlapping it (genre tag, levels, title, one-line hook, artist line, price or "Get notified", round arrow). Hover: the book turns and lifts, the label rises, the arrow fills; text doesn't change. On phones the cards turn sideways (book left, text right) so all three fit on about one screen. "See all adventures" sits centered under the cards.
3. **How we make them (dark):** "Every illustration starts as a sketch." with a draggable before/after slider (sketch vs finished art). Both images are still placeholders.
4. **About us (light):** photo placeholder, "Two players who want your table to remember the night.", the body text, the signature and the artists (Rio, Luka Kunakh, Gabriela Isache).
5. **One world, many stories (dark):** "Every adventure is a door into Vertellen." over a faded map.
6. Divider, the closing band "Got a session to fill this week?", footer.

## Adventure page (`adventure.html?id=…`)
- **Hero:** full-width key art with a dark fade at the top behind "← All adventures".
- **Buy box** overlapping the art: ornament, tags, title, three fact tiles (levels, players, hours), a two-column checklist with an optional softcover marked by a plus icon, "Starting from" + price + "Get the adventure", and the Kickstarter backers line.
- **Look inside (22 Dec 2026):** dark section right after "What's in the box", filled from `lookInside` in `products.json`. Eyebrow "Look inside" with the horizontal sword ornament, heading "Read a few pages first.", one line of text, and tabs (Location: Wendell's farm, pages 18 and 19; Monster: The Huskwalker, pages 34 and 35). One real spread at a time, shown as an open book (gutter shadow, page edges underneath), with a "Read full size" label. Clicking opens the reader: whole spreads on desktop (arrows, arrow keys, Esc, focus stays inside), one page at a time on phones (arrows or swipe, 4 pages in total). Switching tabs turns the page like a book (about 0.8s): forward, the right page turns over the spine to the left; back, the left page turns to the right. The turning page is built from ten hinged strips, so it curves like paper (outer edge leads, strongest halfway, flat when it lands) and darkens slightly as it tilts. The section opens on Location; the first time the book is well in view it waits about 0.9s and turns to Monster by itself, once (cancelled by an earlier tab click or by opening the reader; not for reduced-motion visitors). The second spread is loaded in the background as the section approaches. Reduced-motion visitors get a plain swap. No download button. Spread images are rendered from the module PDF at 150 dpi (2598 px wide) into `site/images/site/spreads/`.
- **From other tables (22 Dec 2026, option A):** light section between Look inside and Battle maps. Eyebrow + sword ornament (antique gold), heading "What DMs said after running it.", three equal cards (italic serif quote, hairline, name in bold, how they ran it in small text), note "Shared with permission, in their own words." One column on phones. Filled from `reviews` in `products.json`; only real quotes with permission. Rejected: featured quote + two, quotes as read-aloud boxes, editorial list.
- **Before you buy (22 Dec 2026):** dark section after "Made by people", last before the footer. Eyebrow + ornament, heading "Questions DMs ask us." on the left, accordion on the right (first answer open, + turns into −). "Something else? We reply to every message. Ask us" only shows once `faq.askLink` is set. Filled from `faq` in `products.json`.
- **Placeholders and preview mode:** entries in `reviews.items` and `faq.items` with `"placeholder": true` show on your own computer (Live Preview), on Netlify preview links and with `&preview=1`, and stay hidden on the real live site. Replace the text and remove the flag to publish them.
- **Battle maps section (22 Dec 2026):** replaces the location spotlight when an adventure has a `battleMap` in `products.json`. Dark section: eyebrow "Battle maps" with the horizontal sword ornament, heading, short text and a checklist on the left; on the right the same crop of one map (A Rotten Harvest: the Festival Grounds market square) in eight versions. A panel in the map's bottom-right corner, titled with the map name, has three two-way switches (Dawn/Night, Gridless/Gridded, Interior/Exterior) in the edition-switch style. Changing a switch fades to the matching image in about 0.9s. On first view the section walks through the switches once (night, then grid, then roofs, about 1.4s apart); any click stops the walkthrough, and reduced-motion visitors don't get it. On phones the panel sits under the map. Rejected: a vertical "dusk" sweep (fade chosen instead), torchlit corn maze preview, and smaller panels (icons, on/off switches, one sentence, one button).
- **Softcover in the checklist (22 Dec 2026):** with the edition switch, the "Softcover" line (checkmark) sits in the empty last spot of the checklist and is hidden while Digital is selected. Choosing "+ Softcover" (in the box or the sticky bar) fades it in with a 4px upward drift (0.35s); back to Digital fades it out. The box never changes height.
- **Tags (22 Dec 2026):** "D&D 5E" is always the first tag, then the genre (A Rotten Harvest: D&D 5E, Horror; "Adventure" was dropped).
- **Edition switch (decided 21 Dec 2026):** once an adventure has a `softcoverPrice`, a two-way switch "Digital" / "+ Softcover" sits above the price. Digital is selected by default and the price stands alone, centered on the button ("Starting from" goes away). Motion (concept C): a gold highlight slides to the chosen half, the price rolls to the new number (up for the softcover, down for Digital). With the switch, the checklist no longer lists the softcover (removed 22 Dec: the switch already offers it). Shipping: with the softcover, the price moves up 9px and "+ shipping" fades in under it, so the pair stays centered and nothing below moves. The desktop sticky bar has the same switch (equal halves, kept in sync), roll and "+ shipping"; on phones it shows title, price (+ shipping) and button. All motion is under 300ms and is skipped for visitors who ask their device for reduced motion. Rejected: edition cards (too much text), an add-on checkbox, two buy buttons, a shipping sentence under the button (made the page jump), "+ shipping" beside the price, and a count-up price.
- **The setup** under the art: heading, the read-aloud box, a short line, the acts as a timeline.
- **"What kind of night is this?"** bars and prep time, then the artist block ("Illustrated by hand.", the artist, a logo × artist mark lockup).
- **What's in the box** (light), a **location spotlight** over its art, **NPCs & Monsters** (boss large, three tiles, "+N more"), **Made by people** (light) and a buy bar that slides in at the bottom once the main button scrolls away.
- Sections without data for an adventure are hidden.

## The world (`world.html`, 27 Dec 2026)
Chosen from three concepts (atlas, told by the fire, plan the road) and four atlas variations: the lean atlas with canon lore, then reworked after feedback so the map is the main event. Dark top section: a compact title row (upright sword ornament in gold, "Vertellen", one line of intro on the right), then the map at full page width. Every place has its own heraldic shield as its pin (chosen 27 Dec from five emblems per place and four styles): the field split in two shades of the adventure color, a dark chief with three gold studs, the emblem as a gold charge with dark outlines, a gold rim. Emblems: a wheat sheaf for Amberfield, a lit spire for Luminspire, a signpost with a lantern for Grimstone Crossing. Pins are 52px on desktop; on phones 32px without labels (the list names them). Choosing a place opens a letter on the map, bottom right over the open sea (see "What the letter says"). Under the map, one quiet row with every place by name (small shield, thin gold line under the chosen one) and "See all adventures" on the right. Below 1100px the letter sits under that row; below 900px the names on the map itself are hidden. Light section "Every new adventure lights a new place." with the horizontal sword and an email signup, then the rapier divider, closing band and footer.

**Map and frame (30 Dec 2026):** ink-line map in ochre and sage with stepped sea depths (layout 2 of two), inside the "Cut gem" frame (concept B of four): clipped corners, a gold double line on a dark band, and the divider's hollow ring with two dots in the middle of the top and bottom line. Pin names are dark ink with a paper-colored glow, because the map is light. The map is an AI-made concept; the page has no credit line for it since 30 Dec 2026 (owner's choice), so don't call it hand-drawn anywhere. The final map is still meant to be drawn by hand. Place positions follow the modules: Grimstone Crossing where the trade roads meet, by the river with forest around it; Luminspire on the peninsula, because it is a harbor city; Amberfield on the plain beside the trade road, with farmland around it. The modules give no distances or directions between the three.

**Clouds (30 Dec 2026):** soft painted clouds with shadows drift slowly over the map, from small wisps to two giants, roughly half see-through (chosen from ink clouds, painted clouds, unexplored fog and passing shadows). Tried and dropped: clouds that react to the cursor or clicks by themselves, and a pause button. Also dropped: the whole map shifting against the cursor (built and replaced the same day). This is the one place on the site with motion that runs nonstop; it stands still under reduced motion.

**Rest of the page (30 Dec 2026):** direction A "The travel guide" plus the rumor die from C. Order: map (dark) · the chosen place (light) · the one rule "What gets told, stays." (dark) · factions (light) · email signup (dark), then the footer. The closing band was dropped here: the signup is the last thing to do. Choosing a place on the map also changes the section under it: picture, name with shield, one line, a short text, two facts and one rumor. "Roll for another rumor" rolls a six-sided die; every side is one rumor. Factions are a plain list where one line opens at a time, each with a thin gold line icon in a ring. Players read this page too, so it never gives away a villain. New lore, not from the modules: the one rule, the Tellers and the name "Vesper Watch".

**Candlelight and letter (30 Dec 2026):** the World page should feel like picking your next adventure at a tavern table. A warm light rests on the chosen place and follows the mouse; the map gets darker further away and around the letter, so the paper stands out. The chosen place is a paper letter (`--letter`) with two folds that run between its parts, never through the text or art. Choosing another place folds it shut, shows the new place's wax seal on the edge of the flap (emblem in light gold on dark wax), and opens it again: about 0.9s the first time, 0.5s after that. Chosen from four map movements (softer drift, tilting board, candlelight, glide to the place) and ten card changes (soft handover, page turn, new card dealt, flying shield, notice on the board, held to the candle, letter sliding in, letter folding in place, scroll, pick from the pile). Left out on purpose: sound, sparks, a flickering flame, and a letter that starts closed.

**What the letter says (30 Dec 2026):** a call for help. Someone in that place writes to the party, in words shortened from the module: no city explainer, no quest notice. Shield with "From Amberfield" and the adventure title, a low picture, two short sentences, the sender, one gold button that answers the letter: "Take on this adventure" (elsewhere on the site buttons stay plain). No "being remastered" labels anywhere: the site launches after the remasters. Levels, players, length, genre and price are left to the adventure page on purpose, to keep it readable at a glance. The picture has cut corners and four thin corner marks (B3), slightly softened so the paper leads. The shield's color belongs to the place, the wax color to the adventure. More adventures in one place: paper tabs I, II, III on top of the letter. Rejected: painted, pasted-in and ink-drawing pictures, a stack of letters sticking out, ribbons, a "Next letter" link, boxes with titles under the map, number badges on the shields.

## All adventures (`adventures.html`)
Same cards as the front page in a grid, a search field, one filter button per genre, and the FAQ on dark.

## Imagery
- Show the craft (sketches next to finished art) and the table (printed modules, cards, dice). Credit every image.
- Phase out AI-made art. Only claim "human-made" for a title once it is true (`artist.noAiClaim`).
- Web-sized images are in `site/images/` (WebP, max 2000px wide). The full-size originals are kept outside the site; resize before adding new ones (aim for under 400 KB).

## Still open
- Real images: the sketch and finished piece for the slider, the photo of Jane & Fabian, character art, the artist's logo or signature, photos or renders of each printed book.
- Pages that don't exist yet: contact. The world page exists (`world.html`, 27 Dec 2026) with an AI-made concept map; the commissioned map is still open.
- A checkout link for A Rotten Harvest; whether Murder on the Aurora Dawn stays on sale while it's being remastered.
- Where softcover shipping costs are shown to buyers.
- Unverified numbers: levels, player counts, session lengths, the €15 web price, the "+6 more" count; the night profile bars are estimates.

### Adventure cards: bundle on hover (built)
At rest a card shows only the book. On hover or keyboard focus the book turns, a battle map and a handout slide out from behind it (map -3°, handout 2.5°: the "subtle" intensity) and three tokens pop up beside it at loose, varied positions (-20°, 16°, -10°, the middle token slightly larger: the "loose" intensity). They come out one after another with a short delay. Phones: book only.
Data: `bundle` in `data/products.json` (`map`, `handout`, `tokens`). Items with `"placeholder": true` only show locally and on Netlify previews. Right now the tokens for all titles and the maps for Aurora Dawn and Carnival are stand-ins cut from key art; A Rotten Harvest uses its real Festival Grounds map.
