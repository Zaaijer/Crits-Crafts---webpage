// home.js — only runs on the front page (index.html). Two jobs:
//   1. Fill "The adventures" section with one card per adventure, built
//      from data/products.json (see js/cards.js for the card itself).
//   2. Make the "Every illustration starts as a sketch" slider draggable.

// --- 1. Adventure cards ---
async function renderHomeCards() {
  const grid = document.getElementById('home-cards');
  if (!grid) return;
  try {
    const products = await fetchAllAdventures();
    // The front page shows the first three adventures, in the order they
    // appear in products.json. Move an entry up in that file to feature it.
    Object.entries(products).slice(0, 3).forEach(([slug, product]) => {
      grid.appendChild(buildAdventureCard(slug, product));
    });
  } catch (err) {
    // fetch() fails if the page is opened by double-clicking the file
    // instead of through Live Server or the real site.
    // Show a short message with a way to try again, instead of an empty row.
    const msg = document.createElement('p');
    msg.className = 'load-error';
    msg.innerHTML = 'The adventures couldn\'t be loaded right now. <a href="">Reload the page</a> or <a href="adventures.html">see all adventures</a>.';
    grid.replaceChildren(msg);
  }
}
renderHomeCards();

// --- 2. The sketch / finished slider ---
// The slider is an invisible range input stretched over the whole image
// (so dragging anywhere works, and keyboard arrow keys work too). When its
// value changes, we copy it into the --pos CSS variable, and the CSS in
// home.css uses --pos to place the handle and reveal the finished art.
const compare = document.querySelector('.compare');
if (compare) {
  const range = compare.querySelector('input[type="range"]');
  const update = () => compare.style.setProperty('--pos', `${range.value}%`);
  range.addEventListener('input', update);
  update();
}
