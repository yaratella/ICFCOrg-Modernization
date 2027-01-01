import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
export { THREE };
import { doorStation } from './keypad-model.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const rand = (a, b) => a + Math.random() * (b - a);

/* ---------- surfaces, painted on canvas ---------- */
function texture(size, paint, color = true) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  paint(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function speckle(g, size, count, alpha) {
  for (let i = 0; i < count; i++) {
    g.fillStyle = Math.random() < 0.5 ? `rgba(0,0,0,${alpha})` : `rgba(255,255,255,${alpha})`;
    g.fillRect(rand(0, size), rand(0, size), 2, 2);
  }
}

// Split face block: one tile covers 4.8 by 4.8 units
const masonry = texture(512, (g, s) => {
  g.fillStyle = '#a8968c';
  g.fillRect(0, 0, s, s);
  for (let row = 0; row < 16; row++) {
    for (let x = -64; x < s; x += 64) {
      g.fillStyle = `hsl(${rand(10, 18)} ${rand(18, 26)}% ${rand(39, 48)}%)`;
      g.fillRect(x + (row % 2) * 32 + 2, row * 32 + 2, 61, 29);
    }
  }
  speckle(g, s, 14000, 0.13);
});

const plaster = texture(256, (g, s) => {
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, s, s);
  speckle(g, s, 5000, 0.05);
});

const turf = texture(512, (g, s) => {
  g.fillStyle = '#93a05c';
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 16000; i++) {
    g.fillStyle = `hsl(${rand(68, 98)} ${rand(28, 45)}% ${rand(25, 48)}%)`;
    g.fillRect(rand(0, s), rand(0, s), 2, rand(2, 7));
  }
  for (let i = 0; i < 70; i++) { // dry patches
    const x = rand(40, s - 40), y = rand(40, s - 40), r = rand(15, 40);
    const fade = g.createRadialGradient(x, y, 0, x, y, r);
    fade.addColorStop(0, 'rgba(196,178,122,.45)');
    fade.addColorStop(1, 'rgba(196,178,122,0)');
    g.fillStyle = fade;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
});
turf.repeat.set(5, 5);

const paving = texture(256, (g, s) => {
  g.fillStyle = '#c9c3b9';
  g.fillRect(0, 0, s, s);
  speckle(g, s, 6000, 0.09);
  g.strokeStyle = 'rgba(0,0,0,.22)';
  g.lineWidth = 2;
  g.strokeRect(0, 0, s, s);
});

const leafShape = texture(128, (g) => {
  for (let i = 0; i < 26; i++) {
    g.fillStyle = `hsl(${rand(82, 112)} ${rand(30, 48)}% ${rand(22, 40)}%)`;
    g.beginPath();
    g.ellipse(rand(18, 110), rand(18, 110), rand(9, 15), rand(4, 8), rand(0, 3.2), 0, 7);
    g.fill();
  }
});

const paint = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...extra });
export const mats = {
  brick: paint('#ffffff', { map: masonry, bumpMap: masonry, bumpScale: 2.5 }),
  cream: paint('#e2d6c0', { map: plaster }),
  trim: paint('#f1ebdd', { map: plaster }),
  white: paint('#efece4', { map: plaster }),
  green: paint('#4a9a78', { roughness: 0.5, metalness: 0.25, side: THREE.DoubleSide }),
  seam: paint('#6db595', { roughness: 0.45, metalness: 0.3 }),
  slate: paint('#6f8583', { roughness: 0.45, metalness: 0.5, side: THREE.DoubleSide }),
  glass: paint('#1b2a38', { roughness: 0.04, metalness: 0.92, emissive: '#ffb45a', emissiveIntensity: 0 }),
  frame: paint('#3a302a', { roughness: 0.5, metalness: 0.3 }),
  gold: paint('#d7ab4c', { roughness: 0.22, metalness: 1 }),
  stone: paint('#ffffff', { map: paving }),
  lawn: paint('#ffffff', { map: turf, roughness: 1 }),
  wood: paint('#5d4734'),
  red: paint('#6e2a1f', { roughness: 0.6 }),
  membrane: paint('#74767a', { map: plaster }),
  road: paint('#66686b', { map: plaster }),
  lot: paint('#c4c1ba', { map: paving }),
  blue: paint('#2f4f7a', { roughness: 0.35, metalness: 0.5 }),
  teal: paint('#2f7f72', { roughness: 0.55, metalness: 0.4 }),
  leaf: paint('#ffffff', { map: leafShape, alphaTest: 0.5, side: THREE.DoubleSide }),
  bulb: paint('#fff1c9', { emissive: '#ffc766', emissiveIntensity: 0.3 })
};

/* ---------- building parts ---------- */
export function mesh(group, geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  group.add(m);
  return m;
}

// Box standing on y, with the texture kept at true size on every face
export function box(g, material, w, h, d, x, y, z) {
  const geometry = new THREE.BoxGeometry(w, h, d);
  const uv = geometry.attributes.uv;
  [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]].forEach(([u, v], face) => {
    for (let i = face * 4; i < face * 4 + 4; i++) uv.setXY(i, uv.getX(i) * u / 4.8, uv.getY(i) * v / 4.8);
  });
  return mesh(g, geometry, material, x, y + h / 2, z);
}

function rod(g, material, from, to, r = 0.035) {
  const length = from.distanceTo(to);
  const m = mesh(g, new THREE.CylinderGeometry(r, r, length, 5), material);
  m.position.copy(from).add(to).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), to.clone().sub(from).normalize());
  return m;
}

