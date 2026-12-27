import { db } from './db.js';

export const CATEGORIES = {
  all: 'All', men: 'Men', women: 'Women', kids: 'Kids', men_women: 'Men and Women'
};
const SHOWS = {
  men: ['men', 'men_women', 'all'],
  women: ['women', 'men_women', 'all'],
  kids: ['kids', 'all'],
  men_women: ['men_women', 'all']
};
const TZ = 'America/Denver';
const dayKey = d => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);
const when = iso => new Date(iso).toLocaleString('en-US', {
  timeZone: TZ, dateStyle: 'medium', timeStyle: 'short'
});

export function el(tag, text = '', cls = '') {
  const node = document.createElement(tag);
  node.textContent = text; // never innerHTML for user content
  node.className = cls;
  return node;
}

export function card(post) {
  const box = el('article', '', 'card');
  box.append(el('span', CATEGORIES[post.category], `tag ${post.category}`), el('h3', post.title));
  if (post.starts_at) box.append(el('p', `${when(post.starts_at)} MT · ${post.place || 'ICFC'}`));
  box.append(el('p', post.body));
  for (const image of post.images) {
    const img = el('img');
    img.src = db.storage.from('post-images').getPublicUrl(image.path).data.publicUrl;
    img.alt = image.alt;
    img.loading = 'lazy';
    box.append(img);
  }
  if (post.starts_at) {
    const add = el('button', 'Add to my calendar', 'alt');
    add.addEventListener('click', () => downloadIcs(post));
    box.append(add);
  }
  return box;
}

function downloadIcs(post) {
  const stamp = d => new Date(d).toISOString().replace(/[-:]|\.\d{3}/g, '');
  const clean = s => String(s || '').replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
  const end = new Date(post.starts_at).getTime() + 3600000;
  const text = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ICFC//Events//EN', 'BEGIN:VEVENT',
    `UID:${post.id}@icfc`, `DTSTAMP:${stamp(Date.now())}`,
    `DTSTART:${stamp(post.starts_at)}`, `DTEND:${stamp(end)}`,
    `SUMMARY:${clean(post.title)}`, `LOCATION:${clean(post.place)}`,
    'END:VEVENT', 'END:VCALENDAR'
  ].join('\r\n');
  const a = el('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/calendar' }));
  a.download = 'icfc-event.ics';
  a.click();
  URL.revokeObjectURL(a.href);
}

const { data: posts = [], error } = await db
  .from('posts').select('*').order('created_at', { ascending: false });

const isUpcoming = p => p.starts_at && new Date(p.starts_at) > Date.now() - 7200000;

// Homepage: pinned posts
const featured = document.querySelector('#featured');
if (featured) {
  const pinned = (posts || []).filter(p => p.pinned && (!p.starts_at || isUpcoming(p)));
  featured.replaceChildren(...pinned.map(card));
  if (!pinned.length) featured.append(el('p', error ? 'Events could not load.' : 'No featured posts yet.'));
}

// Events page: feed, list and month calendar
const list = document.querySelector('#list');
if (list) {
  const month = document.querySelector('#month');
  const feed = document.querySelector('#feed');
  const filter = document.querySelector('#filter');
  const title = document.querySelector('#month-title');
  let view = matchMedia('(min-width: 700px)').matches ? 'month' : 'list';
  const [y, m] = dayKey(new Date()).split('-').map(Number);
  let shown = new Date(y, m - 1, 1);

  Object.entries(CATEGORIES).forEach(([value, name]) => filter.add(new Option(name, value)));

  function render() {
    const visible = (posts || []).filter(
      p => filter.value === 'all' || SHOWS[filter.value].includes(p.category)
    );
    const upcoming = visible.filter(isUpcoming)
      .sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));

    feed.replaceChildren(...visible.filter(p => !p.starts_at || isUpcoming(p)).map(card));
    list.replaceChildren(...upcoming.map(card));
    if (!upcoming.length) list.append(el('p', 'No upcoming events.'));

    list.hidden = view !== 'list';
    month.hidden = title.hidden = view !== 'month';
    title.textContent = shown.toLocaleString('en-US', { month: 'long', year: 'numeric' });

    month.replaceChildren(...['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => el('strong', d)));
    for (let i = 0; i < shown.getDay(); i++) month.append(el('div'));
    const count = new Date(shown.getFullYear(), shown.getMonth() + 1, 0).getDate();
    for (let d = 1; d <= count; d++) {
      const key = [shown.getFullYear(), shown.getMonth() + 1, d]
        .map(n => String(n).padStart(2, '0')).join('-');
      const cell = el('div', String(d), key === dayKey(new Date()) ? 'day today' : 'day');
      visible.filter(p => p.starts_at && dayKey(new Date(p.starts_at)) === key)
        .forEach(p => {
          const chip = el('span', p.title, `tag ${p.category}`);
          chip.title = `${CATEGORIES[p.category]}: ${p.title}, ${when(p.starts_at)}`;
          cell.append(chip);
        });
      month.append(cell);
    }
  }

  const move = step => { shown = new Date(shown.getFullYear(), shown.getMonth() + step, 1); view = 'month'; render(); };
  document.querySelector('#prev').addEventListener('click', () => move(-1));
  document.querySelector('#next').addEventListener('click', () => move(1));
  document.querySelector('#show-list').addEventListener('click', () => { view = 'list'; render(); });
  document.querySelector('#show-month').addEventListener('click', () => { view = 'month'; render(); });
  filter.addEventListener('change', render);
  render();
}