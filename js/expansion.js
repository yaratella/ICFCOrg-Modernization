import { DONATE_URL, STRIPE_LINKS } from './config.js';
import { lightbox } from './util.js';

const plans = [...document.querySelectorAll('.gallery img')];
plans.forEach((img, i) => {
  img.tabIndex = 0;
  img.setAttribute('role', 'button');
  const open = () => lightbox(plans.map(p => ({ src: p.src, alt: p.alt })), i);
  img.addEventListener('click', open);
  img.addEventListener('keydown', e => { if (e.key === 'Enter') open(); });
});

document.querySelector('#give').addEventListener('submit', e => {
  e.preventDefault();
  const form = new FormData(e.target);
  location.href = STRIPE_LINKS[`${form.get('freq')}-${form.get('amount')}`] || DONATE_URL;
});