// Metal roof between two outlines with the same number of corners, with standing seams
export function roof(g, low, high, material = mats.green) {
  const points = [];
  low.forEach((a, i) => {
    const j = (i + 1) % low.length;
    const b = low[j], c = high[j], d = high[i];
    points.push(a, b, c, a, c, d);
    const count = Math.max(2, Math.round(a.distanceTo(b) / 0.5));
    for (let k = 0; k < count; k++) {
      rod(g, mats.seam, a.clone().lerp(b, k / count), d.clone().lerp(c, k / count), k ? 0.025 : 0.06);
    }
    rod(g, mats.seam, a, b, 0.07);
  });
  points.push(high[0], high[1], high[2]);
  for (let i = 2; i < high.length - 1; i++) points.push(high[0], high[i], high[i + 1]);
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  geometry.computeVertexNormals();
  return mesh(g, geometry, material);
}

// Outlines, ordered so the faces point outward
export const rect = (x, z, w, d, y) => [V(x - w / 2, y, z + d / 2), V(x + w / 2, y, z + d / 2),
  V(x + w / 2, y, z - d / 2), V(x - w / 2, y, z - d / 2)];
const eight = (x, z, r, y) => Array.from({ length: 8 }, (_, i) => {
  const a = (i - 0.5) * Math.PI / 4;
  return V(x + Math.sin(a) * r, y, z + Math.cos(a) * r);
});

function octagon(g, material, r, h, x, y, z, top = r) {
  const m = mesh(g, new THREE.CylinderGeometry(top, r, h, 8), material, x, y + h / 2, z);
  m.rotation.y = Math.PI / 8;
  return m;
}

// A window on a wall. turn: 0 faces front, PI faces back, +-PI/2 faces the sides
function windowAt(parent, x, y, z, w = 0.75, h = 1.45, turn = 0, hood = false, drop = 0.1) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = turn;
  parent.add(g);
  box(g, mats.glass, w, h, 0.08, 0, 0, 0.02);
  [-w / 2, 0, w / 2].forEach(a => box(g, mats.frame, 0.06, h, 0.14, a, 0, 0.04));
  [0, h * 0.62, h].forEach(b => box(g, mats.frame, w + 0.06, 0.06, 0.14, 0, b - 0.03, 0.04));
  box(g, mats.trim, w + 0.28, 0.14, 0.28, 0, -0.17, 0.08);
  if (hood) {
    const top = h + 0.62, side = w / 2 + 0.22;
    [[V(-side, -drop, 0.1), V(-side, h + 0.12, 0.1)], [V(-side, h + 0.12, 0.1), V(0, top, 0.1)],
     [V(0, top, 0.1), V(side, h + 0.12, 0.1)], [V(side, h + 0.12, 0.1), V(side, -drop, 0.1)]]
      .forEach(([a, b]) => rod(g, mats.trim, a, b, 0.09));
  } else {
    box(g, mats.trim, w + 0.2, 0.12, 0.2, 0, h + 0.02, 0.06);
  }
}

// Brick ground floor, stucco or brick above, then a stepped cornice
function block(g, x, z, w, d, h, upper = mats.cream, base = 2.9) {
  box(g, mats.brick, w, base, d, x, 0, z);
  box(g, upper, w - 0.06, h - base, d - 0.06, x, base, z);
  if (upper !== mats.brick) box(g, mats.trim, w + 0.14, 0.14, d + 0.14, x, base - 0.04, z);
  box(g, mats.cream, w + 0.12, 0.5, d + 0.12, x, h - 0.2, z);
  box(g, mats.trim, w + 0.34, 0.16, d + 0.34, x, h + 0.3, z);
  box(g, mats.trim, w + 0.22, 0.1, d + 0.22, x, h - 0.28, z);
}

function crescent(g, x, y, z, r = 0.32) {
  rod(g, mats.gold, V(x, y, z), V(x, y + 0.6, z), 0.035);
  mesh(g, new THREE.SphereGeometry(0.11, 12, 8), mats.gold, x, y + 0.2, z);
  const shape = new THREE.Shape();
  shape.absarc(0, 0, r, Math.PI * 0.62, Math.PI * 2.38);
  shape.absarc(0, r * 0.3, r * 0.76, Math.PI * 2.3, Math.PI * 0.7, true);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: false, curveSegments: 32 });
  mesh(g, geometry, mats.gold, x, y + 0.6 + r, z - 0.035);
}

const card = new THREE.PlaneGeometry(0.55, 0.55);
function foliage(g, x, y, z, rx, ry, count) {
  const leaves = new THREE.InstancedMesh(card, mats.leaf, count);
  const o = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const p = V(rand(-1, 1), rand(-1, 1), rand(-1, 1));
    if (p.lengthSq() > 1) { i--; continue; }
    o.position.set(x + p.x * rx, y + p.y * ry, z + p.z * rx);
    o.rotation.set(rand(-1, 1), rand(0, 6.3), rand(-1, 1));
    o.scale.setScalar(rand(0.7, 1.25));
    o.updateMatrix();
    leaves.setMatrixAt(i, o.matrix);
  }
  leaves.castShadow = leaves.receiveShadow = true;
  g.add(leaves);
}
function tree(g, x, z, s = 1) {
  rod(g, mats.wood, V(x, 0, z), V(x, 2.4 * s, z), 0.12 * s);
  [-0.6, 0.6].forEach(a => rod(g, mats.wood, V(x, 1.4 * s, z), V(x + a * s, 2.8 * s, z), 0.06 * s));
  foliage(g, x, 2.9 * s, z, 1.15 * s, 1.6 * s, 300);
}

function pointed(w, h, depth) {
  const s = new THREE.Shape();
  [[-w / 2, 0], [-w / 2, h - w * 0.42], [0, h], [w / 2, h - w * 0.42], [w / 2, 0]]
    .forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
}

function lightString(g, from, to) {
  let last = from;
  for (let i = 1; i <= 16; i++) {
    const t = i / 16;
    const p = from.clone().lerp(to, t);
    p.y -= Math.sin(t * Math.PI) * 0.9;
    rod(g, mats.frame, last, p, 0.012);
    mesh(g, new THREE.SphereGeometry(0.08, 8, 6), mats.bulb, p.x, p.y - 0.09, p.z).castShadow = false;
    last = p;
  }
}

