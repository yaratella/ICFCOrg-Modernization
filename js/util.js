import { db } from './db.js';

export const TZ = 'America/Denver';
export const AUDIENCES = { all: 'Everyone', men: 'Men', women: 'Women', kids: 'Kids', men_women: 'Men and women' };
export const KINDS = {
  community: 'Community', education: 'Education and lectures', youth: 'Youth', sisters: 'Sisters',
  religious: 'Religious occasions', fundraiser: 'Fundraiser', sports: 'Sports and outdoors'
};
export const SHOWS = {
  all: Object.keys(AUDIENCES),
  men: ['men', 'men_women', 'all'],
  women: ['women', 'men_women', 'all'],
  kids: ['kids', 'all'],
  men_women: ['men_women', 'all']
};

export function el(tag, text = '', cls = '') {
  const node = document.createElement(tag);
  node.textContent = text; // never innerHTML for user content
  node.className = cls;
  return node;
}

export function button(text, cls, onClick) {
  const b = el('button', text, cls);
  b.type = 'button';
  if (onClick) b.addEventListener('click', onClick);
  return b;
}

export const imageUrl = path => db.storage.from('post-images').getPublicUrl(path).data.publicUrl;

export const when = iso => new Date(iso).toLocaleString('en-US', {
  timeZone: TZ, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
});
export const fullDate = iso => new Date(iso).toLocaleDateString('en-US', { timeZone: TZ, dateStyle: 'medium' });
export const dayKey = d => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);

