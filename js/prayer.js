// The ID comes from the widget on the current icfc.org
const FEED = 'https://masjidal.com/api/v1/time/range?masjid_id=OA8nrVKp';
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
  const res = await fetch(`${FEED}&from_date=${from}&to_date=${to}`);
  if (!res.ok) throw new Error(res.status);
  const { data } = await res.json();
  if (!data?.salah?.length) throw new Error('No times');
  return data;
}

// "1:30PM" or "12:15 PM" → minutes after midnight
function minutes(text) {
  const m = /(\d+):(\d+)\s*([AP])/i.exec(text || '');
  if (!m) return null;
  return (m[1] % 12) * 60 + Number(m[2]) + (m[3].toUpperCase() === 'P' ? 720 : 0);
}

function fail(box) {
  const link = el('a', 'See times on the current website');
  link.href = 'https://www.icfc.org/modules/prayer-times';
  box.replaceChildren(el('p', 'Prayer times could not load. '), link);
}

async function showToday(box) {
  const data = await getTimes(today, today);
  const start = data.salah[0];
  const iqamah = data.iqamah?.[0] || {};
  const now = minutes(new Date().toLocaleTimeString('en-US', {
    timeZone: TZ, hour: 'numeric', minute: '2-digit'
  }));
  const next = NAMES.find(([key]) =>
    key !== 'sunrise' && minutes(iqamah[key] || start[key]) >= now)?.[0];

  const cards = NAMES.map(([key, name]) => {
    const card = el('div', '', key === next ? 'time next' : 'time');
    card.append(el('span', key === next ? `${name} · Next` : name), el('strong', start[key] || '—'));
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
  document.querySelector('#today-label').textContent = start.date || '';
}

async function showMonth(table) {
  const [year, month] = today.split('-');
  const last = new Date(Number(year), Number(month), 0).getDate();
  const data = await getTimes(`${year}-${month}-01`, `${year}-${month}-${last}`);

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
if (box) showToday(box).catch(() => fail(box));

const table = document.querySelector('#month-times');
if (table) showMonth(table).catch(() => fail(table.parentElement));