// Outils partagés pour les entraînements (client et coach)

// Durée lisible : 75 → « 1 min 15 s », 3700 → « 1 h 01 min »
export function fmtDur(sec, short = false) {
  sec = Math.max(0, Math.round(sec || 0));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  if (short) return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
  if (h) return `${h} h ${String(m).padStart(2, '0')} min`;
  if (m) return s ? `${m} min ${String(s).padStart(2, '0')} s` : `${m} min`;
  return `${s} s`;
}

// Écart avec la fois précédente : « −1 min 12 s » (plus rapide) ou « +20 s »
export function fmtDelta(sec) {
  if (!sec) return '=';
  return (sec < 0 ? '−' : '+') + fmtDur(Math.abs(sec));
}

// Jour ISO (1 = lundi … 7 = dimanche) d'une date AAAA-MM-JJ ou d'un objet Date
export function isoDay(d) {
  const x = typeof d === 'string' ? new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) : d;
  return ((x.getDay() + 6) % 7) + 1;
}

function ymd(x) {
  const z = (n) => String(n).padStart(2, '0');
  return `${x.getFullYear()}-${z(x.getMonth() + 1)}-${z(x.getDate())}`;
}

// Avancement d'un plan : séances prévues, faites, semaine en cours, prévu aujourd'hui ?
export function planStats(cw, sessions) {
  const start = new Date(+cw.start_date.slice(0, 4), +cw.start_date.slice(5, 7) - 1, +cw.start_date.slice(8, 10));
  const days = new Set(cw.days || []);
  let planned = 0;
  for (let k = 0; k < cw.weeks * 7; k++) {
    const d = new Date(start); d.setDate(start.getDate() + k);
    if (days.has(isoDay(d))) planned++;
  }
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const end = new Date(start); end.setDate(start.getDate() + cw.weeks * 7 - 1);
  const mine = sessions.filter((s) => s.client_workout_id === cw.id);
  const week = Math.min(cw.weeks, Math.max(1, Math.floor((today - start) / 864e5 / 7) + 1));
  const doneToday = mine.some((s) => ymd(new Date(s.finished_at)) === ymd(today));
  const todayPlanned = today >= start && today <= end && days.has(isoDay(today));
  return { planned, done: mine.length, week, weeks: cw.weeks, todayPlanned, doneToday, ended: today > end, started: today >= start };
}

// Découpe un entraînement en étapes à suivre (travail / repos)
export function buildSteps(w, items) {
  const steps = [];
  const list = [...items].sort((a, b) => a.sort - b.sort);
  if (w.format === 'circuit') {
    const R = Math.max(1, w.rounds || 1);
    for (let r = 1; r <= R; r++) {
      const work = list.filter((x) => !x.is_rest);
      list.forEach((it, i) => {
        const nextWork = list.slice(i + 1).find((x) => !x.is_rest) || work[0];
        if (it.is_rest) {
          // ligne de repos (mode minuteur) ; on saute un repos final du dernier tour
          if (it.duration_sec && !(r === R && !list.slice(i + 1).some((x) => !x.is_rest))) {
            steps.push({ type: 'rest', sec: it.duration_sec, next: nextWork, label: it.name, color: it.color });
          }
          return;
        }
        steps.push({ type: 'work', item: it, round: r, rounds: R, pos: work.indexOf(it) + 1, count: work.length, color: it.color });
        if (it.rest_sec && i < list.length - 1) steps.push({ type: 'rest', sec: it.rest_sec, next: nextWork });
      });
      if (r < R && w.round_rest_sec) steps.push({ type: 'rest', sec: w.round_rest_sec, next: list[0], roundRest: true });
    }
  } else {
    list.forEach((it, i) => {
      const N = Math.max(1, it.sets || 1);
      // Posturo · rehab : « chaque côté » = côté gauche puis côté droit à chaque série
      const sides = w.format === 'rehab' && it.side === 'both' ? ['left', 'right'] : [null];
      for (let s = 1; s <= N; s++) {
        sides.forEach((sd) => steps.push({ type: 'work', item: it, set: s, sets: N, pos: i + 1, count: list.length, side: sd || it.side || '' }));
        const last = s === N && i === list.length - 1;
        if (it.rest_sec && !last) steps.push({ type: 'rest', sec: it.rest_sec, next: s < N ? it : list[i + 1] });
      }
    });
  }
  return steps;
}

// Côtés (Posturo · rehab)
export const SIDES = {
  fr: { '': '', both: 'chaque côté', left: 'côté gauche', right: 'côté droit', alt: 'en alternance' },
  en: { '': '', both: 'each side', left: 'left side', right: 'right side', alt: 'alternating' },
};
export const SIDE_STEP = { fr: { left: 'Côté gauche', right: 'Côté droit', alt: 'En alternance' }, en: { left: 'Left side', right: 'Right side', alt: 'Alternating' } };

// Résumé d'un exercice d'entraînement : « 3 × 12 · 20 kg · repos 60 s »
export function itemSummary(it, format, lang = 'fr') {
  if (it.is_rest) return fmtDur(it.duration_sec);
  const parts = [];
  const en = lang === 'en';
  const repsTxt = it.reps ? `${it.reps} ${en ? 'reps' : 'rép.'}` : '';
  const target = format === 'rehab' && it.reps && it.duration_sec ? `${repsTxt} · ${en ? 'hold' : 'tenir'} ${fmtDur(it.duration_sec)}`
    : it.duration_sec ? fmtDur(it.duration_sec) : repsTxt;
  if (format !== 'circuit' && it.sets > 1) parts.push(`${it.sets} × ${target || '—'}`);
  else if (target) parts.push(target);
  if (format === 'rehab' && it.side) parts.push(SIDES[en ? 'en' : 'fr'][it.side] || '');
  if (format === 'rehab' && it.tempo) parts.push(`tempo ${it.tempo}`);
  if (it.weight) parts.push(it.weight);
  if (it.rest_sec) parts.push(`${en ? 'rest' : 'repos'} ${fmtDur(it.rest_sec)}`);
  return parts.filter(Boolean).join(' · ');
}

// Durée estimée (minutes) : travail chronométré + repos + ~3 s par répétition
export function estimate(w, items) {
  let sec = 0;
  for (const st of buildSteps(w, items)) {
    if (st.type === 'rest') sec += st.sec;
    else {
      const reps = parseInt(st.item.reps, 10) || 0;
      if (w.format === 'rehab' && reps && st.item.duration_sec) sec += 10 + reps * (st.item.duration_sec + 2);
      else sec += 10 + (st.item.duration_sec || Math.max(25, (reps || 10) * 4));
    }
  }
  return Math.max(1, Math.round(sec / 60));
}

export const DAYS = ['Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa', 'Di'];

// Palette des lignes de circuit, et couleur de texte lisible sur chacune
export const PALETTE = ['#22c55e', '#ef4444', '#facc15', '#146afb', '#f97316', '#a855f7', '#06b6d4', '#e5e7eb'];
export function inkOn(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return '#ffffff';
  const n = parseInt(m[1], 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? '#090b18' : '#ffffff';
}
