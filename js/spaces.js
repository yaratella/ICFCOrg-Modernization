// Small cutaway models in the style of the architect's drawing: white walls, sage roofs, fine dark edges
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

export const SPACES = {
  gym: { title: 'Multipurpose facility', text: 'A gymnasium for youth sports that also hosts community dinners and gatherings.' },
  classrooms: { title: 'Classrooms', text: 'Dedicated rooms for weekend school, Islamic studies and community classes.' },
  cafe: { title: 'Community café', text: 'A place for families to sit together after prayer.' }
};

const WALL = 0xf4f1ea, ROOF = 0x728a86, WOOD = 0xc9a577, DARK = 0x4a4e54, GREEN = 0x8fae86, GOLD = 0xd4af37, BRICK = 0xd8ccbd;
const edgeColor = new THREE.LineBasicMaterial({ color: 0x30343a, transparent: true, opacity: 0.55 });

function add(group, geometry, color, x, y, z) {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color }));
  mesh.position.set(x, y, z);
  mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 25), edgeColor));
  group.add(mesh);
  return mesh;
}
// y is the bottom of the piece, so things sit on the floor
const box = (g, w, h, d, color, x, y, z) => add(g, new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z);
const tube = (g, r, h, color, x, y, z) => add(g, new THREE.CylinderGeometry(r, r, h, 20), color, x, y + h / 2, z);

function person(g, x, z, color) {
  tube(g, 0.14, 0.55, color, x, 0, z);
  add(g, new THREE.SphereGeometry(0.13, 14, 10), 0xc99a78, x, 0.7, z);
}

// Tall walls at the back and left, low ones in front, so you can see inside
function shell(g, floor) {
  box(g, 10.6, 0.3, 7.6, GREEN, 0, -0.5, 0);
  box(g, 10, 0.2, 7, floor, 0, -0.2, 0);
  box(g, 10, 2.4, 0.2, WALL, 0, 0, -3.5);
  box(g, 0.2, 2.4, 7, BRICK, -5, 0, 0);
  box(g, 10, 0.35, 0.2, BRICK, 0, 0, 3.5);
  box(g, 0.2, 0.35, 7, BRICK, 5, 0, 0);
  box(g, 10.2, 0.15, 0.4, ROOF, 0, 2.4, -3.5);
  box(g, 0.4, 0.15, 7.2, ROOF, -5, 2.4, 0);
  for (const x of [-3, -1, 1, 3]) box(g, 1, 1.1, 0.05, 0x9fc4d4, x, 0.8, -3.38);
}

const builders = {
  gym(g) {
    shell(g, WOOD);
    const line = (w, d, x, z) => box(g, w, 0.02, d, 0xffffff, x, 0, z);
    for (const z of [-2.6, 2.6]) line(8.4, 0.08, 0, z);
    for (const x of [-4.2, 0, 4.2]) line(0.08, 5.2, x, 0);
    add(g, new THREE.TorusGeometry(0.9, 0.04, 8, 40), 0xffffff, 0, 0.03, 0).rotation.x = Math.PI / 2;
    for (const side of [-1, 1]) {
      tube(g, 0.07, 1.7, DARK, side * 4.6, 0, 0);
      box(g, 0.08, 0.7, 1, 0xffffff, side * 4.45, 1.45, 0);
      add(g, new THREE.TorusGeometry(0.25, 0.04, 8, 24), 0xe0672f, side * 4.15, 1.6, 0).rotation.x = Math.PI / 2;
    }
    [[-2, 1], [-1, -1.4], [1.3, 0.6], [2.6, -1], [0.4, 1.8]].forEach(([x, z], i) => person(g, x, z, i % 2 ? GOLD : 0x3f6b57));
    add(g, new THREE.SphereGeometry(0.2, 16, 12), 0xe0672f, 0.6, 0.9, 0.2);
  },
  classrooms(g) {
    shell(g, 0xd9d6cf);
    box(g, 0.15, 1.5, 7, WALL, 0, 0, 0);
    for (const centre of [-2.5, 2.5]) {
      box(g, 2.6, 1.1, 0.08, 0x2f4f43, centre, 0.7, -3.34);
      person(g, centre + 1.5, -2.6, GOLD);
      for (const z of [-1.2, 0.5, 2.2]) for (const x of [-1.1, 0.3]) {
        box(g, 0.9, 0.07, 0.55, WOOD, centre + x, 0.5, z);
        for (const leg of [-0.38, 0.38]) box(g, 0.06, 0.5, 0.45, DARK, centre + x + leg, 0, z);
        person(g, centre + x, z + 0.55, x > 0 ? 0x3f6b57 : 0x6b7f9e);
      }
    }
  },
  cafe(g) {
    shell(g, 0xcdb592);
    box(g, 3.6, 0.9, 0.8, 0x3f6b57, -2.3, 0, -2.2);
    box(g, 3.8, 0.1, 1, WOOD, -2.3, 0.9, -2.2);
    for (const x of [-3.5, -2.9]) tube(g, 0.14, 0.35, DARK, x, 1, -2.2);
    person(g, -1.6, -2.95, GOLD);
    for (const [x, z] of [[-2.8, 0.4], [0, 1.8], [1, -1], [3.2, 0.9], [3.3, -2.1]]) {
      tube(g, 0.1, 0.5, DARK, x, 0, z);
      tube(g, 0.62, 0.08, WALL, x, 0.5, z);
      tube(g, 0.09, 0.16, GOLD, x, 0.58, z);
      person(g, x - 0.85, z, 0x3f6b57);
      person(g, x + 0.85, z, 0x6b7f9e);
    }
    for (const [x, z] of [[-4.5, 3], [4.5, -3], [4.5, 3]]) {
      tube(g, 0.25, 0.4, BRICK, x, 0, z);
      add(g, new THREE.IcosahedronGeometry(0.42, 0), GREEN, x, 0.75, z);
    }
  }
};

let renderer, scene, camera, model, dragging = null, turn = -0.6;

function setup(holder) {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(32, 16 / 10, 0.1, 100);
  camera.position.set(0, 11, 15);
  camera.lookAt(0, 0, 0);
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(5, 10, 7);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8c8578, 1.8), sun);

  const canvas = renderer.domElement;
  holder.append(canvas);
  canvas.addEventListener('pointerdown', e => { dragging = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (dragging === null) return;
    turn += (e.clientX - dragging) * 0.01;
    dragging = e.clientX;
  });
  for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, () => { dragging = null; });

  new ResizeObserver(() => {
    const w = holder.clientWidth;
    if (!w) return;
    renderer.setSize(w, w * 0.625);
  }).observe(holder);

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  renderer.setAnimationLoop(() => {
    if (!model) return;
    if (!still && dragging === null) turn += 0.0025;
    model.rotation.y = turn;
    model.scale.setScalar(model.scale.x + (1 - model.scale.x) * 0.12); // grows in when chosen
    renderer.render(scene, camera);
  });
}

export function showSpace(name, holder) {
  if (!renderer) setup(holder);
  if (model) {
    scene.remove(model);
    model.traverse(o => { o.geometry?.dispose(); if (o.isMesh) o.material.dispose(); });
  }
  model = new THREE.Group();
  builders[name](model);
  model.scale.setScalar(still() ? 1 : 0.7);
  turn = -0.6;
  renderer.domElement.setAttribute('aria-label', `3D illustration: ${SPACES[name].title}`);
  scene.add(model);
}
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;