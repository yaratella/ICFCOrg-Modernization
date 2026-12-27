import { DONATE_URL, STRIPE_LINKS } from './config.js';

document.querySelector('#give').addEventListener('submit', e => {
  e.preventDefault();
  const form = new FormData(e.target);
  location.href = STRIPE_LINKS[`${form.get('freq')}-${form.get('amount')}`] || DONATE_URL;
});