// Join every piece that shares a material, so phones draw dozens of objects, not thousands
function merge(group) {
  group.updateMatrixWorld(true);
  const sets = new Map(), done = [];
  group.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh) return;
    const key = `${o.material.uuid}${o.castShadow}`;
    if (!sets.has(key)) sets.set(key, { material: o.material, cast: o.castShadow, position: [], normal: [], uv: [] });
    const set = sets.get(key);
    const geometry = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    geometry.applyMatrix4(o.matrixWorld);
    const count = geometry.attributes.position.count;
    for (const name of ['position', 'normal', 'uv']) {
      const data = geometry.attributes[name]?.array ?? new Float32Array(count * (name === 'uv' ? 2 : 3));
      for (let i = 0; i < data.length; i++) set[name].push(data[i]);
    }
    done.push(o);
  });
  done.forEach(o => o.removeFromParent());
  sets.forEach(set => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(set.position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(set.normal, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(set.uv, 2));
    mesh(group, geometry, set.material).castShadow = set.cast;
  });
  return group;
}

/* ---------- the masjid ---------- */
let building; // the model on screen, so the zoom can follow the viewing angle
export const ZOOM_AMOUNT = 0; // how much closer the side views are: 0 turns it off
// Flat roof: dark membrane inside a white parapet
function deck(g, x, z, w, d, y) {
  box(g, mats.membrane, w, 0.06, d, x, y, z);
  [-1, 1].forEach(a => {
    box(g, mats.trim, w + 0.1, 0.45, 0.24, x, y, z + a * (d / 2 - 0.07));
    box(g, mats.trim, 0.24, 0.45, d - 0.3, x + a * (w / 2 - 0.07), y, z);
  });
}

function hvac(g, x, y, z, w = 1.3, d = 1) {
  box(g, mats.white, w, 0.75, d, x, y + 0.1, z);
  box(g, mats.frame, w * 0.8, 0.1, d * 0.8, x, y, z);
  mesh(g, new THREE.CylinderGeometry(0.28, 0.28, 0.08, 12), mats.frame, x + w * 0.18, y + 0.89, z);
}

// A flat strip of pavement through a list of [x, z] points
function path(g, points, width = 1.1, material = mats.stone, y = 0.015) {
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1], [bx, bz] = points[i];
    const m = box(g, material, Math.hypot(bx - ax, bz - az) + width * 0.5, 0.04, width,
      (ax + bx) / 2, y + i * 0.0015, (az + bz) / 2);
    m.rotation.y = -Math.atan2(bz - az, bx - ax);
  }
}

function car(g, x, z, material, turn = 0) {
  const c = new THREE.Group();
  c.position.set(x, 0, z);
  c.rotation.y = turn;
  g.add(c);
  box(c, material, 1.35, 0.55, 2.7, 0, 0.28, 0);
  box(c, mats.glass, 1.22, 0.45, 1.5, 0, 0.83, -0.15);
  box(c, material, 1.24, 0.08, 1.15, 0, 1.28, -0.2);
  [-0.68, 0.68].forEach(a => [-0.85, 0.85].forEach(b => {
    mesh(c, new THREE.CylinderGeometry(0.3, 0.3, 0.2, 10), mats.frame, a, 0.3, b).rotation.z = Math.PI / 2;
  }));
}

// Extra detail: lanterns, flowers, bollards, benches, sign, fountain, bike rack, hedge
function details(g) {
  [-12, -7, -2, 8, 12, 17].forEach(x => {
    rod(g, mats.frame, V(x, 0, 11.4), V(x, 2.6, 11.4), 0.06);
    box(g, mats.bulb, 0.22, 0.34, 0.22, x, 2.6, 11.4);
    box(g, mats.gold, 0.36, 0.08, 0.36, x, 2.94, 11.4);
  });
  for (let x = -10; x <= 20; x += 2) {
    octagon(g, mats.frame, 0.09, 0.7, x, 0, 16);
    octagon(g, mats.gold, 0.11, 0.08, x, 0.7, 16);
  }
  [[-0.2, 8.9], [6.4, 8.9]].forEach(([x, z]) => {
    box(g, mats.stone, 2, 0.3, 0.9, x, 0, z);
    for (let i = 0; i < 24; i++) {
      mesh(g, new THREE.SphereGeometry(0.09, 6, 5), [mats.red, mats.white, mats.gold][i % 3],
        x + rand(-0.85, 0.85), rand(0.36, 0.5), z + rand(-0.32, 0.32));
    }
  });
  [[-18, 16.5], [-2, 17], [14, 17], [-10, -31], [6, -31]].forEach(([x, z]) => {
    [-0.18, 0.02, 0.22].forEach(a => box(g, mats.wood, 1.9, 0.07, 0.16, x, 0.45, z + a));
    box(g, mats.wood, 1.9, 0.4, 0.08, x, 0.65, z + 0.34);
    [-0.8, 0.8].forEach(a => box(g, mats.frame, 0.09, 0.45, 0.5, x + a, 0, z + 0.05));
  });
  // Welcome sign
  box(g, mats.stone, 3, 0.5, 0.6, 8, 0, 17.5);
  box(g, mats.teal, 2.6, 1.1, 0.2, 8, 0.5, 17.5);
  box(g, mats.gold, 2.6, 0.1, 0.26, 8, 1.6, 17.5);
  crescent(g, 8, 2.05, 17.5, 0.3);
  // Fountain on the west lawn
  octagon(g, mats.stone, 2, 0.45, -23, 0, 1);
  octagon(g, mats.blue, 1.7, 0.08, -23, 0.43, 1);
  octagon(g, mats.stone, 0.3, 1.3, -23, 0.45, 1);
  octagon(g, mats.stone, 0.8, 0.14, -23, 1.7, 1);
  // Bike rack
  for (let i = 0; i < 4; i++) {
    const hoop = mesh(g, new THREE.TorusGeometry(0.42, 0.035, 8, 20, Math.PI), mats.frame, 19.5 + i * 0.6, 0.35, 9.3);
    hoop.rotation.y = Math.PI / 2;
  }
  // Hedge and shrubs
  for (let x = -14; x <= 24; x += 1.4) foliage(g, x, 0.5, 28.8, 0.75, 0.45, 30);
  [[-26, -4], [-26, 6], [-20, 5], [-20, -3], [27, -4], [27, -11]].forEach(([x, z]) => foliage(g, x, 0.45, z, 0.7, 0.5, 40));
}

