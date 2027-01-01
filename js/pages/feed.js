import { db } from '../core/db.js';
import { viewer } from '../features/viewer.js';
import { composer } from '../features/composer.js';
import { postCard, loadStats } from '../features/post.js';
import { AUDIENCES, SHOWS, el, button, imageUrl, lightbox } from '../core/util.js';

const $ = s => document.querySelector(s);
let posts = [], filter = 'all', first = true;

// Staff see the posts first and open the form when they are ready
const create = $('#create');
function showComposer(open) {
  $('#composer').hidden = !open;
  create.textContent = open ? 'Close' : '+ Create post';
  create.setAttribute('aria-expanded', String(open));
}
let form;
if (viewer.canPost) {
  create.hidden = false;
  form = composer($('#composer'), { onSaved: () => { showComposer(false); load(); }, mode: 'post' });
  if (!viewer.staff) $('#composer .pin-row').remove(); // pinning is for admins and owners
  create.addEventListener('click', () => showComposer($('#composer').hidden));
}

// Tell people what their account can do
const status = $('#access');
const account = (before, text, after) => {
  const link = el('a', text);
  link.href = '/login.html';
  status.replaceChildren(before, link, after);
};
if (viewer.needsCode) {
  account('To add, edit or delete posts, ', 'finish two-factor sign-in', ' on your account page.');
} else if (viewer.signedIn && !viewer.me) {
  status.textContent = 'You’re signed in, but your account role could not be loaded. Refresh, or contact an admin.';
} else if (!viewer.me) {
  const link = el('a', 'Log in or sign up');
  link.href = '/login.html';
  status.replaceChildren('You’re browsing as a visitor. ', link, ' to like and comment once approved.');
} else if (!viewer.member) {
  status.textContent = 'You’re a guest: you can read everything. An admin needs to approve you before you can like or comment.';
} else status.hidden = true;

const tabs = Object.entries(AUDIENCES).map(([value, name]) => {
  const tab = button(value === 'all' ? 'All posts' : name, 'tab', () => {
    filter = value;
    tabs.forEach(b => b.setAttribute('aria-pressed', String(b === tab)));
    draw();
  });
  tab.setAttribute('aria-pressed', String(value === 'all'));
  tab.dataset.icon = value === 'all' ? '✦' : name[0];
  return tab;
});
$('#tabs').append(...tabs);

// Double-click a post to like it, with a big heart
$('#timeline').addEventListener('dblclick', e => {
  if (e.target.closest('button, a, input, textarea, .comments')) return;
  const card = e.target.closest('.post');
  const like = card?.querySelector('button.like');
  if (!like) return;
  if (like.getAttribute('aria-pressed') !== 'true') like.click();
  if (!viewer.member) return;
  const heart = el('span', '♥', 'big-heart');
  card.append(heart);
  heart.addEventListener('animationend', () => heart.remove());
});

function draw() {
  const visible = posts.filter(p => SHOWS[filter].includes(p.category))
    .sort((a, b) => b.pinned - a.pinned || b.created_at.localeCompare(a.created_at));
  $('#timeline').replaceChildren(...visible.map(p => postCard(p, { onDelete: load, onEdit: post => { showComposer(true); form.edit(post); } })));
  [...$('#timeline').children].forEach((card, i) => card.style.setProperty('--i', Math.min(i, 8)));
  if (!visible.length) {
    $('#timeline').append(el('p', viewer.canPost ? 'Nothing here yet. Tap “Create post” to write the first one.' : 'Nothing here yet. Check back soon, in shaa Allah.', 'empty'));
  }

  const photos = posts.flatMap(p => p.images).map(i => ({ src: imageUrl(i.path), alt: i.alt }));
  $('#gallery-box').hidden = !photos.length;
  $('#recent').replaceChildren(...photos.slice(0, 9).map((photo, i) => {
    const b = button('', 'photo', () => lightbox(photos, i));
    const img = el('img');
    img.src = photo.src;
    img.alt = photo.alt;
    b.append(img);
    return b;
  }));
}

async function load() {
  const { data, error } = await db.from('posts').select('*').is('starts_at', null).order('created_at', { ascending: false }).limit(100);
  if (error) return ($('#message').textContent = 'Posts could not load. Refresh to try again.');
  posts = data;
  await loadStats(posts.map(p => p.id));
  draw();
  if (first && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  first = false;
}

load();