import { db } from '../core/db.js';
import { viewer } from './viewer.js';
import { AUDIENCES, KINDS, el, button, when, ago, isUpcoming, downloadIcs, repeats, REPEATS, dayKey, burst, photoGrid } from '../core/util.js';

const stats = new Map();
const EMPTY = { like_count: 0, comment_count: 0, rsvp_count: 0, liked: false, going: false };

export async function loadStats(ids) {
  if (!ids.length) return;
  const { data } = await db.rpc('post_stats', { ids });
  (data || []).forEach(row => stats.set(row.post_id, row));
}

export async function deletePost(post) {
  const every = repeats(post) ? ' Every date in this repeating event will be removed.' : '';
  if (!confirm(`Delete "${post.title}"?${every} This cannot be undone.`)) return false;
  const { error } = await db.from('posts').delete().eq('id', post.id);
  if (error) { alert(error.message); return false; }
  if (post.images.length) await db.storage.from('post-images').remove(post.images.map(i => i.path));
  return true;
}

// Explains why a button did nothing
function blocked(note) {
  if (!viewer.me) {
    const link = el('a', 'Log in');
    link.href = '/login.html';
    note.replaceChildren(link, ' to join in.');
  } else {
    note.textContent = 'Your account is a guest account. An admin needs to approve you before you can like, comment or RSVP.';
  }
}

export function postCard(post, { onDelete, onEdit } = {}) {
  const s = { ...EMPTY, ...stats.get(post.id) };
  const box = el('article', '', `card post${post.pinned ? ' pinned' : ''}`);
  box.id = `post-${post.id}`;

  const avatar = el('img', '', 'avatar');
  avatar.src = '/images/icfcircle-mark.png';
  avatar.alt = '';
  const main = el('div', '', 'post-main');

  const head = el('p', '', 'post-head');
  const time = el('time', ago(post.created_at));
  time.dateTime = post.created_at;
  head.append(el('strong', 'ICFC'), el('span', '@icfcircle', 'handle'), time, el('span', AUDIENCES[post.category], `tag ${post.category}`));
  if (post.pinned) head.append(el('span', 'Pinned', 'tag pin'));
  main.append(head, el('h3', post.title), el('p', post.body, 'body'));

  const note = el('p', '', 'note');
  note.setAttribute('role', 'status');

  if (post.images.length) main.append(photoGrid(post.images));

  const bar = el('div', '', 'actions');
  const like = button('', 'act like');
  const talk = button('', 'act');
  const share = button('Share', 'act');
  const panel = el('div', '', 'comments');
  panel.hidden = true;

  function labels() {
    like.textContent = `${s.liked ? '♥' : '♡'} ${s.like_count}`;
    like.setAttribute('aria-label', `Like, ${s.like_count} so far`);
    like.setAttribute('aria-pressed', String(s.liked));
    talk.textContent = `💬 ${s.comment_count}`;
    talk.setAttribute('aria-label', `Comments, ${s.comment_count}`);
  }
  labels();

  like.addEventListener('click', async () => {
    if (!viewer.member) return blocked(note);
    like.disabled = true;
    const { error } = s.liked
      ? await db.from('likes').delete().eq('post_id', post.id)
      : await db.from('likes').insert({ post_id: post.id });
    if (error) note.textContent = 'That did not save. Reload the page and try again.';
    else {
      s.liked = !s.liked;
      s.like_count += s.liked ? 1 : -1;
      labels();
      if (s.liked) burst(like);
    }
    like.disabled = false;
  });

  talk.addEventListener('click', () => {
    if (!viewer.me) return blocked(note);
    panel.hidden = !panel.hidden;
    if (!panel.hidden) showComments();
  });

  share.addEventListener('click', async () => {
    const url = `${location.origin}/feed.html#post-${post.id}`;
    try {
      if (navigator.share) await navigator.share({ title: post.title, url });
      else { await navigator.clipboard.writeText(url); note.textContent = 'Link copied.'; }
    } catch { /* the person closed the share sheet */ }
  });

  async function showComments() {
    const { data, error } = await db.from('comments').select('*').eq('post_id', post.id).order('created_at');
    if (error) return panel.replaceChildren(el('p', 'Comments could not load.'));
    s.comment_count = data.length;
    labels();

    const items = data.map(c => {
      const item = el('div', '', 'comment');
      const top = el('p', '', 'post-head');
      top.append(el('strong', c.author_name), el('time', ago(c.created_at)));
      item.append(top, el('p', c.body, 'body'));
      if (viewer.staff || (viewer.member && c.user_id === viewer.me.id)) {
        item.append(button('Delete', 'link', async () => {
          if (!confirm('Delete this comment?')) return;
          const { error } = await db.from('comments').delete().eq('id', c.id);
          if (error) note.textContent = error.message;
          else showComments();
        }));
      }
      return item;
    });
    panel.replaceChildren(...items, viewer.member
      ? commentForm()
      : el('p', 'Commenting opens once an admin approves your account.'));
  }

  function commentForm() {
    const form = el('form');
    const name = el('input');
    name.placeholder = 'Your name, as others will see it';
    name.setAttribute('aria-label', 'Your display name');
    name.minLength = 2;
    name.maxLength = 40;
    name.required = true;
    const text = el('textarea');
    text.placeholder = 'Write a comment';
    text.setAttribute('aria-label', 'Comment');
    text.maxLength = 500;
    text.required = true;
    if (!viewer.me.display_name) form.append(name);
    form.append(text, el('button', 'Reply'));

    form.addEventListener('submit', async e => {
      e.preventDefault();
      note.textContent = '';
      if (!viewer.me.display_name) {
        const { error } = await db.rpc('set_display_name', { new_name: name.value });
        if (error) { note.textContent = error.message; return; }
        viewer.me.display_name = name.value.trim();
      }
      const { error } = await db.from('comments').insert({ post_id: post.id, body: text.value });
      if (error) note.textContent = error.message;
      else showComments();
    });
    return form;
  }

  bar.append(like, talk, share);
  if (viewer.staff) {
    const edit = el('a', 'Edit', 'act');
    edit.href = `/admin.html#edit=${post.id}`;
    bar.append(edit, button('Delete', 'act', async () => {
      if (await deletePost(post)) onDelete?.();
    }));
  } else if (viewer.canPost && onEdit && post.author_id === viewer.me.id && !post.pinned) {
    // Super users manage only their own posts
    bar.append(button('Edit', 'act', () => onEdit(post)),
      button('Delete', 'act', async () => { if (await deletePost(post)) onDelete?.(); }));
  }
  main.append(bar, note, panel);
  box.append(avatar, main);
  return box;
}

