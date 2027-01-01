// Every key is its own object so it can light up.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
export { THREE };

function canvasMap(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const grain = (base, amount, size = 256) => canvasMap(size, size, g => {
  g.fillStyle = base; g.fillRect(0, 0, size, size);
  for (let i = 0; i < size * size / 4; i++) {
    g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${Math.random() * amount})`;
    g.fillRect(Math.random() * size, Math.random() * size, 1.5, 1.5);
  }
});

function rounded(w, h, r, path = new THREE.Shape()) {
  const x = w / 2, y = h / 2;
  path.moveTo(-x + r, -y);
  path.lineTo(x - r, -y); path.quadraticCurveTo(x, -y, x, -y + r);
  path.lineTo(x, y - r); path.quadraticCurveTo(x, y, x - r, y);
  path.lineTo(-x + r, y); path.quadraticCurveTo(-x, y, -x, y - r);
  path.lineTo(-x, -y + r); path.quadraticCurveTo(-x, -y, -x + r, -y);
  return path;
}

export function doorStation({ wall = true } = {}) {
  const g = new THREE.Group();
  g.name = 'door_station';
  const std = (color, roughness, metalness, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  const powder = grain('#ffffff', 0.25);
  powder.wrapS = powder.wrapT = THREE.RepeatWrapping;
  const plate = std('#4a4e53', 0.55, 0.45, { map: powder });
  const body = std('#44484d', 0.5, 0.45, { map: powder });
  const dark = std('#101214', 0.6, 0.2);
  const chrome = std('#cfd6da', 0.12, 1);
  const glass = new THREE.MeshPhysicalMaterial({ color: '#030405', roughness: 0.08, clearcoat: 0.6, envMapIntensity: 0.15 });

  function add(geometry, material, x, y, z, name) {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    if (name) m.name = name;
    g.add(m);
    return m;
  }
  function slab(w, h, r, depth, material, x, y, z, name, hole) {
    const shape = rounded(w, h, r);
    if (hole) {
      const p = rounded(hole[0], hole[1], hole[2], new THREE.Path());
      p.curves.forEach(c => { c.v0 && (c.v0.y += hole[3]); c.v1 && (c.v1.y += hole[3]); c.v2 && (c.v2.y += hole[3]); });
      shape.holes.push(p);
    }
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 3, curveSegments: 12
    });
    return add(geometry, material, x, y, z, name);
  }
  // Flat printed decal
  function decal(w, h, x, y, z, paint, name, px = 256) {
    const map = canvasMap(px, Math.round(px * h / w), paint);
    return add(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }), x, y, z, name);
  }

  if (wall) {
    const stucco = grain('#c9ab8e', 0.3, 512);
    add(new THREE.BoxGeometry(5.2, 6.4, 0.3), std('#ffffff', 1, 0, { map: stucco, bumpMap: stucco, bumpScale: 3 }), 0, 0, -0.2, 'wall');
    add(new THREE.BoxGeometry(5.2, 0.035, 0.02), std('#6e5a49', 1, 0), 0, 0.72, -0.045, 'mortar_joint');
  }

  // Flush mount frame with an opening, then the station seated inside it
  slab(2.1, 3.62, 0.08, 0.14, plate, 0, 0, 0, 'mount_frame', [1.35, 2.56, 0.12, 0.1]);
  add(new THREE.BoxGeometry(1.36, 2.57, 0.04), dark, 0, 0.1, 0.02, 'recess');
  slab(1.29, 2.5, 0.11, 0.12, body, 0, 0.1, 0.04, 'station_body');
  const face = 0.186;

  // Speaker louvres
  for (let i = 0; i < 5; i++) {
    const y = 1.14 - i * 0.068;
    add(new THREE.BoxGeometry(0.46, 0.026, 0.012), dark, -0.27, y, face, `speaker_slot_${i + 1}`);
    add(new THREE.BoxGeometry(0.46, 0.012, 0.02), body, -0.27, y + 0.022, face + 0.004);
  }

  // Camera: housing ring, chrome trim, domed lens and iris
  const disc = (r, h, material, z, name) => {
    const m = add(new THREE.CylinderGeometry(r, r, h, 64), material, 0.31, 1.0, z, name);
    m.rotation.x = Math.PI / 2;
    return m;
  };
  disc(0.255, 0.04, dark, face + 0.015, 'camera_housing');
  add(new THREE.TorusGeometry(0.232, 0.022, 16, 64), body, 0.31, 1.0, face + 0.04, 'camera_collar');
  disc(0.165, 0.02, chrome, face + 0.04, 'camera_bezel');
  const dome = add(new THREE.SphereGeometry(0.15, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshPhysicalMaterial({ color: '#8fa0ad', roughness: 0.02, metalness: 0.9, clearcoat: 1 }),
    0.31, 1.0, face + 0.045, 'lens_dome');
  dome.rotation.x = Math.PI / 2;
  dome.scale.y = 0.62;
  add(new THREE.TorusGeometry(0.062, 0.009, 12, 48), dark, 0.31, 1.0, face + 0.125, 'iris_ring');
  add(new THREE.CircleGeometry(0.034, 32), std('#05070c', 0.05, 0.6), 0.31, 1.0, face + 0.141, 'pupil');

  // Glass touch panel
  slab(1.06, 1.82, 0.04, 0.02, glass, 0, -0.14, face - 0.012, 'touch_glass');
  const front = face + 0.037;

  const line = g2 => { g2.strokeStyle = '#aeb6ba'; g2.lineWidth = 9; g2.lineCap = g2.lineJoin = 'round'; };
  const handset = (c, x, y, s) => {
    c.save(); c.translate(x, y); c.scale(s, s);
    c.beginPath();
    c.moveTo(-28, -34); c.quadraticCurveTo(-44, -26, -36, -6); c.quadraticCurveTo(-16, 30, 14, 40);
    c.quadraticCurveTo(32, 46, 40, 30); c.lineTo(18, 16); c.lineTo(8, 24);
    c.quadraticCurveTo(-10, 14, -18, -6); c.lineTo(-9, -15); c.lineTo(-22, -36); c.closePath();
    c.stroke(); c.restore();
  };
  const arcs = (c, x, y, a, b, radii) => radii.forEach(r => { c.beginPath(); c.arc(x, y, r, a, b); c.stroke(); });

  decal(0.2, 0.2, -0.24, 0.48, front, c => { line(c); handset(c, 108, 140, 1.7); arcs(c, 140, 110, -1.5, 0, [35, 65]); }, 'icon_call');
  decal(0.2, 0.2, 0, 0.48, front, c => {
    line(c); c.beginPath(); c.arc(92, 110, 58, 2.3, 5.9); c.lineTo(160, 140); c.lineTo(138, 148);
    c.quadraticCurveTo(140, 200, 100, 190); c.lineTo(94, 225); c.stroke(); arcs(c, 160, 150, -0.8, 0.8, [35, 65]);
  }, 'icon_talk');
  decal(0.2, 0.2, 0.24, 0.48, front, c => {
    line(c); c.strokeRect(75, 40, 105, 175);
    c.beginPath(); c.moveTo(75, 40); c.lineTo(140, 75); c.lineTo(140, 240); c.lineTo(75, 215); c.stroke();
    c.beginPath(); c.arc(122, 145, 6, 0, 7); c.stroke();
  }, 'icon_door');

  add(new THREE.BoxGeometry(0.7, 0.022, 0.006), new THREE.MeshBasicMaterial({ color: '#ff4438', toneMapped: false }),
    0, 0.31, front, 'status_bar');

  // Keys
  const keys = {};
  ['123', '456', '789', '*0#'].forEach((row, j) => [...row].forEach((label, i) => {
    const x = (i - 1) * 0.255, y = 0.1 - j * 0.23;
    const draw = lit => c => {
      if (lit) {
        c.fillStyle = '#ffd56a'; c.shadowColor = '#ffc02e'; c.shadowBlur = 30;
        c.beginPath(); c.roundRect(30, 30, 196, 182, 14); c.fill(); c.shadowBlur = 0;
      }
      c.strokeStyle = lit ? '#fff3cf' : '#8d969b'; c.lineWidth = 6;
      c.beginPath(); c.roundRect(30, 30, 196, 182, 14); c.stroke();
      c.fillStyle = lit ? '#1b1200' : '#e9eef0';
      c.font = `${label === '*' ? 170 : 118}px "Helvetica Neue", Arial, sans-serif`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(label, 128, label === '*' ? 152 : 126);
    };
    const key = decal(0.205, 0.195, x, y, front + 0.002, draw(false), `key_${label}`);
    const off = key.material.map, on = canvasMap(256, 243, draw(true));
    keys[label] = lit => { key.material.map = lit ? on : off; };
  }));

  // Call button and accessibility marks
  add(new THREE.TorusGeometry(0.165, 0.009, 12, 72), chrome, 0, -0.84, front, 'call_ring');
  decal(0.2, 0.2, 0, -0.84, front, c => { line(c); handset(c, 128, 128, 1.5); }, 'call_icon');
  decal(0.16, 0.16, -0.36, -0.93, front, c => {
    line(c); c.beginPath(); c.arc(120, 100, 55, 2.8, 6.8); c.quadraticCurveTo(150, 170, 115, 215); c.stroke();
    arcs(c, 120, 105, 3.6, 6, [25]); c.font = 'bold 70px sans-serif'; c.fillStyle = '#aeb6ba'; c.fillText('T', 180, 235);
  }, 'icon_hearing_loop');
  decal(0.24, 0.14, 0.34, -0.93, front, c => {
    line(c); arcs(c, 20, 75, -0.8, 0.8, [30, 60, 90]);
    c.beginPath(); c.moveTo(130, 75); c.lineTo(180, 30); c.lineTo(235, 75); c.lineTo(180, 122); c.closePath(); c.stroke();
  }, 'icon_card_reader');

  // Microphone holes, sensor window and the funding label
  [-0.5, 0.5].forEach(x => add(new THREE.CircleGeometry(0.012, 16), dark, x, -1.09, face + 0.002, 'mic_hole'));
  add(new THREE.BoxGeometry(0.11, 0.04, 0.012), dark, -0.3, -1.08, face, 'sensor_window');
  decal(0.98, 0.34, 0.03, -1.47, 0.17, (c, w, h) => {
    c.fillStyle = '#f4f4ef'; c.beginPath(); c.roundRect(0, 0, w, h, 24); c.fill();
    c.fillStyle = '#24272b'; c.textAlign = 'center'; c.font = '600 36px sans-serif';
    ['This equipment was purchased', 'with funds provided by the U.S.', 'Department of Homeland Security']
      .forEach((t, i) => c.fillText(t, w / 2, 48 + i * 52, w - 30));
  }, 'funding_label', 512);

  g.userData.keys = keys;
  return g;
}