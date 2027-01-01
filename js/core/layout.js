import { keypadRole } from './access.js';
// Theme picked on the account page; bright daylight unless changed
const setTheme = name => { document.documentElement.dataset.theme = name; };
try { setTheme(localStorage.getItem('icfc-theme') || 'day'); } catch { setTheme('day'); }

document.querySelectorAll('[data-pick]').forEach(button => {
  const mark = () => button.setAttribute('aria-pressed', String(button.dataset.pick === document.documentElement.dataset.theme));
  addEventListener('themechange', mark);
  mark();
  button.addEventListener('click', () => {
    setTheme(button.dataset.pick);
    try { localStorage.setItem('icfc-theme', button.dataset.pick); } catch { /* storage blocked */ }
    dispatchEvent(new Event('themechange'));
  });
});

const links = [
  ['/', 'Home'], ['/about.html', 'About'], ['/prayer.html', 'Prayer Times'],
  ['/events.html', 'Calendar'], ['/feed.html', 'ICFCircle'], ['/services.html', 'Services'],
  ['/expansion.html', 'Expansion'], ['/donate.html', 'Donate'],
  ['/contact.html', 'Contact'], ['/login.html', 'Log in']
];

const header = document.querySelector('#site-header');
header.className = 'bar';
header.innerHTML = `
  <a class="logo" href="/"><img src="/images/ICFC-Logo.png" alt="Islamic Center of Fort Collins"></a>
  <button type="button" aria-controls="menu" aria-expanded="false">☰ Menu</button>
  <nav id="menu" aria-label="Main">
    ${links.map(([url, name]) => `<a href="${url}">${name}</a>`).join('')}
  </nav>`;

const button = header.querySelector('button');

// The Keypad link is added only for approved accounts
keypadRole().then(role => {
  if (!role) return;
  const link = Object.assign(document.createElement('a'), { href: '/keypad.html', textContent: 'Keypad' });
  if (location.pathname === '/keypad.html') link.setAttribute('aria-current', 'page');
  header.querySelector('a[href="/login.html"]').before(link);
});

function setMenu(open) {
  header.classList.toggle('open', open);
  document.body.classList.toggle('menu-open', open);
  button.setAttribute('aria-expanded', String(open));
  button.textContent = open ? '✕ Close' : '☰ Menu';
  document.querySelectorAll('main, footer, .cover').forEach(n => { n.inert = open; });
}

button.addEventListener('click', () => setMenu(!header.classList.contains('open')));
header.querySelector('nav').addEventListener('click', () => setMenu(false));
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && header.classList.contains('open')) { setMenu(false); button.focus(); }
});

document.addEventListener('click', e => { if (!header.contains(e.target)) setMenu(false); });

header.querySelectorAll('nav a').forEach(a => {
  if (a.getAttribute('href') === location.pathname) a.setAttribute('aria-current', 'page');
});

document.querySelector('footer').innerHTML = `
  <p>
    <a href="https://www.instagram.com/icfc_co/">Instagram</a>
    <a href="https://www.facebook.com/icfcco/">Facebook</a>
    <a href="https://www.youtube.com/@icfcco">YouTube</a>
    <a href="/privacy.html">Privacy</a>
  </p>
  <p>© ${new Date().getFullYear()} Islamic Center of Fort Collins, a 501(c)(3) nonprofit.
  Donations may be tax-deductible.</p>`;

// Sections rise into view while scrolling
const watcher = new IntersectionObserver(entries => {
  entries.filter(e => e.isIntersecting).forEach(e => {
    e.target.classList.add('seen');
    watcher.unobserve(e.target);
  });
}, { rootMargin: '0px 0px -60px' });

document.querySelectorAll('main section').forEach(section => {
  section.classList.add('reveal');
  watcher.observe(section);
});