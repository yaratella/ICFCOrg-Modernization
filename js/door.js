// Members-only keypad. Row level security in the database is what protects the code.
import { db } from './db.js';
import { THREE, doorStation } from './keypad.js';
import { lights, renderer } from './model.js';

const $ = s => document.querySelector(s);
const say = text => { $('#message').textContent = text; };

const { data: { session } } = await db.auth.getSession();
if (!session) location.replace('/login.html');
else await open();

async function open() {
  const { data: me } = await db.from('profiles').select('tier').eq('id', session.user.id).single();
  const { data: level } = await db.auth.mfa.getAuthenticatorAssuranceLevel();
  const staff = ['owner', 'coowner', 'admin'].includes(me?.tier);
  const member = ['user', 'superuser'].includes(me?.tier);
  if (staff && level?.currentLevel !== 'aal2') return say('Enter your two-factor code on the Log in page first.');
  if (!staff && !member) return say('The keypad is for approved members. Ask the masjid to approve your account.');
  say('');
  $('#door').hidden = false;
  $('#set-code').hidden = !staff;
  const press = build();

  // Fetched only when asked for, and never stored in the browser
  async function fetchCode() {
    const { data, error } = await db.from('door_code').select('code').maybeSingle();
    if (error) say('Could not load the code. Please try again.');
    else if (!data) say('The masjid has not added the code yet.');
    else say('');
    return data?.code;
  }

  let timers = [];
  function stop() { timers.forEach(clearTimeout); timers = []; press.clear(); $('#code').textContent = ''; }

  $('#play').addEventListener('click', async () => {
    stop();
    const code = await fetchCode();
    if (!code) return;
    stop();
    [...code].forEach((key, i) => {
      timers.push(setTimeout(() => { press(key, true); $('#code').textContent = `Press ${i + 1} of ${code.length}`; }, i * 1000));
      timers.push(setTimeout(() => press(key, false), i * 1000 + 700));
    });
    timers.push(setTimeout(() => { $('#code').textContent = 'Done. Tap again to replay.'; }, code.length * 1000));
  });
  $('#digits').addEventListener('click', async () => {
    stop();
    const code = await fetchCode();
    if (code) $('#code').textContent = [...code].join(' ');
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });

  $('#set-code').addEventListener('submit', async e => {
    e.preventDefault();
    const code = new FormData(e.target).get('code');
    const { error } = await db.from('door_code').upsert({ id: true, code, updated_at: new Date().toISOString() });
    say(error ? error.message : 'Code saved.');
    if (!error) { e.target.reset(); stop(); }
  });
}

// Returns press(key, lit) for the 3D model
function build() {
  const canvas = $('.station canvas');
  let r;
  try { r = renderer(canvas); } catch {
    canvas.parentElement.hidden = true;
    $('#play').hidden = true;
    return Object.assign(() => {}, { clear() {} });
  }
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  lights(scene, r)();
  const station = doorStation();
  scene.add(station);
  const { keys } = station.userData;

  function draw() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    r.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.set(0, 0, Math.max(7.8, 1.35 / (Math.tan(camera.fov * Math.PI / 360) * camera.aspect)));
    camera.updateProjectionMatrix();
    r.shadowMap.needsUpdate = true;
    r.render(scene, camera);
  }
  let from = null;
  canvas.addEventListener('pointerdown', e => { from = e.clientX - station.rotation.y * 250; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (from === null) return;
    station.rotation.y = Math.max(-0.7, Math.min(0.7, (e.clientX - from) / 250));
    draw();
  });
  ['pointerup', 'pointercancel'].forEach(n => canvas.addEventListener(n, () => { from = null; }));
  new ResizeObserver(draw).observe(canvas);

  const press = (key, lit) => { keys[key]?.(lit); draw(); };
  press.clear = () => { Object.values(keys).forEach(set => set(false)); draw(); };
  return press;
}