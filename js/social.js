import { db } from './db.js';
import { el } from './events.js';

const stats = new Map();
const { data: { session } } = await db.auth.getSession();
let me = null, staff = false;

if (session) {
  const { data } = await db.from('profiles')
    .select('id, tier, display_name').eq('id', session.user.id).single();
  const { data: level } = await db.auth.mfa.getAuthenticatorAssuranceLevel();
  me = data;
  staff = ['owner', 'coowner', 'admin'].includes(me?.tier) && level.currentLevel === 'aal2';
}

export async function loadStats(ids) {
  const { data } = await db.rpc('post_stats', { ids });
  (data || []).forEach(row => stats.set(row.post_id, row));
}

export function socialBar(post) {
  const s = stats.get(post.id) || { like_count: 0, comment_count: 0, liked: false };
  const wrap = el('div');
  const bar = el('div', '', 'row actions');
  const like = el('button', '', 'alt');
  const talk = el('button', '', 'alt');
  const panel = el('div', '', 'comments');
  const note = el('p');
  note.setAttribute('role', 'status');
  like.type = talk.type = 'button';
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
    if (!me) return location.assign('/login.html');
    like.disabled = true;
    const { error } = s.liked
      ? await db.from('likes').delete().eq('post_id', post.id)
      : await db.from('likes').insert({ post_id: post.id });
    if (!error) {
      s.liked = !s.liked;
      s.like_count += s.liked ? 1 : -1;
      labels();
    }
    like.disabled = false;
  });

  talk.addEventListener('click', () => {
    if (!me) return location.assign('/login.html');
    panel.hidden = !panel.hidden;
    if (!panel.hidden) showComments();
  });

  async function showComments() {
    const { data, error } = await db.from('comments').select('*')
      .eq('post_id', post.id).order('created_at');
    if (error) {
      note.textContent = 'Comments could not load.';
      return panel.replaceChildren(note);
    }
    s.comment_count = data.length;
    labels();

    const items = data.map(c => {
      const item = el('div', '', 'comment');
      item.append(el('strong', c.author_name), el('p', c.body));
      if (c.user_id === me.id || staff) {
        const remove = el('button', 'Delete', 'alt');
        remove.type = 'button';
        remove.addEventListener('click', async () => {
          if (!confirm('Delete this comment?')) return;
          const { error } = await db.from('comments').delete().eq('id', c.id);
          if (error) note.textContent = error.message;
          else showComments();
        });
        item.append(remove);
      }
      return item;
    });
    panel.replaceChildren(...items, me.tier === 'guest'
      ? el('p', 'Commenting opens once staff approve your account.')
      : commentForm(), note);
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
    if (!me.display_name) form.append(name);
    form.append(text, el('button', 'Reply'));

    form.addEventListener('submit', async e => {
      e.preventDefault();
      note.textContent = '';
      if (!me.display_name) {
        const { error } = await db.rpc('set_display_name', { new_name: name.value });
        if (error) { note.textContent = error.message; return; }
        me.display_name = name.value.trim();
      }
      const { error } = await db.from('comments')
        .insert({ post_id: post.id, body: text.value });
      if (error) note.textContent = error.message;
      else showComments();
    });
    return form;
  }

  bar.append(like, talk);
  wrap.append(bar, panel);
  return wrap;
}