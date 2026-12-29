const NAMES = [
  ['fajr', 'Fajr'], ['sunrise', 'Sunrise'], ['zuhr', 'Dhuhr'],
  ['asr', 'Asr'], ['maghrib', 'Maghrib'], ['isha', 'Isha']
];
const TZ = 'America/Denver';
const today = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());

function el(tag, text = '', cls = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = cls;
  return node;
}

async function getTimes(from, to) {
  const res = await fetch(`/api/prayer?from_date=${from}&to_date=${to}`);
  if (!res.ok) throw new Error(`Error ${res.status}`);
  const { data } = await res.json();
  if (!data?.salah?.length) throw new Error('Unexpected data');
  return data;
}

function minutes(text) {
  const m = /(\d+):(\d+)\s*([AP])/i.exec(text || '');
  if (!m) return null;
  return (m[1] % 12) * 60 + Number(m[2]) + (m[3].toUpperCase() === 'P' ? 720 : 0);
}

const nowMinutes = () => minutes(new Date().toLocaleTimeString('en-US', {
  timeZone: TZ, hour: 'numeric', minute: '2-digit'
}));

function fail(box, error) {
  console.error(error);
  const link = el('a', 'See times on the current website');
  link.href = 'https://www.icfc.org/modules/prayer-times';
  box.replaceChildren(el('p', `Prayer times could not load (${error.message}).`), link);
  const pill = document.querySelector('#countdown');
  if (pill) pill.hidden = true;
}

async function showToday(box) {
  const data = await getTimes(today, today);
  const start = data.salah[0];
  const iqamah = data.iqamah?.[0] || {};
  const timeFor = key => minutes(iqamah[key] || start[key]);

  function draw() {
    const now = nowMinutes();
    const next = NAMES.find(([key]) => key !== 'sunrise' && timeFor(key) >= now);

    const cards = NAMES.map(([key, name]) => {
      const isNext = key === next?.[0];
      const card = el('div', '', isNext ? 'time next' : 'time');
      card.append(el('span', name), el('strong', start[key] || '—'));
      if (key !== 'sunrise') card.append(el('small', `Iqamah ${iqamah[key] || '—'}`));
      return card;
    });
    [iqamah.jummah1, iqamah.jummah2].forEach((time, i) => {
      if (minutes(time) === null) return;
      const card = el('div', '', 'time jumuah');
      card.append(el('span', `Jumu'ah ${i + 1}`), el('strong', time));
      cards.push(card);
    });
    box.replaceChildren(...cards);

    const pill = document.querySelector('#countdown');
    if (!pill) return;
    if (!next) { pill.textContent = "Today's prayers have ended"; return; }
    const left = timeFor(next[0]) - now;
    const hours = Math.floor(left / 60);
    pill.textContent = `${next[1]} iqamah in ${hours ? `${hours}h ` : ''}${left % 60}m`;
  }

  draw();
  setInterval(draw, 30000);
  document.querySelector('#today-label').textContent = start.date || '';
}

async function showMonth(table) {
  const [year, month] = today.split('-');
  const last = new Date(Number(year), Number(month), 0).getDate();
  const data = await getTimes(`${year}-${month}-01`, `${year}-${month}-${last}`);

  const monthLabel = new Date(Number(year), Number(month) - 1, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
  const monthHeading = document.querySelector('#month-heading');
  if (monthHeading) monthHeading.textContent = `${monthLabel} Prayer Times`;

  const printBtn = document.querySelector('#print-pdf-btn');
  if (printBtn) printBtn.addEventListener('click', () => window.print());

  const head = el('tr');
  ['Date', ...NAMES.map(n => n[1])].forEach(text => head.append(el('th', text)));
  const rows = data.salah.map(day => {
    const iqamah = data.iqamah?.find(i => i.date === day.date) || {};
    const row = el('tr');
    row.append(el('td', day.date));
    NAMES.forEach(([key]) => {
      const cell = el('td', day[key] || '—');
      if (iqamah[key]) cell.append(el('br'), el('strong', iqamah[key]));
      row.append(cell);
    });
    return row;
  });
  table.replaceChildren(head, ...rows);
}

const box = document.querySelector('#times');
if (box) showToday(box).catch(error => fail(box, error));

const table = document.querySelector('#month-times');
if (table) showMonth(table).catch(error => fail(table.parentElement, error));