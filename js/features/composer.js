import { db } from '../core/db.js';
import { AUDIENCES, KINDS, REPEATS, el, button, imageUrl, toUtc, toLocal } from '../core/util.js';

const MAX = 10;

// Re-drawing the picture removes location and other hidden details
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

const options = map => Object.entries(map).map(([v, n]) => `<option value="${v}">${n}</option>`).join('');

// The one form used to post, add events (past or future) and edit them
export function composer(form, { onSaved, mode: startMode = 'post' } = {}) {
  let mode = startMode; // 'post' goes to ICFCircle, 'event' goes to the calendar
  form.innerHTML = `
    <p class="compose-label"></p>
    <div class="compose-top">
      <img class="avatar" src="/images/icfcircle-mark.png" alt="">
      <div>
        <input name="title" maxlength="120" placeholder="Title" aria-label="Title" required>
        <textarea name="body" rows="3" maxlength="2000" aria-label="Details" required></textarea>
      </div>
    </div>
    <div class="fields event-fields">
      <label>Date and time, Mountain Time <input name="starts_at" type="datetime-local"></label>
      <label>Place <input name="place" maxlength="120" placeholder="ICFC"></label>
      <label>Event type <select name="kind">${options(KINDS)}</select></label>
      <label>Repeats <select name="repeat">${options(REPEATS)}</select></label>
      <label>Repeat until (optional) <input name="repeat_until" type="date"></label>
    </div>
    <div class="previews"></div>
    <div class="row">
      <label class="btn alt file">Add photos<input type="file" accept="image/jpeg,image/png,image/webp" multiple></label>
      <label class="inline">For <select name="category">${options(AUDIENCES)}</select></label>
    </div>
    <label class="check consent" hidden><input type="checkbox" name="consent"> I have parental consent for any children in these photos</label>
    <label class="check pin-row"><input type="checkbox" name="pinned"> Pin to the top and show on the home page</label>
    <div class="row">
      <button class="publish"></button>
      <button type="button" class="alt cancel">Clear</button>
    </div>
    <p class="note" role="status"></p>`;

  const q = s => form.querySelector(s);
  const file = q('input[type=file]');
  const note = q('.note');
  let photos = []; // { path, alt } already saved, or { file, url, alt } new
  let editing = null;

  function setMode(next) {
    mode = next;
    const event = mode === 'event';
    q('.event-fields').hidden = !event;
    q('.pin-row').hidden = event;
    form.elements.starts_at.required = event;
    q('.compose-label').textContent = event ? 'Calendar event' : 'ICFCircle post';
    form.elements.body.placeholder = event ? 'What should people know about this event?' : 'What’s going on at the masjid?';
    q('.publish').textContent = event ? 'Add to calendar' : 'Post';
  }

  function drawPhotos() {
    q('.consent').hidden = !photos.length;
    q('.previews').replaceChildren(...photos.map((p, i) => {
      const box = el('div');
      const img = el('img');
      img.src = p.url ?? imageUrl(p.path);
      img.alt = '';
      const alt = el('input');
      alt.value = p.alt;
      alt.maxLength = 160;
      alt.placeholder = 'Describe this photo';
      alt.setAttribute('aria-label', `Description of photo ${i + 1}`);
      alt.addEventListener('input', () => { p.alt = alt.value; });
      box.append(img, alt, button('Remove', 'link', () => { photos.splice(i, 1); drawPhotos(); }));
      return box;
    }));
  }

  file.addEventListener('change', () => {
    const added = [...file.files].map(f => ({ file: f, url: URL.createObjectURL(f), alt: '' }));
    note.textContent = photos.length + added.length > MAX ? `An event holds up to ${MAX} photos. Extra ones were left out.` : '';
    photos = [...photos, ...added].slice(0, MAX);
    file.value = '';
    drawPhotos();
  });

  function reset() {
    editing = null;
    photos = [];
    form.reset();
    setMode(mode);
    q('.cancel').textContent = 'Clear';
    drawPhotos();
  }
  q('.cancel').addEventListener('click', reset);

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const f = new FormData(form);
    if (photos.length && !f.get('consent')) return (note.textContent = 'Please confirm photo consent.');
    const publish = q('.publish');
    publish.disabled = true;
    note.textContent = 'Saving…';
    const uploaded = [];
    try {
      const images = [];
      if (mode === 'event' && f.get('repeat_until') && f.get('repeat_until') < f.get('starts_at').slice(0, 10)) {
        throw new Error('“Repeat until” is before the first date.');
      }
      for (const p of photos) {
        let path = p.path;
        if (p.file) {
          path = `${crypto.randomUUID()}.jpg`;
          const { error } = await db.storage.from('post-images')
            .upload(path, await cleanImage(p.file), { contentType: 'image/jpeg' });
          if (error) throw error;
          uploaded.push(path);
        }
        images.push({ path, alt: p.alt.trim() || `Photo from ${f.get('title')}` });
      }
      const post = {
        title: f.get('title'),
        body: f.get('body'),
        category: f.get('category'),
        kind: mode === 'event' ? f.get('kind') : 'community',
        starts_at: mode === 'event' ? toUtc(f.get('starts_at')) : null,
        place: mode === 'event' ? f.get('place') : null,
        pinned: mode === 'post' && !!f.get('pinned'),
        images
      };
      if (mode === 'event') {
        post.repeat = f.get('repeat');
        post.repeat_until = post.repeat === 'none' ? null : f.get('repeat_until') || null;
      }
      const { error } = editing
        ? await db.from('posts').update(post).eq('id', editing.id)
        : await db.from('posts').insert(post);
      if (error) throw error;
      const dropped = (editing?.images ?? []).map(i => i.path).filter(p => !images.some(i => i.path === p));
      if (dropped.length) await db.storage.from('post-images').remove(dropped);
      reset();
      note.textContent = 'Saved.';
      onSaved?.();
    } catch (error) {
      if (uploaded.length) await db.storage.from('post-images').remove(uploaded);
      note.textContent = `Not saved: ${error.message}`;
    } finally {
      publish.disabled = false;
    }
  });

  setMode(mode);

  return {
    mode(next) { reset(); setMode(next); },
    edit(post) {
      mode = post.starts_at ? 'event' : 'post';
      reset();
      editing = post;
      for (const name of ['title', 'body', 'category', 'place']) form.elements[name].value = post[name] ?? '';
      form.elements.kind.value = post.kind ?? 'community';
      form.elements.repeat.value = post.repeat ?? 'none';
      form.elements.repeat_until.value = post.repeat_until ?? '';
      form.elements.starts_at.value = post.starts_at ? toLocal(post.starts_at) : '';
      if (form.elements.pinned) form.elements.pinned.checked = post.pinned;
      form.elements.consent.checked = post.images.length > 0;
      photos = post.images.map(i => ({ ...i }));
      drawPhotos();
      q('.publish').textContent = 'Save changes';
      q('.cancel').textContent = 'Cancel editing';
      note.textContent = `Editing “${post.title}”.`;
      form.scrollIntoView({ behavior: 'smooth' });
    },
    // Start a new event, optionally on a chosen day (YYYY-MM-DD)
    newEvent(day) {
      mode = 'event';
      reset();
      if (day) form.elements.starts_at.value = `${day}T18:00`;
      form.scrollIntoView();
      form.elements.title.focus({ preventScroll: true });
    }
  };
}