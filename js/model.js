// The masjid at 925 West Lake Street, built in code from photos of all sides.
// Front (entrance) faces +z, the courtyard faces -z.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
export { THREE };
import { doorStation } from './keypad.js';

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
  g.fillStyle = '#cdbcac';
  g.fillRect(0, 0, s, s);
  for (let row = 0; row < 16; row++) {
    for (let x = -64; x < s; x += 64) {
      g.fillStyle = `hsl(${rand(19, 26)} ${rand(27, 35)}% ${rand(53, 61)}%)`;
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
  g.fillStyle = '#6f8a45';
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 16000; i++) {
    g.fillStyle = `hsl(${rand(68, 98)} ${rand(28, 45)}% ${rand(25, 48)}%)`;
    g.fillRect(rand(0, s), rand(0, s), 2, rand(2, 7));
  }
});
turf.repeat.set(7, 7);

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
  cream: paint('#e3cfa6', { map: plaster }),
  trim: paint('#efe2c2', { map: plaster }),
  white: paint('#efece4', { map: plaster }),
  green: paint('#23775a', { roughness: 0.38, metalness: 0.55, side: THREE.DoubleSide }),
  seam: paint('#3a9273', { roughness: 0.35, metalness: 0.6 }),
  slate: paint('#6f8583', { roughness: 0.45, metalness: 0.5, side: THREE.DoubleSide }),
  glass: paint('#1b2a38', { roughness: 0.04, metalness: 0.92, emissive: '#ffb45a', emissiveIntensity: 0 }),
  frame: paint('#3a302a', { roughness: 0.5, metalness: 0.3 }),
  gold: paint('#d7ab4c', { roughness: 0.22, metalness: 1 }),
  stone: paint('#ffffff', { map: paving }),
  lawn: paint('#ffffff', { map: turf, roughness: 1 }),
  wood: paint('#5d4734'),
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
function windowAt(parent, x, y, z, w = 0.75, h = 1.45, turn = 0, hood = false) {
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
    [[V(-side, -0.1, 0.1), V(-side, h + 0.12, 0.1)], [V(-side, h + 0.12, 0.1), V(0, top, 0.1)],
     [V(0, top, 0.1), V(side, h + 0.12, 0.1)], [V(side, h + 0.12, 0.1), V(side, -0.1, 0.1)]]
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

function table(g, x, z) {
  box(g, mats.stone, 1.7, 0.08, 0.8, x, 0.75, z);
  box(g, mats.frame, 0.12, 0.75, 0.5, x, 0, z);
  [-0.75, 0.75].forEach(a => {
    box(g, mats.teal, 1.7, 0.08, 0.34, x, 0.45, z + a);
    box(g, mats.teal, 1.7, 0.4, 0.07, x, 0.62, z + a * 1.24);
    box(g, mats.frame, 0.1, 0.45, 0.3, x, 0, z + a);
  });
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
export function masjid() {
  const g = new THREE.Group();
  const front = 0, back = Math.PI, left = -Math.PI / 2, right = Math.PI / 2;

  // Prayer hall (west end) with its stepped roofs and eight sided dome
  const hz = -2.6; // middle of the hall, front to back
  block(g, -9.5, hz, 8.4, 12.8, 6.6);
  roof(g, rect(-9.5, hz, 9, 13.4, 7.05), rect(-9.5, hz, 6.4, 10.2, 8.15));
  box(g, mats.cream, 6.2, 1.05, 10, -9.5, 8, hz);
  [-11.2, -9.5, -7.8].forEach(x => windowAt(g, x, 8.25, hz + 5.02, 0.7, 0.45));
  box(g, mats.trim, 6.5, 0.14, 10.3, -9.5, 9.05, hz);
  roof(g, rect(-9.5, hz, 6.7, 10.5, 9.18), eight(-9.5, hz, 3, 9.75));
  octagon(g, mats.cream, 2.75, 1.2, -9.5, 9.7, hz);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    windowAt(g, -9.5 + Math.sin(a) * 2.55, 10.05, hz + Math.cos(a) * 2.55, 0.75, 0.45, a);
  }
  octagon(g, mats.trim, 2.95, 0.18, -9.5, 10.85, hz);
  roof(g, eight(-9.5, hz, 3.25, 11), eight(-9.5, hz, 2.05, 12.2));
  roof(g, eight(-9.5, hz, 2.05, 12.2), eight(-9.5, hz, 0.14, 12.85));
  crescent(g, -9.5, 12.8, hz);
  // Front face: stucco corner, then brick up to the minaret
  box(g, mats.brick, 4.9, 3.45, 0.1, -8.5, 2.9, 3.8);
  [-12.3, -10.1, -8].forEach(x => windowAt(g, x, 0.8, 3.82));
  windowAt(g, -12.3, 3.9, 3.8, 0.75, 1.6, front, true);
  [-9.8, -7.8].forEach(x => windowAt(g, x, 3.9, 3.88, 0.75, 1.6));

  // West end: brick corners, tall center bay and the small roofed niche
  [3.05, -8.25].forEach(z => box(g, mats.brick, 0.2, 6.35, 1.55, -13.75, 0, z));
  box(g, mats.cream, 0.5, 5.3, 6, -13.85, 2.9, hz);
  box(g, mats.trim, 0.8, 0.3, 6.3, -13.85, 8.2, hz);
  [-2, 0, 2].forEach(a => windowAt(g, -14.1, 7, hz + a, 0.6, 0.6, left));
  [-4.1, 4.1].forEach(a => windowAt(g, -13.72, 3.8, hz + a, 0.75, 1.7, left));
  [-2, 2].forEach(a => windowAt(g, -14.12, 3.8, hz + a, 0.75, 1.7, left));
  windowAt(g, -14.12, 3.8, hz, 1, 1.9, left, true);
  [-5.1, -3.6, -2.1, 2.1, 3.6, 5.1].forEach(a => windowAt(g, -13.72, 0.8, hz + a, 0.7, 1.45, left));
  octagon(g, mats.brick, 1.15, 3, -13.75, 0, hz);
  octagon(g, mats.trim, 1.25, 0.16, -13.75, 3, hz);
  roof(g, eight(-13.75, hz, 1.35, 3.16), eight(-13.75, hz, 0.1, 4.2));

  // Eight sided front bay
  octagon(g, mats.brick, 2.75, 2.9, -3.2, 0, 3);
  octagon(g, mats.cream, 2.68, 3.9, -3.2, 2.9, 3);
  octagon(g, mats.trim, 2.9, 0.14, -3.2, 2.85, 3);
  octagon(g, mats.trim, 2.95, 0.24, -3.2, 6.75, 3);
  roof(g, eight(-3.2, 3, 3.05, 6.99), eight(-3.2, 3, 0.15, 8.75));
  [-Math.PI / 4, 0, Math.PI / 4].forEach(a => {
    const x = -3.2 + Math.sin(a) * 2.5, z = 3 + Math.cos(a) * 2.5;
    windowAt(g, x, 0.8, z, 0.8, 1.45, a);
    windowAt(g, x, 3.9, z, 0.8, 1.7, a, true);
  });

  // Minaret, rising behind the bay
  const [mx, mz] = [-6.2, 3.5];
  octagon(g, mats.cream, 1, 10.2, mx, 0, mz, 0.9);
  [[10.2, 1.18], [10.42, 1.02], [14.6, 1]].forEach(([y, r]) => octagon(g, mats.trim, r, 0.2, mx, y, mz));
  octagon(g, mats.cream, 0.76, 4, mx, 10.6, mz, 0.72);
  octagon(g, mats.trim, 0.86, 0.22, mx, 14.8, mz);
  roof(g, eight(mx, mz, 0.92, 15.02), eight(mx, mz, 0.04, 18.4));
  crescent(g, mx, 18.35, mz, 0.3);

  // Small brick vestibule with its green roof, left of the main arch
  block(g, -1.3, 0.6, 2.4, 5.6, 4.6);
  box(g, mats.brick, 2.3, 3, 1.8, 0.2, 0, 4.4);
  box(g, mats.trim, 2.5, 0.2, 2, 0.2, 3, 4.4);
  roof(g, rect(0.2, 4.4, 2.6, 2.1, 3.2), rect(0.2, 4.1, 1.2, 0.6, 4.4));
  box(g, mats.frame, 1, 2.2, 0.12, 0.2, 0, 5.33);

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
  [4, 5.6, 7.2].forEach(y => windowAt(g, 6.45, y, 4.12, 0.4, 0.4));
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
  // Roof units
  [[2, -1], [10.5, -2]].forEach(([x, z]) => box(g, mats.slate, 1.8, 0.8, 1.4, x, x < 5 ? 9.75 : 7.85, z));

  // Courtyard side: brick wing, porch and stair block, as seen from the back
  block(g, 1.4, -5.4, 13.6, 3.6, 7.6, mats.brick);
  [-3.6, -1.2, 1.2, 3.6, 6].forEach(x => windowAt(g, x, 4.3, -7.22, 0.8, 1.8, back));
  box(g, mats.cream, 12.4, 0.35, 1.7, 1.4, 3, -7.9);
  [-4.6, -1, 2.6, 7.4].forEach(x => box(g, mats.cream, 0.36, 3, 0.36, x, 0, -8.6));
  [-2.8, 0.8, 4.4].forEach(x => {
    box(g, mats.wood, 1.8, 2.5, 0.12, x, 0, -7.24);
    [-0.45, 0.45].forEach(a => box(g, mats.glass, 0.65, 1.5, 0.14, x + a, 0.75, -7.26));
  });
  block(g, 13.1, -7.3, 10.2, 7.4, 9.6, mats.brick);
  box(g, mats.cream, 10.26, 1.9, 7.46, 13.1, 7.6, -7.3);
  [10, 13, 16].forEach(x => windowAt(g, x, 5.6, -11.02, 0.9, 1.25, back));
  windowAt(g, 18.22, 5.2, -5.8, 1, 1.4, right);
  [-8.6, -10].forEach(z => [2.3, 5.9].forEach(y => windowAt(g, 18.22, y, z, 0.8, 0.8, right)));
  [15.9, 17].forEach(x => windowAt(g, x, 5.6, -3.56, 0.55, 1.4));
  box(g, mats.cream, 1.25, 2.5, 0.1, 13, 0, -11.02); // tan service door, on the back wall
  // Women's entrance, to the right of the men's porch
  box(g, mats.wood, 0.1, 2.75, 1.9, 18.23, 0, -6.4);
  [-6.85, -5.95].forEach(z => box(g, mats.glass, 0.12, 2.35, 0.7, 18.25, 0.18, z));
  [-6.5, -6.3].forEach(z => box(g, mats.gold, 0.08, 0.4, 0.04, 18.34, 1.15, z));
  box(g, mats.trim, 0.3, 0.16, 2.2, 18.3, 2.75, -6.4);
  box(g, mats.stone, 3.4, 0.08, 7.4, 19.6, 0, -6.9);
  [-9.5, -7].forEach(z => windowAt(g, 7.98, 4.3, z, 0.7, 1.5, left));
  [-12, -10, -8].forEach(x => windowAt(g, x, 3.9, -9.02, 0.75, 1.6, back));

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
  box(g, mats.wood, 1.9, 2.75, 0.1, 15.65, 0, -3.37);
  [15.2, 16.1].forEach(x => box(g, mats.glass, 0.7, 2.35, 0.12, x, 0.18, -3.35));
  [15.55, 15.75].forEach(x => box(g, mats.gold, 0.04, 0.4, 0.08, x, 1.15, -3.26));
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
  bench(18.65, -4.2, 1.6, right); // outside, between the two entrances
  box(g, mats.stone, 6, 0.08, 6.6, 17.3, 0, -0.5);
  box(g, mats.frame, 0.55, 0.95, 0.55, 15, 0, 2.2); // bin

  // Black iron fence with stone posts around the whole property
  const corners = [[-17.5, -12], [-12, -18], [17, -18], [23, -11], [23, 11], [17, 16], [-12, 16], [-17.5, 11]];
  const gateway = p => (p.z > 15 && Math.abs(p.x - 3.1) < 2) || (p.x > 22 && Math.abs(p.z + 1) < 2);
  corners.forEach(([x, z], i) => {
    const [nx, nz] = corners[(i + 1) % corners.length];
    const from = V(x, 0, z), to = V(nx, 0, nz), length = from.distanceTo(to);
    const at = (t, y) => from.clone().lerp(to, t).setY(y);
    const bars = Math.round(length / 0.45);
    for (let k = 0; k < bars; k++) {
      if (gateway(at(k / bars, 0))) continue;
      rod(g, mats.frame, at(k / bars, 0.2), at(k / bars, 1.9), 0.025);
      if (gateway(at((k + 1) / bars, 0))) continue;
      [0.45, 1.65].forEach(y => rod(g, mats.frame, at(k / bars, y), at((k + 1) / bars, y), 0.035));
    }
    const posts = Math.max(1, Math.round(length / 5));
    for (let k = 0; k < posts; k++) {
      const p = at(k / posts, 0);
      if (!gateway(p)) box(g, mats.cream, 0.45, 2.1, 0.45, p.x, 0, p.z);
    }
  });
  [[1, 16], [5.2, 16], [23, -3.1], [23, 1.1]].forEach(([x, z]) => box(g, mats.cream, 0.55, 2.5, 0.55, x, 0, z));

  // A small copy of the door station beside every door
  const station = doorStation({ wall: false });
  station.traverse(o => { if (o.material?.transparent) o.castShadow = false; });
  [
    [17.05, 1.55, -3.39, front], // men's porch
    [18.25, 1.55, -7.75, right], // women's entrance
    [13.95, 1.55, -11.08, back], // service door
    [5.1, 1.55, 4.47, front], // main arch
    [1.1, 1.55, 5.33, front],
    [-1.75, 1.55, -7.3, back], [1.85, 1.55, -7.3, back], [5.45, 1.55, -7.3, back] // courtyard doors
  ].forEach(([x, y, z, turn]) => {
    const copy = station.clone();
    copy.position.set(x, y, z);
    copy.rotation.y = turn;
    copy.scale.setScalar(0.22);
    g.add(copy);
  });

  // Lamp post with camera on its concrete base
  octagon(g, mats.stone, 0.34, 0.9, 21.5, 0, -12);
  rod(g, mats.frame, V(21.5, 0.9, -12), V(21.5, 8.8, -12), 0.11);
  mesh(g, new THREE.SphereGeometry(0.22, 16, 10), mats.white, 21.1, 6.4, -12);

  // Grounds: walks, courtyard, retaining wall, benches, tables, lamps, lights, planting
  box(g, mats.stone, 3.4, 0.08, 8, 3.1, 0, 8.6);
  box(g, mats.stone, 31, 0.07, 2.4, 1, 0, 13);
  box(g, mats.stone, 18, 0.06, 7.5, 1.5, 0, -11);
  box(g, mats.stone, 11, 0.7, 0.35, -7.4, 0, 9);
  [0.4, 5.8].forEach(x => {
    box(g, mats.teal, 1.7, 0.14, 0.6, x, 0.45, 5.6);
    box(g, mats.teal, 1.7, 0.55, 0.12, x, 0.65, 5.3);
    [-0.7, 0.7].forEach(a => box(g, mats.frame, 0.1, 0.45, 0.5, x + a, 0, 5.6));
  });
  [-3.5, 0, 3.5].forEach(x => [-10, -12.8].forEach(z => table(g, x, z)));
  [-6, 6].forEach(x => table(g, x, -11.4));
  rod(g, mats.frame, V(14.8, 0, 11.4), V(14.8, 7.6, 11.4), 0.1);
  box(g, mats.frame, 1, 0.18, 0.4, 14.4, 7.5, 11.4);
  rod(g, mats.frame, V(-14, 0, 10.5), V(-14, 4.2, 10.5), 0.07);
    lightString(g, V(-14, 4.2, 10.5), V(-6.6, 6.4, 3.8));
    lightString(g, V(-14, 4.2, 10.5), V(-13.6, 5.6, 3.9));
  [[-9.6, 7.2, 1.25], [1, 6.6, 0.9], [7.2, 6.4, 1.2], [11.4, 7.2, 1.3], [16, 4, 1.45], [19, 7, 1.3], [-12.6, -9, 1.1]]
    .forEach(t => tree(g, ...t));
  for (let i = 0; i < 46; i++) {
    const x = rand(-13, 14), z = rand(4.4, 8.4);
    if (x > 0 && x < 6.4) continue;
    foliage(g, x, 0.3, Math.max(z, x < -1 ? 6.2 : 4.4), rand(0.35, 0.7), 0.35, 24);
  }
  return merge(g);
}

export function ground(radius = 25, x = 2.5) {
  const g = new THREE.Group();
  mesh(g, new THREE.CylinderGeometry(radius, radius - 0.5, 1, 96), mats.lawn, x, -0.52, 0);
  const ring = mesh(g, new THREE.TorusGeometry(radius + 0.5, 0.06, 8, 200),
    new THREE.MeshBasicMaterial({ color: '#f0c566' }), x, -0.6, 0);
  ring.rotation.x = Math.PI / 2;
  return g;
}

/* ---------- light, sky , reflections ---------- */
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
  Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40 });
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
  return r;
}