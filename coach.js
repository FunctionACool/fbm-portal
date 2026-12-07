// Panneau coach · Functional Body Method (mobile d'abord, français)
import { sb, configured, esc, daysAgo, localDate, LOGO, WORDMARK } from './lib.js?v=202612071212';
import { fmtDur, fmtDelta, planStats, DAYS, PALETTE, inkOn } from './workouts.js?v=202612071212';
import { BOOKING_URL } from './config.js?v=202612071212';

const el = document.getElementById('app');
const dlg = document.getElementById('dlg');
const MAX_VIDEO_MB = 50; // limite par fichier du plan gratuit Supabase
const SERVICES = ['Massothérapie sportive', 'Posturologie', 'Entraînement personnel', 'Évaluation posturale', 'Autre'];

const S = {
  view: 'dash',            // dash | clients | client | library
  ctab: 'notes',           // notes | exos | sessions | progress | infos
  clients: [], invites: [], exercises: [], recent: [], activeCount: {},
  selected: null, assignments: [], logs: [], notes: [], sessions: [],
  q: '', msg: '', err: false,
  workouts: [], allPlans: [], weekWk: 0, wlib: 'workouts', wedit: null, cplans: [], cwsessions: [],
};
const two = (n) => String(n).padStart(2, '0');

const flash = (m, err = false) => { S.msg = m; S.err = err; render(); };
const msgBox = () => S.msg ? `<p class="msg ${S.err ? 'err' : ''}" role="status">${esc(S.msg)}</p>` : '';
const first = (c) => esc((c.full_name || c.email).split(' ')[0]);

function fmtDate(d, opts = { day: 'numeric', month: 'short', year: 'numeric' }) {
  const [y, m, dd] = String(d).slice(0, 10).split('-').map(Number);
  return new Intl.DateTimeFormat('fr-CA', opts).format(new Date(y, m - 1, dd));
}
function daysSince(d) {
  if (!d) return null;
  const [y, m, dd] = d.split('-').map(Number);
  const a = new Date(y, m - 1, dd), b = new Date(); b.setHours(0, 0, 0, 0);
  return Math.round((b - a) / 86400000);
}
const ago = (n) => n === null ? 'jamais actif' : n === 0 ? 'actif aujourd’hui' : n === 1 ? 'actif hier' : `actif il y a ${n} j`;

