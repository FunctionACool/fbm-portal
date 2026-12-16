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

// Performance d'un exercice, séance par séance (poids convertis dans l'unité la plus utilisée)
//   top  : charge la plus lourde      e1rm : 1RM estimé (Epley : poids × (1 + reps/30))
//   vol  : volume = Σ poids × reps    sets / reps : nombre de séries et total de répétitions
const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
export function progression(exercise, sets, sessions) {
  const mine = sets.filter((s) => same(s.exercise, exercise) && (num(s.weight) !== null || num(s.reps) !== null));
  if (!mine.length) return { unit: 'lb', points: [] };
  const lbs = mine.filter((s) => s.unit === 'lb').length;
  const unit = lbs >= mine.length / 2 ? 'lb' : 'kg';
  const conv = (s) => { const w = num(s.weight); if (w === null) return null; return s.unit === unit ? w : unit === 'kg' ? w * 0.4536 : w / 0.4536; };
  const by = {};
  mine.forEach((s) => {
    const w = conv(s), r = num(s.reps);
    const p = by[s.session_id] || (by[s.session_id] = { top: null, reps: null, e1rm: null, vol: 0, sets: 0, totalReps: 0 });
    p.sets += 1; p.totalReps += r || 0;
    if (w !== null) {
      if (p.top === null || w > p.top || (w === p.top && (r || 0) > (p.reps || 0))) { p.top = w; p.reps = r; }
      const e = r ? (r === 1 ? w : w * (1 + r / 30)) : null;
      if (e !== null && (p.e1rm === null || e > p.e1rm)) p.e1rm = e;
      p.vol += w * (r || 0);
    }
  });
  const date = Object.fromEntries(sessions.map((x) => [x.id, x.session_date]));
  const r1 = (v) => (v === null ? null : Math.round(v * 10) / 10);
  const points = Object.entries(by).filter(([id]) => date[id]).map(([id, v]) => ({
    sid: id, date: date[id], w: r1(v.top), top: r1(v.top), reps: v.reps, e1rm: r1(v.e1rm), vol: Math.round(v.vol), sets: v.sets, totalReps: v.totalReps,
  })).sort((a, b) => a.date.localeCompare(b.date));
  return { unit, points };
}

export const METRICS = {
  top: { fr: 'Charge max', en: 'Top weight', short: { fr: 'Charge', en: 'Weight' } },
  e1rm: { fr: '1RM estimé', en: 'Estimated 1RM', short: { fr: '1RM est.', en: 'Est. 1RM' } },
  vol: { fr: 'Volume', en: 'Volume', short: { fr: 'Volume', en: 'Volume' } },
  totalReps: { fr: 'Répétitions', en: 'Reps', short: { fr: 'Reps', en: 'Reps' } },
};
const metricUnit = (m, unit, lang) => (m === 'totalReps' ? (lang === 'en' ? 'reps' : 'reps') : unit);
const fmtN = (v, m) => (v === null || v === undefined ? '—' : m === 'vol' ? Math.round(v).toLocaleString('fr-CA') : fmtW(v));

// Graphique SVG (ligne + points) pour la mesure choisie
export function progressChart(allPoints, unit, lang = 'fr', metric = 'top') {
  const points = allPoints.filter((p) => p[metric] !== null && p[metric] !== undefined && !(metric === 'vol' && p.vol === 0));
  if (!points.length) return `<p class="muted small" style="margin:0">${lang === 'en' ? 'Not enough data for this measure.' : 'Pas assez de données pour cette mesure.'}</p>`;
  const u = metricUnit(metric, unit, lang);
  const W = 340, H = 170, pl = 40, pr = 12, pt = 18, pb = 28;
  const ws = points.map((p) => p[metric]);
  let lo = Math.min(...ws), hi = Math.max(...ws);
  if (lo === hi) { lo -= Math.max(1, lo * 0.1); hi += Math.max(1, hi * 0.1); }
  const pad = (hi - lo) * 0.15; lo = Math.max(0, lo - pad); hi += pad;
  const X = (i) => points.length === 1 ? (pl + W - pr) / 2 : pl + (i * (W - pl - pr)) / (points.length - 1);
  const Y = (w) => pt + (1 - (w - lo) / (hi - lo)) * (H - pt - pb);
  const loc = lang === 'en' ? 'en-CA' : 'fr-CA';
  const d = (s) => new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short' }).format(parseYmd(s));
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(p[metric]).toFixed(1)}`).join(' ');
  const area = `${path} L${X(points.length - 1).toFixed(1)},${H - pb} L${X(0).toFixed(1)},${H - pb} Z`;
  const tk = (v) => (hi >= 1000 ? `${Math.round(v / 100) / 10}k` : Math.round(v));
  const ticks = [lo, (lo + hi) / 2, hi].map((v) => `<text x="${pl - 6}" y="${Y(v) + 4}" text-anchor="end" class="ax">${tk(v)}</text><line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" class="grid"/>`).join('');
  const show = points.length <= 8 ? points.map((_, i) => i) : [0, Math.floor(points.length / 2), points.length - 1];
  const anc = (i) => (points.length === 1 ? 'middle' : i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle');
  const labels = show.map((i) => `<text x="${X(i)}" y="${H - 8}" text-anchor="${anc(i)}" class="ax">${d(points[i].date)}</text>`).join('');
  const best = Math.max(...ws);
  const dots = points.map((p, i) => `<circle cx="${X(i)}" cy="${Y(p[metric])}" r="${i === points.length - 1 ? 5.5 : 4}" class="pt${i === points.length - 1 ? ' last' : ''}${p[metric] === best ? ' best' : ''}"><title>${d(p.date)} : ${fmtN(p[metric], metric)} ${u}${metric === 'top' && p.reps ? ` × ${p.reps}` : ''}</title></circle>`).join('');
  const label = `${METRICS[metric][lang === 'en' ? 'en' : 'fr']} · ${fmtN(points[points.length - 1][metric], metric)} ${u}`;
  return `<svg class="pchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">
    <defs><linearGradient id="pfill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#146afb" stop-opacity=".28"/><stop offset="1" stop-color="#146afb" stop-opacity="0"/></linearGradient></defs>
    ${ticks}<path d="${area}" fill="url(#pfill)"/><path d="${path}" class="ln"/>${dots}${labels}</svg>`;
}

