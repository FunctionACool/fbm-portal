// Calendrier mensuel des séances et graphique de progression des charges (client et coach)

const z = (n) => String(n).padStart(2, '0');
export const ymd = (d) => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
export const parseYmd = (s) => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const WD = { fr: ['L', 'M', 'M', 'J', 'V', 'S', 'D'], en: ['M', 'T', 'W', 'T', 'F', 'S', 'S'] };

// Grille d'un mois. sessions = [{ session_date }]. month = Date (1er du mois).
export function monthGrid(month, sessions, selected, lang = 'fr') {
  const y = month.getFullYear(), m = month.getMonth();
  const loc = lang === 'en' ? 'en-CA' : 'fr-CA';
  const title = new Intl.DateTimeFormat(loc, { month: 'long', year: 'numeric' }).format(month);
  const today = ymd(new Date());
  const count = {};
  sessions.forEach((s) => { count[s.session_date] = (count[s.session_date] || 0) + 1; });
  const first = (new Date(y, m, 1).getDay() + 6) % 7;      // lundi = 0
  const days = new Date(y, m + 1, 0).getDate();
  let cells = '';
  for (let i = 0; i < first; i++) cells += '<span class="cal-cell empty" aria-hidden="true"></span>';
  for (let d = 1; d <= days; d++) {
    const key = `${y}-${z(m + 1)}-${z(d)}`;
    const n = count[key] || 0;
    const cls = ['cal-cell', n ? (key > today ? 'upcoming' : 'trained') : '', key === today ? 'today' : '', key === selected ? 'selected' : ''].join(' ');
    const label = new Intl.DateTimeFormat(loc, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(y, m, d));
    cells += `<button type="button" class="${cls}" data-cal-day="${key}" aria-label="${esc(label)}${n ? (lang === 'en' ? ', session' : ', séance') : ''}" ${key === selected ? 'aria-pressed="true"' : ''}><span>${d}</span>${n > 1 ? `<i>${n}</i>` : ''}</button>`;
  }
  return `<div class="cal">
    <div class="cal-head">
      <button type="button" class="cal-nav" data-cal-nav="-1" aria-label="${lang === 'en' ? 'Previous month' : 'Mois précédent'}">‹</button>
      <strong>${esc(title.charAt(0).toUpperCase() + title.slice(1))}</strong>
      <button type="button" class="cal-nav" data-cal-nav="1" aria-label="${lang === 'en' ? 'Next month' : 'Mois suivant'}">›</button></div>
    <div class="cal-grid">${WD[lang === 'en' ? 'en' : 'fr'].map((w) => `<span class="cal-wd" aria-hidden="true">${w}</span>`).join('')}${cells}</div>
    <div class="cal-legend"><span><i class="dot-t"></i>${lang === 'en' ? 'Training' : 'Entraînement'}</span><span><i class="dot-u"></i>${lang === 'en' ? 'Upcoming' : 'À venir'}</span></div>
  </div>`;
}

// Regroupe les séries d'une séance par exercice : [{ exercise, unit, sets: [...] }]
export function groupSets(sets) {
  const out = [];
  [...sets].sort((a, b) => a.sort - b.sort || a.set_no - b.set_no).forEach((s) => {
    let g = out.find((x) => x.exercise === s.exercise);
    if (!g) { g = { exercise: s.exercise, unit: s.unit, sets: [] }; out.push(g); }
    g.sets.push(s);
  });
  return out;
}

const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v));
export const fmtW = (w) => { const n = num(w); return n === null ? '—' : (Math.round(n * 10) / 10).toString().replace('.', ','); };

// Points de progression d'un exercice : charge max par séance (convertie dans l'unité la plus utilisée)
export function progression(exercise, sets, sessions) {
  const mine = sets.filter((s) => s.exercise.trim().toLowerCase() === exercise.trim().toLowerCase() && num(s.weight) !== null);
  if (!mine.length) return { unit: 'lb', points: [] };
  const lbs = mine.filter((s) => s.unit === 'lb').length;
  const unit = lbs >= mine.length / 2 ? 'lb' : 'kg';
  const conv = (s) => { const w = num(s.weight); return s.unit === unit ? w : unit === 'kg' ? w * 0.4536 : w / 0.4536; };
  const bySession = {};
  mine.forEach((s) => {
    const w = conv(s);
    const cur = bySession[s.session_id];
    if (!cur || w > cur.w || (w === cur.w && (s.reps || 0) > (cur.reps || 0))) bySession[s.session_id] = { w, reps: s.reps };
  });
  const date = Object.fromEntries(sessions.map((x) => [x.id, x.session_date]));
  const points = Object.entries(bySession).filter(([id]) => date[id]).map(([id, v]) => ({ date: date[id], w: Math.round(v.w * 10) / 10, reps: v.reps }))
    .sort((a, b) => a.date.localeCompare(b.date));
  return { unit, points };
}

