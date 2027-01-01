import { db } from '../core/db.js';
import { viewer } from '../features/viewer.js';
import { composer } from '../features/composer.js';
import { deletePost, dateTile } from '../features/post.js';
import { el, button, ago, fullDate, isPast, dayKey, repeats, REPEATS } from '../core/util.js';

const $ = s => document.querySelector(s);
const say = text => { $('#message').textContent = text; };
const TIERS = { owner: 'Owner', coowner: 'Co-owner', admin: 'Admin', superuser: 'Super user', user: 'User', guest: 'Guest user' };
let users = [], posts = [], form;

if (!viewer.staff) {
  location.replace('/login.html');
} else {
  $('#panel').hidden = false;
  say('');
  // Same rules as set_tier in the database
  $('#rules').textContent = viewer.primary
    ? 'You are the primary owner, so you can give any role, including co-owner and owner.'
    : 'You can switch people between guest user, user, super user and admin. Only the primary owner can change co-owners and owners.';
  form = composer($('#compose'), { onSaved: loadPosts, mode: 'event' });
  const modes = document.querySelectorAll('[data-mode]');
  modes.forEach(b => b.addEventListener('click', () => {
    form.mode(b.dataset.mode);
    modes.forEach(o => o.setAttribute('aria-pressed', String(o === b)));
  }));
  $('#tier-filter').add(new Option('All roles', ''));
  Object.entries(TIERS).forEach(([v, n]) => $('#tier-filter').add(new Option(n, v)));
  await Promise.all([loadUsers(), loadPosts()]);
  route();
  addEventListener('hashchange', route);
}

