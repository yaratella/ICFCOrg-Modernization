// The 3D masjid behind the home page. It turns as you scroll and can be dragged.
import { THREE, masjid, doorKeypads, ground, lights, renderer } from './model.js';
import { keypadRole } from '../core/access.js';

const canvas = document.querySelector('#scene');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

function start() {
  const r = renderer(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 1000);

  const relight = lights(scene, r);
  relight();

  // Create the masjid and ground.
  const building = masjid();
  const world = new THREE.Group();

  world.add(building);
  world.add(ground());
  scene.add(world);

  const center = new THREE.Box3().setFromObject(building).getCenter(new THREE.Vector3());

  // The walking route around the masjid, at eye height. It starts facing the entrance.
  const route = new THREE.CatmullRomCurve3([
    [3, 15], [-3, 15], [-10, 14], [-22, 10], [-29, 0], [-28, -14], [-20, -26], [-8, -28],
    [6, -27], [18, -23], [23, -13], [22.4, -7], [23, 4], [19, 12], [10, 13.8], [3, 14]
  ].map(([x, z]) => new THREE.Vector3(x, 1.7, z)), false, 'centripetal');
  const up = new THREE.Vector3(0, 1, 0);

  // Stars, kept high so none float in front of your face
  const points = new Float32Array(600);
  for (let i = 0; i < points.length; i += 3) {
    points.set([(Math.random() - 0.5) * 90, 18 + Math.random() * 24, (Math.random() - 0.5) * 90], i);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(points, 3));
  const dust = new THREE.Points(geometry, new THREE.PointsMaterial({
    color: '#ffd98a', size: 0.12, transparent: true, opacity: 0.8
  }));
  scene.add(dust);

  let width = 1;
  let height = 1;
  let drag = 0;
  let from = null;
  let eased = 0;
  let last = performance.now();

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    r.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = 60; // close to how wide a person sees
    camera.updateProjectionMatrix();
  }

  addEventListener('resize', () => { resize(); draw(); });
  addEventListener('pointerdown', e => {
    if (e.target.closest('.cover') && !e.target.closest('a, button')) from = e.clientX - drag * 200;
  });
  addEventListener('pointermove', e => {
    if (from !== null) {
      drag = (e.clientX - from) / 200;
      if (still) draw();
    }
  });
  addEventListener('pointerup', () => { from = null; });
  addEventListener('pointercancel', () => { from = null; });

  const theme = () => {
    relight();
    r.shadowMap.needsUpdate = true;
    dust.visible = document.documentElement.dataset.theme === 'night';
    draw();
  };
  addEventListener('themechange', theme);
  if (still) addEventListener('scroll', () => draw(), { passive: true });

  function draw(now = performance.now()) {
    const max = document.documentElement.scrollHeight - height;
    const target = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;

    // Glide: ease towards the scroll position at the same speed on every screen
    const step = Math.min(100, Math.max(0, now - last));
    last = now;
    eased = still ? target : eased + (target - eased) * (1 - Math.exp(-step / 350));

    // Soft and faint behind the opening text, clear by the time you reach prayer times
    const clear = Math.min(1, Math.max(0, (scrollY / height - 0.15) / 0.7));
    canvas.style.opacity = (0.3 + 0.7 * clear).toFixed(2);
    canvas.style.filter = clear < 1 ? `blur(${(12 * (1 - clear)).toFixed(1)}px)` : 'none';

    const walker = route.getPointAt(eased);
    // Face the entrance at first, then look partly ahead and partly at the building
    const pull = 0.55 + 0.4 * (1 - Math.min(1, eased * 10));
    const toMasjid = new THREE.Vector3(center.x - walker.x, 0, center.z - walker.z).normalize();
    const look = route.getTangentAt(eased).lerp(toMasjid, pull).normalize().applyAxisAngle(up, drag);
    const gaze = walker.clone().addScaledVector(look, 10);
    gaze.y = 3;

    camera.position.copy(walker);
    camera.lookAt(gaze);
    // On wide screens, slide the view clear of the text panels
    camera.setViewOffset(width, height, width > 900 ? -width * 0.2 * clear : 0, 0, width, height);

    dust.rotation.y = now / 90000;
    r.render(scene, camera);
  }

  resize();
  theme();

  keypadRole().then(role => {
    if (!role) return;
    world.add(doorKeypads());
    r.shadowMap.needsUpdate = true;
    draw();
  });

  if (still) draw();
  else r.setAnimationLoop(draw);
}

try {
  start();
} catch (error) {
  console.error('[Masjid Scene] Failed to render:', error);
  canvas.remove();
}