export function ago(iso) {
  const minutes = Math.floor((Date.now() - new Date(iso)) / 60000);
  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h`;
  if (minutes < 10080) return `${Math.floor(minutes / 1440)}d`;
  return fullDate(iso);
}

export const isUpcoming = p => !!p.starts_at && new Date(p.starts_at) > Date.now() - 7200000;
export const isPast = p => !!p.starts_at && !isUpcoming(p);
export const byStart = (a, b) => new Date(a.starts_at) - new Date(b.starts_at);

// Mountain Time form values to UTC, and back
function zoneOffset(date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit',
    day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'
  }).formatToParts(date).map(x => [x.type, x.value]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(date.getTime() / 1000) * 1000;
}
export function toUtc(local) {
  const guess = new Date(`${local}Z`);
  const first = new Date(guess - zoneOffset(guess));
  return new Date(guess - zoneOffset(first)).toISOString();
}
export function toLocal(iso) {
  const date = new Date(iso);
  return new Date(date.getTime() + zoneOffset(date)).toISOString().slice(0, 16);
}

export const REPEATS = {
  none: 'Does not repeat', daily: 'Every day', weekly: 'Every week',
  biweekly: 'Every 2 weeks', monthly: 'Every month, same weekday'
};
export const repeats = p => !!p.repeat && p.repeat !== 'none';

// One saved event becomes one entry per date, keeping the same Mountain Time across daylight saving
export function occurrences(post) {
  if (!post.starts_at || !repeats(post)) return [post];
  const [date, time] = toLocal(post.starts_at).split('T');
  const first = new Date(`${date}T12:00:00Z`);
  const horizon = dayKey(new Date(Date.now() + 730 * 864e5));
  const end = post.repeat_until && post.repeat_until < horizon ? post.repeat_until : horizon;
  const step = { daily: 1, weekly: 7, biweekly: 14 }[post.repeat];
  const nth = Math.ceil(first.getUTCDate() / 7); // e.g. the 3rd Saturday
  const list = [];
  for (let i = 0; i < 3000; i++) {
    let day;
    if (step) day = new Date(first.getTime() + i * step * 864e5);
    else {
      day = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + i, 1, 12));
      const month = day.getUTCMonth();
      day.setUTCDate(1 + (first.getUTCDay() - day.getUTCDay() + 7) % 7 + (nth - 1) * 7);
      if (day.getUTCMonth() !== month) { // no 5th weekday this month
        if (day.toISOString().slice(0, 10) > end) break;
        continue;
      }
    }
    const key = day.toISOString().slice(0, 10);
    if (key > end) break;
    list.push({ ...post, starts_at: toUtc(`${key}T${time}`) });
  }
  return list;
}

function rrule(post) {
  const day = new Date(`${toLocal(post.starts_at).slice(0, 10)}T12:00:00Z`);
  let rule = {
    daily: 'FREQ=DAILY', weekly: 'FREQ=WEEKLY', biweekly: 'FREQ=WEEKLY;INTERVAL=2',
    monthly: `FREQ=MONTHLY;BYDAY=${Math.ceil(day.getUTCDate() / 7)}${['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'][day.getUTCDay()]}`
  }[post.repeat];
  if (post.repeat_until) rule += `;UNTIL=${toUtc(`${post.repeat_until}T23:59`).replace(/[-:]|\.\d{3}/g, '')}`;
  return `RRULE:${rule}`;
}

export function downloadIcs(post) {
  const stamp = d => new Date(d).toISOString().replace(/[-:]|\.\d{3}/g, '');
  const clean = s => String(s || '').replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
  const text = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ICFC//Events//EN', 'BEGIN:VEVENT',
    `UID:${post.id}@icfc`, `DTSTAMP:${stamp(Date.now())}`,
    ...(repeats(post)
      ? [`DTSTART;TZID=${TZ}:${toLocal(post.starts_at).replace(/[-:]/g, '')}00`, 'DURATION:PT1H', rrule(post)]
      : [`DTSTART:${stamp(post.starts_at)}`, `DTEND:${stamp(new Date(post.starts_at).getTime() + 3600000)}`]),
    `SUMMARY:${clean(post.title)}`, `LOCATION:${clean(post.place || 'ICFC')}`,
    'END:VEVENT', 'END:VCALENDAR'
  ].join('\r\n');
  const a = el('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/calendar' }));
  a.download = 'icfc-event.ics';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// Little eight-point stars that burst out of a button
export function burst(from) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = from.getBoundingClientRect();
  const colors = ['#f2a93b', '#17a398', '#d1486a', '#4657b8'];
  for (let i = 0; i < 14; i++) {
    const star = el('i', '', 'spark');
    star.style.left = `${box.left + box.width / 2}px`;
    star.style.top = `${box.top + box.height / 2}px`;
    star.style.background = colors[i % colors.length];
    document.body.append(star);
    const angle = (i / 14) * Math.PI * 2;
    const far = 40 + Math.random() * 50;
    star.animate([
      { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
      { transform: `translate(${Math.cos(angle) * far}px, ${Math.sin(angle) * far}px) rotate(180deg) scale(0.2)`, opacity: 0 }
    ], { duration: 700, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = () => star.remove();
  }
}

// Full-screen photo viewer
export function lightbox(photos, start = 0) {
  let i = start;
  const dialog = el('dialog', '', 'lightbox');
  dialog.setAttribute('aria-label', 'Photo viewer');
  const img = el('img');
  const caption = el('p');
  const show = step => {
    i = (i + step + photos.length) % photos.length;
    img.src = photos[i].src;
    img.alt = photos[i].alt;
    caption.textContent = `${photos[i].alt} (${i + 1} of ${photos.length})`;
  };
  const row = el('div', '', 'row center');
  if (photos.length > 1) row.append(button('Previous', 'alt', () => show(-1)), button('Next', 'alt', () => show(1)));
  row.append(button('Close', '', () => dialog.close()));
  dialog.append(img, caption, row);
  dialog.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') show(-1);
    if (e.key === 'ArrowRight') show(1);
  });
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  show(0);
  dialog.showModal();
}

export function photoGrid(images) {
  const grid = el('div', '', `photos n${Math.min(images.length, 4)}`);
  const all = images.map(i => ({ src: imageUrl(i.path), alt: i.alt }));
  all.slice(0, 4).forEach((photo, i) => {
    const b = button('', 'photo', () => lightbox(all, i));
    const img = el('img');
    img.src = photo.src;
    img.alt = photo.alt;
    img.loading = 'lazy';
    b.append(img);
    if (i === 3 && all.length > 4) b.append(el('span', `+${all.length - 4}`, 'more'));
    grid.append(b);
  });
  return grid;
}