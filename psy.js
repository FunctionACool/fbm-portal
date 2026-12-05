// Fond animé « psychédélique » de l'écran de connexion :
// le logo au centre, des ondes en losange qui s'en échappent, couleurs bleu → violet → cyan.
// Activé avec ?fond=psy (aperçu). Respecte « réduire les animations ».

const logo = new Image();
logo.src = 'img/logo-mark-white.png';
const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let started = false;

function frame(ms) {
  const c = document.querySelector('canvas.psy');
  if (c) draw(c, still ? 4 : ms / 1000);
  if (!still || !c) requestAnimationFrame(frame);
}

function draw(c, t) {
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

export function startPsy() {
  if (started) return;
  started = true;
  if (still) logo.onload = () => requestAnimationFrame(frame);
  requestAnimationFrame(frame);
}
