const links = [
  ['/', 'Home'], ['/about.html', 'About'], ['/prayer.html', 'Prayer Times'],
  ['/events.html', 'Events'], ['/feed.html', 'Feed'], ['/services.html', 'Services'],
  ['/expansion.html', 'Expansion'], ['/donate.html', 'Donate'],
  ['/contact.html', 'Contact'], ['/login.html', 'Log in']
];

const header = document.querySelector('#site-header');
header.className = 'bar';
header.innerHTML = `
  <a class="logo" href="/"><img src="/images/icfc-logo.png" alt="Islamic Center of Fort Collins"></a>
  <button type="button" aria-controls="menu" aria-expanded="false">☰ Menu</button>
  <nav id="menu" aria-label="Main">
    ${links.map(([url, name]) => `<a href="${url}">${name}</a>`).join('')}
  </nav>`;

const button = header.querySelector('button');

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