const ICONS = {
  dash: '<path d="M3 12l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  clients: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14.5c2.4.2 4 1.8 4.5 4.5"/>',
  library: '<path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
};
const icon = (k, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k]}</svg>`;

// ---------------- Chargement ----------------

async function loadBase() {
  const since7 = new Date(Date.now() - 7 * 864e5).toISOString();
  const [wk, pl, ws] = await Promise.all([
    sb.from('workouts').select('*, workout_items(count)').order('title'),
    sb.from('client_workouts').select('id, client_id, workout_id, active'),
    sb.from('workout_sessions').select('id', { count: 'exact', head: true }).gte('finished_at', since7),
  ]);
  S.needMig5 = (wk.data || []).length > 0 && !('client_id' in wk.data[0]);
  S.workouts = (wk.data || []).filter((x) => !x.client_id); S.allPlans = pl.data || []; S.weekWk = ws.count || 0;
  S.wkMissing = !!wk.error;
  const [c, i, e, r, a] = await Promise.all([
    sb.from('profiles').select('*').eq('is_coach', false).order('full_name'),
    sb.from('invites').select('*').eq('is_coach', false).order('created_at', { ascending: false }),
    sb.from('exercises').select('*').order('name_fr'),
    sb.from('logs').select('client_id, done_on, pain').gte('done_on', daysAgo(29)),
    sb.from('assignments').select('client_id').eq('active', true),
  ]);
  const bad = [c, i, e, r, a].find((x) => x.error);
  if (bad) { S.msg = `Erreur de chargement : ${bad.error.message}`; S.err = true; }
  S.clients = c.data || [];
  const emails = new Set(S.clients.map((x) => x.email));
  S.invites = (i.data || []).filter((x) => !emails.has(x.email));
  S.exercises = e.data || [];
  S.recent = r.data || [];
  S.activeCount = {};
  (a.data || []).forEach((x) => { S.activeCount[x.client_id] = (S.activeCount[x.client_id] || 0) + 1; });
  if (S.view === 'client' && S.selected) return loadClient(S.selected);
  render();
}

async function loadClient(id) {
  S.selected = id;
  const [a, l, n, se] = await Promise.all([
    sb.from('assignments').select('*, exercises(name_fr, default_dose)').eq('client_id', id).order('sort').order('created_at'),
    sb.from('logs').select('*').eq('client_id', id).gte('done_on', daysAgo(29)).order('done_on'),
    sb.from('notes').select('*').eq('client_id', id).order('created_at', { ascending: false }),
    sb.from('sessions').select('*').eq('client_id', id).order('session_date', { ascending: false }),
  ]);
  if (n.error || se.error) { S.msg = 'Notes et séances pas encore activées : exécutez le fichier migration-002 dans Supabase.'; S.err = true; }
  S.assignments = a.data || []; S.logs = l.data || []; S.notes = n.data || []; S.sessions = se.data || [];
  const [cp, cs] = await Promise.all([
    sb.from('client_workouts').select('*, workouts(title, format, rounds, client_id)').eq('client_id', id).order('created_at', { ascending: false }),
    sb.from('workout_sessions').select('*').eq('client_id', id).order('finished_at', { ascending: false }),
  ]);
  S.cplans = cp.data || []; S.cwsessions = cs.data || [];
  render();
}

// ---------------- Calculs ----------------

function clientStats(id, logs = S.recent.filter((l) => l.client_id === id)) {
  const n = S.activeCount[id] || 0;
  const week = logs.filter((l) => l.done_on >= daysAgo(6));
  const adherence = n ? Math.min(100, Math.round((week.length / (n * 7)) * 100)) : null;
  const last = logs.reduce((m, l) => (l.done_on > m ? l.done_on : m), '');
  const p7 = week.filter((l) => l.pain !== null).map((l) => l.pain);
  const avgPain = p7.length ? p7.reduce((x, y) => x + y, 0) / p7.length : null;
  const maxPain = p7.length ? Math.max(...p7) : null;
  const days = new Set(logs.map((l) => l.done_on));
  let streak = 0;
  for (let k = days.has(daysAgo(0)) ? 0 : 1; days.has(daysAgo(k)); k++) streak++;
  return { n, adherence, since: daysSince(last || null), avgPain, maxPain, streak };
}

function alerts() {
  const out = [];
  for (const c of S.clients) {
    const st = clientStats(c.id);
    if (st.maxPain !== null && st.maxPain >= 7) out.push({ c, level: 'warn', text: `Douleur ${st.maxPain}/10 notée cette semaine` });
    if (st.n && (st.since === null || st.since >= 3)) out.push({ c, level: 'mid', text: st.since === null ? 'N’a encore fait aucun exercice' : `Aucun exercice depuis ${st.since} jours` });
    if (!st.n) out.push({ c, level: 'info', text: 'Aucun exercice assigné' });
  }
  for (const i of S.invites) out.push({ invite: i, level: 'info', text: 'Invité, pas encore connecté' });
  return out;
}

// ---------------- Vues ----------------

function header(title, sub = '', back = false) {
  return `<header class="chead dark">
    <div class="row" style="flex-wrap:nowrap">
      ${back ? `<button class="iconbtn" id="b-back" aria-label="Retour aux clients">${icon('back', 20)}</button>` : `<span class="brand">${LOGO}${WORDMARK}</span>`}
      <span class="badge">Coach</span></div>
    <div class="stack" style="gap:4px">${sub ? `<p class="eyebrow">${sub}</p>` : ''}<h1 style="font-size:28px;line-height:1.1">${title}</h1></div>
  </header>`;
}

function tabBar() {
  const cur = S.view === 'client' ? 'clients' : S.view === 'wbuild' ? 'library' : S.view;
  const b = (k, label) => `<button data-view="${k}" ${cur === k ? 'aria-current="page"' : ''}>${icon(k)}<span>${label}</span></button>`;
  return `<nav class="tabbar three" aria-label="Navigation coach">${b('dash', 'Aujourd’hui')}${b('clients', 'Clients')}${b('library', 'Bibliothèque')}</nav>`;
}

const tile = (v, l) => `<div class="card stat"><strong>${v}</strong><span class="small muted">${l}</span></div>`;

let installEvt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; if (S.view === 'dash') render(); });
const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
function installCard() {
  if (standalone()) return '';
  const how = isIOS ? 'Touchez Partager, puis « Sur l’écran d’accueil ».'
    : installEvt ? 'Votre panneau s’ouvrira en plein écran, comme une vraie app.' : 'Menu ⋮ du navigateur, puis « Installer l’application » ou « Ajouter à l’écran d’accueil ».';
  return `<div class="section"><div class="card stack" style="gap:8px"><strong>Installer l’app sur votre téléphone</strong>
    <p class="small muted" style="margin:0;line-height:1.5">${how}</p>
    ${!isIOS && installEvt ? '<button class="btn small" id="b-install" style="align-self:flex-start">Installer</button>' : ''}</div></div>`;
}

function migBanner() {
  return S.needMig5 ? '<p class="msg err">Action requise : exécutez le SQL « migration-005 » dans Supabase pour que les entraînements de chaque client restent séparés.</p>' : '';
}

function viewDash() {
  const today = new Intl.DateTimeFormat('fr-CA', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
  const adh = S.clients.map((c) => clientStats(c.id).adherence).filter((x) => x !== null);
  const avgAdh = adh.length ? Math.round(adh.reduce((a, b) => a + b, 0) / adh.length) + ' %' : '—';
  const week = S.recent.filter((l) => l.done_on >= daysAgo(6)).length;
  const todayN = new Set(S.recent.filter((l) => l.done_on === localDate()).map((l) => l.client_id)).size;
  const color = { warn: 'var(--warn)', mid: 'var(--ink)', info: 'var(--muted)' };
  const items = alerts().map((a) => a.c
    ? `<button class="lrow" data-client="${a.c.id}"><span class="dot" style="background:${color[a.level]}"></span>
        <span style="flex:1;min-width:0"><strong>${esc(a.c.full_name || a.c.email)}</strong><br><span class="small" style="color:${color[a.level]}">${a.text}</span></span><span aria-hidden="true">›</span></button>`
    : `<div class="lrow"><span class="dot" style="background:${color.info}"></span>
        <span style="flex:1;min-width:0"><strong>${esc(a.invite.full_name || a.invite.email)}</strong><br><span class="small muted">${a.text}</span></span>
        <button class="btn outline small" data-resend="${esc(a.invite.email)}">Envoyer</button></div>`).join('');
  return header('Bonjour Andrés', today)
    + `<div class="section">${migBanner()}${msgBox()}<div class="stats">
        ${tile(S.clients.length, 'Clients')}${tile(avgAdh, 'Assiduité moyenne (7 j)')}
        ${tile(week, 'Exercices faits (7 j)')}${tile(S.weekWk, 'Entraînements faits (7 j)')}</div></div>
      <div class="section"><p class="eyebrow" style="margin:0 2px">À surveiller</p>
        <div class="card list-card">${items || '<p class="muted" style="margin:0;padding:6px 2px">Rien à signaler. Tout le monde est sur la bonne voie.</p>'}</div></div>
      <div class="section"><div class="row" style="gap:10px">
        <button class="btn" id="b-invite" style="flex:1">+ Nouveau client</button>
        <a class="btn outline" href="${BOOKING_URL}" target="_blank" rel="noopener" style="flex:1">Setmore ↗</a></div></div>
      ${installCard()}
      <div class="foot"><a href="index.html?client=1">Voir le portail client</a><button id="b-logout">Se déconnecter</button></div>`;
}

function viewClients() {
  const q = S.q.trim().toLowerCase();
  const list = S.clients.filter((c) => !q || `${c.full_name} ${c.email}`.toLowerCase().includes(q));
  const rows = list.map((c) => {
    const st = clientStats(c.id);
    const col = st.adherence === null ? 'var(--muted)' : st.adherence >= 60 ? 'var(--blue)' : st.adherence >= 30 ? 'var(--ink)' : 'var(--warn)';
    return `<button class="lrow" data-client="${c.id}">
      <span class="avatar">${first(c).slice(0, 1).toUpperCase()}</span>
      <span style="flex:1;min-width:0"><strong>${esc(c.full_name || c.email)}</strong><br>
        <span class="small muted">${esc(c.programme_title || 'Sans programme')} · ${ago(st.since)}</span></span>
      <strong style="color:${col}">${st.adherence === null ? '—' : st.adherence + ' %'}</strong></button>`;
  }).join('');
  const pend = S.invites.map((i) => `<div class="lrow"><span class="avatar" style="background:var(--line);color:var(--muted)">…</span>
      <span style="flex:1;min-width:0"><strong>${esc(i.full_name || i.email)}</strong><br><span class="small muted">${esc(i.email)}</span></span>
      <button class="btn outline small" data-resend="${esc(i.email)}">Envoyer</button>
      <button class="btn danger small" data-uninvite="${esc(i.email)}" aria-label="Retirer l’invitation">✕</button></div>`).join('');
  return header('Clients', `${S.clients.length} client${S.clients.length > 1 ? 's' : ''} · assiduité sur 7 jours`)
    + `<div class="section">${msgBox()}
        <div class="row" style="gap:10px;flex-wrap:nowrap">
          <label for="q" style="position:absolute;left:-9999px">Rechercher</label>
          <input class="input" id="q" type="search" placeholder="Rechercher un client" value="${esc(S.q)}" style="height:48px">
          <button class="btn small" id="b-invite" style="height:48px;white-space:nowrap">+ Inviter</button></div>
        <div class="card list-card">${rows || '<p class="muted" style="margin:0;padding:6px 2px">Aucun client connecté pour l’instant.</p>'}</div>
        ${pend ? `<p class="eyebrow" style="margin:8px 2px 0">Invitations en attente</p><div class="card list-card">${pend}</div>` : ''}
      </div>`;
}

function viewClient() {
  const c = S.clients.find((x) => x.id === S.selected);
  if (!c) { S.view = 'clients'; return viewClients(); }
  const st = clientStats(c.id, S.logs);
  const tabs = [['wk', 'Entraîn.'], ['exos', 'Exercices'], ['notes', 'Notes'], ['sessions', 'Séances'], ['progress', 'Progrès'], ['infos', 'Infos']]
    .map(([k, l]) => `<button data-ctab="${k}" ${S.ctab === k ? 'aria-current="page"' : ''}>${l}</button>`).join('');
  const body = { wk: cWorkouts, notes: cNotes, exos: cExos, sessions: cSessions, progress: cProgress, infos: cInfos }[S.ctab](c, st);
  return header(esc(c.full_name || c.email), esc(c.programme_title || c.email), true)
    + `<div class="ctabs">${tabs}</div><div class="section">${msgBox()}${body}</div>`;
}

function cNotes() {
  const list = S.notes.map((n) => `<article class="card stack" style="gap:8px;${n.visibility === 'private' ? 'background:#fff8ec' : ''}">
      <div class="row"><span class="small muted">${fmtDate(n.created_at)}</span>
        <span class="tag ${n.visibility === 'private' ? 'tag-private' : ''}">${n.visibility === 'private' ? 'Privée' : 'Visible par le client'}</span></div>
      <p style="margin:0;line-height:1.55;white-space:pre-line">${esc(n.body)}</p>
      <button class="linkbtn" data-del-note="${n.id}">Supprimer</button></article>`).join('');
  return `<form id="f-note" class="card stack">
      <label for="n-body"><strong>Nouvelle note</strong></label>
      <textarea class="input" id="n-body" required placeholder="Conseil, observation, rappel…"></textarea>
      <fieldset class="seg"><legend style="position:absolute;left:-9999px">Visibilité</legend>
        <label><input type="radio" name="vis" value="client" checked> Visible par le client</label>
        <label><input type="radio" name="vis" value="private"> Privée (moi seulement)</label></fieldset>
      <button class="btn small" type="submit">Ajouter la note</button></form>
    ${list || '<p class="muted" style="margin:4px 2px">Aucune note pour l’instant.</p>'}`;
}

function cExos() {
  const doneCount = (aid) => S.logs.filter((l) => l.assignment_id === aid && l.done_on >= daysAgo(6)).length;
  const lastPain = (aid) => { const l = S.logs.filter((x) => x.assignment_id === aid && x.pain !== null).pop(); return l ? l.pain : '—'; };
  const assigned = S.assignments.map((a) => `<div class="card stack" style="gap:8px;${a.active ? '' : 'opacity:.6'}">
      <div class="row"><strong>${esc(a.exercises?.name_fr || '?')}</strong><span class="small muted">Fait ${doneCount(a.id)}/7 j · douleur ${lastPain(a.id)}</span></div>
      <label class="small muted" for="dose-${a.id}">Dosage</label>
      <input class="input" style="height:44px" id="dose-${a.id}" data-dose="${a.id}" value="${esc(a.dose)}" placeholder="${esc(a.exercises?.default_dose || '3 × 10')}">
      <div class="row" style="gap:8px;justify-content:flex-start">
        <button class="btn outline small" data-toggle="${a.id}">${a.active ? 'Mettre en pause' : 'Réactiver'}</button>
        <button class="btn danger small" data-unassign="${a.id}">Retirer</button></div></div>`).join('');
  const options = S.exercises.map((e) => `<option value="${e.id}">${esc(e.name_fr)}</option>`).join('');
  return `${S.exercises.length ? `<form id="f-assign" class="card stack">
        <label for="a-ex"><strong>Ajouter un exercice</strong></label>
        <select class="input" id="a-ex">${options}</select>
        <input class="input" id="a-dose" placeholder="Dosage (sinon celui par défaut)" aria-label="Dosage">
        <button class="btn small" type="submit">Ajouter au programme</button>
        <button class="linkbtn" type="button" data-edit="new">+ Créer un nouvel exercice</button></form>`
      : '<div class="card stack"><p class="muted" style="margin:0">Votre bibliothèque est vide. Créez un premier exercice (avec sa vidéo) :</p><button class="btn small" data-edit="new">+ Créer un exercice</button></div>'}
    ${assigned || '<p class="muted" style="margin:4px 2px">Aucun exercice assigné.</p>'}`;
}

function cSessions() {
  const list = S.sessions.map((x) => `<article class="card stack" style="gap:6px">
      <div class="row"><strong>${esc(x.service || '—')}</strong><span class="small muted">${fmtDate(x.session_date)}</span></div>
      ${x.summary ? `<p style="margin:0;line-height:1.55;white-space:pre-line">${esc(x.summary)}</p>` : ''}
      <button class="linkbtn" data-del-session="${x.id}">Supprimer</button></article>`).join('');
  const opts = SERVICES.map((s) => `<option>${s}</option>`).join('');
  return `<form id="f-session" class="card stack">
      <strong>Enregistrer une séance</strong>
      <div class="field"><label for="s-date" class="small muted">Date</label>
        <input class="input" id="s-date" type="date" value="${localDate()}" required></div>
      <div class="field"><label for="s-service" class="small muted">Service</label>
        <select class="input" id="s-service">${opts}</select></div>
      <label for="s-sum" class="small muted">Résumé (visible par le client)</label>
      <textarea class="input" id="s-sum" placeholder="Zones travaillées, observations, recommandations…"></textarea>
      <button class="btn small" type="submit">Enregistrer la séance</button></form>
    ${list || '<p class="muted" style="margin:4px 2px">Aucune séance enregistrée.</p>'}`;
}

function painBars(logs, n) {
  return Array.from({ length: n }, (_, k) => daysAgo(n - 1 - k)).map((d) => {
    const v = logs.filter((l) => l.done_on === d && l.pain !== null).map((l) => l.pain);
    if (!v.length) return `<div class="none" title="${d} : aucune donnée"></div>`;
    const avg = v.reduce((a, b) => a + b, 0) / v.length;
    return `<div style="height:${Math.max(4, avg * 10)}%" title="${d} : ${avg.toFixed(1)}"></div>`;
  }).join('');
}

function cProgress(c, st) {
  return `<div class="stats">
      ${tile(st.adherence === null ? '—' : st.adherence + ' %', 'Assiduité (7 j)')}${tile(st.streak + ' j', 'Série en cours')}
      ${tile(st.avgPain === null ? '—' : st.avgPain.toFixed(1), 'Douleur moyenne (7 j)')}${tile(S.sessions.length, 'Séances enregistrées')}</div>
    <div class="card stack"><strong>Douleur moyenne par jour, 30 derniers jours</strong>
      <div class="bars" role="img" aria-label="Douleur moyenne par jour sur 30 jours">${painBars(S.logs, 30)}</div>
      <div class="pain-legend"><span>${fmtDate(daysAgo(29), { day: 'numeric', month: 'short' })}</span><span>Aujourd’hui</span></div>
      <span class="small muted">Gris : aucun exercice noté ce jour-là. ${ago(st.since).replace(/^./, (x) => x.toUpperCase())}.</span></div>`;
}

function cInfos(c) {
  return `<form id="f-profile" class="card stack">
      <div class="field"><label for="p-name">Nom complet</label><input class="input" id="p-name" value="${esc(c.full_name)}"></div>
      <div class="field"><label for="p-title">Titre du programme (visible par le client)</label><input class="input" id="p-title" value="${esc(c.programme_title)}" placeholder="Programme postural · Semaine 1"></div>
      <div class="field"><label for="p-appt">Prochain rendez-vous (texte libre)</label><input class="input" id="p-appt" value="${esc(c.next_appointment)}" placeholder="Massothérapie · jeudi 11 déc., 9 h · X-Fit Saint-Laurent"></div>
      <p class="small muted" style="margin:0">${esc(c.email)} · langue ${c.lang.toUpperCase()} · consentement ${c.consent_at ? 'donné le ' + fmtDate(c.consent_at) : 'pas encore donné'}</p>
      <button class="btn small" type="submit">Enregistrer</button></form>
    <button class="btn danger small" data-delete-client="${c.id}" style="align-self:flex-start">Supprimer ce client et toutes ses données</button>`;
}

function viewLibrary() {
  const rows = S.exercises.map((e) => `<button class="lrow" data-edit="${e.id}">
      <span class="avatar" style="background:${e.video_path ? 'var(--blue)' : 'var(--line)'};color:${e.video_path ? '#fff' : 'var(--muted)'}">▶</span>
      <span style="flex:1;min-width:0"><strong>${esc(e.name_fr)}</strong><br><span class="small muted">${esc(e.default_dose || '—')} · ${e.video_path ? 'vidéo' : 'pas de vidéo'}</span></span><span aria-hidden="true">›</span></button>`).join('');
  if (S.wlib === 'workouts') return viewWorkoutsLib();
  return header('Bibliothèque', `${S.workouts.length} entraînement${S.workouts.length > 1 ? 's' : ''} · ${S.exercises.length} exercice${S.exercises.length > 1 ? 's' : ''}`)
    + `<div class="section">${msgBox()}${libSeg()}
        <button class="btn" data-edit="new">+ Nouvel exercice</button>
        <div class="card list-card">${rows || '<p class="muted" style="margin:0;padding:6px 2px">Aucun exercice. Commencez par en ajouter un, avec sa vidéo.</p>'}</div></div>`;
}

// ---------- Bouton « retour » du téléphone : historique de navigation ----------
let navKey = null, restoring = false;
const snap = () => ({ view: S.view, selected: S.selected, ctab: S.ctab, wlib: S.wlib });
const keyOf = (x) => `${x.view}|${x.view === 'client' ? x.selected : ''}|${x.view === 'client' ? x.ctab : ''}|${x.view === 'library' ? x.wlib : ''}`;
window.addEventListener('popstate', async (ev) => {
  const st = ev.state;
  if (!st || !st.fbm) return;
  if (S.view === 'wbuild' && S.wedit && !confirm('Quitter sans enregistrer ?')) { history.pushState({ fbm: 1, ...snap() }, ''); return; }
  restoring = true;
  if (S.view === 'wbuild') S.wedit = null;
  if (st.view === 'wbuild' && !S.wedit) st.view = 'library';
  Object.assign(S, { view: st.view, ctab: st.ctab || S.ctab, wlib: st.wlib || S.wlib });
  S.msg = '';
  if (st.view === 'client' && st.selected && st.selected !== S.selected) { await loadClient(st.selected); }
  else { S.selected = st.selected; render(); }
  restoring = false;
});
function trackNav() {
  const k = keyOf(snap());
  if (navKey === null) { history.replaceState({ fbm: 1, ...snap() }, ''); navKey = k; return; }
  if (k !== navKey && !restoring) history.pushState({ fbm: 1, ...snap() }, '');
  navKey = k;
}

function render() {
  trackNav();
  const v = { dash: viewDash, clients: viewClients, client: viewClient, library: viewLibrary, wbuild: viewBuilder }[S.view] || viewDash;
  const qFocus = document.activeElement?.id === 'q';
  el.innerHTML = `<div class="app coach-app"><div class="with-tabbar">${v()}</div>${tabBar()}</div>`;
  if (qFocus) { const q = el.querySelector('#q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
}

// ---------------- Dialogues ----------------

const PORTAL = location.hostname.endsWith('functionalbodymethod.com') ? 'https://app.functionalbodymethod.com/' : location.origin + location.pathname.replace(/coach\.html$/, '');
function inviteText(name, email) {
  const p = (name || '').split(' ')[0];
  const url = PORTAL.replace(/^https?:\/\//, '').replace(/\/$/, '');
  return `Bonjour${p ? ' ' + p : ''},

