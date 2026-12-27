const links = [
  ['/', 'Home'], ['/about.html', 'About'], ['/prayer.html', 'Prayer Times'],
  ['/events.html', 'Events'], ['/services.html', 'Services'],
  ['/expansion.html', 'Expansion'], ['/donate.html', 'Donate'],
  ['/contact.html', 'Contact'], ['/login.html', 'Log in'],
  ['/feed.html', 'Feed']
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
const wide = matchMedia('(min-width: 900px)');

function setMenu(open) {
  header.classList.toggle('open', open);
  button.setAttribute('aria-expanded', String(open));
}

setMenu(wide.matches);
wide.addEventListener('change', () => setMenu(wide.matches));
button.addEventListener('click', () => setMenu(!header.classList.contains('open')));

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !wide.matches) { setMenu(false); button.focus(); }
});
document.addEventListener('click', e => {
  if (!wide.matches && (!header.contains(e.target) || e.target.closest('nav a'))) setMenu(false);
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