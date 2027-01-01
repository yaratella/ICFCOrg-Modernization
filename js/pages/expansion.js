import { DONATE_URL, STRIPE_LINKS } from '../core/config.js';
import { lightbox } from '../core/util.js';

const plans = [...document.querySelectorAll('.gallery img')];
plans.forEach((img, i) => {
  img.tabIndex = 0;
  img.setAttribute('role', 'button');
  const open = () => lightbox(plans.map(p => ({ src: p.src, alt: p.alt })), i);
  img.addEventListener('click', open);
  img.addEventListener('keydown', e => { if (e.key === 'Enter') open(); });
});

// The circles and tabs open a small 3D model; the 3D code loads only when asked for
const panel = document.querySelector('#space');
const pickers = document.querySelectorAll('[data-space]');
let wanted;
pickers.forEach(b => b.addEventListener('click', async () => {
  const name = wanted = b.dataset.space;
  pickers.forEach(o => o.setAttribute('aria-pressed', String(o.dataset.space === name)));
  panel.hidden = false;
  try {
    const { showSpace } = await import('../features/spaces.js');
    if (name !== wanted) return;
    showSpace(name, document.querySelector('#space-view'));
    const { SPACES } = await import('../features/spaces.js');
    document.querySelector('#space-title').textContent = SPACES[name].title;
    document.querySelector('#space-text').textContent = SPACES[name].text;
  } catch (error) {
    console.error(error);
    document.querySelector('#space-text').textContent = 'The 3D view could not load on this device.';
  }
  panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}));

document.querySelector('#give').addEventListener('submit', e => {
  e.preventDefault();
  const form = new FormData(e.target);
  location.href = STRIPE_LINKS[`${form.get('freq')}-${form.get('amount')}`] || DONATE_URL;
});