// #new-event or #edit=<id> from other pages
function route() {
  const day = location.hash.match(/^#new-event(?:=(.+))?$/);
  if (day) form.newEvent(day[1]);
  const id = location.hash.match(/^#edit=(.+)$/)?.[1];
  const post = id && posts.find(p => p.id === id);
  if (post) form.edit(post);
}

// ----- People -----
async function loadUsers() {
  const { data, error } = await db.from('profiles')
    .select('*').order('created_at', { ascending: false });
  if (error) return say(error.message);
  users = data;
  drawUsers();
  loadHistory();
}

async function setRole(user, tier) {
  if (!confirm(`Change ${user.email} from ${TIERS[user.tier]} to ${TIERS[tier]}?`)) return drawUsers();
  const { error } = await db.rpc('set_tier', { target: user.id, new_tier: tier });
  say(error ? error.message : `${user.email} is now ${TIERS[tier]}.`);
  loadUsers();
}

function drawUsers() {
  const term = $('#search').value.toLowerCase();
  const tier = $('#tier-filter').value;

  $('#counts').replaceChildren(...['guest', 'user', 'superuser', 'admin', 'coowner', 'owner'].map(t => {
    const chip = button('', `stat role-${t}`, () => {
      $('#tier-filter').value = $('#tier-filter').value === t ? '' : t;
      drawUsers();
    });
    chip.setAttribute('aria-pressed', String(tier === t));
    chip.append(el('strong', String(users.filter(u => u.tier === t).length)),
      el('span', t === 'guest' ? 'Guests waiting' : `${TIERS[t]}s`));
    return chip;
  }));

  const rows = users
    .filter(u => `${u.email} ${fullName(u)}`.toLowerCase().includes(term) && (!tier || u.tier === tier))
    .map(user => {
      const row = el('li', '', `person role-${user.tier}`);
      const name = fullName(user) || user.email;
      const who = el('div', '', 'who');
      const title = viewer.me.tier === 'owner' ? button(name, 'link', () => showPerson(user)) : el('strong', name);
      who.append(title, el('span', `${name !== user.email ? `${user.email}, ` : ''}joined ${fullDate(user.created_at)}`));
      const controls = el('div', '', 'row');
      const protectedRole = ['owner', 'coowner'].includes(user.tier);
      if (user.id !== viewer.me.id && (viewer.primary || !protectedRole)) {
        const select = el('select');
        select.setAttribute('aria-label', `Role for ${user.email}`);
        (viewer.primary ? Object.keys(TIERS) : ['admin', 'superuser', 'user', 'guest'])
          .forEach(v => select.add(new Option(TIERS[v], v, false, v === user.tier)));
        select.addEventListener('change', () => setRole(user, select.value));
        if (user.tier === 'guest') controls.append(button('Approve', '', () => setRole(user, 'user')));
        controls.append(select);
      } else {
        controls.append(el('span', user.id === viewer.me.id ? `${TIERS[user.tier]} (you)` : TIERS[user.tier], 'tag'));
      }
      let icon = el('span', name[0].toUpperCase(), 'initial');
      if (user.gender) {
        icon = el('img', '', 'avatar');
        icon.src = `/images/avatar-${user.gender}.svg`;
        icon.alt = user.gender;
      }
      row.append(icon, who, controls);
      return row;
    });
  $('#users').replaceChildren(...rows);
  if (!rows.length) $('#users').append(el('li', 'No one matches that search.', 'empty'));
}

function fullName(u) {
  return u.first_name ? `${u.first_name} ${u.last_name}` : u.display_name ?? '';
}

// Owners only: the database refuses birthdays to everyone else
async function showPerson(user) {
  const { data, error } = await db.from('profile_details').select('birthday').eq('id', user.id).maybeSingle();
  if (error) return say(error.message);
  const born = data?.birthday;
  const today = dayKey(new Date());
  const age = born && today.slice(0, 4) - born.slice(0, 4) - (today.slice(5) < born.slice(5) ? 1 : 0);
  const box = el('dialog', '', 'profile');
  const list = el('dl');
  [['First name', user.first_name], ['Last name', user.last_name], ['Email', user.email],
    ['Birthday', born && `${born} (age ${age})`], ['Gender', user.gender], ['Role', TIERS[user.tier]],
    ['Joined', fullDate(user.created_at)]].forEach(([k, v]) => list.append(el('dt', k), el('dd', v || 'Not given')));
  box.append(el('h2', fullName(user) || user.email), list, button('Close', 'alt', () => box.close()));
  box.addEventListener('close', () => box.remove());
  document.body.append(box);
  box.showModal();
}

async function loadHistory() {
  const { data } = await db.from('audit_log').select('*').order('at', { ascending: false }).limit(30);
  const email = id => users.find(u => u.id === id)?.email ?? 'a deleted account';
  $('#history').replaceChildren(...(data || []).map(h =>
    el('li', `${email(h.actor)} changed ${email(h.target)} from ${TIERS[h.old_tier]} to ${TIERS[h.new_tier]}, ${ago(h.at)}`)));
  if (!data?.length) $('#history').append(el('li', 'No role changes yet.'));
}

$('#search').addEventListener('input', drawUsers);
$('#tier-filter').addEventListener('change', drawUsers);

// ----- Posts and events -----
async function loadPosts() {
  const { data, error } = await db.from('posts').select('*').order('created_at', { ascending: false });
  if (error) return say(error.message);
  posts = data;
  $('#my-posts').replaceChildren(...posts.map(post => {
    const row = el('li', '', 'person');
    const who = el('div', '', 'who');
    who.append(el('strong', post.title), el('span', repeats(post)
      ? `Repeating event (${REPEATS[post.repeat].toLowerCase()}), from ${fullDate(post.starts_at)}`
      : post.starts_at
      ? `${isPast(post) ? 'Past' : 'Upcoming'} event, ${fullDate(post.starts_at)}`
      : `ICFCircle post, ${fullDate(post.created_at)}`));
    const controls = el('div', '', 'row');
    controls.append(
      button('Edit', 'alt', () => form.edit(post)),
      button('Delete', 'alt', async () => { if (await deletePost(post)) loadPosts(); })
    );
    row.append(post.starts_at ? dateTile(post.starts_at) : el('span', '✎', 'initial'), who, controls);
    return row;
  }));
  if (!posts.length) $('#my-posts').append(el('li', 'Nothing posted yet. Use the form above.', 'empty'));
}