// 3D expansion plan: today's masjid plus the proposed spaces. Drag to turn.
import { THREE, masjid, ground, lights, renderer, mats, mesh } from './model.js';

const plan = document.querySelector('.plan');
const canvas = plan.querySelector('canvas');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

function start() {
  const r = renderer(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 1, 600);
  const relight = lights(scene, r);
  relight();
  scene.add(masjid(), ground(38, -8));

  const edge = new THREE.LineBasicMaterial({ color: '#c8962f' });
  function part(geometry, material, x, y, z) {
    const m = mesh(scene, geometry, material, x, y, z);
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry), edge));
    return m;
  }
  const box = (mat, w, h, d, x, y, z) => part(new THREE.BoxGeometry(w, h, d), mat, x, y + h / 2, z);

  // Multipurpose facility with a pitched roof
  box(mats.cream, 9, 6, 13, -20.5, 0, -1);
  const gable = new THREE.Shape([[-4.8, 0], [0, 2.2], [4.8, 0]].map(p => new THREE.Vector2(...p)));
  part(new THREE.ExtrudeGeometry(gable, { depth: 13.6, bevelEnabled: false }), mats.slate, -20.5, 6, -7.8);
  // Café
  [0, 2.6].forEach(y => { box(mats.glass, 6, 1.9, 7, -29, y, 1); box(mats.white, 7, 0.5, 8, -29, y + 1.9, 1); });
  // Classrooms
  box(mats.white, 13, 4.2, 5, -19, 0, 9.5);
  for (let x = -24; x <= -14; x += 2) [0.6, 2.5].forEach(y => box(mats.glass, 0.9, 1.1, 0.2, x, y, 12.05));
  part(new THREE.CylinderGeometry(2.9, 2.9, 4.2, 8), mats.cream, -12.5, 2.1, 9.5);
  part(new THREE.ConeGeometry(3.3, 1.6, 8), mats.green, -12.5, 5, 9.5);

  const spots = { hall: [-20.5, 9.4, -1], classes: [-19, 5.8, 9.5], cafe: [-29, 6.4, 1] };
  const pins = [...plan.querySelectorAll('.pin')];
  const point = new THREE.Vector3();
  let angle = -0.35, from = null;

  function draw() {
    const width = plan.clientWidth, height = canvas.clientHeight;
    if (canvas.width !== Math.floor(width * r.getPixelRatio())) {
      r.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }
    const distance = Math.max(70, 26 / (Math.tan(camera.fov * Math.PI / 360) * camera.aspect));
    camera.position.set(-9 + Math.sin(angle) * distance * 0.82, distance * 0.56, Math.cos(angle) * distance * 0.82);
    camera.lookAt(-9, 2, 0);
    camera.updateMatrixWorld();
    r.render(scene, camera);
    pins.forEach(pin => {
      point.set(...spots[pin.dataset.space]).project(camera);
      pin.style.left = `${(point.x + 1) / 2 * width}px`;
      pin.style.top = `${(1 - point.y) / 2 * height}px`;
    });
  }

  canvas.addEventListener('pointerdown', e => { from = e.clientX + angle * 200; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (from !== null) angle = (from - e.clientX) / 200; });
  canvas.addEventListener('pointerup', () => { from = null; });
  canvas.addEventListener('pointercancel', () => { from = null; });
  addEventListener('themechange', () => { relight(); r.shadowMap.needsUpdate = true; });
  r.setAnimationLoop(draw);
}

try { start(); } catch (error) { console.error(error); plan.hidden = true; }