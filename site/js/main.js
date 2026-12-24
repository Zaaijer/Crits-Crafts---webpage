// main.js — shared by every page of the redesigned site.
//
// One job: the phone menu. On narrow screens (under 700px wide) the nav
// links are hidden by CSS and a "hamburger" button appears instead.
// Tapping it shows or hides the menu panel. The look of the panel is all
// in css/base.css; this file only switches the "open" class on and off.

const menuButton = document.querySelector('.menu-btn');
const mobileMenu = document.getElementById('mobile-menu');

if (menuButton && mobileMenu) {
  menuButton.addEventListener('click', () => {
    const isOpen = mobileMenu.classList.toggle('open');
    // aria-expanded tells screen readers whether the menu is open.
    menuButton.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  });

  // Close the menu again after tapping one of its links (useful for links
  // that jump to a section on the same page, like "About us").
  mobileMenu.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      mobileMenu.classList.remove('open');
      menuButton.setAttribute('aria-expanded', 'false');
    });
  });
}