// Graphique SVG simple (ligne + points), lisible sur téléphone
export function progressChart(points, unit, lang = 'fr') {
  if (!points.length) return '';
  const W = 340, H = 170, pl = 36, pr = 12, pt = 18, pb = 28;
  const ws = points.map((p) => p.w);
  let lo = Math.min(...ws), hi = Math.max(...ws);
  if (lo === hi) { lo -= 5; hi += 5; }
  const pad = (hi - lo) * 0.15; lo = Math.max(0, lo - pad); hi += pad;
  const X = (i) => points.length === 1 ? (pl + W - pr) / 2 : pl + (i * (W - pl - pr)) / (points.length - 1);
  const Y = (w) => pt + (1 - (w - lo) / (hi - lo)) * (H - pt - pb);
  const loc = lang === 'en' ? 'en-CA' : 'fr-CA';
  const d = (s) => new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short' }).format(parseYmd(s));
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(p.w).toFixed(1)}`).join(' ');
  const area = `${path} L${X(points.length - 1).toFixed(1)},${H - pb} L${X(0).toFixed(1)},${H - pb} Z`;
  const ticks = [lo, (lo + hi) / 2, hi].map((v) => `<text x="${pl - 6}" y="${Y(v) + 4}" text-anchor="end" class="ax">${Math.round(v)}</text><line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" class="grid"/>`).join('');
  const show = points.length <= 8 ? points.map((_, i) => i) : [0, Math.floor(points.length / 2), points.length - 1];
  const labels = show.map((i) => `<text x="${X(i)}" y="${H - 8}" text-anchor="middle" class="ax">${d(points[i].date)}</text>`).join('');
  const dots = points.map((p, i) => `<circle cx="${X(i)}" cy="${Y(p.w)}" r="${i === points.length - 1 ? 5.5 : 4}" class="pt${i === points.length - 1 ? ' last' : ''}"><title>${d(p.date)} : ${fmtW(p.w)} ${unit}${p.reps ? ` × ${p.reps}` : ''}</title></circle>`).join('');
  const lastP = points[points.length - 1];
  const first = points[0];
  const delta = Math.round((lastP.w - first.w) * 10) / 10;
  const summary = lang === 'en'
    ? `Top weight ${fmtW(lastP.w)} ${unit}${points.length > 1 ? `, ${delta >= 0 ? '+' : ''}${fmtW(delta)} ${unit} since ${d(first.date)}` : ''}`
    : `Charge max ${fmtW(lastP.w)} ${unit}${points.length > 1 ? `, ${delta >= 0 ? '+' : ''}${fmtW(delta)} ${unit} depuis le ${d(first.date)}` : ''}`;
  return `<svg class="pchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(summary)}">
    <defs><linearGradient id="pfill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#146afb" stop-opacity=".28"/><stop offset="1" stop-color="#146afb" stop-opacity="0"/></linearGradient></defs>
    ${ticks}<path d="${area}" fill="url(#pfill)"/><path d="${path}" class="ln"/>${dots}${labels}</svg>
    <p class="pchart-sum"><strong>${fmtW(lastP.w)} ${unit}</strong>${points.length > 1 ? ` <span class="${delta >= 0 ? 'up' : 'down'}">${delta >= 0 ? '▲' : '▼'} ${delta >= 0 ? '+' : ''}${fmtW(delta)} ${unit}</span>` : ''}</p>`;
}

// Liste des exercices déjà notés, du plus fréquent au moins fréquent
export function exerciseNames(sets) {
  const c = {};
  sets.forEach((s) => { const k = s.exercise.trim(); if (k) c[k] = (c[k] || 0) + 1; });
  return Object.keys(c).sort((a, b) => c[b] - c[a] || a.localeCompare(b));
}

export const COMMON_LIFTS = ['Développé couché (press de banca)', 'Squat', 'Soulevé de terre', 'Développé militaire', 'Rowing barre', 'Tirage vertical', 'Tractions', 'Hip thrust', 'Fentes', 'Presse à cuisses', 'Développé incliné haltères', 'Rowing haltère', 'Curl biceps', 'Extension triceps', 'Leg curl', 'Leg extension', 'Mollets debout', 'Face pull', 'Goblet squat', 'Kettlebell swing'];
