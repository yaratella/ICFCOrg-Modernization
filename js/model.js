// The masjid, built in code from photos of 925 West Lake Street
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
export { THREE };

function brick() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#b79a86';
  g.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 16; row++) {
    for (let x = -32; x < 256; x += 32) {
      g.fillStyle = `hsl(17 ${24 + Math.random() * 10}% ${39 + Math.random() * 9}%)`;
      g.fillRect(x + (row % 2) * 16 + 1, row * 16 + 1, 30, 14);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 1);
  return t;
}

const paint = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });
export const mats = {
  cream: paint('#e6d3ab'), trim: paint('#f4e7c8'), brick: paint('#ffffff', { map: brick() }),
  green: paint('#1f7559', { roughness: 0.4, metalness: 0.45 }),
  glass: paint('#24384a', { roughness: 0.08, metalness: 0.8, emissive: '#ffb65c', emissiveIntensity: 0 }),
  gold: paint('#e0b455', { roughness: 0.25, metalness: 0.9 }),
  stone: paint('#cfc8bb'), lawn: paint('#8aa868'), leaf: paint('#4f7a45', { flatShading: true }),
  wood: paint('#6d5139'), white: paint('#f4f2ee'), slate: paint('#7f9391', { roughness: 0.5, metalness: 0.3 })
};

export function mesh(group, geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  group.add(m);
  return m;
}
const box = (g, m, w, h, d, x, y, z) => mesh(g, new THREE.BoxGeometry(w, h, d), m, x, y + h / 2, z);

// Eight sided prism or roof, flat face toward the front
function octagon(g, m, top, bottom, h, x, y, z) {
  const o = mesh(g, new THREE.CylinderGeometry(top, bottom, h, 8), m, x, y + h / 2, z);
  o.rotation.y = Math.PI / 8;
  return o;
}

function pointed(w, h) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(-w / 2, h * 0.72);
  s.lineTo(0, h);
  s.lineTo(w / 2, h * 0.72);
  s.lineTo(w / 2, 0);
  return new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: false });
}

function windowAt(g, x, y, z, w = 0.8, h = 1.5, hood = false) {
  if (hood) mesh(g, pointed(w + 0.4, h + 0.75), mats.trim, x, y - 0.15, z - 0.1);
  box(g, mats.trim, w + 0.16, 0.14, 0.24, x, y - 0.14, z);
  box(g, mats.glass, w, h, 0.16, x, y, z + 0.02);
  box(g, mats.trim, 0.06, h, 0.18, x, y, z + 0.03);
}

// A two tone storey block with a parapet
function block(g, x, z, w, h, d) {
  box(g, mats.brick, w, 2.6, d, x, 0, z);
  box(g, mats.cream, w - 0.1, h - 2.6, d - 0.1, x, 2.6, z);
  box(g, mats.trim, w + 0.3, 0.28, d + 0.3, x, h, z);
  box(g, mats.trim, w + 0.1, 0.14, d + 0.1, x, 2.55, z);
}

function crescent(g, x, y, z, r = 0.34) {
  box(g, mats.gold, 0.08, 0.7, 0.08, x, y - 0.7, z);
  const c = mesh(g, new THREE.TorusGeometry(r, r * 0.2, 8, 32, Math.PI * 1.45), mats.gold, x, y + r * 0.7, z);
  c.rotation.z = Math.PI * 0.78;
}

function tree(g, x, z, s = 1) {
  mesh(g, new THREE.CylinderGeometry(0.12 * s, 0.18 * s, 1.6 * s, 7), mats.wood, x, 0.8 * s, z);
  [[0, 2.1, 0, 0.95], [0.45, 2.7, 0.2, 0.7], [-0.45, 2.75, -0.1, 0.65], [0, 3.35, 0, 0.6]].forEach(([a, b, c, r]) =>
    mesh(g, new THREE.IcosahedronGeometry(r * s, 1), mats.leaf, x + a * s, b * s, z + c * s));
}

