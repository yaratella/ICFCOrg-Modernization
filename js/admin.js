import { db } from './db.js';
import { card, el } from './events.js';

const $ = s => document.querySelector(s);
const say = text => { $('#message').textContent = text; };
const TIERS = { owner: 'Owner', coowner: 'Co-owner', admin: 'Admin', user: 'User', guest: 'Guest user' };
const CAN_SET = {
  owner: ['owner', 'coowner', 'admin', 'user', 'guest'],
  coowner: ['admin', 'user', 'guest'],
  admin: ['user', 'guest']
};
let me, users = [], editing = null;

const { data: { session } } = await db.auth.getSession();
if (session) {
  const { data } = await db.from('profiles').select('id, tier').eq('id', session.user.id).single();
  const { data: level } = await db.auth.mfa.getAuthenticatorAssuranceLevel();
  if (data && CAN_SET[data.tier] && level.currentLevel === 'aal2') me = data;
}

if (!me) {
  location.replace('/login.html');
} else {
  $('#panel').hidden = false;
  say('');
  $('#tier-filter').add(new Option('All tiers', ''));
  Object.entries(TIERS).forEach(([v, n]) => $('#tier-filter').add(new Option(n, v)));
  loadUsers();
  loadPosts();
}

// ----- People -----
async function loadUsers() {
  const { data, error } = await db.from('profiles').select('id, email, tier').order('email');
  if (error) return say(error.message);
  users = data;
  drawUsers();
}

function drawUsers() {
  const term = $('#search').value.toLowerCase();
  const tier = $('#tier-filter').value;
  const rows = users
    .filter(u => u.email.toLowerCase().includes(term) && (!tier || u.tier === tier))
    .map(user => {
      const row = el('tr');
      const cell = el('td');
      const allowed = CAN_SET[me.tier];
      if (user.id !== me.id && allowed.includes(user.tier)) {
        const select = el('select');
        select.setAttribute('aria-label', `Tier for ${user.email}`);
        allowed.forEach(v => select.add(new Option(TIERS[v], v, false, v === user.tier)));
        select.addEventListener('change', async () => {
          if (!confirm(`Change ${user.email} to ${TIERS[select.value]}?`)) return drawUsers();
          const { error } = await db.rpc('set_tier', { target: user.id, new_tier: select.value });
          say(error ? error.message : 'Tier updated.');
          loadUsers();
        });
        cell.append(select);
      } else {
        cell.textContent = TIERS[user.tier];
      }
      row.append(el('td', user.email), cell);
      return row;
    });
  $('#users').replaceChildren(...rows);
}

$('#search').addEventListener('input', drawUsers);
$('#tier-filter').addEventListener('change', drawUsers);

// ----- Posts -----
// Convert a Mountain Time form value to UTC, and back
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
function toLocal(iso) {
  const date = new Date(iso);
  return new Date(date.getTime() + zoneOffset(date)).toISOString().slice(0, 16);
}

// Re-drawing the picture removes location and other hidden metadata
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

$('#images').addEventListener('change', e => {
  const files = [...e.target.files];
  if (files.length > 4) { e.target.value = ''; return say('Choose up to 4 images.'); }
  $('#previews').replaceChildren(...files.map(file => {
    const box = el('div', '', 'card');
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

$('#compose').addEventListener('reset', () => {
  editing = null;
  $('#previews').replaceChildren();
  $('#compose-title').textContent = 'New post';
});

$('#compose').addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target;
  const f = new FormData(form);
  const files = [...$('#images').files];
  if (files.length && !f.get('consent')) return say('Please confirm photo consent.');

  const publish = e.submitter;
  publish.disabled = true;
  say('Saving…');
  try {
    let images = editing?.images ?? [];
    if (files.length) {
      const alts = [...document.querySelectorAll('#previews input')].map(i => i.value);
      images = [];
      for (const [i, file] of files.entries()) {
        const path = `${crypto.randomUUID()}.jpg`;
        const { error } = await db.storage.from('post-images')
          .upload(path, await cleanImage(file), { contentType: 'image/jpeg' });
        if (error) throw error;
        images.push({ path, alt: alts[i] });
      }
    }
    const post = {
      title: f.get('title'),
      body: f.get('body'),
      category: f.get('category'),
      starts_at: f.get('starts_at') ? toUtc(f.get('starts_at')) : null,
      place: f.get('place'),
      pinned: !!f.get('pinned'),
      images
    };
    const { error } = editing
      ? await db.from('posts').update(post).eq('id', editing.id)
      : await db.from('posts').insert(post);
    if (error) throw error;
    if (editing && files.length) await removeImages(editing);
    form.reset();
    say('Saved.');
    loadPosts();
  } catch (error) {
    say(error.message);
  } finally {
    publish.disabled = false;
  }
});

async function removeImages(post) {
  if (post.images.length) {
    await db.storage.from('post-images').remove(post.images.map(i => i.path));
  }
}

async function loadPosts() {
  const { data, error } = await db.from('posts').select('*').order('created_at', { ascending: false });
  if (error) return say(error.message);
  $('#my-posts').replaceChildren(...data.map(post => {
    const box = card(post);
    const edit = el('button', 'Edit', 'alt');
    const remove = el('button', 'Delete', 'alt');

    edit.addEventListener('click', () => {
      const form = $('#compose');
      form.reset();
      editing = post;
      for (const name of ['title', 'body', 'category', 'place']) {
        form.elements[name].value = post[name] ?? '';
      }
      form.elements.starts_at.value = post.starts_at ? toLocal(post.starts_at) : '';
      form.elements.pinned.checked = post.pinned;
      $('#compose-title').textContent = 'Edit post';
      form.scrollIntoView({ behavior: 'smooth' });
    });

    remove.addEventListener('click', async () => {
      if (!confirm(`Delete "${post.title}"?`)) return;
      const { error } = await db.from('posts').delete().eq('id', post.id);
      if (error) return say(error.message);
      await removeImages(post);
      loadPosts();
    });

    box.append(edit, remove);
    return box;
  }));
}