// Fond animé « psychédélique » de l'écran de connexion :
// le logo au centre, des ondes en losange qui s'en échappent, couleurs bleu → violet → cyan.
// Activé avec ?fond=psy (aperçu). Respecte « réduire les animations ».

const logo = new Image();
logo.src = 'img/logo-mark-white.png';
const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let started = false;
let STYLE = 'psy';

function frame(ms) {
  const c = document.querySelector('canvas.psy');
  if (c) (DRAW[STYLE] || drawOnde)(c, still ? 4 : ms / 1000);
  if (!still || !c) requestAnimationFrame(frame);
}

function drawOnde(c, t) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = c.clientWidth, h = c.clientHeight;
  if (!w || !h) return;
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
  }
  const g = c.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cx = w / 2, cy = Math.min(h * 0.17, 170);
  const maxR = Math.hypot(w, h) * 0.75;

  g.fillStyle = '#07080d';
  g.fillRect(0, 0, w, h);

  // Halo central (« iris ») qui respire
  const hueC = 222 + 26 * Math.sin(t * 0.35);
  const glow = g.createRadialGradient(cx, cy, 0, cx, cy, maxR * 0.55);
  glow.addColorStop(0, `hsla(${hueC}, 95%, 58%, ${0.42 + 0.1 * Math.sin(t * 0.8)})`);
  glow.addColorStop(0.35, `hsla(${hueC + 40}, 80%, 40%, .18)`);
  glow.addColorStop(1, 'hsla(250, 60%, 10%, 0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);

  // Ondes en losange (deux familles légèrement décalées → effet moiré)
  g.lineJoin = 'round';
  g.globalCompositeOperation = 'lighter';
  const N = 18;
  for (let fam = 0; fam < 2; fam++) {
    for (let k = 0; k < N; k++) {
      const p = ((k / N) + t * (0.045 + fam * 0.012)) % 1;
      const r = 18 + p * maxR;
      const a = Math.pow(1 - p, 1.6) * (fam ? 0.3 : 0.75);
      const hue = 215 + 70 * Math.sin(p * 7 + t * 0.5 + fam * 1.7);
      const twist = Math.PI / 4 + 0.22 * Math.sin(t * 0.25 + p * 4 + fam * 2);
      g.strokeStyle = `hsla(${hue}, 95%, ${55 + 15 * fam}%, ${a})`;
      g.lineWidth = 0.7 + 2.6 * (1 - p);
      g.beginPath();
      // losange légèrement ondulé : 4 sommets + points intermédiaires déformés
      const steps = 48;
      for (let i = 0; i <= steps; i++) {
        const u = (i / steps) * 4;              // 0..4 le long des 4 côtés
        const side = Math.floor(u) % 4, f = u - Math.floor(u);
        const ang0 = twist + side * Math.PI / 2, ang1 = ang0 + Math.PI / 2;
        let x = (1 - f) * Math.cos(ang0) + f * Math.cos(ang1);
        let y = (1 - f) * Math.sin(ang0) + f * Math.sin(ang1);
        const wob = 1 + 0.018 * Math.sin(i * 0.5 + t * 1.2 + p * 6);
        x = cx + x * r * wob; y = cy + y * r * wob;
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
    }
  }
  g.globalCompositeOperation = 'source-over';

  // Logo au centre, avec une lueur qui change de couleur
  if (logo.complete && logo.naturalWidth) {
    const lw = Math.min(w * 0.24, 96), lh = lw * logo.naturalHeight / logo.naturalWidth;
    const s = 1 + 0.03 * Math.sin(t * 1.2);
    g.save();
    g.shadowColor = `hsla(${hueC + 20}, 100%, 65%, .9)`;
    g.shadowBlur = 34 + 10 * Math.sin(t * 1.2);
    g.translate(cx, cy); g.scale(s, s);
    g.drawImage(logo, -lw / 2, -lh / 2, lw, lh);
    g.restore();
  }
}


// ---------- Outils communs ----------
function setup(c) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = c.clientWidth, h = c.clientHeight;
  if (!w || !h) return null;
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
  }
  const g = c.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { g, w, h, cx: w / 2, cy: Math.min(h * 0.17, 170) };
}

function drawLogo(g, cx, cy, w, t, hue) {
  if (!(logo.complete && logo.naturalWidth)) return;
  const lw = Math.min(w * 0.24, 96), lh = lw * logo.naturalHeight / logo.naturalWidth;
  const s = 1 + 0.03 * Math.sin(t * 1.2);
  g.save();
  g.shadowColor = `hsla(${hue}, 100%, 65%, .9)`;
  g.shadowBlur = 30 + 10 * Math.sin(t * 1.2);
  g.translate(cx, cy); g.scale(s, s);
  g.drawImage(logo, -lw / 2, -lh / 2, lw, lh);
  g.restore();
}

