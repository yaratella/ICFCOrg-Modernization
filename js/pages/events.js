import { db } from '../core/db.js';
import { viewer } from '../features/viewer.js';
import { eventDetail, loadStats, dateTile } from '../features/post.js';
import { AUDIENCES, KINDS, SHOWS, el, button, when, dayKey, isUpcoming, isPast, byStart, occurrences, imageUrl, fullDate } from '../core/util.js';

const $ = s => document.querySelector(s);
const filter = $('#filter'), kind = $('#kind'), month = $('#month'), panel = $('#day-panel');
let posts = [], selected = null;
const [y, m] = dayKey(new Date()).split('-').map(Number);
let shown = new Date(y, m - 1, 1);

Object.entries(AUDIENCES).forEach(([v, n]) => filter.add(new Option(n, v)));
kind.add(new Option('Every type', ''));
Object.entries(KINDS).forEach(([v, n]) => kind.add(new Option(n, v)));

const keyOf = post => dayKey(new Date(post.starts_at));
// List a repeating event once, not once per date
const once = list => list.filter((p, i) => list.findIndex(q => q.id === p.id) === i);
const visible = () => posts.filter(p => SHOWS[filter.value].includes(p.category) && (!kind.value || p.kind === kind.value));
const longDay = key => new Date(`${key}T12:00:00Z`).toLocaleDateString('en-US',
  { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' });

// Click a day: the calendar moves to one half, the details rise into the other
function open(key) {
  selected = key;
  const [year, mon] = key.split('-').map(Number);
  shown = new Date(year, mon - 1, 1);
  const wasClosed = panel.hidden;
  drawMonth();
  drawPanel();
  $('#split').classList.add('open');
  panel.hidden = false;
  if (wasClosed) $('#split').scrollIntoView({ behavior: 'smooth' });
  panel.scrollTop = 0;
}

function close() {
  const key = selected;
  selected = null;
  $('#split').classList.remove('open');
  panel.hidden = true;
  drawMonth();
  month.querySelector(`[data-day="${key}"]`)?.focus({ preventScroll: true });
}

function drawPanel() {
  const events = visible().filter(p => keyOf(p) === selected).sort(byStart);
  const head = el('header');
  head.append(el('h2', longDay(selected)), button('Close', 'alt', close));
  const body = events.map(p => eventDetail(p, { onDelete: load }));
  if (!events.length) body.push(el('p', 'Nothing is planned for this day.', 'empty'));
  if (viewer.staff) {
    const add = el('a', 'Add an event on this day', 'btn');
    add.href = `/admin.html#new-event=${selected}`;
    body.push(add);
  }
  panel.replaceChildren(head, ...body);
}

function drawMonth() {
  const list = visible();
  $('#month-title').textContent = shown.toLocaleString('en-US', { month: 'long', year: 'numeric' });
  month.replaceChildren(...['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => el('strong', d)));
  for (let i = 0; i < shown.getDay(); i++) month.append(el('div'));
  const count = new Date(shown.getFullYear(), shown.getMonth() + 1, 0).getDate();
  for (let d = 1; d <= count; d++) {
    const key = [shown.getFullYear(), shown.getMonth() + 1, d].map(n => String(n).padStart(2, '0')).join('-');
    const events = list.filter(p => keyOf(p) === key).sort(byStart);
    const cell = button('', 'day', () => open(key));
    cell.dataset.day = key;
    cell.classList.toggle('today', key === dayKey(new Date()));
    cell.classList.toggle('has', events.length > 0);
    cell.setAttribute('aria-pressed', String(key === selected));
    cell.setAttribute('aria-label', `${longDay(key)}, ${events.length ? events.map(p => p.title).join(', ') : 'no events'}`);
    const photo = events.find(p => p.images.length)?.images[0];
    if (photo) {
      const img = el('img');
      img.src = imageUrl(photo.path);
      img.alt = '';
      cell.append(img);
    }
    cell.append(el('span', String(d), 'num'), ...events.slice(0, 2).map(p => el('span', p.title, `ev kind-${p.kind}`)));
    if (events.length > 2) cell.append(el('span', `+${events.length - 2} more`, 'ev'));
    month.append(cell);
  }
}

function row(post) {
  const b = button('', 'event-row', () => open(keyOf(post)));
  const text = el('span');
  text.append(el('strong', post.title), el('small', isPast(post) ? fullDate(post.starts_at) : `${when(post.starts_at)} MT`));
  b.append(dateTile(post.starts_at), text);
  return b;
}

function render() {
  const list = visible();
  const upcoming = once(list.filter(isUpcoming).sort(byStart));
  const past = once(list.filter(isPast).sort(byStart).reverse());
  drawMonth();
  if (selected) drawPanel();
  $('#upcoming').replaceChildren(...upcoming.slice(0, 6).map(row));
  if (!upcoming.length) $('#upcoming').append(el('p', 'No upcoming events yet. Check back soon, in shaa Allah.', 'empty'));
  $('#past-section').hidden = !past.length;
  $('#past').replaceChildren(...past.slice(0, 12).map(row));
}

async function load() {
  const { data, error } = await db.from('posts').select('*')
    .not('starts_at', 'is', null).order('starts_at', { ascending: false }).limit(200);
  if (error) return ($('#message').textContent = 'Events could not load. Refresh to try again.');
  await loadStats(data.map(p => p.id));
  posts = data.flatMap(occurrences);
  render();
  const key = location.hash.match(/^#day=(\d{4}-\d{2}-\d{2})$/)?.[1];
  if (key && !selected) open(key);
}

const move = step => { shown = new Date(shown.getFullYear(), shown.getMonth() + step, 1); drawMonth(); };
$('#prev').addEventListener('click', () => move(-1));
$('#next').addEventListener('click', () => move(1));
filter.addEventListener('change', render);
kind.addEventListener('change', render);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && selected && !document.querySelector('dialog[open]')) close(); });
load();