export function masjid() {
  const g = new THREE.Group();
  const front = 0, back = Math.PI, left = -Math.PI / 2, right = Math.PI / 2;

  /* --- prayer hall (west end) --- */
  const hz = -15; // middle of the hall, front to back
  box(g, mats.brick, 14, 7.6, 12, -11, 0, hz);
  box(g, mats.brick, 1, 4.5, 12, -3.5, 3.1, hz);
  box(g, mats.brick, 1, 3.1, 0.6, -3.5, 0, -20.7);
  box(g, mats.brick, 1, 3.1, 2.6, -3.5, 0, -10.3);
  box(g, mats.trim, 15.2, 0.3, 12.2, -10.5, 7.6, hz);
  deck(g, -10.5, hz, 15.2, 12.2, 7.9);

  // Courtyard side: three pairs of glass doors in a recess between two columns
  [-18.3, -13.7].forEach(z => box(g, mats.cream, 0.45, 3.1, 0.45, -3.2, 0, z));
  [-17.4, -16, -14.6].forEach(z => {
    box(g, mats.frame, 0.08, 2.6, 1.25, -3.97, 0, z);
    [-0.3, 0.3].forEach(a => box(g, mats.glass, 0.08, 2.2, 0.48, -3.94, 0.2, z + a));
    [-0.08, 0.08].forEach(a => box(g, mats.gold, 0.05, 0.35, 0.04, -3.88, 1.1, z + a));
  });
  [-19.5, -12.5].forEach(z => windowAt(g, -3.98, 0.8, z, 0.7, 1.7, right));
  [-19, -17, -15, -13, -11].forEach(z => windowAt(g, -2.98, 4.6, z, 0.7, 1.6, right));

  // Front and north faces
  [-16, -13.4, -10.8].forEach(x => [0.8, 4.4].forEach(y => windowAt(g, x, y, -8.98, 0.7, 1.6)));
  [-16, -13.2, -10.4, -7.6, -4.8].forEach(x => [0.8, 4.4].forEach(y => windowAt(g, x, y, -21.02, 0.6, 1.6, back)));

  // West front: brick corners, cream upper storey, raised middle with three square windows
  box(g, mats.cream, 2.4, 2.9, 9, -17, 5, hz);
  box(g, mats.cream, 2.2, 1.5, 5.7, -17.05, 7.9, hz); // raised middle
  box(g, mats.trim, 2.6, 0.16, 9.2, -17, 4.95, hz);
  box(g, mats.trim, 2.7, 0.18, 9.3, -17, 7.9, hz);
  [-4, -2, 2, 4].forEach(a => windowAt(g, -18.22, 5.4, hz + a, 0.7, 1.8, left));
  windowAt(g, -18.22, 5.4, hz, 0.95, 2, left, true);
  [-2, 0, 2].forEach(a => windowAt(g, -18.22, 8.25, hz + a, 0.6, 0.6, left));
  [-5.3, 5.3].forEach(a => [0.8, 4.3].forEach(y => windowAt(g, -18.02, y, hz + a, 0.65, 1.6, left)));
  [-3.8, -2.2, 2.2, 3.8].forEach(a => windowAt(g, -18.02, 0.8, hz + a, 0.7, 1.5, left));
  [-3.8, -2.2, 2.2, 3.8].forEach(a => windowAt(g, -18.02, 3, hz + a, 0.7, 1.4, left));
  octagon(g, mats.brick, 1.25, 3.4, -18.1, 0, hz);
  octagon(g, mats.trim, 1.36, 0.18, -18.1, 3.4, hz);
  roof(g, eight(-18.1, hz, 1.5, 3.58), eight(-18.1, hz, 0.1, 4.9));
  // Small roofs on the two lower shoulders
  [-3.6, 3.6].forEach(a => roof(g, rect(-17, hz + a, 2.5, 1.9, 8.08), rect(-16.3, hz + a * 0.85, 0.8, 0.5, 9)));

  /* --- cross shaped green roof, drum and dome --- */
  const cx = -12;
  box(g, mats.cream, 8, 1.5, 8, cx, 7.9, hz);
  box(g, mats.trim, 8.3, 0.14, 8.3, cx, 9.3, hz);
  roof(g, rect(cx, hz, 8.5, 8.5, 9.44), rect(cx, hz, 6, 6, 10.55));
  [[-1, 0, 6.2], [1, 0, 5.4], [0, -1, 5.4], [0, 1, 5.4]].forEach(([dx, dz, reach]) => {
    const along = (from, to, wide, y) => rect(cx + dx * (from + to) / 2, hz + dz * (from + to) / 2,
      dx ? to - from : wide, dz ? to - from : wide, y);
    const body = along(3, reach - 0.15, 5.3, 0);
    const x = (body[0].x + body[1].x) / 2, z = (body[0].z + body[2].z) / 2;
    box(g, mats.cream, dx ? reach - 3.15 : 5.3, 1.45, dz ? reach - 3.15 : 5.3, x, 7.95, z);
    box(g, mats.trim, dx ? reach - 3 : 5.55, 0.14, dz ? reach - 3 : 5.55, x, 9.3, z);
    roof(g, along(2.8, reach + 0.05, 5.7, 9.44), along(2.4, 3.4, 2, 10.75));
  });
  octagon(g, mats.cream, 3, 1.5, cx, 10.4, hz);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    windowAt(g, cx + Math.sin(a) * 2.79, 11.05, hz + Math.cos(a) * 2.79, 0.65, 0.55, a);
  }
  octagon(g, mats.trim, 3.2, 0.18, cx, 11.85, hz);
  roof(g, eight(cx, hz, 3.55, 12), eight(cx, hz, 2.5, 13.45));
  roof(g, eight(cx, hz, 2.5, 13.45), eight(cx, hz, 0.14, 14.5));
  crescent(g, cx, 14.45, hz);

  // Roof equipment in a row along the courtyard edge
  [-19.4, -17.4, -15.4, -13.4].forEach(z => hvac(g, -4.6, 7.96, z, 1.4, 1.5));
  [-6, -4.6].forEach(x => hvac(g, x, 7.96, -10.6, 1.2, 1.1));

  /* --- minaret, on a brick base --- */
  const minaret = new THREE.Group();
  minaret.position.set(-7.9, 0, -7.6);
  minaret.scale.setScalar(1.15);
  g.add(minaret);
  octagon(minaret, mats.brick, 1.04, 3, 0, 0, 0, 1);
  octagon(minaret, mats.cream, 0.95, 10.2, 0, 0, 0, 0.9);
  [[3, 1.1], [10.2, 1.12], [10.42, 0.98], [14.6, 0.98]].forEach(([y, r]) => octagon(minaret, mats.trim, r, 0.2, 0, y, 0));
  octagon(minaret, mats.cream, 0.78, 4, 0, 10.6, 0, 0.74);
  octagon(minaret, mats.trim, 0.86, 0.22, 0, 14.8, 0);
  octagon(minaret, mats.cream, 0.7, 1.5, 0, 15.02, 0, 0.68);
  octagon(minaret, mats.trim, 0.76, 0.12, 0, 16.45, 0);
  roof(minaret, eight(0, 0, 0.76, 16.57), eight(0, 0, 0.04, 19.4));
  crescent(minaret, 0, 19.35, 0, 0.3);

  /* --- link between the minaret and the eight sided bay --- */
  box(g, mats.brick, 4, 3.4, 2.6, -5.4, 0, -7.6);
  box(g, mats.cream, 3.95, 3.5, 2.55, -5.4, 3.4, -7.6);
  box(g, mats.trim, 4.2, 0.18, 2.8, -5.4, 6.9, -7.6);
  roof(g, rect(-5.4, -7.6, 4.3, 3, 7.08), rect(-4.8, -7.9, 2.6, 0.6, 8.3));
  [0.9, 4.2].forEach(y => windowAt(g, -6.55, y, -6.28, 0.6, 1.5));

  /* --- eight sided bay --- */
  const bay = new THREE.Group();
  bay.position.set(-3.6, 0, -4.8);
  bay.scale.setScalar(1.2);
  g.add(bay);
  octagon(bay, mats.brick, 2.75, 2.9, 0, 0, 0);
  octagon(bay, mats.cream, 2.68, 3.9, 0, 2.9, 0);
  octagon(bay, mats.trim, 2.9, 0.14, 0, 2.85, 0);
  octagon(bay, mats.trim, 2.95, 0.24, 0, 6.75, 0);
  roof(bay, eight(0, 0, 3.05, 6.99), eight(0, 0, 0.15, 8.75));
  [-Math.PI / 2, -Math.PI / 4, 0, Math.PI / 4].forEach(a => {
    const x = Math.sin(a) * 2.5, z = Math.cos(a) * 2.5;
    windowAt(bay, x, 0.8, z, 0.8, 1.45, a);
    windowAt(bay, x, 3.9, z, 0.8, 1.7, a, true, 0.85);
  });
  rod(g, mats.white, V(-6.15, 0, -3.6), V(-6.15, 8.2, -3.6), 0.07); // downpipe

  /* --- side entrance with its single slanted roof, against the tall block --- */
  box(g, mats.brick, 2.1, 3.2, 4.6, -1.15, 0, -0.1);
  const [lowX, highX, lowY, highY] = [-2.8, -0.1, 3.2, 4.5];
  const end = new THREE.Shape([[-2.2, 3.2], [highX, 3.2], [highX, highY - 0.1], [-2.2, 3.4]]
    .map(p => new THREE.Vector2(...p)));
  mesh(g, new THREE.ExtrudeGeometry(end, { depth: 4.6, bevelEnabled: false }), mats.cream, 0, 0, -2.4);
  const slope = mesh(g, new THREE.BoxGeometry(Math.hypot(highX - lowX, highY - lowY), 0.12, 5), mats.green,
    (lowX + highX) / 2, (lowY + highY) / 2, -0.1);
  slope.rotation.z = Math.atan2(highY - lowY, highX - lowX);
  for (let z = -2.5; z <= 2.31; z += 0.6) rod(g, mats.seam, V(lowX, lowY + 0.08, z), V(highX, highY + 0.08, z), 0.03);
  box(g, mats.frame, 0.12, 2.3, 1.7, -2.22, 0, -0.1); // dark double door, facing west
  [-0.15, 0.15].forEach(a => box(g, mats.gold, 0.05, 0.4, 0.05, -2.31, 1, -0.1 + a));

  // Tall entrance block
  block(g, 3.7, 0, 7.6, 8.2, 9.3);
  box(g, mats.brick, 4.9, 6.7, 0.4, 3.1, 0, 4.2);
  box(g, mats.trim, 5.1, 0.16, 0.5, 3.1, 6.7, 4.2);
  mesh(g, pointed(3.3, 6, 0.22), mats.trim, 3.1, 0, 4.33);
  mesh(g, pointed(2.6, 5.45, 0.12), mats.frame, 3.1, 0, 4.48);
  mesh(g, pointed(2.3, 5.2, 0.06), mats.glass, 3.1, 0, 4.57);
  [-0.55, 0, 0.55].forEach(x => box(g, mats.frame, 0.08, 4.4, 0.12, 3.1 + x, 0, 4.64));
  [2.6, 3.5].forEach(y => box(g, mats.frame, 2.3, 0.09, 0.12, 3.1, y, 4.64));
  [-0.18, 0.18].forEach(x => box(g, mats.gold, 0.05, 0.45, 0.05, 3.1 + x, 1.05, 4.72));
  [0.25, 6.45].forEach(x => [4.6, 5.9, 7.2].forEach(y => windowAt(g, x, y, 4.12, 0.4, 0.4)));
  windowAt(g, 6.45, 0.8, 4.12, 0.7, 1.6);
  const sign = texture(256, c => {
    c.fillStyle = '#fff';
    c.font = 'bold 90px sans-serif';
    c.textAlign = 'center';
    c.fillText('925', 128, 158);
  });
  mesh(g, new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshBasicMaterial({ map: sign, transparent: true }), 3.1, 3.05, 4.7);

  // East wing
  block(g, 10.9, -0.6, 6.8, 7, 7.4);
  [8.7, 10.3, 11.9, 13.3].forEach(x => {
    windowAt(g, x, 0.8, 2.92, 0.7, 1.45);
    windowAt(g, x, 4.1, 2.9, 0.7, 1.55, front, true);
  });
  // East face: two hooded windows above the side porch
  [-2.1, 0.7].forEach(z => windowAt(g, 14.32, 5, z, 0.75, 1.55, right, true));
  windowAt(g, 14.32, 0.8, 1.8, 0.7, 1.45, right);
  // Flat roofs and their equipment
  deck(g, 3.7, 0, 7.9, 8.5, 9.76);
  deck(g, 10.9, -0.6, 7.1, 7.3, 7.86);
  deck(g, 2.3, -7.3, 11.6, 7.6, 8.06);
  deck(g, 14.25, -7.3, 12.8, 7.7, 10.06);
  hvac(g, 2, 9.82, -1, 1.8, 1.4);
  hvac(g, 10.5, 7.92, -2, 1.8, 1.4);
  hvac(g, 1.5, 8.12, -7.5, 1.7, 1.3);
  hvac(g, 5, 8.12, -8, 1.7, 1.3);
  hvac(g, 17, 10.12, -8.5, 1.1, 0.9);
  const solar = box(g, mats.blue, 2, 0.1, 1.6, 12.2, 10.5, -6.5);
  solar.rotation.x = 0.5;

  // Courtyard side. The building is an L: the back wall of the front wing, and the
  // west wing running back from the prayer hall, with the three red doors facing east
  const cornice = (x, z, w, d, h) => {
    box(g, mats.cream, w + 0.12, 0.5, d + 0.12, x, h - 0.2, z);
    box(g, mats.trim, w + 0.34, 0.16, d + 0.34, x, h + 0.3, z);
    box(g, mats.trim, w + 0.22, 0.1, d + 0.22, x, h - 0.28, z);
  };
  
  

  // Wing behind the entrance, running back toward the hall
  box(g, mats.brick, 11.4, 7.6, 7.4, 2.3, 0, -7.3);
  cornice(2.3, -7.3, 11.4, 7.4, 7.6);
  [0, 2, 4, 6].forEach(x => [0.8, 4.5].forEach(y => windowAt(g, x, y, -11.02, 0.7, 1.5, back)));

  // Tall block, standing out past the porch
  block(g, 14.25, -7.3, 12.5, 7.4, 9.6, mats.brick);
  box(g, mats.cream, 12.56, 1.9, 7.46, 14.25, 7.6, -7.3);
  // Its courtyard wall: windows and one brown door, no beige door
  [9, 11, 13].forEach(x => windowAt(g, x, 4.6, -11.02, 0.7, 1.4, back));
  [11, 13].forEach(x => windowAt(g, x, 1, -11.02, 0.75, 1.4, back));
  box(g, mats.wood, 1.1, 2.4, 0.1, 9, 0, -11.04);
  // Its east face: big window, small window pairs, and the beige door by the porch
  windowAt(g, 20.52, 5.2, -5.5, 1.1, 1.45, right);
  [-8.5, -9.5].forEach(z => [2.15, 5.75].forEach(y => windowAt(g, 20.52, y, z, 0.7, 0.72, right)));
  box(g, mats.trim, 0.1, 2.5, 1.36, 20.52, 0, -5.6);
  box(g, mats.cream, 0.1, 2.4, 1.2, 20.55, 0, -5.6);
  box(g, mats.frame, 0.08, 0.3, 0.08, 20.62, 1.05, -6.02);
  // Its front face, above the outside bench
  [18.7, 19.8].forEach(x => windowAt(g, x, 5.4, -3.56, 0.45, 1.5));
  windowAt(g, 19.2, 1.45, -3.56, 0.9, 1.5);

  // Side entrance porch on the east face, right of the main entrance
  const V2 = p => new THREE.Vector2(...p);
  function archWall(half, x, z, turn) {
    const s = new THREE.Shape([[-half, 0], [half, 0], [half, 3.7], [-half, 3.7]].map(V2));
    s.holes.push(new THREE.Path([[-half + 0.45, 0.01], [-half + 0.45, 2.3], [0, 3.2],
      [half - 0.45, 2.3], [half - 0.45, 0.01]].map(V2)));
    mesh(g, new THREE.ExtrudeGeometry(s, { depth: 0.4, bevelEnabled: false }), mats.cream, x, 0, z).rotation.y = turn;
  }
  archWall(2.3, 17.4, -1.3, right); // front arch
  archWall(1.75, 16.05, 0.6, front); // side arch
  box(g, mats.trim, 3.8, 0.18, 4.9, 16.1, 3.7, -1.25);
  roof(g, rect(16.15, -1.25, 3.9, 5, 3.88), rect(15.7, -1.25, 1.2, 1.6, 5.3));
  // Doors on the side wall, facing across the porch, with the door station to their right
  box(g, mats.cream, 3.5, 3.7, 0.2, 16.05, 0, -3.5);
  box(g, mats.wood, 1.2, 2.75, 0.1, 16.25, 0, -3.37);
  box(g, mats.glass, 0.95, 2.35, 0.12, 16.25, 0.18, -3.35);
  box(g, mats.gold, 0.05, 0.45, 0.08, 16.65, 1.05, -3.26);
  const bench = (x, z, w, turn = 0) => {
    const b = new THREE.Group();
    b.position.set(x, 0, z);
    b.rotation.y = turn;
    g.add(b);
    [-0.18, 0, 0.18].forEach(a => box(b, mats.teal, w, 0.06, 0.15, 0, 0.45, a));
    [0.62, 0.82, 1.02].forEach(y => box(b, mats.teal, w, 0.14, 0.06, 0, y, -0.3));
    [-w / 2 + 0.1, w / 2 - 0.1].forEach(a => box(b, mats.frame, 0.09, 0.5, 0.55, a, 0, -0.05));
  };
  bench(14.8, -0.6, 1.8, right); // back of the porch, clear of the doors
  bench(19.2, -3.2, 1.9); // outside, against the tall block
  box(g, mats.frame, 0.55, 0.95, 0.55, 15, 0, 2.2); // bin

  // Lamp post with camera on its concrete base
  octagon(g, mats.stone, 0.34, 0.9, 23.6, 0, -7.5);
  rod(g, mats.frame, V(23.6, 0.9, -7.5), V(23.6, 8.8, -7.5), 0.11);
  mesh(g, new THREE.SphereGeometry(0.22, 16, 10), mats.white, 23.2, 6.4, -7.5);

  /* --- grounds --- */
  // Front walk and entrance plaza
  box(g, mats.stone, 3.4, 0.08, 8, 3.1, 0, 8.6);
  path(g, [[-14, 13], [21, 13]], 2.4, mats.stone, 0.03);
  path(g, [[21, 13], [23, 4], [23, -10]], 1.8);
  // Courtyard with round tables and a grill
  box(g, mats.lot, 23, 0.05, 12, 8.5, 0, -17);
  box(g, mats.stone, 6.6, 0.08, 6.6, 17.6, 0, -0.5);
  [[7, -18], [10.5, -19], [14, -18.5], [11, -16]].forEach(([x, z]) => {
    mesh(g, new THREE.CylinderGeometry(0.6, 0.6, 0.09, 14), mats.white, x, 0.75, z);
    rod(g, mats.frame, V(x, 0, z), V(x, 0.75, z), 0.08);
    [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([a, b]) => box(g, mats.white, 0.4, 0.45, 0.4, x + a * 0.9, 0, z + b * 0.9));
  });
  box(g, mats.frame, 0.8, 0.9, 0.6, -2.2, 0, -11.3);
  // Lawn paths, as seen from above
  path(g, [[-19, -19], [-27, -9], [-35, 4]]);
  path(g, [[-35, 4], [-27, 12], [-17, 22]]);
  path(g, [[-27, -9], [-35, -12]], 0.8);
  path(g, [[-19, -23], [-13, -27], [-2, -28], [8, -26], [18, -28], [30, -30]], 1.3);
  path(g, [[8, -23], [8, -26]], 2.4);
  // Low wall north of the hall, with three raised garden beds
  path(g, [[-22, -21], [-14, -30]], 0.3, mats.stone, 0.2);
  [0, 1, 2].forEach(i => {
    const bed = box(g, mats.wood, 2.6, 0.4, 1.1, -24.5 + i * 2.2, 0, -21 - i * 2.5);
    bed.rotation.y = 0.85;
  });
  // Street along the west side, with a black fence
  box(g, mats.road, 5.5, 0.03, 46, -39, 0, -6);
  for (let z = -28; z <= 16; z += 3) box(g, mats.gold, 0.14, 0.02, 1.4, -39, 0.035, z);
  for (let z = -27; z <= 15; z += 1.2) box(g, mats.frame, 0.07, 1, 0.07, -35.2, 0, z);
  box(g, mats.frame, 0.06, 0.08, 42, -35.2, 0.9, -6);
  // North lot behind a wall and hedge
  box(g, mats.lot, 30, 0.04, 9, -8, 0, -40);
  box(g, mats.stone, 30, 0.6, 0.3, -8, 0, -34.8);
  for (let x = -22; x <= 6; x += 1.6) foliage(g, x, 0.85, -34.8, 0.55, 0.4, 30);
  [-19, -13, -10, -4, 2].forEach((x, i) => car(g, x, -40.5, [mats.white, mats.frame, mats.blue, mats.slate, mats.frame][i]));
  // South lot by the entrance
  box(g, mats.lot, 36, 0.04, 11, 5, 0, 22);
  for (let x = -11; x <= 21; x += 2.2) box(g, mats.white, 0.08, 0.02, 3.6, x, 0.045, 24.5);
  [-9.9, -5.5, -3.3, 1.1, 5.5, 7.7, 12.1, 16.5].forEach((x, i) =>
    car(g, x, 24.4, [mats.white, mats.slate, mats.red, mats.frame, mats.blue, mats.white, mats.slate, mats.red][i]));
  // Lamps and the string of lights
  [[-30, -20], [-6, -34], [26, -2]].forEach(([x, z]) => {
    rod(g, mats.frame, V(x, 0, z), V(x, 6, z), 0.09);
    box(g, mats.frame, 0.7, 0.16, 0.35, x, 6, z);
  });
  rod(g, mats.frame, V(14.8, 0, 11.4), V(14.8, 7.6, 11.4), 0.1);
  box(g, mats.frame, 1, 0.18, 0.4, 14.4, 7.5, 11.4);
  rod(g, mats.frame, V(-14, 0, 10.5), V(-14, 4.2, 10.5), 0.07);
  lightString(g, V(-14, 4.2, 10.5), V(-6.3, 6.6, -2.6));
  // Trees and shrubs
  [[-9.6, 7.2, 1.25], [1, 6.6, 0.9], [7.2, 6.4, 1.2], [11.4, 7.2, 1.3], [19, 7, 1.3], [17, 5, 1.45],
    [25, 8, 1.7], [27, -18, 1.8], [24, -26, 1.6], [-2, -32, 1.2], [13, -36, 2], [19, -34, 1.8],
    [25, -31, 2], [-29, -30, 1.9], [-32, -25, 1.7], [-31, 17, 1.6], [-26, 21, 1.8], [30, 3, 1.7]]
    .forEach(t => tree(g, ...t));
  for (let i = 0; i < 34; i++) {
    const x = rand(-12, 14), z = rand(5.5, 8.4);
    if (x > 0 && x < 6.4) continue;
    foliage(g, x, 0.3, z, rand(0.35, 0.7), 0.35, 24);
  }
  details(g);
  building = g;
  return merge(g);
}