J’ai le plaisir de vous ouvrir votre espace privé Functional Body Method.

Vous y retrouverez votre programme personnalisé, vos exercices en vidéo, mes notes après chaque séance et le suivi de votre progression, réunis en un seul endroit.

Pour y accéder :
→ ${url}
→ « Première visite ? Créer mon compte »
→ Votre courriel : ${email}

Cet accès vous est personnellement réservé.

Au plaisir de vous accompagner,
Andrés Romero
Functional Body Method

—

Your private Functional Body Method space is ready: your personalised programme, exercise videos, session notes and progress, all in one place. Open the link above, tap “First visit? Create my account” and use ${email}.`;
}
function openShare(name, email) {
  const txt = inviteText(name, email);
  const wa = `https://wa.me/?text=${encodeURIComponent(txt)}`;
  const mail = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent('Votre espace privé · Functional Body Method')}&body=${encodeURIComponent(txt)}`;
  dlg.innerHTML = `<div class="stack">
    <h2 style="font-size:22px">Envoyer l’invitation</h2>
    <p class="small muted" style="margin:0">${esc(email)} peut maintenant créer son compte. Envoyez-lui ce message :</p>
    <textarea class="input" id="share-txt" readonly style="min-height:260px;font-size:14px">${esc(txt)}</textarea>
    <a class="btn" href="${wa}" target="_blank" rel="noopener" style="background:#1f9d55">WhatsApp</a>
    <a class="btn ink" href="${mail}">Courriel</a>
    <div class="row" style="gap:8px;flex-wrap:nowrap">
      ${navigator.share ? '<button class="btn outline small" type="button" id="b-share" style="flex:1">Partager…</button>' : ''}
      <button class="btn outline small" type="button" id="b-copy" style="flex:1">Copier le message</button></div>
    <button class="btn outline small" type="button" data-close>Fermer</button></div>`;
  dlg.dataset.txt = txt;
  if (!dlg.open) dlg.showModal();
}

function openInvite() {
  dlg.innerHTML = `<form id="f-invite" class="stack">
    <h2 style="font-size:22px">Nouveau client</h2>
    <p class="small muted" style="margin:0">Ensuite, vous pourrez lui envoyer l’invitation par WhatsApp ou par courriel.</p>
    <div class="field"><label for="i-name">Nom complet</label><input class="input" id="i-name" required></div>
    <div class="field"><label for="i-email">Courriel</label><input class="input" id="i-email" type="email" required></div>
    <div class="row" style="justify-content:flex-end;gap:8px"><button class="btn outline small" type="button" data-close>Annuler</button><button class="btn small" type="submit">Inviter</button></div>
  </form>`;
  dlg.showModal();
}

function openExercise(id) {
  const e = id === 'new' ? { name_fr: '', name_en: '', cue_fr: '', cue_en: '', default_dose: '', video_path: null } : S.exercises.find((x) => x.id === id);
  dlg.innerHTML = `<form id="f-exercise" data-id="${id}" class="stack">
    <h2 style="font-size:22px">${id === 'new' ? 'Nouvel exercice' : 'Modifier l’exercice'}</h2>
    <div class="field"><label for="e-fr">Nom (FR)</label><input class="input" id="e-fr" required value="${esc(e.name_fr)}"></div>
    <div class="field"><label for="e-en">Nom (EN)</label><input class="input" id="e-en" value="${esc(e.name_en)}"></div>
    <div class="field"><label for="e-dose">Dosage par défaut</label><input class="input" id="e-dose" value="${esc(e.default_dose)}" placeholder="3 × 10"></div>
    <div class="field"><label for="e-cfr">Consignes (FR)</label><textarea class="input" id="e-cfr">${esc(e.cue_fr)}</textarea></div>
    <div class="field"><label for="e-cen">Consignes (EN)</label><textarea class="input" id="e-cen">${esc(e.cue_en)}</textarea></div>
    <div class="field"><label for="e-video">Vidéo ${e.video_path ? '(remplacer la vidéo actuelle)' : ''} · max ${MAX_VIDEO_MB} Mo</label>
      <input id="e-video" type="file" accept="video/*"></div>
    <p class="small muted" id="e-status" style="margin:0"></p>
    <div class="row" style="gap:8px">
      ${id !== 'new' ? '<button class="btn danger small" type="button" data-delete-ex>Supprimer</button>' : '<span></span>'}
      <span class="row" style="gap:8px"><button class="btn outline small" type="button" data-close>Annuler</button><button class="btn small" type="submit">Enregistrer</button></span></div>
  </form>`;
  dlg.showModal();
}

// ---------------- Événements ----------------

el.addEventListener('input', (ev) => {
  const t = ev.target;
  if (t.id === 'q') { S.q = t.value; return render(); }
  if (t.dataset.wf && S.wedit) S.wedit[t.dataset.wf] = t.value;
  if (t.dataset.if && S.wedit) {
    const [i, k] = t.dataset.if.split(':'); S.wedit.items[+i][k] = t.value;
    if (k === 'exercise_id' && S.wedit.format !== 'circuit') render();
    if ((k === 'm' || k === 's') && t.value.length === 2 && k === 'm') t.nextElementSibling?.nextElementSibling?.focus();
  }
  if (S.wedit?.format === 'circuit' && (t.dataset.if || t.dataset.wf)) {
    const e = S.wedit, R = Math.max(1, parseInt(e.rounds, 10) || 1), per = e.items.reduce((a, it) => a + rowSec(it), 0);
    const lastRest = e.items.length && e.items[e.items.length - 1].is_rest ? rowSec(e.items[e.items.length - 1]) : 0;
    const tot = el.querySelector('#c-total'); if (tot) tot.textContent = `Total ≈ ${fmtDur(per * R - lastRest + (R - 1) * parseDur(e.round_rest))}`;
  }
});

el.addEventListener('click', async (ev) => {
  const b = ev.target.closest('button');
  if (!b) return;
  if (b.id === 'b-install' && installEvt) { installEvt.prompt(); await installEvt.userChoice; installEvt = null; return render(); }
  if (b.dataset.view) { S.view = b.dataset.view; S.msg = ''; window.scrollTo(0, 0); return render(); }
  if (b.dataset.ctab) { S.ctab = b.dataset.ctab; S.msg = ''; return render(); }
  if (b.id === 'b-back') {
    if (S.view === 'wbuild') { if (!confirm('Quitter sans enregistrer ?')) return; const back = S.wedit?.client_id || S.fromClient; S.wedit = null; S.view = back ? 'client' : 'library'; S.fromClient = false; S.msg = ''; return render(); }
    S.view = 'clients'; S.msg = ''; return render();
  }
  if (b.dataset.wlib) { S.wlib = b.dataset.wlib; S.msg = ''; return render(); }
  if (b.dataset.cnew) { S.newFormat = b.dataset.cnew; S.fromClient = true; return openBuilder('new', S.selected); }
  if (b.hasAttribute('data-showlib')) { S.showLib = !S.showLib; return render(); }
  if (b.dataset.pcfg) { S.cfgOpen = S.cfgOpen === b.dataset.pcfg ? null : b.dataset.pcfg; return render(); }
  if (b.dataset.ptest) { location.href = `index.html?preview=${b.dataset.ptest}`; return; }
  if (b.dataset.wnew) { S.newFormat = b.dataset.wnew; S.fromClient = false; return openBuilder('new'); }
  if (b.dataset.wedit) { S.fromClient = S.view === 'client'; return openBuilder(b.dataset.wedit); }
  if (b.dataset.wformat) {
    const e = S.wedit, to = b.dataset.wformat;
    if (e.format === to) return;
    e.items.forEach((it, i) => {
      if (to === 'circuit') { const sec = parseDur(it.dur) || 40; it.m = pad2(Math.floor(sec / 60)); it.s = pad2(sec % 60); if (!it.color) it.color = PALETTE[i % PALETTE.length]; }
      else { it.dur = it.is_rest ? '' : durTxt(rowSec(it)); }
    });
    if (to !== 'circuit') e.items = e.items.filter((it) => !it.is_rest);
    if (!e.items.length) e.items.push(to === 'circuit' ? blankRow(false) : blankItem());
    e.format = to; return render();
  }
  if (b.dataset.radd) { const e = S.wedit; e.items.push(blankRow(b.dataset.radd === 'rest', [...e.items].reverse().find((x) => !x.is_rest))); render(); el.querySelector('.crow:last-child .cname')?.focus(); return; }
  if (b.dataset.color !== undefined) { const it = S.wedit.items[+b.dataset.color]; it.color = PALETTE[(PALETTE.indexOf(it.color) + 1) % PALETTE.length]; b.style.background = it.color; return; }
  if (b.hasAttribute('data-wtest')) { S.testAfterSave = true; return el.querySelector('#f-workout').requestSubmit(); }
  if (b.hasAttribute('data-iadd')) { S.wedit.items.push(blankItem()); render(); const all = el.querySelectorAll('.wk-builder .item'); all[all.length - 1]?.scrollIntoView({ block: 'center' }); return; }
  if (b.dataset.idel !== undefined) { S.wedit.items.splice(+b.dataset.idel, 1); if (!S.wedit.items.length) S.wedit.items.push(blankItem()); return render(); }
  if (b.dataset.imove) { const [i, d] = b.dataset.imove.split(':').map(Number); const it = S.wedit.items; [it[i], it[i + d]] = [it[i + d], it[i]]; return render(); }
  if (b.hasAttribute('data-wdup')) { S.wedit.id = null; S.wedit.title += ' (copie)'; S.msg = 'Copie créée : modifiez-la puis enregistrez.'; S.err = false; window.scrollTo(0, 0); return render(); }
  if (b.hasAttribute('data-wdel')) {
    if (!confirm('Supprimer cet entraînement ? Il sera retiré des plans des clients, avec leur historique.')) return;
    await sb.from('workouts').delete().eq('id', S.wedit.id); S.wedit = null; S.view = 'library'; S.msg = 'Entraînement supprimé.'; S.err = false; return loadBase();
  }
  if (b.dataset.ptoggle) { const p = S.cplans.find((x) => x.id === b.dataset.ptoggle); await sb.from('client_workouts').update({ active: !p.active }).eq('id', p.id); return loadBase(); }
  if (b.dataset.pdel) {
    if (!confirm('Retirer ce plan ? L’historique de ces entraînements sera aussi effacé.')) return;
    const p = S.cplans.find((x) => x.id === b.dataset.pdel);
    await sb.from('client_workouts').delete().eq('id', b.dataset.pdel);
    if (p?.workouts?.client_id) await sb.from('workouts').delete().eq('id', p.workout_id);
    return loadBase();
  }
  if (b.id === 'b-logout') { await sb.auth.signOut(); location.href = 'index.html'; return; }
  if (b.dataset.client) { S.view = 'client'; S.ctab = 'wk'; S.msg = ''; window.scrollTo(0, 0); return loadClient(b.dataset.client); }
  if (b.id === 'b-invite') return openInvite();
  if (b.dataset.edit) return openExercise(b.dataset.edit);
  if (b.dataset.resend) { const i = S.invites.find((x) => x.email === b.dataset.resend); return openShare(i?.full_name, b.dataset.resend); }
  if (b.dataset.uninvite) { S.msg = ''; await sb.from('invites').delete().eq('email', b.dataset.uninvite); return loadBase(); }
  if (b.dataset.toggle) {
    const a = S.assignments.find((x) => x.id === b.dataset.toggle);
    await sb.from('assignments').update({ active: !a.active }).eq('id', a.id);
    return loadBase();
  }
  if (b.dataset.unassign) {
    if (!confirm('Retirer cet exercice du programme ? Son historique sera aussi effacé.')) return;
    await sb.from('assignments').delete().eq('id', b.dataset.unassign);
    return loadBase();
  }
  if (b.dataset.delNote) {
    if (!confirm('Supprimer cette note ?')) return;
    await sb.from('notes').delete().eq('id', b.dataset.delNote);
    return loadClient(S.selected);
  }
  if (b.dataset.delSession) {
    if (!confirm('Supprimer cette séance ?')) return;
    await sb.from('sessions').delete().eq('id', b.dataset.delSession);
    return loadClient(S.selected);
  }
  if (b.dataset.deleteClient) {
    const c = S.clients.find((x) => x.id === b.dataset.deleteClient);
    if (!confirm(`Supprimer définitivement ${c.full_name || c.email}, son programme, ses notes, ses séances et tout son historique ?`)) return;
    await sb.from('profiles').delete().eq('id', c.id);
    await sb.from('invites').delete().eq('email', c.email);
    S.selected = null; S.view = 'clients';
    S.msg = `Données supprimées. Pour terminer, supprimez aussi le compte ${c.email} dans Supabase → Authentication → Users.`; S.err = false;
    return loadBase();
  }
});

el.addEventListener('focusout', (ev) => {
  const t = ev.target;
  if (t.dataset?.if && /:(m|s)$/.test(t.dataset.if) && S.wedit) {
    const [i, k] = t.dataset.if.split(':'); let v = Math.min(k === 's' ? 59 : 99, parseInt(t.value, 10) || 0);
    S.wedit.items[+i][k] = t.value = pad2(v);
  }
});

// Glisser-déposer des lignes du circuit (poignée ☰), au doigt ou à la souris
let drag = null;
el.addEventListener('pointerdown', (ev) => {
  const h = ev.target.closest('[data-drag]'); if (!h || !S.wedit) return;
  ev.preventDefault();
  const row = h.closest('.crow'), list = [...el.querySelectorAll('.crow')];
  drag = { from: +h.dataset.drag, to: +h.dataset.drag, row, list, y0: ev.clientY, h: row.getBoundingClientRect().height + 8 };
  h.setPointerCapture(ev.pointerId); row.classList.add('dragging');
});
el.addEventListener('pointermove', (ev) => {
  if (!drag) return;
  const dy = ev.clientY - drag.y0;
  drag.row.style.transform = `translateY(${dy}px)`;
  const to = Math.max(0, Math.min(drag.list.length - 1, drag.from + Math.round(dy / drag.h)));
  drag.to = to;
  drag.list.forEach((r, i) => {
    if (r === drag.row) return;
    const shift = (i > drag.from && i <= to) ? -drag.h : (i < drag.from && i >= to) ? drag.h : 0;
    r.style.transform = shift ? `translateY(${shift}px)` : '';
  });
});
function endDrag() {
  if (!drag) return;
  const { from, to } = drag; drag = null;
  if (from !== to) { const it = S.wedit.items.splice(from, 1)[0]; S.wedit.items.splice(to, 0, it); }
  render();
}
el.addEventListener('pointerup', endDrag);
el.addEventListener('pointercancel', endDrag);

el.addEventListener('change', async (ev) => {
  const id = ev.target.dataset.dose;
  if (id) await sb.from('assignments').update({ dose: ev.target.value.trim() }).eq('id', id);
});

el.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const f = ev.target;
  const btn = f.querySelector('button[type=submit]');
  if (btn) btn.disabled = true;
  const val = (q) => f.querySelector(q).value.trim();
  const done = (error, ok = '') => { S.msg = error ? `Erreur : ${error.message}` : ok; S.err = !!error; };
  if (f.id === 'f-workout') { await saveBuilder(); if (btn) btn.disabled = false; return; }
  if (f.id === 'f-plan') {
    const days = [...f.querySelectorAll('input[name=day]:checked')].map((x) => +x.value);
    if (!days.length) { S.msg = 'Choisissez au moins un jour.'; S.err = true; return render(); }
    const cp = await copyWorkoutFor(val('#pl-w'), S.selected);
    if (cp.error) { done(cp.error); return render(); }
    const { error } = await sb.from('client_workouts').insert({ client_id: S.selected, workout_id: cp.id, start_date: val('#pl-start'), weeks: +val('#pl-weeks'), days });
    S.showLib = false;
    done(error, 'Plan assigné (copie personnelle : vous pouvez l’ajuster sans toucher aux autres clients).');
    return loadBase();
  }
  if (f.id === 'f-plancfg') {
    const days = [...f.querySelectorAll('input[name=day]:checked')].map((x) => +x.value);
    if (!days.length) { S.msg = 'Choisissez au moins un jour.'; S.err = true; return render(); }
    const { error } = await sb.from('client_workouts').update({ start_date: val('#pc-start'), weeks: +val('#pc-weeks'), days }).eq('id', f.dataset.id);
    S.cfgOpen = null;
    done(error, 'Plan mis à jour.');
    return loadBase();
  }
  if (f.id === 'f-profile') {
    const { error } = await sb.from('profiles').update({
      full_name: val('#p-name'), programme_title: val('#p-title'), next_appointment: val('#p-appt'),
    }).eq('id', S.selected);
    done(error, 'Enregistré.');
    return loadBase();
  }
  if (f.id === 'f-assign') {
    const { error } = await sb.from('assignments').insert({
      client_id: S.selected, exercise_id: val('#a-ex'), dose: val('#a-dose'), sort: S.assignments.length,
    });
    done(error);
    return loadBase();
  }
  if (f.id === 'f-note') {
    const { error } = await sb.from('notes').insert({
      client_id: S.selected, body: val('#n-body'), visibility: f.querySelector('input[name=vis]:checked').value,
    });
    done(error);
    return loadClient(S.selected);
  }
  if (f.id === 'f-session') {
    const { error } = await sb.from('sessions').insert({
      client_id: S.selected, session_date: val('#s-date'), service: val('#s-service'), summary: val('#s-sum'),
    });
    done(error);
    return loadClient(S.selected);
  }
});

dlg.addEventListener('click', async (ev) => {
  const b = ev.target.closest('button');
  if (!b) return;
  if (b.hasAttribute('data-close')) return dlg.close();
  if (b.id === 'b-copy') {
    try { await navigator.clipboard.writeText(dlg.dataset.txt); b.textContent = 'Copié ✓'; }
    catch (_) { const ta = dlg.querySelector('#share-txt'); ta.select(); document.execCommand('copy'); b.textContent = 'Copié ✓'; }
    return;
  }
  if (b.id === 'b-share') { try { await navigator.share({ title: 'Functional Body Method', text: dlg.dataset.txt }); } catch (_) {} return; }
  if (b.hasAttribute('data-delete-ex')) {
    const id = dlg.querySelector('form').dataset.id;
    const e = S.exercises.find((x) => x.id === id);
    if (!confirm(`Supprimer « ${e.name_fr} » ? Il sera retiré de tous les programmes.`)) return;
    if (e.video_path) await sb.storage.from('videos').remove([e.video_path]);
    await sb.from('exercises').delete().eq('id', id);
    dlg.close();
    return loadBase();
  }
});

dlg.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const f = ev.target;
  const btn = f.querySelector('button[type=submit]');
  btn.disabled = true;
  if (f.id === 'f-invite') {
    const email = f.querySelector('#i-email').value.trim().toLowerCase();
    const name = f.querySelector('#i-name').value.trim();
    const { error } = await sb.from('invites').insert({ email, full_name: name });
    if (error) {
      dlg.close();
      flash(/duplicate|unique/i.test(error.message) ? `${email} est déjà invité.` : `Erreur : ${error.message}`, true);
      return loadBase();
    }
    openShare(name, email);
    return loadBase();
  }
  if (f.id === 'f-exercise') {
    const status = f.querySelector('#e-status');
    const file = f.querySelector('#e-video').files[0];
    if (file && file.size > MAX_VIDEO_MB * 1024 * 1024) {
      status.textContent = `Vidéo trop lourde (${Math.round(file.size / 1048576)} Mo). Maximum ${MAX_VIDEO_MB} Mo : exportez-la en 720p.`;
      btn.disabled = false; return;
    }
    const row = {
      name_fr: f.querySelector('#e-fr').value.trim(), name_en: f.querySelector('#e-en').value.trim(),
      default_dose: f.querySelector('#e-dose').value.trim(),
      cue_fr: f.querySelector('#e-cfr').value.trim(), cue_en: f.querySelector('#e-cen').value.trim(),
    };
    let id = f.dataset.id;
    status.textContent = 'Enregistrement…';
    if (id === 'new') {
      const { data, error } = await sb.from('exercises').insert(row).select().single();
      if (error) { status.textContent = `Erreur : ${error.message}`; btn.disabled = false; return; }
      id = data.id;
    } else {
      const { error } = await sb.from('exercises').update(row).eq('id', id);
      if (error) { status.textContent = `Erreur : ${error.message}`; btn.disabled = false; return; }
    }
    if (file) {
      status.textContent = 'Envoi de la vidéo… (gardez cette page ouverte)';
      const ext = (file.name.split('.').pop() || 'mp4').toLowerCase().replace(/[^a-z0-9]/g, '');
      const path = `${id}/${Date.now()}.${ext}`;
      const { error } = await sb.storage.from('videos').upload(path, file, { contentType: file.type || 'video/mp4', cacheControl: '604800' });
      if (error) { status.textContent = `Erreur vidéo : ${error.message}`; btn.disabled = false; return; }
      const old = S.exercises.find((x) => x.id === id)?.video_path;
      await sb.from('exercises').update({ video_path: path }).eq('id', id);
      if (old) await sb.storage.from('videos').remove([old]);
    }
    dlg.close();
    flash('Exercice enregistré.');
    return loadBase();
  }
});

// ---------------- Démarrage ----------------

(async () => {
  if (!configured) { el.innerHTML = '<p class="msg err" style="margin:24px">Configurez d’abord config.js.</p>'; return; }
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { location.href = 'index.html'; return; }
  const { data: me } = await sb.from('profiles').select('is_coach').eq('id', session.user.id).maybeSingle();
  if (!me?.is_coach) { el.innerHTML = '<p class="msg err" style="margin:24px">Accès réservé au coach. <a href="index.html">Retour au portail</a></p>'; return; }
  await loadBase();
})();

// =====================================================================
// Entraînements (côté coach) : bibliothèque, constructeur, plans, suivi
// =====================================================================

// « 45 », « 1:30 », « 2 min », « 90s » → secondes
function parseDur(v) {
  v = String(v || '').trim().toLowerCase().replace(',', '.');
  if (!v) return 0;
  let m = v.match(/^(\d+):(\d{1,2})$/); if (m) return +m[1] * 60 + +m[2];
  m = v.match(/^(\d+(?:\.\d+)?)\s*(min|mn|m)$/); if (m) return Math.round(+m[1] * 60);
  m = v.match(/^(\d+(?:\.\d+)?)\s*(s|sec|secondes?)?$/); if (m) return Math.round(+m[1]);
  return 0;
}
const durTxt = (sec) => !sec ? '' : sec % 60 === 0 && sec >= 60 ? `${sec / 60} min` : sec > 60 ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : String(sec);
let itemKey = 0;
const PLAN_DEFAULT = () => ({ start_date: localDate(), weeks: 4, days: [1, 3, 5] });

// Copie un modèle (et ses exercices) pour un client : ses réglages n'affectent que lui.
async function copyWorkoutFor(templateId, clientId) {
  const { data: w, error } = await sb.from('workouts').select('*, workout_items(*)').eq('id', templateId).single();
  if (error) return { error };
  const { id, created_at, workout_items, ...rest } = w;
  const r = await sb.from('workouts').insert({ ...rest, client_id: clientId }).select().single();
  if (r.error) return { error: r.error };
  const items = (workout_items || []).map(({ id: _i, workout_id, ...it }) => ({ ...it, workout_id: r.data.id }));
  if (items.length) { const e2 = await sb.from('workout_items').insert(items); if (e2.error) return { error: e2.error }; }
  return { id: r.data.id };
}
const blankItem = () => ({ _k: ++itemKey, exercise_id: '', name: '', sets: '3', reps: '10', dur: '', weight: '', rest: '60', notes: '', color: '', is_rest: false, m: '00', s: '40' });
const pad2 = (n) => String(n).padStart(2, '0');
function blankRow(rest, prev) {
  const used = prev ? PALETTE.indexOf(prev.color) : -1;
  return { ...blankItem(), name: rest ? 'Repos' : '', is_rest: rest, color: rest ? '#ef4444' : PALETTE[(used + 1) % PALETTE.length] === '#ef4444' ? PALETTE[(used + 2) % PALETTE.length] : PALETTE[(used + 1) % PALETTE.length], m: '00', s: rest ? '15' : '40' };
}
const rowSec = (it) => (parseInt(it.m, 10) || 0) * 60 + (parseInt(it.s, 10) || 0);

function libSeg() {
  return `<div class="segbtns" role="group" aria-label="Bibliothèque">
    <button data-wlib="workouts" aria-pressed="${S.wlib === 'workouts'}">Entraînements</button>
    <button data-wlib="exercises" aria-pressed="${S.wlib !== 'workouts'}">Exercices</button></div>`;
}

function viewWorkoutsLib() {
  const rows = S.workouts.map((x) => {
    const n = x.workout_items?.[0]?.count ?? 0;
    const used = S.allPlans.filter((p) => p.workout_id === x.id && p.active).length;
    return `<button class="lrow" data-wedit="${x.id}">
      <span class="avatar" style="background:${x.format === 'circuit' ? '#22c55e' : 'var(--navy)'}">${x.format === 'circuit' ? '⏱' : '≡'}</span>
      <span style="flex:1;min-width:0"><strong>${esc(x.title)}</strong><br><span class="small muted">${x.format === 'circuit' ? `Circuit · ${x.rounds} round${x.rounds > 1 ? 's' : ''}` : 'Gym · séries'} · ${n} exercice${n > 1 ? 's' : ''}${used ? ` · ${used} client${used > 1 ? 's' : ''}` : ''}</span></span><span aria-hidden="true">›</span></button>`;
  }).join('');
  return header('Bibliothèque', `${S.workouts.length} entraînement${S.workouts.length > 1 ? 's' : ''} · ${S.exercises.length} exercice${S.exercises.length > 1 ? 's' : ''}`)
    + `<div class="section">${msgBox()}${libSeg()}
        ${S.wkMissing ? '<p class="msg err">Les entraînements ne sont pas encore activés : exécutez le fichier migration-003 dans Supabase.</p>' : ''}
        <div class="row" style="gap:8px;flex-wrap:nowrap"><button class="btn" data-wnew="circuit" style="flex:1">+ Circuit</button><button class="btn ink" data-wnew="series" style="flex:1">+ Gym</button></div>
        <div class="card list-card">${rows || '<p class="muted" style="margin:0;padding:6px 2px">Aucun modèle. Les modèles servent de base réutilisable ; chaque client en reçoit une copie personnelle.</p>'}</div></div>`;
}

async function openBuilder(id, clientId = null) {
  if (id === 'new') {
    S.wedit = { id: null, client_id: clientId, title: '', description: '', format: S.newFormat || 'circuit', rounds: '3', round_rest: '', items: [] };
    if (S.wedit.format === 'circuit') { const a = blankRow(false); S.wedit.items.push(a, blankRow(true), blankRow(false, a)); } else S.wedit.items.push(blankItem());
  } else {
    const { data: x } = await sb.from('workouts').select('*').eq('id', id).single();
    const { data } = await sb.from('workout_items').select('*').eq('workout_id', id).order('sort');
    S.wedit = {
      id, client_id: x.client_id || null, title: x.title, description: x.description, format: x.format, rounds: String(x.rounds), round_rest: durTxt(x.round_rest_sec),
      items: (data || []).map((it) => ({ _k: ++itemKey, exercise_id: it.exercise_id || '', name: it.name, sets: String(it.sets), reps: it.reps, dur: durTxt(it.duration_sec), weight: it.weight, rest: durTxt(it.rest_sec), notes: it.notes, color: it.color || '', is_rest: !!it.is_rest, m: pad2(Math.floor(it.duration_sec / 60)), s: pad2(it.duration_sec % 60) })),
    };
    if (!S.wedit.items.length) S.wedit.items.push(blankItem());
  }
  S.view = 'wbuild'; S.msg = ''; window.scrollTo(0, 0); render();
}

function viewBuilder() {
  const e = S.wedit; if (!e) { S.view = 'library'; return viewLibrary(); }
  return e.format === 'circuit' ? viewCircuitBuilder(e) : viewGymBuilder(e);
}

function ownerLabel(e) {
  if (!e.client_id) return 'Modèle de la bibliothèque';
  const c = S.clients.find((x) => x.id === e.client_id);
  return `Pour ${esc(c?.full_name || c?.email || 'ce client')} uniquement`;
}

function formatSeg(e) {
  return `<div class="segbtns"><button type="button" data-wformat="circuit" aria-pressed="${e.format === 'circuit'}">Circuit · minuteur</button><button type="button" data-wformat="series" aria-pressed="${e.format !== 'circuit'}">Gym · séries</button></div>`;
}

function viewCircuitBuilder(e) {
  const per = e.items.reduce((t, it) => t + rowSec(it), 0);
  const R = Math.max(1, parseInt(e.rounds, 10) || 1);
  const lastRest = e.items.length && e.items[e.items.length - 1].is_rest ? rowSec(e.items[e.items.length - 1]) : 0;
  const total = per * R - lastRest + (R - 1) * parseDur(e.round_rest);
  const rows = e.items.map((it, i) => `<div class="crow ${it.is_rest ? 'is-rest' : ''}" data-row="${i}">
      <span class="handle" data-drag="${i}" aria-label="Déplacer" role="button" tabindex="0">☰</span>
      <label for="cn-${it._k}" style="position:absolute;left:-9999px">Nom</label>
      <input class="cname" id="cn-${it._k}" data-if="${i}:name" value="${esc(it.name)}" placeholder="${it.is_rest ? 'Repos' : 'Nom de l’exercice'}">
      <button type="button" class="swatch" data-color="${i}" style="background:${it.color || '#e5e7eb'}" aria-label="Changer la couleur"></button>
      <span class="mmss"><input data-if="${i}:m" inputmode="numeric" maxlength="2" value="${esc(it.m)}" aria-label="Minutes"><span>:</span><input data-if="${i}:s" inputmode="numeric" maxlength="2" value="${esc(it.s)}" aria-label="Secondes"></span>
      <button type="button" class="cdel" data-idel="${i}" aria-label="Supprimer la ligne">✕</button></div>`).join('');
  const opts = (sel) => `<option value="">Sans vidéo</option>` + S.exercises.filter((x) => x.video_path).map((x) => `<option value="${x.id}" ${x.id === sel ? 'selected' : ''}>${esc(x.name_fr)}</option>`).join('');
  const vids = S.exercises.some((x) => x.video_path) ? e.items.map((it, i) => it.is_rest ? '' : `<div class="row" style="flex-wrap:nowrap;gap:8px"><span class="small" style="flex:1;min-width:0">${esc(it.name || '—')}</span>
      <select class="input" data-if="${i}:exercise_id" aria-label="Vidéo pour ${esc(it.name || 'cet exercice')}" style="height:40px;width:55%;font-size:14px">${opts(it.exercise_id)}</select></div>`).join('') : '';
  return header(e.id ? 'Modifier le circuit' : 'Nouveau circuit', ownerLabel(e), true)
    + `<form id="f-workout" class="section wk-builder" style="gap:12px;padding-bottom:30px">${msgBox()}
      ${formatSeg(e)}
      <div class="card stack" style="gap:10px">
        <div class="row" style="flex-wrap:nowrap;gap:10px;align-items:flex-end">
          <div class="field" style="flex:1"><label for="w-title">Nom du circuit</label><input class="input" id="w-title" data-wf="title" required value="${esc(e.title)}" placeholder="HIIT 20 min"></div>
          <div class="field" style="width:84px"><label for="w-rounds">Rounds</label><input class="input" id="w-rounds" data-wf="rounds" inputmode="numeric" value="${esc(e.rounds)}" style="text-align:center"></div></div>
        <div class="field"><label for="w-desc" class="small muted">Description (facultatif, visible par le client)</label><textarea class="input" id="w-desc" data-wf="description" style="min-height:60px" placeholder="Échauffement, matériel…">${esc(e.description)}</textarea></div>
      </div>
      <div class="row" style="padding:4px 2px 0"><strong style="font:600 13px Saira,sans-serif;letter-spacing:.14em;text-transform:uppercase">Actions</strong><span class="small muted" id="c-total">Total ≈ ${fmtDur(total)}</span></div>
      <div class="crows" id="crows">${rows}</div>
      <div class="row" style="gap:8px;flex-wrap:nowrap"><button type="button" class="btn outline small" data-radd="work" style="flex:1">+ Exercice</button><button type="button" class="btn outline small" data-radd="rest" style="flex:1">+ Repos</button></div>
      <div class="field"><label for="w-rr" class="small muted">Repos entre les rounds (facultatif)</label><input class="input" id="w-rr" data-wf="round_rest" value="${esc(e.round_rest)}" placeholder="ex. 1:00" style="height:44px"></div>
      ${vids ? `<details class="card"><summary style="cursor:pointer;font-weight:600">Vidéos (facultatif)</summary><div class="stack" style="gap:8px;margin-top:10px">${vids}</div></details>` : ''}
      <div class="row" style="gap:8px;flex-wrap:nowrap"><button type="submit" class="btn" style="flex:2">Enregistrer</button><button type="button" class="btn ink" data-wtest style="flex:1">▶ Tester</button></div>
      ${e.id ? `<div class="row" style="gap:8px"><button type="button" class="btn outline small" data-wdup style="flex:1">Dupliquer</button><button type="button" class="btn danger small" data-wdel style="flex:1">Supprimer</button></div>` : ''}
    </form>`;
}

function viewGymBuilder(e) {
  const circuit = false;
  const opts = (sel) => `<option value="">— Nom libre —</option>` + S.exercises.map((x) => `<option value="${x.id}" ${x.id === sel ? 'selected' : ''}>${esc(x.name_fr)}${x.video_path ? ' ▶' : ''}</option>`).join('');
  const items = e.items.map((it, i) => `<div class="item">
      <div class="row" style="flex-wrap:nowrap"><strong style="font:700 18px Saira,sans-serif;color:var(--blue)">${two(i + 1)}</strong>
        <span class="row" style="gap:4px;flex-wrap:nowrap">
          <button type="button" class="btn outline small" data-imove="${i}:-1" aria-label="Monter" ${i === 0 ? 'disabled' : ''} style="width:44px;padding:0">↑</button>
          <button type="button" class="btn outline small" data-imove="${i}:1" aria-label="Descendre" ${i === e.items.length - 1 ? 'disabled' : ''} style="width:44px;padding:0">↓</button>
          <button type="button" class="btn danger small" data-idel="${i}" aria-label="Retirer" style="width:44px;padding:0">✕</button></span></div>
      <div class="field"><label class="small muted" for="ie-${it._k}">Exercice de la bibliothèque (▶ = vidéo)</label>
        <select class="input" id="ie-${it._k}" data-if="${i}:exercise_id" style="height:48px">${opts(it.exercise_id)}</select></div>
      ${it.exercise_id ? '' : `<div class="field"><label class="small muted" for="in-${it._k}">Nom de l’exercice</label><input class="input" id="in-${it._k}" data-if="${i}:name" value="${esc(it.name)}" placeholder="ex. Goblet squat" style="height:48px"></div>`}
      <div class="grid3">
        ${circuit ? '' : `<div class="field"><label for="is-${it._k}">Séries</label><input class="input" id="is-${it._k}" data-if="${i}:sets" inputmode="numeric" value="${esc(it.sets)}"></div>`}
        <div class="field"><label for="ir-${it._k}">Répétitions</label><input class="input" id="ir-${it._k}" data-if="${i}:reps" value="${esc(it.reps)}" placeholder="10 ou 8-12"></div>
        <div class="field"><label for="id-${it._k}">Durée</label><input class="input" id="id-${it._k}" data-if="${i}:dur" value="${esc(it.dur)}" placeholder="45 s, 1:30"></div>
        <div class="field"><label for="iw-${it._k}">Charge</label><input class="input" id="iw-${it._k}" data-if="${i}:weight" value="${esc(it.weight)}" placeholder="20 kg"></div>
        <div class="field"><label for="ix-${it._k}">Repos après</label><input class="input" id="ix-${it._k}" data-if="${i}:rest" value="${esc(it.rest)}" placeholder="60 s"></div>
      </div>
      <div class="field"><label class="small muted" for="io-${it._k}">Consigne (facultatif)</label><input class="input" id="io-${it._k}" data-if="${i}:notes" value="${esc(it.notes)}" placeholder="Dos neutre, descendre lentement" style="height:48px"></div>
    </div>`).join('');
  return header(e.id ? 'Modifier l’entraînement' : 'Nouvel entraînement gym', ownerLabel(e), true)
    + `<form id="f-workout" class="section wk-builder" style="gap:14px;padding-bottom:30px">${msgBox()}${formatSeg(e)}
      <div class="card stack">
        <div class="field"><label for="w-title">Titre</label><input class="input" id="w-title" data-wf="title" required value="${esc(e.title)}" placeholder="Renforcement postural A"></div>
        <div class="field"><label for="w-desc">Description (visible par le client)</label><textarea class="input" id="w-desc" data-wf="description" placeholder="Objectif, échauffement, matériel…">${esc(e.description)}</textarea></div>
        <p class="small muted" style="margin:0">Le client fait toutes les séries d’un exercice avant de passer au suivant.</p>
        ${circuit ? `<div class="grid2s"><div class="field"><label for="w-rounds">Nombre de tours</label><input class="input" id="w-rounds" data-wf="rounds" inputmode="numeric" value="${esc(e.rounds)}"></div>
          <div class="field"><label for="w-rr">Repos entre les tours</label><input class="input" id="w-rr" data-wf="round_rest" value="${esc(e.round_rest)}" placeholder="90 s, 2 min"></div></div>` : ''}
      </div>
      <p class="small muted" style="margin:0 4px">Pour un exercice chronométré, remplissez « Durée » (le client aura un compte à rebours). Sinon, « Répétitions ».</p>
      ${items}
      <button type="button" class="btn outline" data-iadd>+ Ajouter un exercice</button>
      ${S.exercises.length ? '' : '<p class="small muted" style="margin:0">Astuce : créez vos exercices avec vidéo dans Bibliothèque → Exercices pour les retrouver ici.</p>'}
      <div class="row" style="gap:8px;flex-wrap:nowrap"><button type="submit" class="btn" style="flex:2">Enregistrer</button><button type="button" class="btn ink" data-wtest style="flex:1">▶ Tester</button></div>
      ${e.id ? `<div class="row" style="gap:8px"><button type="button" class="btn outline small" data-wdup style="flex:1">Dupliquer</button><button type="button" class="btn danger small" data-wdel style="flex:1">Supprimer</button></div>` : ''}
    </form>`;
}

async function saveBuilder() {
  const e = S.wedit;
  if (!e.title.trim()) return flash('Donnez un titre à l’entraînement.', true);
  const circuit = e.format === 'circuit';
  const items = e.items.filter((it) => circuit ? (it.is_rest ? rowSec(it) > 0 : (it.name.trim() || it.exercise_id)) : (it.exercise_id || it.name.trim()));
  if (!items.length) return flash('Ajoutez au moins un exercice.', true);
  const row = {
    title: e.title.trim(), description: e.description.trim(), format: e.format,
    rounds: Math.min(50, Math.max(1, parseInt(e.rounds, 10) || 1)), round_rest_sec: parseDur(e.round_rest),
  };
  let id = e.id, error;
  const isNew = !id;
  if (id) ({ error } = await sb.from('workouts').update(row).eq('id', id));
  else { const r = await sb.from('workouts').insert({ ...row, client_id: e.client_id || null }).select().single(); error = r.error; id = r.data?.id; }
  if (error) return flash(`Erreur : ${error.message}`, true);
  await sb.from('workout_items').delete().eq('workout_id', id);
  const ex = Object.fromEntries(S.exercises.map((x) => [x.id, x]));
  const { error: e2 } = await sb.from('workout_items').insert(items.map((it, i) => ({
    workout_id: id, sort: i, exercise_id: it.exercise_id || null,
    name: circuit ? (it.name.trim() || (it.is_rest ? 'Repos' : ex[it.exercise_id]?.name_fr || '')) : it.exercise_id ? (ex[it.exercise_id]?.name_fr || it.name) : it.name.trim(),
    sets: circuit ? 1 : Math.min(50, Math.max(1, parseInt(it.sets, 10) || 1)), reps: circuit ? '' : String(it.reps || '').trim(),
    duration_sec: circuit ? rowSec(it) : parseDur(it.dur), weight: circuit ? '' : String(it.weight || '').trim(),
    rest_sec: circuit ? 0 : parseDur(it.rest), notes: circuit ? '' : String(it.notes || '').trim(),
    color: circuit ? (it.color || '') : '', is_rest: circuit ? !!it.is_rest : false,
  })));
  if (e2) return flash(`Erreur : ${e2.message}`, true);
  if (S.testAfterSave) {
    S.testAfterSave = false;
    if (isNew && e.client_id) await sb.from('client_workouts').insert({ client_id: e.client_id, workout_id: id, ...PLAN_DEFAULT() });
    location.href = `index.html?preview=${id}`; return;
  }
  if (e.client_id) {
    if (isNew) await sb.from('client_workouts').insert({ client_id: e.client_id, workout_id: id, ...PLAN_DEFAULT() });
    S.wedit = null; S.view = 'client'; S.ctab = 'wk'; S.selected = e.client_id;
    S.msg = isNew ? 'Entraînement créé et ajouté au plan (Lu Me Ve, 4 semaines). Ajustez avec « Réglages ».' : 'Modifications enregistrées.'; S.err = false;
    return loadBase();
  }
  S.wedit = null; S.view = 'library'; S.wlib = 'workouts';
  S.msg = 'Modèle enregistré. Pour l’utiliser : profil du client → Entraîn. → Depuis la bibliothèque.'; S.err = false;
  return loadBase();
}

// ---------- Onglet « Entraîn. » du profil client ----------
function cWorkouts(c) {
  const name = esc((c.full_name || c.email).split(' ')[0]);
  const opts = S.workouts.map((x) => `<option value="${x.id}">${esc(x.title)} · ${x.format === 'circuit' ? 'Circuit' : 'Gym'}</option>`).join('');
  const dayBoxes = (sel) => DAYS.map((d, i) => `<label><input type="checkbox" name="day" value="${i + 1}" ${sel.includes(i + 1) ? 'checked' : ''}><span>${d}</span></label>`).join('');
  const weeksSel = (id, v) => `<select class="input" id="${id}">${[1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => `<option value="${n}" ${n === v ? 'selected' : ''}>${n} semaine${n > 1 ? 's' : ''}</option>`).join('')}</select>`;
  const create = `<div class="card stack" style="gap:10px">
      <strong>Nouvel entraînement pour ${name}</strong>
      <div class="row" style="gap:8px;flex-wrap:nowrap">
        <button class="btn small" data-cnew="circuit" style="flex:1">+ Circuit</button>
        <button class="btn ink small" data-cnew="series" style="flex:1">+ Gym</button></div>
      ${S.workouts.length ? `<button class="btn outline small" data-showlib>${S.showLib ? 'Fermer' : 'Depuis la bibliothèque (modèles)'}</button>` : ''}
      ${S.showLib && S.workouts.length ? `<form id="f-plan" class="stack" style="gap:10px">
        <select class="input" id="pl-w" aria-label="Modèle">${opts}</select>
        <div class="grid2s"><div class="field"><label for="pl-start">Début</label><input class="input" id="pl-start" type="date" value="${localDate()}"></div>
          <div class="field"><label for="pl-weeks">Durée</label>${weeksSel('pl-weeks', 4)}</div></div>
        <fieldset style="border:0;margin:0;padding:0" class="stack"><legend class="small muted" style="margin-bottom:6px">Jours</legend><div class="days">${dayBoxes([1, 3, 5])}</div></fieldset>
        <p class="small muted" style="margin:0">Une copie personnelle sera créée pour ${name} : vos ajustements ne toucheront pas les autres clients.</p>
        <button class="btn small" type="submit">Assigner</button></form>` : ''}
    </div>`;
  const form = create;
  const cfgForm = (cw) => S.cfgOpen !== cw.id ? '' : `<form id="f-plancfg" data-id="${cw.id}" class="stack" style="gap:10px;border-top:1px solid var(--line);padding-top:12px">
      <div class="grid2s"><div class="field"><label for="pc-start">Début</label><input class="input" id="pc-start" type="date" value="${cw.start_date}"></div>
        <div class="field"><label for="pc-weeks">Durée</label>${weeksSel('pc-weeks', cw.weeks)}</div></div>
      <div class="days">${dayBoxes(cw.days || [])}</div>
      <button class="btn small" type="submit">Enregistrer les réglages</button></form>`;
  const plans = S.cplans.map((cw) => {
    const st = planStats(cw, S.cwsessions);
    const hist = S.cwsessions.filter((s) => s.client_workout_id === cw.id);
    const best = hist.length ? Math.min(...hist.map((x) => x.duration_sec)) : null;
    const maxD = Math.max(1, ...hist.map((x) => x.duration_sec)), minD = Math.min(...hist.map((x) => x.duration_sec), maxD);
    const bars = hist.slice(0, 12).reverse().map((h) => `<div style="height:${maxD === minD ? 60 : 25 + 75 * (h.duration_sec - minD) / (maxD - minD)}%" title="${fmtDate(h.finished_at)} : ${fmtDur(h.duration_sec)}"></div>`).join('');
    const rows = hist.map((h, i) => {
      const prev = hist[i + 1]; const d = prev ? h.duration_sec - prev.duration_sec : null;
      const wts = (h.results || []).filter((r) => r.weight).map((r) => `${esc(r.name)} ${esc(r.weight)}`).join(' · ');
      return `<div class="lrow" style="cursor:default;align-items:flex-start"><span style="flex:1;min-width:0">
        <strong>${fmtDur(h.duration_sec)}</strong>${d ? ` <span class="small" style="color:${d < 0 ? 'var(--blue)' : 'var(--warn)'}">${fmtDelta(d)}</span>` : ''}${h.duration_sec === best && hist.length > 1 ? ' <span class="tag">Meilleur</span>' : ''}<br>
        <span class="small muted">${fmtDate(h.finished_at, { weekday: 'short', day: 'numeric', month: 'short' })}${h.effort ? ` · effort ${h.effort}/10` : ''}${h.pain !== null && h.pain !== undefined ? ` · douleur ${h.pain}/10` : ''}</span>
        ${wts ? `<br><span class="small">${wts}</span>` : ''}${h.notes ? `<br><span class="small" style="font-style:italic">« ${esc(h.notes)} »</span>` : ''}</span></div>`;
    }).join('');
    return `<article class="card stack" style="gap:10px;${cw.active ? '' : 'opacity:.6'}">
      <div class="row"><strong style="font:600 18px Saira,sans-serif">${esc(cw.workouts?.title || '—')}</strong><span class="small muted">${(cw.days || []).map((d) => DAYS[d - 1]).join(' ')}</span></div>
      <span class="small muted">Semaine ${st.week}/${st.weeks} · ${st.done}/${st.planned} séances · début ${fmtDate(cw.start_date)}${best !== null ? ` · meilleur ${fmtDur(best)}` : ''}</span>
      <div class="planbar"><div style="width:${st.planned ? Math.min(100, Math.round((st.done / st.planned) * 100)) : 0}%"></div></div>
      ${hist.length > 1 ? `<div class="stack" style="gap:4px"><span class="small muted">Temps par séance (plus bas = plus rapide)</span><div class="bars" style="height:70px">${bars}</div></div>` : ''}
      ${hist.length ? `<div class="list-card" style="margin:0 -16px">${rows}</div>` : '<span class="small muted">Pas encore fait.</span>'}
      <div class="row" style="gap:8px;flex-wrap:nowrap">
        <button class="btn small" data-wedit="${cw.workout_id}" style="flex:2">Modifier ${cw.workouts?.format === 'circuit' ? 'le circuit' : 'l’entraînement'}</button>
        <button class="btn ink small" data-ptest="${cw.workout_id}" style="flex:1">▶ Tester</button></div>
      <div class="row" style="gap:8px;justify-content:flex-start">
        <button class="btn outline small" data-pcfg="${cw.id}">${S.cfgOpen === cw.id ? 'Fermer' : 'Réglages (jours, durée)'}</button>
        <button class="btn outline small" data-ptoggle="${cw.id}">${cw.active ? 'Pause' : 'Réactiver'}</button>
        <button class="btn danger small" data-pdel="${cw.id}" aria-label="Retirer ce plan">✕</button></div>
      ${cfgForm(cw)}</article>`;
  }).join('');
  return migBanner() + form + (plans || '<p class="muted" style="margin:4px 2px">Aucun entraînement assigné.</p>');
}
