// The 3D masjid behind the home page. It turns as you scroll and can be dragged.
import { THREE, masjid, ground, lights, renderer } from './model.js';

const canvas = document.querySelector('#scene');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

function start() {
  const r = renderer(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 1, 600);
  const relight = lights(scene, r);
  relight();

  const world = new THREE.Group();
  world.add(masjid(), ground());
  scene.add(world);

  // Orbit rings and drifting light
  const rings = [25].map((radius, i) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.025, 6, 200),
      new THREE.MeshBasicMaterial({ color: '#e0b455', transparent: true, opacity: 0.35 }));
    ring.rotation.x = Math.PI / 2 + (i ? -0.12 : 0.1);
    ring.position.y = 2 + i * 2;
    scene.add(ring);
    return ring;
  });
  const points = new Float32Array(600);
  for (let i = 0; i < points.length; i += 3) {
    points.set([(Math.random() - 0.5) * 60, Math.random() * 26, (Math.random() - 0.5) * 60], i);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(points, 3));
  const dust = new THREE.Points(geometry, new THREE.PointsMaterial({ color: '#ffd98a', size: 0.14, transparent: true, opacity: 0.8 }));
  scene.add(dust);

  let width, height, drag = 0, from = null, eased = 0;
  function resize() {
    width = innerWidth; height = innerHeight;
    r.setSize(width, height, false);
    camera.aspect = width / height;
  }
  addEventListener('resize', () => { resize(); draw(); });
  addEventListener('pointerdown', e => { if (e.target.closest('.cover') && !e.target.closest('a, button')) from = e.clientX - drag * 200; });
  addEventListener('pointermove', e => { if (from !== null) { drag = (e.clientX - from) / 200; if (still) draw(); } });
  addEventListener('pointerup', () => { from = null; });
  addEventListener('pointercancel', () => { from = null; });
  const theme = () => { relight(); r.shadowMap.needsUpdate = true; dust.visible = document.documentElement.dataset.theme === 'night'; draw(); };
  addEventListener('themechange', theme);
  if (still) addEventListener('scroll', () => draw(), { passive: true });

  const born = performance.now();
  function draw(now = performance.now()) {
    const max = document.documentElement.scrollHeight - height;
    const target = max > 0 ? scrollY / max : 0;
    eased = still ? target : eased + (target - eased) * 0.07;
    const past = Math.min(1, scrollY / height);
    const wide = width > 900;

    const tan = Math.tan(camera.fov * Math.PI / 360);
    const distance = Math.max(62, 19.5 / (tan * camera.aspect)) * (1 + (wide ? 0.55 : 0.1) * (1 - past));
    const angle = 0.38 - eased * Math.PI * 1.7 - drag;
    const lift = 0.2 + Math.sin(eased * Math.PI) * 0.22;
    camera.position.set(Math.sin(angle) * Math.cos(lift) * distance, 5 + Math.sin(lift) * distance,
      Math.cos(angle) * Math.cos(lift) * distance);
    camera.lookAt(0, 5, 0);
    // Low in the opening screen, then off to the right beside the text
    camera.setViewOffset(width, height, wide ? -width * 0.24 * past : 0, -height * 0.33 * (1 - past), width, height);

    const rise = still ? 1 : Math.min(1, (now - born) / 1800);
    const tall = 0.02 + 0.98 * (1 - (1 - rise) ** 3);
    if (world.scale.y !== tall) r.shadowMap.needsUpdate = true;
    world.scale.y = tall;
    rings.forEach((ring, i) => { ring.rotation.z = now / (i ? -9000 : 7000); });
    dust.rotation.y = now / 40000;
    r.render(scene, camera);
  }

  resize();
  theme();
  if (still) draw();
  else r.setAnimationLoop(draw);
}

try { start(); } catch (error) { console.error(error); canvas.remove(); }