// Palette : encre → bleu logo → violet → turquoise
const PAL = [[7, 8, 13], [17, 28, 61], [20, 106, 251], [120, 70, 240], [40, 210, 230], [17, 28, 61], [7, 8, 13]];
function pal(x) {
  x = ((x % 1) + 1) % 1 * (PAL.length - 1);
  const i = Math.floor(x), f = x - i, a = PAL[i], b = PAL[i + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

// ---------- « Iris » : matière liquide irisée, en anneaux autour du logo ----------
let irisBuf = null;
function drawIris(c, t) {
  const S = setup(c); if (!S) return;
  const { g, w, h, cx, cy } = S;
  const k = 5; // résolution réduite puis agrandie (lisse et léger)
  const bw = Math.ceil(w / k), bh = Math.ceil(h / k);
  if (!irisBuf || irisBuf.width !== bw || irisBuf.height !== bh) {
    irisBuf = document.createElement('canvas'); irisBuf.width = bw; irisBuf.height = bh;
  }
  const bg = irisBuf.getContext('2d');
  const img = bg.createImageData(bw, bh), d = img.data;
  const ccx = cx / k, ccy = cy / k;
  for (let y = 0; y < bh; y++) {
    for (let x = 0; x < bw; x++) {
      const dx = (x - ccx) / bw, dy = (y - ccy) / bw;
      const r = Math.sqrt(dx * dx + dy * dy), a = Math.atan2(dy, dx);
      // distorsion douce du domaine (effet huile sur l'eau)
      const wx = dx + 0.08 * Math.sin(dy * 9 + t * 0.4) + 0.05 * Math.sin(a * 3 + t * 0.3);
      const wy = dy + 0.08 * Math.sin(dx * 8 - t * 0.35);
      const rr = Math.sqrt(wx * wx + wy * wy);
      let v = rr * 2.4 - t * 0.07 + 0.12 * Math.sin(a * 6 + rr * 10 - t * 0.6);
      const col = pal(v);
      const fade = Math.max(0, Math.min(1, 1.25 - (y / bh) * 1.6)); // s'éteint vers le bas
      const core = Math.min(1, r * 9); // centre plus sombre derrière le logo
      const m = fade * (0.35 + 0.65 * core);
      const o = (y * bw + x) * 4;
      d[o] = 7 + (col[0] - 7) * m; d[o + 1] = 8 + (col[1] - 8) * m; d[o + 2] = 13 + (col[2] - 13) * m; d[o + 3] = 255;
    }
  }
  bg.putImageData(img, 0, 0);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(irisBuf, 0, 0, w, h);
  drawLogo(g, cx, cy, w, t, 225 + 30 * Math.sin(t * 0.3));
}

// ---------- « Flux » : fils de lumière qui tournent autour du logo ----------
let parts = null, lastT = 0;
function drawFlux(c, t) {
  const S = setup(c); if (!S) return;
  const { g, w, h, cx, cy } = S;
  if (!parts || parts.w !== w) {
    parts = Array.from({ length: 520 }, () => ({ x: Math.random() * w, y: Math.random() * h * 0.75, life: Math.random() * 200 }));
    parts.w = w;
    g.fillStyle = '#07080d'; g.fillRect(0, 0, w, h);
  }
  const dt = Math.min(0.05, Math.max(0.001, t - lastT)); lastT = t;
  // traînées : on efface doucement l'image précédente
  g.fillStyle = still ? '#07080d' : 'rgba(7, 8, 13, 0.06)';
  g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'lighter';
  g.lineWidth = 1.3;
  const steps = still ? 60 : 1;
  for (let s = 0; s < steps; s++) {
    for (const p of parts) {
      const dx = p.x - cx, dy = p.y - cy, r = Math.hypot(dx, dy) + 1;
      // tourbillon autour du logo + ondulation
      const ang = Math.atan2(dy, dx) + Math.PI / 2 + 0.35 * Math.sin(r * 0.02 - t * 0.6) + 0.25 * Math.sin(p.y * 0.01 + t * 0.4);
      const sp = 40 + 60 * Math.exp(-r / 220);
      const nx = p.x + Math.cos(ang) * sp * dt * (still ? 1.5 : 1), ny = p.y + Math.sin(ang) * sp * dt * (still ? 1.5 : 1) - 4 * dt;
      const hue = 215 + 55 * Math.sin(r * 0.012 - t * 0.5);
      const alpha = 0.8 * Math.max(0, 1 - ny / (h * 0.72));
      g.strokeStyle = `hsla(${hue}, 95%, 60%, ${alpha})`;
      g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(nx, ny); g.stroke();
      p.x = nx; p.y = ny; p.life -= 1;
      if (p.life < 0 || nx < -10 || nx > w + 10 || ny < -10 || ny > h * 0.8 || r < 30) {
        p.x = Math.random() * w; p.y = Math.random() * h * 0.75; p.life = 120 + Math.random() * 200;
      }
    }
  }
  g.globalCompositeOperation = 'source-over';
  const glow = g.createRadialGradient(cx, cy, 0, cx, cy, 90);
  glow.addColorStop(0, 'rgba(7, 8, 13, .9)'); glow.addColorStop(1, 'rgba(7, 8, 13, 0)');
  g.fillStyle = glow; g.fillRect(cx - 90, cy - 90, 180, 180);
  drawLogo(g, cx, cy, w, t, 215 + 40 * Math.sin(t * 0.4));
}

const DRAW = { psy: drawOnde, iris: drawIris, flux: drawFlux };

export function startPsy(style = 'psy') {
  if (started) return;
  started = true;
  STYLE = style;
  if (still) logo.onload = () => requestAnimationFrame(frame);
  requestAnimationFrame(frame);
}