export function dateTile(iso) {
  const d = new Date(iso);
  const tile = el('div', '', 'datetile');
  tile.append(
    el('span', d.toLocaleDateString('en-US', { timeZone: 'America/Denver', month: 'short' })),
    el('strong', d.toLocaleDateString('en-US', { timeZone: 'America/Denver', day: 'numeric' }))
  );
  return tile;
}

export function eventButtons(post, note, s = { ...EMPTY, ...stats.get(post.id) }) {
  const row = el('div', '', 'row');
  // RSVPs are stored per event, not per date, so repeating events have none
  if (!repeats(post) && new Date(post.starts_at) > Date.now()) {
    const go = button('', 'go');
    const label = () => {
      go.textContent = `${s.going ? '✓ Going' : 'I’m going'}${s.rsvp_count ? `, ${s.rsvp_count}` : ''}`;
      go.setAttribute('aria-pressed', String(s.going));
    };
    label();
    go.addEventListener('click', async () => {
      if (!viewer.member) return blocked(note);
      go.disabled = true;
      const { error } = s.going
        ? await db.from('rsvps').delete().eq('post_id', post.id)
        : await db.from('rsvps').insert({ post_id: post.id });
      if (error) note.textContent = 'That did not save. Reload the page and try again.';
      else {
        s.going = !s.going;
        s.rsvp_count += s.going ? 1 : -1;
        stats.set(post.id, s);
        label();
        if (s.going) burst(go);
      }
      go.disabled = false;
    });
    row.append(go);
  }
  row.append(button('Add to calendar', 'alt', () => downloadIcs(post)));
  return row;
}

// Everything about one calendar event
export function eventDetail(post, { onDelete } = {}) {
  const box = el('article', '', `detail kind-${post.kind || 'community'}`);
  const note = el('p', '', 'note');
  note.setAttribute('role', 'status');
  if (post.images.length) box.append(photoGrid(post.images));
  const facts = el('p', '', 'facts');
  facts.append(el('strong', `${when(post.starts_at)} MT`), el('span', post.place || 'ICFC'),
    el('span', KINDS[post.kind] || KINDS.community), el('span', AUDIENCES[post.category], `tag ${post.category}`));
  if (repeats(post)) facts.append(el('span', `Repeats: ${REPEATS[post.repeat].toLowerCase()}`));
  box.append(el('h3', post.title), facts, el('p', post.body, 'body'));
  if (isUpcoming(post)) box.append(eventButtons(post, note), note);
  if (viewer.staff) {
    const row = el('div', '', 'actions');
    const edit = el('a', 'Edit', 'act');
    edit.href = `/admin.html#edit=${post.id}`;
    row.append(edit, button('Delete', 'act', async () => { if (await deletePost(post)) onDelete?.(); }));
    box.append(row);
  }
  return box;
}

// Next event on the home page, with a countdown
export function nextUp(post) {
  const box = el('a', '', 'nextup');
  box.href = `/events.html#day=${dayKey(new Date(post.starts_at))}`;
  const left = Math.max(0, new Date(post.starts_at) - Date.now());
  const d = Math.floor(left / 864e5), h = Math.floor(left / 36e5) % 24;
  const text = el('span');
  text.append(el('strong', post.title), el('span', `${when(post.starts_at)} MT at ${post.place || 'ICFC'}`),
    el('small', !left ? 'Happening now' : d ? `In ${d} day${d > 1 ? 's' : ''}` : h ? `In ${h} hr` : 'Starting soon'));
  box.append(dateTile(post.starts_at), text);
  return box;
}