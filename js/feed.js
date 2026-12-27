import { db } from './db.js';
import { CATEGORIES, el } from './events.js';
import { socialBar, loadStats } from './social.js';

const $ = s => document.querySelector(s);
const say = text => { $('#message').textContent = text; };
const SHOWS = {
  men: ['men', 'men_women', 'all'],
  women: ['women', 'men_women', 'all'],
  kids: ['kids', 'all'],
  men_women: ['men_women', 'all']
};
const format = iso => new Date(iso).toLocaleString('en-US', {
  timeZone: 'America/Denver', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
});
let posts = [], filter = 'all', staff = false;

// Who is looking?
const { data: { session } } = await db.auth.getSession();
if (session) {
  const { data: me } = await db.from('profiles').select('tier').eq('id', session.user.id).single();
  const { data: level } = await db.auth.mfa.getAuthenticatorAssuranceLevel();
  staff = ['owner', 'coowner', 'admin'].includes(me?.tier) && level.currentLevel === 'aal2';
}
$('#composer').hidden = !staff;

// Audience menu and tabs
for (const [value, name] of Object.entries(CATEGORIES)) {
  $('#composer').elements.category.add(new Option(name, value));
  const tab = el('button', name, 'alt');
  tab.type = 'button';
  tab.setAttribute('aria-pressed', String(value === filter));
  tab.addEventListener('click', () => {
    filter = value;
    [...$('#tabs').children].forEach(b => b.setAttribute('aria-pressed', String(b === tab)));
    draw();
  });
  $('#tabs').append(tab);
}

function draw() {
  const visible = posts.filter(p => filter === 'all' || SHOWS[filter].includes(p.category));
  $('#timeline').replaceChildren(...visible.map(tweet));
  if (!visible.length) $('#timeline').append(el('p', 'No posts yet.'));
}

function tweet(post) {
  const box = el('article', '', 'card tweet');
  const avatar = el('img', '', 'avatar');
  avatar.src = '/images/icfc-logo.png';
  avatar.alt = '';
  const main = el('div');
  const head = el('p');
  head.append(el('strong', 'ICFC '), el('span', `· ${format(post.created_at)} `),
    el('span', CATEGORIES[post.category], `tag ${post.category}`));
  main.append(head, el('h3', post.title), el('p', post.body, 'body'));
  if (post.starts_at) {
    main.append(el('p', `📅 ${format(post.starts_at)} MT · ${post.place || 'ICFC'}`));
  }
  const photos = el('div', '', 'photos');
  for (const image of post.images) {
    const img = el('img');
    img.src = db.storage.from('post-images').getPublicUrl(image.path).data.publicUrl;
    img.alt = image.alt;
    img.loading = 'lazy';
    photos.append(img);
  }
  main.append(photos);

  if (staff) {
    const remove = el('button', 'Delete', 'alt');
    remove.addEventListener('click', async () => {
      if (!confirm('Delete this post?')) return;
      const { error } = await db.from('posts').delete().eq('id', post.id);
      if (error) return say(error.message);
      if (post.images.length) {
        await db.storage.from('post-images').remove(post.images.map(i => i.path));
      }
      load();
    });
    main.append(remove);
  }
  main.append(socialBar(post));
  box.append(avatar, main);
  return box;
}

async function load() {
  const { data, error } = await db.from('posts').select('*')
    .order('created_at', { ascending: false }).limit(50);
  if (error) return say('Posts could not load.');
  posts = data;
  await loadStats(posts.map(p => p.id));
  draw();
}

// Convert a Mountain Time form value to UTC
function zoneOffset(date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Denver', hourCycle: 'h23', year: 'numeric', month: '2-digit',
    day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'
  }).formatToParts(date).map(x => [x.type, x.value]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - date.getTime();
}
function toUtc(local) {
  const guess = new Date(`${local}Z`);
  const first = new Date(guess - zoneOffset(guess));
  return new Date(guess - zoneOffset(first)).toISOString();
}

// Re-drawing the picture removes location data
async function cleanImage(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = el('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise(done => canvas.toBlob(done, 'image/jpeg', 0.85));
}

$('#files').addEventListener('change', e => {
  if (e.target.files.length > 4) {
    e.target.value = '';
    say('Choose up to 4 images.');
  }
  $('#previews').replaceChildren(...[...e.target.files].map(file => {
    const box = el('div');
    const img = el('img');
    img.src = URL.createObjectURL(file);
    img.alt = '';
    const alt = el('input');
    alt.placeholder = 'Describe this image';
    alt.setAttribute('aria-label', 'Image description');
    alt.required = true;
    box.append(img, alt);
    return box;
  }));
});

$('#composer').addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target;
  const f = new FormData(form);
  const files = [...$('#files').files];
  if (files.length && !f.get('consent')) return say('Please confirm photo consent.');

  const button = e.submitter;
  button.disabled = true;
  say('Posting…');
  try {
    const alts = [...document.querySelectorAll('#previews input')].map(i => i.value);
    const images = [];
    for (const [i, file] of files.entries()) {
      const path = `${crypto.randomUUID()}.jpg`;
      const { error } = await db.storage.from('post-images')
        .upload(path, await cleanImage(file), { contentType: 'image/jpeg' });
      if (error) throw error;
      images.push({ path, alt: alts[i] });
    }
    const { error } = await db.from('posts').insert({
      title: f.get('title'),
      body: f.get('body'),
      category: f.get('category'),
      starts_at: f.get('starts_at') ? toUtc(f.get('starts_at')) : null,
      place: f.get('place'),
      pinned: !!f.get('pinned'),
      images
    });
    if (error) throw error;
    form.reset();
    $('#previews').replaceChildren();
    say('Posted.');
    load();
  } catch (error) {
    say(error.message);
  } finally {
    button.disabled = false;
  }
});

load();