// Bloc complet : choix de la mesure + chiffres clés + graphique
export function perfPanel(prog, metric = 'top', lang = 'fr') {
  const en = lang === 'en';
  const pts = prog.points.filter((p) => p[metric] !== null && p[metric] !== undefined);
  const u = metricUnit(metric, prog.unit, lang);
  const seg = `<div class="segbtns pmetric" role="group" aria-label="${en ? 'Measure' : 'Mesure'}">${Object.keys(METRICS).map((k) => `<button type="button" data-pmetric="${k}" aria-pressed="${k === metric}">${METRICS[k].short[en ? 'en' : 'fr']}</button>`).join('')}</div>`;
  let stats = '';
  if (pts.length) {
    const first = pts[0][metric], last = pts[pts.length - 1][metric];
    const best = Math.max(...pts.map((p) => p[metric]));
    const bestP = pts.find((p) => p[metric] === best);
    const pct = first ? Math.round(((last - first) / first) * 100) : 0;
    const loc = en ? 'en-CA' : 'fr-CA';
    const dd = (s) => new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short' }).format(parseYmd(s));
    stats = `<div class="pstats">
      <div><span>${en ? 'Record' : 'Record'}</span><strong>${fmtN(best, metric)} <small>${u}</small></strong><em>${dd(bestP.date)}</em></div>
      <div><span>${en ? 'Last' : 'Dernière'}</span><strong>${fmtN(last, metric)} <small>${u}</small></strong><em>${dd(pts[pts.length - 1].date)}</em></div>
      <div><span>${en ? 'Change' : 'Évolution'}</span><strong class="${pct >= 0 ? 'up' : 'down'}">${pts.length > 1 ? `${pct >= 0 ? '+' : ''}${pct} %` : '—'}</strong><em>${en ? 'since' : 'depuis le'} ${dd(pts[0].date)}</em></div>
      <div><span>${en ? 'Sessions' : 'Séances'}</span><strong>${pts.length}</strong><em>${en ? 'logged' : 'notées'}</em></div></div>`;
  }
  const help = {
    top: en ? 'Heaviest weight lifted in the session.' : 'La charge la plus lourde soulevée dans la séance.',
    e1rm: en ? 'Estimated max for 1 rep, from weight and reps (Epley).' : 'Charge maximale estimée pour 1 répétition, calculée avec le poids et les répétitions (Epley).',
    vol: en ? 'Total work: weight × reps, all sets added.' : 'Travail total : poids × répétitions, toutes les séries additionnées.',
    totalReps: en ? 'Total reps across all sets.' : 'Total des répétitions de toutes les séries.',
  }[metric];
  return `${seg}<p class="small muted" style="margin:0">${help}</p>${stats}${progressChart(prog.points, prog.unit, lang, metric)}`;
}

export const fmtMetric = fmtN;

// Liste des exercices déjà notés, du plus fréquent au moins fréquent
export function exerciseNames(sets) {
  const c = {};
  sets.forEach((s) => { const k = s.exercise.trim(); if (k) c[k] = (c[k] || 0) + 1; });
  return Object.keys(c).sort((a, b) => c[b] - c[a] || a.localeCompare(b));
}

export const COMMON_LIFTS = ['Développé couché (press de banca)', 'Squat', 'Soulevé de terre', 'Développé militaire', 'Rowing barre', 'Tirage vertical', 'Tractions', 'Hip thrust', 'Fentes', 'Presse à cuisses', 'Développé incliné haltères', 'Rowing haltère', 'Curl biceps', 'Extension triceps', 'Leg curl', 'Leg extension', 'Mollets debout', 'Face pull', 'Goblet squat', 'Kettlebell swing'];
