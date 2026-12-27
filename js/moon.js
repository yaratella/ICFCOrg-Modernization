// Photographic moon showing the real phase and tilt over Fort Collins
const LAT = 40.585, LON = -105.084, R = Math.PI / 180, E = 23.4397 * R;
const { sin, cos, tan, atan2, asin, acos, abs, sqrt, round, max, min, PI } = Math;

const equ = (l, b) => ({
  ra: atan2(sin(l) * cos(E) - tan(b) * sin(E), cos(l)),
  dec: asin(sin(b) * cos(E) + cos(b) * sin(E) * sin(l))
});

function moonNow() {
  const d = Date.now() / 864e5 + 2440587.5 - 2451545;
  const M = R * (357.5291 + 0.98560028 * d);
  const s = equ(M + R * (1.9148 * sin(M) + 0.02 * sin(2 * M) + 282.9372), 0);
  const a = R * (134.963 + 13.064993 * d);
  const m = equ(R * (218.316 + 13.176396 * d + 6.289 * sin(a)),
    R * 5.128 * sin(R * (93.272 + 13.22935 * d)));
  const dr = s.ra - m.ra;
  const phi = acos(sin(s.dec) * sin(m.dec) + cos(s.dec) * cos(m.dec) * cos(dr));
  const inc = atan2(149598000 * sin(phi), 385001 - 20905 * cos(a) - 149598000 * cos(phi));
  const limb = atan2(cos(s.dec) * sin(dr),
    sin(s.dec) * cos(m.dec) - cos(s.dec) * sin(m.dec) * cos(dr));
  const H = R * (280.16 + 360.9856235 * d + LON) - m.ra;
  const par = atan2(sin(H), tan(LAT * R) * cos(m.dec) - sin(m.dec) * cos(H));
  return { inc, lit: (1 + cos(inc)) / 2, waxing: limb < 0, tilt: par - limb - PI / 2 };
}

const canvas = document.querySelector('#sky');
const c = canvas.getContext('2d');
const S = 640, RAD = 220, D = RAD * 2;
canvas.width = canvas.height = S;
const disc = document.createElement('canvas');
disc.width = disc.height = D;

const photo = new Image();
let surface;
photo.onload = () => {
  const t = document.createElement('canvas');
  t.width = photo.width; t.height = photo.height;
  const g = t.getContext('2d');
  g.drawImage(photo, 0, 0);
  surface = g.getImageData(0, 0, t.width, t.height);
  draw();
};
photo.src = '/images/moon.jpg';

function draw() {
  const info = moonNow();
  const g = disc.getContext('2d');
  const img = g.createImageData(D, D);
  const night = document.documentElement.dataset.theme === 'night';
  const cosT = cos(info.tilt), sinT = sin(info.tilt);
  const sx = sin(info.inc), sz = cos(info.inc);
  for (let j = 0; j < D; j++) {
    for (let i = 0; i < D; i++) {
      const x = (i - RAD) / RAD, y = (j - RAD) / RAD, q = x * x + y * y;
      if (q > 1) continue;
      const z = sqrt(1 - q);
      // Wrap the photo round the ball, then light it from the sun's side
      const u = atan2(x, z) / (2 * PI) + 0.5, v = asin(y) / PI + 0.5;
      const k = (min(surface.height - 1, v * surface.height | 0) * surface.width
        + min(surface.width - 1, u * surface.width | 0)) * 4;
      const facing = (x * cosT + y * sinT) * sx + z * sz;
      const light = facing > 0 ? min(1.15, 2 * facing / (facing + z + 0.001)) * min(1, facing * 7) : 0;
      const shine = night ? 0.09 : 0.05;
      const value = surface.data[k] / 255;
      const tone = min(255, 255 * min(1, value * 1.45) ** 0.9 * (light + shine));
      const alpha = night ? 1 : min(1, 0.12 + light * 2.5);
      img.data.set([tone, tone * 0.98, tone * 0.93, alpha * min(1, (1 - sqrt(q)) * RAD * 0.7) * 255], (j * D + i) * 4);
    }
  }
  g.putImageData(img, 0, 0);

  c.clearRect(0, 0, S, S);
  const halo = c.createRadialGradient(S / 2, S / 2, RAD * 0.9, S / 2, S / 2, S / 2);
  halo.addColorStop(0, `rgba(255,246,222,${0.1 + info.lit * 0.28})`);
  halo.addColorStop(1, 'rgba(255,246,222,0)');
  c.fillStyle = halo;
  c.fillRect(0, 0, S, S);
  c.drawImage(disc, S / 2 - RAD, S / 2 - RAD);

  const n = info.lit, side = info.waxing ? 'Waxing ' : 'Waning ';
  const name = n < 0.02 ? 'New moon' : n > 0.98 ? 'Full moon'
    : abs(n - 0.5) < 0.04 ? (info.waxing ? 'First quarter' : 'Last quarter')
    : side + (n < 0.5 ? 'crescent' : 'gibbous');
  const label = `${name} · ${round(n * 100)}% lit`;
  document.querySelector('#phase').textContent = label;
  canvas.setAttribute('aria-label', `Moon over Fort Collins: ${label}`);
}

addEventListener('themechange', () => surface && draw());
setInterval(() => surface && draw(), 600000);