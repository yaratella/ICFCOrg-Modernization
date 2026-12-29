// 3D scroll wheel for personal prayer times, saved in this browser only
const NAMES = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
const STEP = 44, KEY = 'icfc-my-times';
const LISTS = [
  Array.from({ length: 12 }, (_, i) => String(i + 1)),
  Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0')),
  ['AM', 'PM']
];

const root = document.querySelector('#wheel');
root.innerHTML = `
  <div class="chips"></div>
  <div class="wheel">
    ${['Hour', 'Minute', 'AM or PM'].map(n => `<div class="col" tabindex="0" aria-label="${n}"></div>`).join('')}
  </div>
  <button type="button" class="alt">Use masjid time</button>`;
const chips = root.querySelector('.chips');
const cols = [...root.querySelectorAll('.col')];

let mine = {};
try { mine = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* storage blocked */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mine)); } catch { /* storage blocked */ } };

const official = {};
let current = 'Fajr';
const value = name => mine[name] ?? official[name] ?? null;
const format = n => n === null ? 'Set'
  : `${Math.floor(n / 60) % 12 || 12}:${String(n % 60).padStart(2, '0')} ${n < 720 ? 'AM' : 'PM'}`;

function drawChips() {
  chips.replaceChildren(...NAMES.map(name => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip';
    chip.setAttribute('aria-pressed', String(name === current));
    const time = document.createElement('strong');
    time.textContent = format(value(name));
    chip.append(name, time);
    chip.addEventListener('click', () => { current = name; drawChips(); spin(); });
    return chip;
  }));
}

function tilt(col) {
  [...col.children].forEach((item, i) => {
    const o = Math.max(-3, Math.min(3, i - col.scrollTop / STEP));
    item.style.transform = `rotateX(${-o * 24}deg) scale(${1 - Math.abs(o) * 0.08})`;
    item.style.opacity = 1 - Math.abs(o) * 0.3;
  });
}

// What the wheel was last set to, so only a real scroll counts as an edit
let shown = 0;
function spin() {
  const n = value(current) ?? 720;
  shown = n;
  const at = [(Math.floor(n / 60) % 12 || 12) - 1, n % 60, n < 720 ? 0 : 1];
  cols.forEach((col, i) => { col.scrollTop = at[i] * STEP; tilt(col); });
}

function read() {
  const [h, m, half] = cols.map((col, i) =>
    Math.max(0, Math.min(LISTS[i].length - 1, Math.round(col.scrollTop / STEP))));
  return ((h + 1) % 12 + half * 12) * 60 + m;
}

cols.forEach((col, i) => {
  col.append(...LISTS[i].map((text, k) => {
    const item = document.createElement('div');
    item.textContent = text;
    item.addEventListener('click', () => col.scrollTo({ top: k * STEP, behavior: 'smooth' }));
    return item;
  }));
  col.addEventListener('scroll', () => {
    tilt(col);
    const n = read();
    if (n === shown) return;
    shown = n;
    mine[current] = n;
    save();
    drawChips();
  });
});

root.querySelector('button.alt').addEventListener('click', () => {
  delete mine[current];
  save();
  drawChips();
  spin();
});

// Copy the masjid's times from the cards that prayer.js draws
const cards = document.querySelector('#times');
function readOfficial() {
  cards.querySelectorAll('.time').forEach(card => {
    const name = card.querySelector('span')?.textContent;
    const text = card.querySelector('small')?.textContent + ' ' + card.querySelector('strong')?.textContent;
    const m = /(\d+):(\d+)\s*([AP])/i.exec(text);
    if (NAMES.includes(name) && m) {
      official[name] = (m[1] % 12) * 60 + Number(m[2]) + (m[3].toUpperCase() === 'P' ? 720 : 0);
    }
  });
  drawChips();
  spin();
}
new MutationObserver(readOfficial).observe(cards, { childList: true });
readOfficial();