export function masjid() {
  const g = new THREE.Group();

  // Prayer hall, stepped green roofs and the dome
  block(g, -8, -0.5, 7, 6, 8);
  octagon(g, mats.green, 3.9, 5.2, 0.9, -8, 6.25, -0.5).scale.set(1, 1, 1.05);
  box(g, mats.cream, 5.2, 1.3, 5.6, -8, 6.6, -0.5);
  box(g, mats.green, 5.7, 0.22, 6.1, -8, 7.9, -0.5);
  octagon(g, mats.cream, 2.6, 2.6, 1.5, -8, 8.1, -0.5);
  octagon(g, mats.trim, 2.85, 2.85, 0.2, -8, 9.55, -0.5);
  const profile = [[2.95, 0], [2.6, 0.7], [1.8, 1.35], [0.7, 1.85], [0.05, 2]].map(p => new THREE.Vector2(...p));
  const dome = mesh(g, new THREE.LatheGeometry(profile, 8), mats.green.clone(), -8, 9.72, -0.5);
  dome.material.flatShading = true;
  dome.rotation.y = Math.PI / 8;
  crescent(g, -8, 12.4, -0.5);
  [-9.7, -8, -6.3].forEach(x => { windowAt(g, x, 0.7, 3.52); windowAt(g, x, 3.5, 3.5); });
  windowAt(g, -8, 8.45, 1.92, 0.8, 0.6);

  // Octagon bay with its own roof
  octagon(g, mats.brick, 2.45, 2.45, 2.6, -3.4, 0, 2.6);
  octagon(g, mats.cream, 2.4, 2.4, 3.8, -3.4, 2.6, 2.6);
  octagon(g, mats.trim, 2.65, 2.65, 0.25, -3.4, 6.4, 2.6);
  octagon(g, mats.green, 0.1, 2.75, 1.5, -3.4, 6.65, 2.6);
  [-4.05, -2.75].forEach(x => { windowAt(g, x, 0.7, 4.88, 0.6, 1.3); windowAt(g, x, 3.6, 4.83, 0.6, 1.7, true); });

  // Minaret
  octagon(g, mats.cream, 0.82, 0.95, 9, -3.7, 0, -0.2);
  octagon(g, mats.trim, 1.15, 0.9, 0.5, -3.7, 8.7, -0.2);
  octagon(g, mats.cream, 0.68, 0.76, 3.8, -3.7, 9.2, -0.2);
  octagon(g, mats.trim, 1, 0.75, 0.45, -3.7, 12.8, -0.2);
  octagon(g, mats.green, 0.02, 0.88, 3.1, -3.7, 13.25, -0.2);
  crescent(g, -3.7, 16.9, -0.2);

  // Entrance block
  block(g, 1.6, 0, 6.6, 8.3, 7);
  box(g, mats.brick, 4.2, 6.4, 0.3, 1.2, 0, 3.55);
  mesh(g, pointed(2.5, 5.3), mats.trim, 1.2, 0, 3.65);
  mesh(g, pointed(1.9, 4.8), mats.glass, 1.2, 0, 3.72);
  box(g, mats.trim, 1.9, 0.14, 0.2, 1.2, 2.5, 3.85);
  box(g, mats.trim, 0.08, 2.5, 0.2, 1.2, 0, 3.85);
  [3.6, 5, 6.4].forEach(y => box(g, mats.glass, 0.45, 0.45, 0.12, 4.15, y, 3.52));
  const sign = document.createElement('canvas');
  sign.width = 128; sign.height = 64;
  const s = sign.getContext('2d');
  s.fillStyle = '#fff'; s.font = '48px sans-serif'; s.textAlign = 'center';
  s.fillText('925', 64, 50);
  mesh(g, new THREE.PlaneGeometry(0.9, 0.45),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sign), transparent: true }), 1.2, 2.95, 3.96);

  // East wing
  block(g, 8.4, -0.3, 7, 6.4, 6);
  [6.2, 7.9, 9.6, 11].forEach(x => { windowAt(g, x, 0.7, 2.72, 0.7, 1.4); windowAt(g, x, 3.5, 2.68, 0.7, 1.4, true); });

  // Walkway, benches, lamp and trees
  box(g, mats.stone, 2.8, 0.08, 9, 1.2, 0, 8);
  box(g, mats.stone, 26, 0.06, 2, 1, 0, 11.5);
  [-0.9, 3.4].forEach(x => { box(g, mats.green, 1.4, 0.15, 0.5, x, 0.45, 4.7); box(g, mats.green, 1.4, 0.45, 0.12, x, 0.65, 4.45); });
  box(g, mats.wood, 0.14, 6.4, 0.14, 11.5, 0, 9.8);
  box(g, mats.trim, 0.8, 0.14, 0.3, 11.2, 6.4, 9.8);
  [[-11, 6, 1.2], [-7, 8, 0.9], [-1.6, 6.6, 1.05], [5.2, 5.4, 1.15], [9.2, 5.8, 1], [12.8, 3, 1.3], [13.5, -2, 1.5], [-13, 0, 1.1]]
    .forEach(t => tree(g, ...t));
  return g;
}

export function ground(radius = 19, x = 0) {
  const g = new THREE.Group();
  mesh(g, new THREE.CylinderGeometry(radius, radius - 0.4, 0.8, 72), mats.lawn, x, -0.42, 0);
  const ring = mesh(g, new THREE.TorusGeometry(radius + 0.6, 0.07, 8, 160), new THREE.MeshBasicMaterial({ color: '#f0c566' }), x, -0.5, 0);
  ring.rotation.x = Math.PI / 2;
  return g;
}

export function lights(scene) {
  const sky = new THREE.HemisphereLight('#dcebff', '#b59a78', 1.6);
  const sun = new THREE.DirectionalLight('#ffe3b8', 2.6);
  sun.position.set(18, 26, 22);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38 });
  sun.shadow.bias = -0.0004;
  scene.add(sky, sun);
  return () => {
    const theme = document.documentElement.dataset.theme;
    const night = theme === 'night';
    sky.intensity = night ? 0.45 : 1.6;
    sun.intensity = night ? 0.6 : 2.6;
    sun.color.set(night ? '#9db4ff' : theme === 'sunset' ? '#ffad6b' : '#ffe3b8');
    mats.glass.emissiveIntensity = night ? 0.9 : theme === 'sunset' ? 0.35 : 0;
  };
}

export function renderer(canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  r.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  return r;
}