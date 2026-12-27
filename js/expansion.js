import { DONATE_URL, STRIPE_LINKS } from './config.js';

const spaces = {
  hall: 'Multipurpose Facility: community center, gymnasium and youth lounge.',
  classes: 'New classrooms for our growing school.',
  cafe: 'A community café where families can gather.'
};

document.querySelectorAll('.pin').forEach(pin => {
  pin.addEventListener('click', () => {
    document.querySelector('#space').textContent = spaces[pin.dataset.space];
  });
});

document.querySelector('#give').addEventListener('submit', e => {
  e.preventDefault();
  const form = new FormData(e.target);
  location.href = STRIPE_LINKS[`${form.get('freq')}-${form.get('amount')}`] || DONATE_URL;
});