// The small keypads beside the doors
export function doorKeypads() {
  const group = new THREE.Group();
  const front = 0, left = -Math.PI / 2, right = Math.PI / 2;
  const station = doorStation({ wall: false });
  station.traverse(o => { if (o.material?.transparent) o.castShadow = false; });
  [
    [17.12, 1.55, -3.39, front], // porch door
    [20.54, 1.55, -6.6, right], // beige door
    [5.1, 1.55, 4.47, front], // main arch
    [-2.23, 1.55, 1.3, left] // vestibule
  ].forEach(([x, y, z, turn]) => {
    const copy = station.clone();
    copy.position.set(x, y, z);
    copy.rotation.y = turn;
    copy.scale.setScalar(0.22);
    group.add(copy);
  });
  return group;
}

export function ground(radius = 46, x = -3, z = -7) {
  const g = new THREE.Group();
  mesh(g, new THREE.CylinderGeometry(radius, radius - 0.5, 1, 96), mats.lawn, x, -0.52, z);
  const ring = mesh(g, new THREE.TorusGeometry(radius + 0.5, 0.06, 8, 200),
    new THREE.MeshBasicMaterial({ color: '#f0c566' }), x, -0.6, z);
  ring.rotation.x = Math.PI / 2;
  return g;
}

/* ---------- light, sky, reflections ---------- */
function reflections(r) {
  const sphere = new THREE.SphereGeometry(10, 32, 16);
  const top = new THREE.Color('#6f9fe0'), middle = new THREE.Color('#fbe6c8'), floor = new THREE.Color('#6b6250');
  const colors = [];
  for (let i = 0; i < sphere.attributes.position.count; i++) {
    const y = sphere.attributes.position.getY(i) / 10;
    const c = y > 0 ? middle.clone().lerp(top, Math.min(1, y * 2)) : middle.clone().lerp(floor, Math.min(1, -y * 4));
    colors.push(c.r, c.g, c.b);
  }
  sphere.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const room = new THREE.Scene();
  room.add(new THREE.Mesh(sphere, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  return new THREE.PMREMGenerator(r).fromScene(room).texture;
}

export function lights(scene, r) {
  scene.environment = reflections(r);
  const sky = new THREE.HemisphereLight('#cfe2ff', '#8d7458', 0.7);
  const sun = new THREE.DirectionalLight('#ffe0b0', 3);
  sun.position.set(-22, 28, 24);
  sun.castShadow = true;
  const detail = innerWidth < 900 ? 2048 : 4096;
  sun.shadow.mapSize.set(detail, detail);
  Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55 });
  sun.shadow.bias = -0.0002;
  sun.shadow.normalBias = 0.03;
  scene.add(sky, sun);

  // Warm floodlights that come on after dark
  const floods = [[-8, 1.5, 9], [3, 2.5, 9], [-4, 9, 4]].map(([x, y, z]) => {
    const lamp = new THREE.PointLight('#ffb866', 0, 22, 1.6);
    lamp.position.set(x, y, z);
    scene.add(lamp);
    return lamp;
  });
  return () => {
    const theme = document.documentElement.dataset.theme;
    const night = theme === 'night';
    sky.intensity = night ? 0.8 : 0.7;
    floods.forEach(lamp => { lamp.intensity = night ? 38 : 0; });
    sun.intensity = night ? 0.9 : 3;
    sun.color.set(night ? '#9db4ff' : theme === 'sunset' ? '#ff9d55' : '#ffe0b0');
    Object.values(mats).forEach(m => { m.envMapIntensity = night ? 0.12 : 0.75; });
    mats.glass.emissiveIntensity = night ? 1.1 : theme === 'sunset' ? 0.4 : 0;
    mats.bulb.emissiveIntensity = night ? 3 : theme === 'sunset' ? 1.5 : 0.3;
  };
}

export function renderer(canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  r.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.shadowMap.enabled = true;
  r.shadowMap.autoUpdate = false; // shadows are redrawn only when something changes
  r.shadowMap.needsUpdate = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  zoomWithRotation(r);
  return r;
}

// handle zooming
function zoomWithRotation(r) {
  const draw = r.render.bind(r), eye = V(0, 0, 0);
  let base = 1, applied;
  r.render = (scene, camera) => {
    if (building?.parent && camera.isPerspectiveCamera) {
      building.updateWorldMatrix(true, false);
      building.worldToLocal(camera.getWorldPosition(eye));
      const side = Math.sin(Math.atan2(eye.x, eye.z)) ** 2;
      if (camera.zoom !== applied) base = camera.zoom; // keep any zoom set elsewhere
      applied = camera.zoom = base * (1 + ZOOM_AMOUNT * side);
      camera.updateProjectionMatrix();
    }
    draw(scene, camera);
  };
}