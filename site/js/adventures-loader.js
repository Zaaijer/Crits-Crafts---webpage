// adventures-loader.js — powers the All adventures page (adventures.html).
// It loads every adventure from data/products.json, shows one card per
// adventure (the same card as on the front page, built by js/cards.js),
// and makes the search box and genre buttons filter the list.

let allProducts = {};
let activeGenre = 'All';
let searchTerm = '';

// How many adventures the shop needs before the search box appears.
const SEARCH_FROM = 8;

// Does this adventure pass both the genre filter AND the search box?
function matchesFilters(product) {
  const genreMatches = activeGenre === 'All' || product.genre === activeGenre;
  const term = searchTerm.trim().toLowerCase();
  const text = `${product.title} ${product.shortHook || ''} ${product.tagline || ''}`.toLowerCase();
  return genreMatches && (!term || text.includes(term));
}

// Redraws the cards, the "Showing 2 of 3" line and the empty message.
// Runs on page load and again every time the search or a genre changes.
function renderGrid() {
  const grid = document.getElementById('adventures-grid');
  const empty = document.getElementById('adventures-empty');
  const count = document.getElementById('results-count');

  const entries = Object.entries(allProducts);
  const matches = entries.filter(([, product]) => matchesFilters(product));

  grid.innerHTML = '';
  matches.forEach(([slug, product]) => grid.appendChild(buildAdventureCard(slug, product)));

  grid.hidden = matches.length === 0;
  empty.hidden = matches.length !== 0;
  count.textContent = `Showing ${matches.length} of ${entries.length} adventures`;
}

// One button for "All", plus one per genre found in products.json, so a
// new genre gets its own button automatically. Only one is active at a
// time; aria-pressed tells screen readers which one.
function renderGenreButtons() {
  const row = document.getElementById('genre-filter-row');
  const genres = ['All', ...new Set(Object.values(allProducts).map(p => p.genre))];
  genres.forEach(genre => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = genre;
    button.setAttribute('aria-pressed', genre === activeGenre ? 'true' : 'false');
    button.addEventListener('click', () => {
      activeGenre = genre;
      row.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === button ? 'true' : 'false'));
      renderGrid();
    });
    row.appendChild(button);
  });
}

// --- FAQ open/close animation ---
// <details> opens and closes on its own, but instantly. This intercepts the
// click and animates the height instead (the .2s transition on
// .faq-answer in css/home.css).
function initFaqAccordion() {
  document.querySelectorAll('.faq-item').forEach(item => {
    const summary = item.querySelector('summary');
    const answer = item.querySelector('.faq-answer');
    summary.addEventListener('click', (e) => {
      e.preventDefault(); // stop the instant open/close so we can animate it
      if (item.open) closeFaqItem(item, answer);
      else openFaqItem(item, answer);
    });
  });
}

function openFaqItem(item, answer) {
  item.open = true; // show the content so its height can be measured
  const target = answer.scrollHeight;
  answer.style.height = '0px';
  answer.offsetHeight; // forces the browser to apply 0px before animating
  answer.style.height = `${target}px`;
  answer.addEventListener('transitionend', () => {
    answer.style.height = 'auto'; // stay open, and adapt if the text changes
  }, { once: true });
}

function closeFaqItem(item, answer) {
  answer.style.height = `${answer.scrollHeight}px`;
  answer.offsetHeight; // same trick as above
  answer.style.height = '0px';
  answer.addEventListener('transitionend', () => {
    item.open = false; // collapse the <details> once the animation is done
  }, { once: true });
}

async function initAdventuresPage() {
  initFaqAccordion();
  try {
    allProducts = await fetchAllAdventures();
  } catch (err) {
    const empty = document.getElementById('adventures-empty');
    empty.innerHTML = 'The adventures couldn\'t be loaded right now. <a href="">Reload the page</a> to try again.';
    empty.hidden = false;
    return;
  }
  renderGenreButtons();
  renderGrid();
  // With only a few adventures a search box is overkill, so it only shows
  // up once the shelf holds SEARCH_FROM titles or more.
  if (Object.keys(allProducts).length >= SEARCH_FROM) {
    document.querySelector('.filters .search').hidden = false;
    document.getElementById('adventures-intro').textContent =
      'Search by name or pick a genre to find your next one-shot. All of them happen in the same world.';
  }
  document.getElementById('adventures-search').addEventListener('input', (e) => {
    searchTerm = e.target.value;
    renderGrid();
  });
}

initAdventuresPage();
