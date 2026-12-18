// Panneau coach · Functional Body Method (mobile d'abord, français)
import { sb, configured, esc, daysAgo, localDate, LOGO, WORDMARK } from './lib.js?v=202612181241';
import { fmtDur, fmtDelta, planStats, DAYS, PALETTE, inkOn } from './workouts.js?v=202612181241';
import { monthGrid, groupSets, progression, perfPanel, fmtMetric, exerciseNames, fmtW, COMMON_LIFTS } from './calendar.js?v=202612181241';
import { BOOKING_URL } from './config.js?v=202612181241';
import { registerSW, enablePush, pushState } from './push.js?v=202612181241';
import { SUPABASE_URL } from './config.js?v=202612181241';
import { MAX_UPLOAD, canCompress, compressVideo, uploadWithProgress, signedUrls } from './video-tools.js?v=202612181241';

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
  ssets: [], allSetNames: [], calMonth: null, calDay: null, sedit: null, progEx: '', exnotes: [], pMetric: 'top', lifts: [], needMig7: false, liftQ: '', liftEdit: null,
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
  const vp = await sb.from('app_settings').select('value').eq('key', 'vapid_public').maybeSingle();
  S.vapidPub = vp.error ? null : (vp.data?.value || null);
  S.needMig5 = (wk.data || []).length > 0 && !('client_id' in wk.data[0]);
  S.workouts = (wk.data || []).filter((x) => !x.client_id); S.allPlans = pl.data || []; S.weekWk = ws.count || 0;
  S.wkMissing = !!wk.error;
  const lf = await sb.from('lifts').select('*').order('name');
  S.needMig7 = !!lf.error; S.lifts = lf.data || [];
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
  const ss = await sb.from('session_sets').select('*').eq('client_id', id).order('sort').order('set_no');
  S.needMig6 = !!ss.error || (S.sessions.length > 0 && !('start_time' in S.sessions[0]));
  S.ssets = ss.data || [];
  const xn = await sb.from('session_exercise_notes').select('*').eq('client_id', id);
  S.exnotes = xn.error ? [] : (xn.data || []);
  await loadClientVideos(id, false);
  await loadNotifs(id);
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
    if (c.pending) { if (!c.invited_at) out.push({ c, level: 'info', text: 'Fiche sans compte · invitation pas encore envoyée' }); continue; }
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
  const cur = S.view === 'client' || S.view === 'sedit' ? 'clients' : S.view === 'wbuild' ? 'library' : S.view;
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
  return `<div class="section install-card"><div class="card stack" style="gap:8px"><strong>Installer l’app sur votre téléphone</strong>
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
      <span class="avatar${c.pending ? ' pending' : ''}">${first(c).slice(0, 1).toUpperCase()}</span>
      <span style="flex:1;min-width:0"><strong>${esc(c.full_name || c.email)}</strong><br>
        <span class="small muted">${c.pending ? `<span class="tag tag-pending">${c.invited_at ? 'Invité · compte pas encore créé' : 'Fiche sans compte'}</span>` : `${esc(c.programme_title || 'Sans programme')} · ${ago(st.since)}`}</span></span>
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
          <button class="btn small" id="b-invite" style="height:48px;white-space:nowrap">+ Nouveau</button></div>
        <div class="card list-card">${rows || '<p class="muted" style="margin:0;padding:6px 2px">Aucun client connecté pour l’instant.</p>'}</div>
        ${pend ? `<p class="eyebrow" style="margin:8px 2px 0">Invitations en attente</p><div class="card list-card">${pend}</div>` : ''}
      </div>`;
}

function viewClient() {
  const c = S.clients.find((x) => x.id === S.selected);
  if (!c) { S.view = 'clients'; return viewClients(); }
  const st = clientStats(c.id, S.logs);
  const tabs = [['wk', 'Entraîn.'], ['exos', 'Exercices'], ['notes', 'Notes'], ['sessions', 'Calendrier'], ['videos', 'Vidéos'], ['notifs', 'Rappels'], ['progress', 'Progrès'], ['infos', 'Infos']]
    .map(([k, l]) => `<button data-ctab="${k}" ${S.ctab === k ? 'aria-current="page"' : ''}>${l}</button>`).join('');
  const body = { wk: cWorkouts, notes: cNotes, exos: cExos, sessions: cSessions, videos: cVideos, notifs: cNotifs, progress: cProgress, infos: cInfos }[S.ctab](c, st);
  return header(esc(c.full_name || c.email), esc(c.programme_title || c.email || (c.pending ? 'Fiche sans compte' : '')), true)
    + `<div class="ctabs">${tabs}</div><div class="section">${msgBox()}${pendingBanner(c)}${body}</div>`;
}

function pendingBanner(c) {
  if (!c.pending) return '';
  const when = c.invited_at ? `Invitation envoyée le ${fmtDate(c.invited_at, { day: 'numeric', month: 'long' })}. ` : '';
  return `<div class="card stack pend-card" style="gap:10px">
      <div class="row" style="justify-content:flex-start;gap:10px;flex-wrap:nowrap"><span class="pend-ico" aria-hidden="true">✦</span>
        <div><strong>Fiche sans compte</strong><p class="small muted" style="margin:2px 0 0;line-height:1.5">${when}Vous pouvez déjà écrire ses notes, séances et charges. Quand ${esc(first(c))} créera son compte avec ${c.email ? `<strong>${esc(c.email)}</strong>` : 'son courriel'}, tout ce qui est visible pour le client l’y attendra déjà.</p></div></div>
      ${c.email ? `<button class="btn small" data-invite-client="${c.id}">${c.invited_at ? 'Renvoyer l’invitation' : 'Envoyer l’invitation'}</button>`
        : `<form id="f-pendmail" class="row" style="gap:8px;flex-wrap:nowrap"><input class="input" name="email" type="email" required placeholder="Courriel du client" aria-label="Courriel du client" style="height:44px;flex:1;min-width:0"><button class="btn small" type="submit" style="white-space:nowrap">Inviter</button></form>`}
    </div>`;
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
      <div class="field"><label for="p-email">Courriel</label><input class="input" id="p-email" type="email" value="${esc(c.email || '')}" placeholder="client@exemple.com" autocomplete="off"></div>
      <div class="field"><label for="p-phone">Téléphone</label><input class="input" id="p-phone" type="tel" value="${esc(c.phone || '')}" placeholder="514 555-1234" autocomplete="off"></div>
      ${c.pending ? '' : '<p class="small muted" style="margin:-4px 2px 0;line-height:1.5">Si vous changez le courriel, le client se connectera avec le nouveau courriel et le même mot de passe.</p>'}
      <p class="small muted" style="margin:0">${c.pending ? 'Fiche sans compte' : esc(c.email)} · langue ${c.lang.toUpperCase()} · consentement ${c.consent_at ? 'donné le ' + fmtDate(c.consent_at) : 'pas encore donné'}</p>
      <button class="btn small" type="submit">Enregistrer</button></form>
    <button class="btn danger small" data-delete-client="${c.id}" style="align-self:flex-start">Supprimer ce client et toutes ses données</button>`;
}

function viewLibrary() {
  const rows = S.exercises.map((e) => `<button class="lrow" data-edit="${e.id}">
      <span class="avatar" style="background:${e.video_path ? 'var(--blue)' : 'var(--line)'};color:${e.video_path ? '#fff' : 'var(--muted)'}">▶</span>
      <span style="flex:1;min-width:0"><strong>${esc(e.name_fr)}</strong><br><span class="small muted">${esc(e.default_dose || '—')} · ${e.video_path ? 'vidéo' : 'pas de vidéo'}</span></span><span aria-hidden="true">›</span></button>`).join('');
  if (S.wlib === 'workouts') return viewWorkoutsLib();
  if (S.wlib === 'lifts') return viewLifts();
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
  if (((S.view === 'wbuild' && S.wedit) || (S.view === 'sedit' && S.sedit)) && !confirm('Quitter sans enregistrer ?')) { history.pushState({ fbm: 1, ...snap() }, ''); return; }
  if (S.view === 'sedit') S.sedit = null;
  if (st.view === 'sedit') st.view = 'client';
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
  const v = { dash: viewDash, clients: viewClients, client: viewClient, library: viewLibrary, wbuild: viewBuilder, sedit: viewSessionEditor, pushsetup: viewPushSetup }[S.view] || viewDash;
  const fid = ['q', 'lq'].includes(document.activeElement?.id) ? document.activeElement.id : null;
  el.innerHTML = `<div class="app coach-app"><div class="with-tabbar">${v()}</div>${tabBar()}</div>`;
  if (fid) { const q = el.querySelector('#' + fid); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }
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
function waNumber(phone) {
  let d = String(phone || '').replace(/\D/g, '');
  if (d.length === 10) d = '1' + d;            // numéro canadien sans indicatif
  return d.length >= 11 ? d : '';
}
function openShare(name, email, phone = '') {
  const txt = inviteText(name, email);
  const wa = `https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(txt)}`;
  const mail = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent('Votre espace privé · Functional Body Method')}&body=${encodeURIComponent(txt)}`;
  dlg.innerHTML = `<div class="stack">
    <h2 style="font-size:22px">Envoyer l’invitation</h2>
    <p class="small muted" style="margin:0">${esc(email)} peut maintenant créer son compte. Envoyez-lui ce message :</p>
    <textarea class="input" id="share-txt" readonly style="min-height:260px;font-size:14px">${esc(txt)}</textarea>
    <a class="btn" href="${wa}" target="_blank" rel="noopener" style="background:#1f9d55">WhatsApp${waNumber(phone) ? ` · ${esc(phone)}` : ''}</a>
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
    <p class="small muted" style="margin:0;line-height:1.5">Créez sa fiche maintenant (par exemple après un massage), écrivez vos notes et séances, et envoyez l’invitation quand vous voulez.</p>
    <div class="field"><label for="i-name">Nom complet</label><input class="input" id="i-name" required autocomplete="off"></div>
    <div class="field"><label for="i-email">Courriel <span class="muted" style="font-weight:400">· nécessaire pour l’invitation</span></label><input class="input" id="i-email" type="email" autocomplete="off"></div>
    <div class="field"><label for="i-phone">Téléphone <span class="muted" style="font-weight:400">· facultatif, pour WhatsApp</span></label><input class="input" id="i-phone" type="tel" autocomplete="off" placeholder="514 555-1234"></div>
    <fieldset class="seg"><legend style="position:absolute;left:-9999px">Langue</legend>
      <label><input type="radio" name="lang" value="fr" checked> Français</label><label><input type="radio" name="lang" value="en"> English</label></fieldset>
    <p class="small" id="i-status" role="status" style="margin:0;color:var(--warn)"></p>
    <button class="btn" type="submit" value="fiche">Créer la fiche</button>
    <button class="btn ink" type="submit" value="invite">Créer et envoyer l’invitation</button>
    <button class="btn outline small" type="button" data-close>Annuler</button>
  </form>`;
  dlg.showModal();
  dlg.querySelector('#i-name').focus();
}

// Invitation d'une fiche existante : autorise le courriel, puis message WhatsApp / courriel
async function inviteClient(c) {
  if (!c.email) return flash('Ajoutez d’abord son courriel.', true);
  const r = await sb.from('invites').upsert({ email: c.email, full_name: c.full_name || '' }, { onConflict: 'email' });
  if (r.error) return flash(`Erreur : ${r.error.message}`, true);
  const now = new Date().toISOString();
  await sb.from('profiles').update({ invited_at: now }).eq('id', c.id);
  c.invited_at = now; render();
  openShare(c.full_name, c.email, c.phone);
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
  if (sessionEditorInput(t)) return;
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
  if (sessionEditorClick(b)) return;
  if (b.dataset.view) { S.view = b.dataset.view; S.msg = ''; window.scrollTo(0, 0); return render(); }
  if (b.dataset.ctab) { S.ctab = b.dataset.ctab; S.msg = ''; return render(); }
  if (b.id === 'b-back' && S.view === 'sedit') { if (!confirm('Quitter sans enregistrer ?')) return; S.sedit = null; S.view = 'client'; S.msg = ''; return render(); }
  if (b.id === 'b-back' && S.view === 'pushsetup') { S.view = S.selected ? 'client' : 'dash'; S.msg = ''; return render(); }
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
  if (notifClick(b)) return;
  if (b.dataset.cvvis) return toggleVideo(b.dataset.cvvis);
  if (b.dataset.cvdel) return deleteVideo(b.dataset.cvdel);
  if (b.dataset.inviteClient) return inviteClient(S.clients.find((x) => x.id === b.dataset.inviteClient));
  if (b.dataset.deleteClient) {
    const c = S.clients.find((x) => x.id === b.dataset.deleteClient);
    if (!confirm(`Supprimer définitivement ${c.full_name || c.email}, son programme, ses notes, ses séances, ses vidéos et tout son historique ?`)) return;
    if (S.selected === c.id && S.cvideos.length) await sb.storage.from('client-videos').remove(S.cvideos.map((v) => v.path));
    await sb.from('profiles').delete().eq('id', c.id);
    if (c.email) await sb.from('invites').delete().eq('email', c.email);
    S.selected = null; S.view = 'clients';
    S.msg = c.pending ? 'Fiche supprimée.' : `Données supprimées. Pour terminer, supprimez aussi le compte ${c.email} dans Supabase → Authentication → Users.`; S.err = false;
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
  if (f.id === 'f-cvideo') { await uploadClientVideos(f); return; }
  if (['f-cpriv', 'f-nset', 'f-nmsg', 'f-nsend'].includes(f.id)) { await notifSubmit(f); if (btn) btn.disabled = false; return; }
  if (f.id === 'f-pendmail') {
    const email = f.email.value.trim().toLowerCase();
    const c = S.clients.find((x) => x.id === S.selected);
    if (S.clients.some((x) => x.email === email && x.id !== c.id)) { if (btn) btn.disabled = false; return flash(`${email} a déjà une fiche.`, true); }
    const { error } = await sb.from('profiles').update({ email }).eq('id', c.id);
    if (error) { if (btn) btn.disabled = false; return flash(`Erreur : ${error.message}`, true); }
    c.email = email;
    return inviteClient(c);
  }
  if (f.id === 'f-profile') {
    const c = S.clients.find((x) => x.id === S.selected);
    const has8 = 'pending' in (c || {});
    const email = val('#p-email').toLowerCase();
    const phone = val('#p-phone');
    const mig = (n) => `Exécutez d’abord le SQL « migration-00${n} » dans Supabase (SQL Editor), puis rechargez la page.`;
    if ((phone !== (c.phone || '') || email !== (c.email || '')) && !has8) { if (btn) btn.disabled = false; return flash(mig(8), true); }
    if (email && S.clients.some((x) => x.id !== c.id && x.email === email)) { if (btn) btn.disabled = false; return flash(`${email} est déjà utilisé par un autre client.`, true); }
    const upd = { full_name: val('#p-name'), programme_title: val('#p-title'), next_appointment: val('#p-appt') };
    if (has8) upd.phone = phone;
    const emailChanged = has8 && email !== (c.email || '');
    if (emailChanged && c.pending) upd.email = email || null;
    let { error } = await sb.from('profiles').update(upd).eq('id', S.selected);
    if (!error && emailChanged && !c.pending) {
      if (!email) { if (btn) btn.disabled = false; return flash('Un compte actif doit garder un courriel.', true); }
      const r = await sb.rpc('coach_set_email', { client: c.id, new_email: email });
      if (r.error) {
        if (btn) btn.disabled = false;
        return flash(/coach_set_email|function|schema cache/i.test(r.error.message) ? mig(9) : `Courriel non modifié : ${r.error.message}`, true);
      }
    }
    if (!error && emailChanged && c.pending && c.invited_at && email) {
      await sb.from('invites').upsert({ email, full_name: upd.full_name }, { onConflict: 'email' });
      if (c.email) await sb.from('invites').delete().eq('email', c.email);
    }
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
  if (f.id === 'f-sedit') { await saveSession(); if (btn) btn.disabled = false; return; }
  if (f.id === 'f-lift' || f.id === 'f-liftedit') { await saveLift(f); if (btn) btn.disabled = false; return; }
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
    const mode = ev.submitter?.value || 'fiche';
    const email = f.querySelector('#i-email').value.trim().toLowerCase();
    const name = f.querySelector('#i-name').value.trim();
    const phone = f.querySelector('#i-phone').value.trim();
    const lang = f.querySelector('input[name=lang]:checked')?.value || 'fr';
    const status = f.querySelector('#i-status');
    const stop = (m) => { status.textContent = m; f.querySelectorAll('button[type=submit]').forEach((x) => { x.disabled = false; }); };
    if (mode === 'invite' && !email) return stop('Ajoutez son courriel pour envoyer l’invitation (ou créez seulement la fiche).');
    if (email && S.clients.some((c) => c.email === email)) return stop(`${email} a déjà une fiche.`);
    const { data, error } = await sb.from('profiles').insert({ full_name: name, email: email || null, phone, lang, pending: true }).select().single();
    if (error) {
      if (/pending|phone|row-level|permission/i.test(error.message)) return stop('Exécutez d’abord le SQL « migration-008 » dans Supabase pour créer des fiches sans compte.');
      return stop(/duplicate|unique/i.test(error.message) ? `${email} a déjà une fiche.` : `Erreur : ${error.message}`);
    }
    dlg.close();
    S.clients = [...S.clients.filter((x) => x.id !== data.id), data].sort((a, c) => (a.full_name || '').localeCompare(c.full_name || '', 'fr'));
    S.view = 'client'; S.ctab = 'notes'; S.msg = `Fiche de ${name} créée.`; S.err = false;
    await loadClient(data.id);
    if (mode === 'invite') await inviteClient(S.clients.find((x) => x.id === data.id));
    return;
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
  S.coachId = session.user.id;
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
const blankItem = () => ({ _k: ++itemKey, exercise_id: '', name: '', sets: S.wedit?.format === 'rehab' ? '2' : '3', reps: '10', dur: '', weight: '', rest: S.wedit?.format === 'rehab' ? '30' : '60', notes: '', color: '', is_rest: false, m: '00', s: '40', side: '', tempo: '' });
// Libellés des trois types d'entraînement
const FMT = { circuit: { label: 'Circuit', icon: '⏱', bg: '#22c55e' }, series: { label: 'Gym', icon: '≡', bg: 'var(--navy)' }, rehab: { label: 'Posturo · Rehab', icon: '✚', bg: '#0d9488' } };
const fmtOf = (f) => FMT[f] || FMT.series;
const pad2 = (n) => String(n).padStart(2, '0');
function blankRow(rest, prev) {
  const used = prev ? PALETTE.indexOf(prev.color) : -1;
  return { ...blankItem(), name: rest ? 'Repos' : '', is_rest: rest, color: rest ? '#ef4444' : PALETTE[(used + 1) % PALETTE.length] === '#ef4444' ? PALETTE[(used + 2) % PALETTE.length] : PALETTE[(used + 1) % PALETTE.length], m: '00', s: rest ? '15' : '40' };
}
const rowSec = (it) => (parseInt(it.m, 10) || 0) * 60 + (parseInt(it.s, 10) || 0);

function libSeg() {
  return `<div class="segbtns" role="group" aria-label="Bibliothèque">
    <button data-wlib="workouts" aria-pressed="${S.wlib === 'workouts'}">Entraînements</button>
    <button data-wlib="exercises" aria-pressed="${S.wlib === 'exercises'}">Exercices</button>
    <button data-wlib="lifts" aria-pressed="${S.wlib === 'lifts'}">Répertoire</button></div>`;
}

function viewWorkoutsLib() {
  const rows = S.workouts.map((x) => {
    const n = x.workout_items?.[0]?.count ?? 0;
    const used = S.allPlans.filter((p) => p.workout_id === x.id && p.active).length;
    return `<button class="lrow" data-wedit="${x.id}">
      <span class="avatar" style="background:${fmtOf(x.format).bg}">${fmtOf(x.format).icon}</span>
      <span style="flex:1;min-width:0"><strong>${esc(x.title)}</strong><br><span class="small muted">${x.format === 'circuit' ? `Circuit · ${x.rounds} round${x.rounds > 1 ? 's' : ''}` : x.format === 'rehab' ? 'Posturo · Rehab' : 'Gym · séries'} · ${n} exercice${n > 1 ? 's' : ''}${used ? ` · ${used} client${used > 1 ? 's' : ''}` : ''}</span></span><span aria-hidden="true">›</span></button>`;
  }).join('');
  return header('Bibliothèque', `${S.workouts.length} entraînement${S.workouts.length > 1 ? 's' : ''} · ${S.exercises.length} exercice${S.exercises.length > 1 ? 's' : ''}`)
    + `<div class="section">${msgBox()}${libSeg()}
        ${S.wkMissing ? '<p class="msg err">Les entraînements ne sont pas encore activés : exécutez le fichier migration-003 dans Supabase.</p>' : ''}
        <div class="newwk"><button class="btn" data-wnew="circuit">+ Circuit</button><button class="btn ink" data-wnew="series">+ Gym</button><button class="btn rehab" data-wnew="rehab">+ Posturo · Rehab</button></div>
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
      items: (data || []).map((it) => ({ _k: ++itemKey, exercise_id: it.exercise_id || '', name: it.name, sets: String(it.sets), reps: it.reps, dur: durTxt(it.duration_sec), weight: it.weight, rest: durTxt(it.rest_sec), notes: it.notes, color: it.color || '', is_rest: !!it.is_rest, side: it.side || '', tempo: it.tempo || '', m: pad2(Math.floor(it.duration_sec / 60)), s: pad2(it.duration_sec % 60) })),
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
  return `<div class="segbtns"><button type="button" data-wformat="circuit" aria-pressed="${e.format === 'circuit'}">Circuit</button><button type="button" data-wformat="series" aria-pressed="${e.format === 'series'}">Gym</button><button type="button" data-wformat="rehab" aria-pressed="${e.format === 'rehab'}">Posturo · Rehab</button></div>`;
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
  const rehab = e.format === 'rehab';
  const sideOpts = (v) => [['', 'Bilatéral / —'], ['both', 'Chaque côté (G puis D)'], ['left', 'Gauche seulement'], ['right', 'Droite seulement'], ['alt', 'En alternance']]
    .map(([k, l]) => `<option value="${k}" ${k === (v || '') ? 'selected' : ''}>${l}</option>`).join('');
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
        <div class="field"><label for="id-${it._k}">${rehab ? 'Maintien' : 'Durée'}</label><input class="input" id="id-${it._k}" data-if="${i}:dur" value="${esc(it.dur)}" placeholder="${rehab ? '5 s, 30 s' : '45 s, 1:30'}"></div>
        ${rehab ? `<div class="field"><label for="it-${it._k}">Tempo</label><input class="input" id="it-${it._k}" data-if="${i}:tempo" value="${esc(it.tempo || '')}" placeholder="3-1-3"></div>` : ''}
        <div class="field"><label for="iw-${it._k}">${rehab ? 'Matériel' : 'Charge'}</label><input class="input" id="iw-${it._k}" data-if="${i}:weight" value="${esc(it.weight)}" placeholder="${rehab ? 'Élastique rouge' : '20 kg'}"></div>
        <div class="field"><label for="ix-${it._k}">Repos après</label><input class="input" id="ix-${it._k}" data-if="${i}:rest" value="${esc(it.rest)}" placeholder="${rehab ? '30 s' : '60 s'}"></div>
      </div>
      ${rehab ? `<div class="field"><label class="small muted" for="isd-${it._k}">Côté</label><select class="input" id="isd-${it._k}" data-if="${i}:side" style="height:48px">${sideOpts(it.side)}</select></div>` : ''}
      <div class="field"><label class="small muted" for="io-${it._k}">Consigne (facultatif)</label><input class="input" id="io-${it._k}" data-if="${i}:notes" value="${esc(it.notes)}" placeholder="${rehab ? 'Omoplate basse, respirer, douleur max 3/10' : 'Dos neutre, descendre lentement'}" style="height:48px"></div>
    </div>`).join('');
  return header(e.id ? (rehab ? 'Modifier le programme rehab' : 'Modifier l’entraînement') : (rehab ? 'Nouveau Posturo · Rehab' : 'Nouvel entraînement gym'), ownerLabel(e), true)
    + `<form id="f-workout" class="section wk-builder" style="gap:14px;padding-bottom:30px">${msgBox()}${formatSeg(e)}
      <div class="card stack">
        <div class="field"><label for="w-title">Titre</label><input class="input" id="w-title" data-wf="title" required value="${esc(e.title)}" placeholder="${rehab ? 'Rehab épaule droite · phase 1' : 'Renforcement postural A'}"></div>
        <div class="field"><label for="w-desc">Description (visible par le client)</label><textarea class="input" id="w-desc" data-wf="description" placeholder="Objectif, échauffement, matériel…">${esc(e.description)}</textarea></div>
        <p class="small muted" style="margin:0">${rehab ? 'Le client suit chaque exercice série par série (et côté par côté), puis note sa douleur avant et après la séance.' : 'Le client fait toutes les séries d’un exercice avant de passer au suivant.'}</p>
        ${circuit ? `<div class="grid2s"><div class="field"><label for="w-rounds">Nombre de tours</label><input class="input" id="w-rounds" data-wf="rounds" inputmode="numeric" value="${esc(e.rounds)}"></div>
          <div class="field"><label for="w-rr">Repos entre les tours</label><input class="input" id="w-rr" data-wf="round_rest" value="${esc(e.round_rest)}" placeholder="90 s, 2 min"></div></div>` : ''}
      </div>
      <p class="small muted" style="margin:0 4px">${rehab ? 'Maintien seul (ex. 30 s) = compte à rebours. Répétitions + maintien (ex. 10 × 5 s) = le client tient chaque répétition puis valide la série.' : 'Pour un exercice chronométré, remplissez « Durée » (le client aura un compte à rebours). Sinon, « Répétitions ».'}</p>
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
  if (error) return flash(/format_check|check constraint/.test(error.message) ? 'Exécutez d’abord le SQL « migration-010 » dans Supabase pour activer Posturo · Rehab.' : `Erreur : ${error.message}`, true);
  await sb.from('workout_items').delete().eq('workout_id', id);
  const ex = Object.fromEntries(S.exercises.map((x) => [x.id, x]));
  const { error: e2 } = await sb.from('workout_items').insert(items.map((it, i) => ({
    workout_id: id, sort: i, exercise_id: it.exercise_id || null,
    name: circuit ? (it.name.trim() || (it.is_rest ? 'Repos' : ex[it.exercise_id]?.name_fr || '')) : it.exercise_id ? (ex[it.exercise_id]?.name_fr || it.name) : it.name.trim(),
    sets: circuit ? 1 : Math.min(50, Math.max(1, parseInt(it.sets, 10) || 1)), reps: circuit ? '' : String(it.reps || '').trim(),
    duration_sec: circuit ? rowSec(it) : parseDur(it.dur), weight: circuit ? '' : String(it.weight || '').trim(),
    rest_sec: circuit ? 0 : parseDur(it.rest), notes: circuit ? '' : String(it.notes || '').trim(),
    color: circuit ? (it.color || '') : '', is_rest: circuit ? !!it.is_rest : false,
    ...(e.format === 'rehab' ? { side: it.side || '', tempo: String(it.tempo || '').trim() } : {}),
  })));
  if (e2) return flash(/side|tempo/.test(e2.message) ? 'Exécutez d’abord le SQL « migration-010 » dans Supabase pour activer Posturo · Rehab.' : `Erreur : ${e2.message}`, true);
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
  const opts = S.workouts.map((x) => `<option value="${x.id}">${esc(x.title)} · ${fmtOf(x.format).label}</option>`).join('');
  const dayBoxes = (sel) => DAYS.map((d, i) => `<label><input type="checkbox" name="day" value="${i + 1}" ${sel.includes(i + 1) ? 'checked' : ''}><span>${d}</span></label>`).join('');
  const weeksSel = (id, v) => `<select class="input" id="${id}">${[1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => `<option value="${n}" ${n === v ? 'selected' : ''}>${n} semaine${n > 1 ? 's' : ''}</option>`).join('')}</select>`;
  const create = `<div class="card stack" style="gap:10px">
      <strong>Nouvel entraînement pour ${name}</strong>
      <div class="newwk">
        <button class="btn" data-cnew="circuit">+ Circuit</button>
        <button class="btn ink" data-cnew="series">+ Gym</button>
        <button class="btn rehab" data-cnew="rehab">+ Posturo · Rehab</button></div>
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
        <span class="small muted">${fmtDate(h.finished_at, { weekday: 'short', day: 'numeric', month: 'short' })}${h.effort ? ` · effort ${h.effort}/10` : ''}${h.pain_before !== null && h.pain_before !== undefined ? ` · douleur ${h.pain_before} → ${h.pain ?? '—'}/10` : h.pain !== null && h.pain !== undefined ? ` · douleur ${h.pain}/10` : ''}</span>
        ${wts ? `<br><span class="small">${wts}</span>` : ''}${h.notes ? `<br><span class="small" style="font-style:italic">« ${esc(h.notes)} »</span>` : ''}</span></div>`;
    }).join('');
    return `<article class="card stack" style="gap:10px;${cw.active ? '' : 'opacity:.6'}">
      <div class="row"><strong style="font:600 18px Saira,sans-serif">${esc(cw.workouts?.title || '—')}</strong><span class="small muted">${(cw.days || []).map((d) => DAYS[d - 1]).join(' ')}</span></div>
      <span class="small muted">Semaine ${st.week}/${st.weeks} · ${st.done}/${st.planned} séances · début ${fmtDate(cw.start_date)}${best !== null ? ` · meilleur ${fmtDur(best)}` : ''}</span>
      <div class="planbar"><div style="width:${st.planned ? Math.min(100, Math.round((st.done / st.planned) * 100)) : 0}%"></div></div>
      ${hist.length > 1 ? `<div class="stack" style="gap:4px"><span class="small muted">Temps par séance (plus bas = plus rapide)</span><div class="bars" style="height:70px">${bars}</div></div>` : ''}
      ${hist.length ? `<div class="list-card" style="margin:0 -16px">${rows}</div>` : '<span class="small muted">Pas encore fait.</span>'}
      <div class="row" style="gap:8px;flex-wrap:nowrap">
        <button class="btn small" data-wedit="${cw.workout_id}" style="flex:2">Modifier ${cw.workouts?.format === 'circuit' ? 'le circuit' : cw.workouts?.format === 'rehab' ? 'le programme' : 'l’entraînement'}</button>
        <button class="btn ink small" data-ptest="${cw.workout_id}" style="flex:1">▶ Tester</button></div>
      <div class="row" style="gap:8px;justify-content:flex-start">
        <button class="btn outline small" data-pcfg="${cw.id}">${S.cfgOpen === cw.id ? 'Fermer' : 'Réglages (jours, durée)'}</button>
        <button class="btn outline small" data-ptoggle="${cw.id}">${cw.active ? 'Pause' : 'Réactiver'}</button>
        <button class="btn danger small" data-pdel="${cw.id}" aria-label="Retirer ce plan">✕</button></div>
      ${cfgForm(cw)}</article>`;
  }).join('');
  return migBanner() + form + (plans || '<p class="muted" style="margin:4px 2px">Aucun entraînement assigné.</p>');
}

// =====================================================================
// Calendrier des séances et charges (coach)
// =====================================================================

function sessionsOfDay(day) { return S.sessions.filter((x) => x.session_date === day).sort((a, b) => String(a.start_time || '').localeCompare(String(b.start_time || ''))); }
const hhmm = (t) => (t ? String(t).slice(0, 5).replace(':', ' h ') : '');

// Exercices d'une séance : séries + notes (une note peut exister sans série)
function sessionGroups(sid) {
  const groups = groupSets(S.ssets.filter((s) => s.session_id === sid)).map((g) => ({ ...g, notes: [] }));
  S.exnotes.filter((n) => n.session_id === sid).forEach((n) => {
    let g = groups.find((x) => x.exercise.trim().toLowerCase() === n.exercise.trim().toLowerCase());
    if (!g) { g = { exercise: n.exercise, unit: 'lb', sets: [], notes: [] }; groups.push(g); }
    g.notes.push(n);
  });
  return groups;
}
const noteLine = (n) => `<p class="exnote-v${n.private ? ' priv' : ''}">${n.private ? '<span class="lock" title="Note privée : visible par vous seulement">🔒</span>' : ''}${esc(n.note)}</p>`;

function sessionCard(x, editable) {
  const groups = sessionGroups(x.id);
  const loads = groups.map((g) => `<div class="stack" style="gap:6px"><strong style="font-size:15px">${esc(g.exercise)}</strong>
      ${g.sets.length ? `<div class="setline">${g.sets.map((s) => `<span class="setpill">S${s.set_no} · ${fmtW(s.weight)} ${s.unit}${s.reps !== null && s.reps !== undefined ? ` × ${s.reps}` : ''}</span>`).join('')}</div>` : ''}
      ${g.notes.map(noteLine).join('')}</div>`).join('');
  return `<article class="card stack" style="gap:10px">
      <div class="row"><strong style="font:600 17px Saira,sans-serif">${esc(x.service || 'Séance')}</strong>
        <span class="small muted">${fmtDate(x.session_date, { weekday: 'short', day: 'numeric', month: 'short' })}${x.start_time ? ` · ${hhmm(x.start_time)}` : ''}</span></div>
      ${x.summary ? `<p style="margin:0;line-height:1.55;white-space:pre-line">${esc(x.summary)}</p>` : ''}
      ${loads}
      ${editable ? `<div class="row" style="gap:8px;justify-content:flex-start"><button class="btn outline small" data-sedit="${x.id}">Modifier</button><button class="btn danger small" data-del-session="${x.id}" aria-label="Supprimer la séance">✕</button></div>` : ''}
    </article>`;
}

function cSessions() {
  if (!S.calMonth) { const n = new Date(); S.calMonth = new Date(n.getFullYear(), n.getMonth(), 1); }
  const day = S.calDay || localDate();
  const list = sessionsOfDay(day);
  const today = localDate();
  const next = S.sessions.filter((x) => x.session_date >= today).sort((a, b) => (a.session_date + (a.start_time || '')).localeCompare(b.session_date + (b.start_time || '')))[0];
  const names = exerciseNames(S.ssets);
  if (!S.progEx || !names.includes(S.progEx)) S.progEx = names[0] || '';
  const prog = S.progEx ? progression(S.progEx, S.ssets, S.sessions) : { points: [] };
  return `${S.needMig6 ? '<p class="msg err">Action requise : exécutez le SQL « migration-006 » dans Supabase pour activer l’heure et les charges.</p>' : ''}
    <div class="cal-layout">
      <div class="stack" style="gap:12px">
        <div class="card cal-card">${monthGrid(S.calMonth, S.sessions, day)}</div>
        <div class="row" style="gap:8px;flex-wrap:nowrap"><button class="btn" data-sedit="new" style="flex:1">+ Séance le ${fmtDate(day, { day: 'numeric', month: 'short' })}</button></div>
        ${next ? `<p class="small muted" style="margin:0 4px">Prochaine séance : <strong style="color:var(--ink)">${fmtDate(next.session_date, { weekday: 'long', day: 'numeric', month: 'long' })}${next.start_time ? ` à ${hhmm(next.start_time)}` : ''}</strong></p>` : ''}</div>
      <div class="stack cal-day" style="gap:12px">
        <p class="eyebrow" style="margin:6px 2px 0">${fmtDate(day, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        ${list.length ? list.map((x) => sessionCard(x, true)).join('') : '<p class="muted" style="margin:0 4px">Aucune séance ce jour-là.</p>'}</div></div>
    ${perfCard(names, prog)}`;
}

function perfCard(names, prog) {
  if (!names.length) return `<div class="card stack" style="margin-top:8px"><strong>Performance par exercice</strong>
      <p class="muted" style="margin:0">Notez des charges dans une séance (exercice, séries, poids, répétitions) pour voir le graphique ici.</p></div>`;
  const m = S.pMetric;
  const unitOf = (k) => (k === 'totalReps' ? '' : prog.unit);
  const notesOf = (sid) => S.exnotes.filter((n) => n.session_id === sid && n.exercise.trim().toLowerCase() === S.progEx.trim().toLowerCase());
  const hist = [...prog.points].reverse().map((p) => `<div class="phist">
      <span class="d">${fmtDate(p.date, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
      <span>${p.top !== null ? `<strong>${fmtW(p.top)} ${prog.unit}</strong>${p.reps ? ` × ${p.reps}` : ''}` : '—'}</span>
      <span class="small muted">1RM ${fmtMetric(p.e1rm, 'e1rm')} · Vol ${fmtMetric(p.vol, 'vol')} · ${p.sets} série${p.sets > 1 ? 's' : ''}</span>
      ${notesOf(p.sid).map(noteLine).join('')}</div>`).join('');
  return `<div class="card stack perf" style="margin-top:8px">
      <div class="row"><strong>Performance par exercice</strong><span class="small muted">${prog.points.length} séance${prog.points.length > 1 ? 's' : ''}</span></div>
      <div class="field" style="margin:0"><label for="progex">Exercice</label>
        <select class="input" id="progex" data-progex>${names.map((n) => `<option ${n === S.progEx ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
      ${perfPanel(prog, m)}
      ${hist ? `<details class="phist-wrap" open><summary>Historique détaillé</summary>${hist}</details>` : ''}
    </div>`;
}

// ---------- Éditeur de séance ----------
let setKey = 0;
const blankSet = (prev) => ({ _k: ++setKey, weight: prev?.weight ?? '', reps: prev?.reps ?? '' });
const blankEx = (name = '') => ({ _k: ++setKey, exercise: name, unit: S.lastUnit || 'lb', sets: [blankSet()], note: '', pnote: '' });

function openSessionEditor(id) {
  const day = S.calDay || localDate();
  if (id === 'new') {
    const lastSvc = [...S.sessions].sort((x, y) => y.session_date.localeCompare(x.session_date))[0]?.service;
    S.sedit = { id: null, date: day, time: '', service: SERVICES.includes(lastSvc) ? lastSvc : SERVICES[0], summary: '', exercises: [] };
  } else {
    const x = S.sessions.find((s) => s.id === id);
    const groups = sessionGroups(id);
    S.sedit = {
      id, date: x.session_date, time: x.start_time ? String(x.start_time).slice(0, 5) : '', service: x.service || SERVICES[0], summary: x.summary || '',
      exercises: groups.map((g) => ({ _k: ++setKey, exercise: g.exercise, unit: g.unit,
        sets: g.sets.length ? g.sets.map((s) => ({ _k: ++setKey, weight: s.weight === null ? '' : String(Number(s.weight)), reps: s.reps === null ? '' : String(s.reps) })) : [blankSet()],
        note: g.notes.filter((n) => !n.private).map((n) => n.note).join('\n'), pnote: g.notes.filter((n) => n.private).map((n) => n.note).join('\n') })),
    };
  }
  S.view = 'sedit'; S.msg = ''; window.scrollTo(0, 0); render();
}

function lastTimeHint(name) {
  const n = name.trim().toLowerCase(); if (!n) return '';
  const prev = S.ssets.filter((s) => s.exercise.trim().toLowerCase() === n && s.session_id !== S.sedit.id);
  if (!prev.length) return '';
  const date = Object.fromEntries(S.sessions.map((x) => [x.id, x.session_date]));
  const lastId = prev.map((s) => s.session_id).sort((a, b) => (date[b] || '').localeCompare(date[a] || ''))[0];
  const ss = prev.filter((s) => s.session_id === lastId).sort((a, b) => a.set_no - b.set_no);
  return `<div class="hint">Dernière fois (${fmtDate(date[lastId], { day: 'numeric', month: 'short' })}) : ${ss.map((s) => `${fmtW(s.weight)}${s.reps ? '×' + s.reps : ''}`).join(' · ')} ${ss[0].unit}
    <button type="button" class="linkbtn" data-copylast="${esc(name)}" style="margin-left:6px">Reprendre</button></div>`;
}

function viewSessionEditor() {
  const e = S.sedit; if (!e) { S.view = 'client'; return viewClient(); }
  const c = S.clients.find((x) => x.id === S.selected);
  const opts = SERVICES.map((s) => `<option ${s === e.service ? 'selected' : ''}>${s}</option>`).join('');
  const exs = e.exercises.map((x, i) => `<div class="card stack" style="gap:10px">
      <div class="row" style="flex-wrap:nowrap;gap:8px">
        <label for="sx-${x._k}" style="position:absolute;left:-9999px">Exercice</label>
        ${isChosen(x) ? `<button type="button" class="exchip" data-exchange="${i}" aria-label="Changer d’exercice (${esc(x.exercise)})"><strong>${esc(x.exercise)}</strong><span>Changer</span></button>`
        : `<div class="combo"><input class="input" id="sx-${x._k}" data-sx="${i}:exercise" value="${esc(x.exercise)}" placeholder="🔍 Chercher dans le répertoire" autocomplete="off" role="combobox" aria-autocomplete="list" aria-controls="sug-${i}" aria-expanded="false" style="height:48px">
          <div class="lsug" id="sug-${i}" role="listbox" aria-label="Exercices du répertoire"></div></div>`}
        <button type="button" class="btn danger small" data-sxdel="${i}" aria-label="Retirer l’exercice" style="width:44px;padding:0">✕</button></div>
      <div id="hint-${i}">${lastTimeHint(x.exercise)}</div>
      <div class="row" style="justify-content:flex-start;gap:8px"><span class="small muted">Unité</span>
        <span class="unit-toggle" role="group" aria-label="Unité"><button type="button" data-sunit="${i}:lb" aria-pressed="${x.unit === 'lb'}">lb</button><button type="button" data-sunit="${i}:kg" aria-pressed="${x.unit === 'kg'}">kg</button></span></div>
      <div class="setgrid"><span class="h">Série</span><span class="h">Poids (${x.unit})</span><span class="h">Répétitions</span><span></span>
        ${x.sets.map((s, j) => `<span class="n">Set ${j + 1}</span>
          <input class="input" inputmode="decimal" data-ss="${i}:${j}:weight" value="${esc(s.weight)}" aria-label="Poids série ${j + 1}" placeholder="0">
          <input class="input" inputmode="numeric" data-ss="${i}:${j}:reps" value="${esc(s.reps)}" aria-label="Répétitions série ${j + 1}" placeholder="0">
          <button type="button" class="cdel" data-ssdel="${i}:${j}" aria-label="Retirer la série ${j + 1}">✕</button>`).join('')}</div>
      <button type="button" class="btn outline small" data-ssadd="${i}">+ Série</button>
      <div class="field" style="margin:0"><label for="sn-${x._k}">Note sur l’exercice <span class="muted" style="font-weight:400">· visible par le client</span></label>
        <textarea class="input exnote" id="sn-${x._k}" data-sx="${i}:note" rows="2" placeholder="Technique, sensation, consigne pour la prochaine fois…">${esc(x.note || '')}</textarea></div>
      <div class="field" style="margin:0"><label for="sp-${x._k}">🔒 Note privée <span class="muted" style="font-weight:400">· vous seulement</span></label>
        <textarea class="input exnote priv" id="sp-${x._k}" data-sx="${i}:pnote" rows="2" placeholder="Compensation, douleur, idée de progression…">${esc(x.pnote || '')}</textarea></div>
    </div>`).join('');
  return header(e.id ? 'Modifier la séance' : 'Nouvelle séance', esc(c?.full_name || ''), true)
    + `<form id="f-sedit" class="section" style="gap:12px;padding-bottom:30px">${msgBox()}
      <div class="card stack">
        <div class="grid2s"><div class="field"><label for="se-date">Date</label><input class="input" id="se-date" type="date" data-se="date" value="${e.date}" required></div>
          <div class="field"><label for="se-time">Heure</label><input class="input" id="se-time" type="time" data-se="time" value="${e.time}"></div></div>
        <div class="field"><label for="se-service">Service</label><select class="input" id="se-service" data-se="service">${opts}</select></div>
        <div class="field"><label for="se-sum">Résumé (visible par le client)</label><textarea class="input" id="se-sum" data-se="summary" placeholder="Zones travaillées, observations, recommandations…">${esc(e.summary)}</textarea></div>
      </div>
      <div class="row" style="padding:2px"><strong style="font:600 13px Saira,sans-serif;letter-spacing:.14em;text-transform:uppercase">Charges</strong><span class="small muted">visibles par le client, sauf notes privées</span></div>
      ${S.needMig7 ? '<p class="msg err">Exécutez le SQL « migration-007 » dans Supabase pour activer le répertoire d’exercices et les notes par exercice.</p>' : ''}
      ${exs || '<p class="muted" style="margin:0 4px">Ajoutez les exercices faits pendant la séance avec leurs séries.</p>'}
      <button type="button" class="btn outline" data-sxadd>+ Exercice</button>
      <button type="submit" class="btn">Enregistrer la séance</button>
    </form>`;
}

async function saveSession() {
  const e = S.sedit;
  if (!e.date) return flash('Choisissez une date.', true);
  if (useRegistry()) {
    const known = new Set(exerciseNames(S.ssets));
    for (const x of e.exercises) {
      const n = x.exercise.trim(); if (!n || S.lifts.some((l) => l.name === n) || known.has(n)) { x.editing = false; continue; }
      const dup = sameLift(n);
      if (dup) { x.exercise = dup.name; x.editing = false; continue; }
      return flash(`« ${n} » n’est pas dans votre répertoire : choisissez un exercice de la liste ou appuyez sur « Ajouter au répertoire ».`, true);
    }
  }
  const row = { client_id: S.selected, session_date: e.date, service: e.service, summary: e.summary.trim(), start_time: e.time || null };
  let id = e.id, error;
  if (id) ({ error } = await sb.from('sessions').update(row).eq('id', id));
  else { const r = await sb.from('sessions').insert(row).select().single(); error = r.error; id = r.data?.id; }
  if (error) return flash(/start_time/.test(error.message) ? 'Exécutez d’abord le SQL « migration-006 » dans Supabase.' : `Erreur : ${error.message}`, true);
  await sb.from('session_sets').delete().eq('session_id', id);
  const rows = [];
  e.exercises.filter((x) => x.exercise.trim()).forEach((x, i) => x.sets.forEach((s, j) => {
    const w = String(s.weight).replace(',', '.').trim(), r = String(s.reps).trim();
    if (w === '' && r === '') return;
    rows.push({ session_id: id, client_id: S.selected, sort: i, exercise: x.exercise.trim(), set_no: j + 1, unit: x.unit, weight: w === '' || isNaN(+w) ? null : +w, reps: r === '' || isNaN(+r) ? null : Math.round(+r) });
  }));
  if (rows.length) { const r2 = await sb.from('session_sets').insert(rows); if (r2.error) return flash(`Erreur charges : ${r2.error.message}`, true); }
  if (!S.needMig7) {
    await sb.from('session_exercise_notes').delete().eq('session_id', id);
    const nrows = [];
    e.exercises.filter((x) => x.exercise.trim()).forEach((x) => {
      if ((x.note || '').trim()) nrows.push({ session_id: id, client_id: S.selected, exercise: x.exercise.trim(), note: x.note.trim(), private: false });
      if ((x.pnote || '').trim()) nrows.push({ session_id: id, client_id: S.selected, exercise: x.exercise.trim(), note: x.pnote.trim(), private: true });
    });
    if (nrows.length) { const r3 = await sb.from('session_exercise_notes').insert(nrows); if (r3.error) return flash(`Erreur notes : ${r3.error.message}`, true); }
  }
  S.lastUnit = e.exercises[e.exercises.length - 1]?.unit || S.lastUnit;
  S.calDay = e.date; const d = new Date(+e.date.slice(0, 4), +e.date.slice(5, 7) - 1, 1); S.calMonth = d;
  S.sedit = null; S.view = 'client'; S.ctab = 'sessions';
  S.msg = 'Séance enregistrée. Le client la voit dans son calendrier.'; S.err = false;
  return loadClient(S.selected);
}

function sessionEditorClick(b) {
  const e = S.sedit;
  if (b.dataset.calNav) { S.calMonth = new Date(S.calMonth.getFullYear(), S.calMonth.getMonth() + +b.dataset.calNav, 1); render(); return true; }
  if (b.dataset.calDay) { S.calDay = b.dataset.calDay; render(); return true; }
  if (b.dataset.sedit) { openSessionEditor(b.dataset.sedit); return true; }
  if (b.dataset.pmetric) { S.pMetric = b.dataset.pmetric; render(); return true; }
  if (liftsClick(b)) return true;
  if (!e) return false;
  if (b.dataset.exchange !== undefined) { const x = e.exercises[+b.dataset.exchange]; x.editing = true; x.exercise = ''; render(); el.querySelector(`[data-sx="${b.dataset.exchange}:exercise"]`)?.focus(); return true; }
  if (b.dataset.pick !== undefined) { Object.assign(e.exercises[+b.dataset.pick], { exercise: b.dataset.name, editing: false }); render(); el.querySelector(`[data-ss="${b.dataset.pick}:0:weight"]`)?.focus(); return true; }
  if (b.dataset.liftadd !== undefined) { addLiftFromEditor(+b.dataset.liftadd); return true; }
  if (b.hasAttribute('data-sxadd')) { e.exercises.push(blankEx()); render(); const ins = el.querySelectorAll('[data-sx$=":exercise"]'); ins[ins.length - 1]?.focus(); return true; }
  if (b.dataset.sxdel !== undefined) { e.exercises.splice(+b.dataset.sxdel, 1); render(); return true; }
  if (b.dataset.ssadd !== undefined) { const x = e.exercises[+b.dataset.ssadd]; x.sets.push(blankSet(x.sets[x.sets.length - 1])); render(); return true; }
  if (b.dataset.ssdel) { const [i, j] = b.dataset.ssdel.split(':').map(Number); e.exercises[i].sets.splice(j, 1); if (!e.exercises[i].sets.length) e.exercises[i].sets.push(blankSet()); render(); return true; }
  if (b.dataset.sunit) { const [i, u] = b.dataset.sunit.split(':'); e.exercises[+i].unit = u; render(); return true; }
  if (b.dataset.copylast) {
    const n = b.dataset.copylast.trim().toLowerCase();
    const idx = e.exercises.findIndex((x) => x.exercise.trim().toLowerCase() === n);
    const date = Object.fromEntries(S.sessions.map((x) => [x.id, x.session_date]));
    const prev = S.ssets.filter((s) => s.exercise.trim().toLowerCase() === n && s.session_id !== e.id);
    const lastId = prev.map((s) => s.session_id).sort((a, c) => (date[c] || '').localeCompare(date[a] || ''))[0];
    const ss = prev.filter((s) => s.session_id === lastId).sort((a, c) => a.set_no - c.set_no);
    if (idx >= 0 && ss.length) { e.exercises[idx].unit = ss[0].unit; e.exercises[idx].sets = ss.map((s) => ({ _k: ++setKey, weight: s.weight === null ? '' : String(Number(s.weight)), reps: s.reps === null ? '' : String(s.reps) })); render(); }
    return true;
  }
  return false;
}

function sessionEditorInput(t) {
  const e = S.sedit;
  if (t.dataset.progex !== undefined && t.tagName === 'SELECT') { S.progEx = t.value; render(); return true; }
  if (t.id === 'lq') { S.liftQ = t.value; render(); return true; }
  if (!e) return false;
  if (t.dataset.se) { e[t.dataset.se] = t.value; return true; }
  if (t.dataset.sx) {
    const [i, k] = t.dataset.sx.split(':');
    if (k === 'note' || k === 'pnote') { e.exercises[+i][k] = t.value; return true; }
    e.exercises[+i].exercise = t.value;
    const h = el.querySelector(`#hint-${i}`); if (h) h.innerHTML = lastTimeHint(t.value);
    showSug(+i);
    return true;
  }
  if (t.dataset.ss) { const [i, j, k] = t.dataset.ss.split(':'); e.exercises[+i].sets[+j][k] = t.value; return true; }
  return false;
}

// =====================================================================
// Répertoire d'exercices (coach seulement) + choix dans l'éditeur
// =====================================================================

const LIFT_CATS = ['Poussée', 'Tirage', 'Jambes', 'Tronc', 'Mobilité', 'Autre'];
const fold = (v) => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

function liftNames() {
  const reg = S.lifts.map((l) => l.name);
  return [...new Set([...exerciseNames(S.ssets), ...(reg.length ? reg : COMMON_LIFTS)])];
}

// Clé de comparaison : sans accents, majuscules, ponctuation, mots vides ni pluriels
const STOP = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'a', 'au', 'aux', 'en', 'et', 'avec', 'sur', 'the', 'with', 'of']);
const words = (n) => fold(n).replace(/[^a-z0-9]+/g, ' ').split(' ').filter((w) => w && !STOP.has(w)).map((w) => (w.length > 3 ? w.replace(/(es|s|x)$/, '') : w));
const liftKey = (n) => words(n).sort().join(' ');
function lev(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);   // lettres inversées
  }
  return d[a.length][b.length];
}
// Même exercice (doublon) : mêmes mots, ou faute de frappe légère
function sameLift(n) {
  const k = liftKey(n); if (!k) return null;
  const alias = (n) => [...n.matchAll(/\(([^)]+)\)/g)].map((m) => liftKey(m[1])).concat(liftKey(n.replace(/\([^)]*\)/g, '')));
  return S.lifts.find((l) => liftKey(l.name) === k) || S.lifts.find((l) => alias(l.name).includes(k)) || S.lifts.find((l) => k.length >= 5 && lev(liftKey(l.name), k) <= (k.length >= 9 ? 2 : 1)) || null;
}
// Exercices proches (contiennent les mêmes mots)
function nearLifts(n) {
  const ws = words(n); if (!ws.length) return [];
  return S.lifts.filter((l) => { const lw = words(l.name); return ws.every((w) => lw.some((x) => x.startsWith(w) || lev(x, w) <= (w.length >= 6 ? 1 : 0))); });
}
const useRegistry = () => S.lifts.length > 0 && !S.needMig7;
const isChosen = (x) => useRegistry() && !x.editing && S.lifts.some((l) => l.name === x.exercise);

function showSug(i) {
  const box = el.querySelector(`#sug-${i}`); const inp = el.querySelector(`[data-sx="${i}:exercise"]`);
  if (!box || !inp) return;
  const raw = inp.value.trim(); const q = fold(raw);
  const recent = new Set(exerciseNames(S.ssets).map(fold));
  const opt = (n, extra = '') => `<button type="button" role="option" data-pick="${i}" data-name="${esc(n)}">${recent.has(fold(n)) ? '<i class="rdot" title="Déjà fait par ce client"></i>' : ''}<span style="flex:1">${esc(n)}</span>${extra}</button>`;
  if (!useRegistry()) {   // pas encore de répertoire : suggestions simples
    const hits = liftNames().filter((n) => !q || fold(n).includes(q)).slice(0, 8);
    box.innerHTML = hits.map((n) => opt(n)).join(''); return;
  }
  const dup = raw ? sameLift(raw) : null;
  let hits = raw ? [...new Set([...(dup ? [dup] : []), ...nearLifts(raw), ...S.lifts.filter((l) => fold(l.name).includes(q))])] : [...S.lifts];
  hits.sort((a, b) => (b === dup) - (a === dup) || (recent.has(fold(b.name)) - recent.has(fold(a.name))) || a.name.localeCompare(b.name, 'fr'));
  hits = hits.slice(0, raw ? 8 : 60);
  let add = '';
  if (raw && dup) add = `<p class="lsug-note">« ${esc(dup.name)} » est déjà dans votre répertoire : choisissez-le ci-dessus.</p>`;
  else if (raw) add = `<button type="button" class="lsug-add" data-liftadd="${i}">${hits.length ? 'Aucun de ceux-ci ? ' : ''}＋ Ajouter « ${esc(raw)} » au répertoire</button>`;
  box.innerHTML = (raw || hits.length ? '' : '') + hits.map((l) => opt(l.name, l === dup ? '<em class="lsug-same">même exercice</em>' : '')).join('')
    + (raw && !hits.length ? '<p class="small muted" style="margin:6px 12px">Rien dans le répertoire.</p>' : '') + add;
  inp.setAttribute('aria-expanded', 'true');
}
const hideSug = () => el.querySelectorAll('.lsug').forEach((b) => { b.innerHTML = ''; });

el.addEventListener('focusin', (ev) => {
  const t = ev.target;
  if (t.closest?.('.lsug')) return;
  hideSug();
  if (S.view === 'sedit' && t.dataset?.sx?.endsWith(':exercise')) showSug(+t.dataset.sx.split(':')[0]);
});
el.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && el.querySelector('.lsug button')) hideSug(); });
document.addEventListener('click', (ev) => { if (S.view === 'sedit' && !ev.target.closest('.combo')) hideSug(); });

async function addLiftFromEditor(i) {
  const e = S.sedit; const name = e.exercises[i].exercise.trim().replace(/\s+/g, ' ');
  if (!name) return;
  const dup = sameLift(name);
  if (dup) { Object.assign(e.exercises[i], { exercise: dup.name, editing: false }); S.msg = `« ${dup.name} » était déjà dans le répertoire : il a été choisi.`; S.err = false; return render(); }
  const { data, error } = await sb.from('lifts').insert({ name, category: '' }).select().single();
  if (error && !/duplicate|unique/i.test(error.message)) return flash(`Erreur : ${error.message}`, true);
  if (data) S.lifts = [...S.lifts, data].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  Object.assign(e.exercises[i], { exercise: data ? data.name : name, editing: false });
  S.msg = `« ${name} » ajouté au répertoire.`; S.err = false;
  render(); el.querySelector(`[data-ss="${i}:0:weight"]`)?.focus();
}

function viewLifts() {
  const q = fold(S.liftQ);
  const list = S.lifts.filter((l) => !q || fold(l.name).includes(q));
  const cats = [...LIFT_CATS, ''];
  const row = (l) => S.liftEdit === l.id
    ? `<form id="f-liftedit" data-id="${l.id}" class="lrow lift-edit" style="cursor:default;flex-wrap:wrap;gap:8px">
        <input class="input" name="name" value="${esc(l.name)}" aria-label="Nom" required maxlength="120" style="flex:1 1 200px">
        <select class="input" name="category" aria-label="Catégorie" style="flex:0 1 150px">${cats.map((c) => `<option value="${c}" ${c === l.category ? 'selected' : ''}>${c || 'Sans catégorie'}</option>`).join('')}</select>
        <div class="row" style="gap:6px;flex:1 1 100%;justify-content:flex-end">
          <button type="button" class="btn danger small" data-liftdel="${l.id}">Supprimer</button>
          <button type="button" class="btn outline small" data-liftcancel>Annuler</button>
          <button type="submit" class="btn small">Enregistrer</button></div>
        <p class="small muted" style="margin:0;flex:1 1 100%">Renommer met aussi à jour l’historique des charges de tous vos clients.</p></form>`
    : `<button class="lrow" data-liftedit="${l.id}"><span style="flex:1;min-width:0"><strong>${esc(l.name)}</strong></span><span class="small muted">Modifier</span></button>`;
  const groups = cats.map((c) => {
    const items = list.filter((l) => (LIFT_CATS.includes(l.category) ? l.category : '') === c);
    return items.length ? `<p class="eyebrow" style="margin:10px 2px 0">${c || 'Sans catégorie'} · ${items.length}</p><div class="card list-card">${items.map(row).join('')}</div>` : '';
  }).join('');
  return header('Bibliothèque', `Répertoire · ${S.lifts.length} exercice${S.lifts.length > 1 ? 's' : ''}`)
    + `<div class="section">${msgBox()}${libSeg()}
      ${S.needMig7 ? '<p class="msg err">Action requise : exécutez le SQL « migration-007 » dans Supabase pour activer le répertoire.</p>' : ''}
      <p class="small muted" style="margin:0 2px">🔒 Visible par vous seulement. Ces noms apparaissent quand vous notez les charges d’une séance, pour garder les mêmes noms et des graphiques justes.</p>
      <form id="f-lift" class="card stack" style="gap:10px">
        <div class="lift-add"><input class="input" name="name" placeholder="Nouvel exercice (ex. Hack squat)" aria-label="Nouvel exercice" required maxlength="120">
          <select class="input" name="category" aria-label="Catégorie">${cats.map((c) => `<option value="${c}">${c || 'Catégorie…'}</option>`).join('')}</select>
          <button class="btn" type="submit">Ajouter</button></div></form>
      <input class="input" id="lq" data-liftq type="search" value="${esc(S.liftQ)}" placeholder="Rechercher dans le répertoire" aria-label="Rechercher">
      ${groups || `<p class="muted" style="margin:4px 2px">${S.lifts.length ? 'Aucun résultat.' : 'Le répertoire est vide.'}</p>`}
    </div>`;
}

function liftsClick(b) {
  if (b.dataset.liftedit) { S.liftEdit = b.dataset.liftedit; render(); el.querySelector('#f-liftedit input')?.focus(); return true; }
  if (b.hasAttribute('data-liftcancel')) { S.liftEdit = null; render(); return true; }
  if (b.dataset.liftdel) {
    const l = S.lifts.find((x) => x.id === b.dataset.liftdel);
    if (!l || !confirm(`Retirer « ${l.name} » du répertoire ? L’historique des charges est conservé.`)) return true;
    sb.from('lifts').delete().eq('id', l.id).then(({ error }) => {
      if (error) return flash(`Erreur : ${error.message}`, true);
      S.lifts = S.lifts.filter((x) => x.id !== l.id); S.liftEdit = null; S.msg = 'Exercice retiré du répertoire.'; S.err = false; render();
    });
    return true;
  }
  return false;
}

async function saveLift(f) {
  const name = f.name.value.trim().replace(/\s+/g, ' '); const category = f.category.value;
  if (!name) return;
  const dup = S.lifts.find((l) => l.id !== f.dataset.id && (fold(l.name) === fold(name) || liftKey(l.name) === liftKey(name)));
  if (dup) return flash(`« ${dup.name} » existe déjà dans le répertoire.`, true);
  if (f.id === 'f-lift') {
    const { data, error } = await sb.from('lifts').insert({ name, category }).select().single();
    if (error) return flash(/lifts/.test(error.message) && /exist|schema/.test(error.message) ? 'Exécutez d’abord le SQL « migration-007 » dans Supabase.' : `Erreur : ${error.message}`, true);
    S.lifts = [...S.lifts, data].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    S.msg = `« ${name} » ajouté.`; S.err = false; S.liftQ = '';
  } else {
    const old = S.lifts.find((l) => l.id === f.dataset.id);
    const { error } = await sb.from('lifts').update({ name, category }).eq('id', old.id);
    if (error) return flash(`Erreur : ${error.message}`, true);
    if (old.name !== name) {
      await sb.from('session_sets').update({ exercise: name }).eq('exercise', old.name);
      await sb.from('session_exercise_notes').update({ exercise: name }).eq('exercise', old.name);
      S.ssets.forEach((x) => { if (x.exercise === old.name) x.exercise = name; });
      S.exnotes.forEach((x) => { if (x.exercise === old.name) x.exercise = name; });
      if (S.progEx === old.name) S.progEx = name;
    }
    Object.assign(old, { name, category });
    S.lifts.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    S.liftEdit = null; S.msg = 'Exercice mis à jour.'; S.err = false;
  }
  render();
}

// =====================================================================
// Vidéos du client (depuis la galerie du téléphone)
// =====================================================================
S.cvideos = []; S.cvUrls = {}; S.needMig11 = false; S.cvBusy = false;

async function loadClientVideos(id, rerender = true) {
  const r = await sb.from('client_videos').select('*').eq('client_id', id).order('video_date', { ascending: false }).order('created_at', { ascending: false });
  S.needMig11 = !!r.error; S.cvideos = r.data || [];
  const missing = S.cvideos.map((v) => v.path).filter((p) => !S.cvUrls[p]);
  if (missing.length) Object.assign(S.cvUrls, await signedUrls('client-videos', missing));
  if (rerender) render();
}

const mb = (n) => (n ? `${(n / 1048576).toFixed(n > 10 * 1048576 ? 0 : 1)} Mo` : '');

function cVideos(c) {
  if (S.needMig11) return '<p class="msg err">Action requise : exécutez le SQL « migration-011 » dans Supabase pour activer les vidéos des clients.</p>';
  const lifts = [...new Set([...S.lifts.map((l) => l.name), ...exerciseNames(S.ssets)])];
  const card = (v) => {
    const url = S.cvUrls[v.path];
    return `<article class="card cv-card">
      ${url ? `<video controls playsinline preload="metadata" src="${esc(url)}#t=0.1"></video>` : '<div class="cv-ph">Vidéo en préparation…</div>'}
      <div class="stack" style="gap:6px;padding:12px 14px 14px">
        <div class="row" style="flex-wrap:nowrap;gap:8px;align-items:flex-start"><strong style="flex:1;min-width:0">${esc(v.title || v.exercise || 'Vidéo')}</strong>
          <span class="tag ${v.visible ? '' : 'tag-private'}">${v.visible ? 'Visible' : '🔒 Privée'}</span></div>
        <span class="small muted">${fmtDate(v.video_date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}${v.exercise && v.title ? ` · ${esc(v.exercise)}` : ''}${v.size_bytes ? ` · ${mb(v.size_bytes)}` : ''}</span>
        ${v.note ? `<p class="exnote-v" style="margin:2px 0 0">${esc(v.note)}</p>` : ''}
        <div class="row" style="gap:8px;margin-top:4px"><button class="btn outline small" data-cvvis="${v.id}" style="flex:1">${v.visible ? 'Rendre privée' : 'Montrer au client'}</button>
          <button class="btn danger small" data-cvdel="${v.id}" aria-label="Supprimer la vidéo">Supprimer</button></div></div></article>`;
  };
  return `<form id="f-cvideo" class="card stack" style="gap:12px">
      <strong>Ajouter des vidéos de ${esc(first(c))}</strong>
      <label class="cv-pick" for="cv-file"><span class="cv-ico" aria-hidden="true">🎬</span><span><strong>Choisir dans la galerie</strong><br><span class="small muted" id="cv-picked">Une ou plusieurs vidéos</span></span></label>
      <input id="cv-file" type="file" accept="video/*" multiple class="sr-only">
      <div class="grid2s">
        <div class="field"><label for="cv-date">Date</label><input class="input" id="cv-date" type="date" value="${localDate()}"></div>
        <div class="field"><label for="cv-ex">Exercice</label><input class="input" id="cv-ex" list="cv-lifts" placeholder="ex. Squat" autocomplete="off"></div></div>
      <datalist id="cv-lifts">${lifts.map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
      <div class="field"><label for="cv-title">Titre (facultatif)</label><input class="input" id="cv-title" placeholder="ex. Squat · avant correction"></div>
      <div class="field"><label for="cv-note">Commentaire pour le client</label><textarea class="input" id="cv-note" rows="2" placeholder="Ce qui est bien, ce qu’on corrige…"></textarea></div>
      <label class="chk"><input type="checkbox" id="cv-visible" checked> Visible par le client</label>
      <div id="cv-prog" hidden><div class="planbar"><div id="cv-bar" style="width:0%"></div></div><p class="small" id="cv-status" role="status" style="margin:6px 0 0"></p></div>
      <button class="btn" type="submit">Envoyer</button>
      <p class="small muted" style="margin:0;line-height:1.5">Les vidéos de plus de 48 Mo sont compressées en 720p sur votre téléphone avant l’envoi : gardez l’écran allumé pendant ce temps.</p>
    </form>
    ${S.cvideos.length ? `<p class="eyebrow" style="margin:8px 2px 0">${S.cvideos.length} vidéo${S.cvideos.length > 1 ? 's' : ''}</p><div class="cv-grid">${S.cvideos.map(card).join('')}</div>`
      : '<p class="muted" style="margin:4px 2px">Aucune vidéo pour l’instant.</p>'}`;
}

el.addEventListener('change', (ev) => {
  if (ev.target.id !== 'cv-file') return;
  const files = [...ev.target.files]; const out = el.querySelector('#cv-picked');
  if (!out) return;
  const tot = files.reduce((a, f) => a + f.size, 0);
  out.textContent = files.length ? `${files.length === 1 ? files[0].name : `${files.length} vidéos`} · ${mb(tot)}${files.some((f) => f.size > MAX_UPLOAD) ? ' · sera compressée' : ''}` : 'Une ou plusieurs vidéos';
});
window.addEventListener('beforeunload', (e) => { if (S.cvBusy) { e.preventDefault(); e.returnValue = ''; } });

async function uploadClientVideos(f) {
  const btn = f.querySelector('button[type=submit]');
  const files = [...f.querySelector('#cv-file').files];
  const stop = (m, err = true) => { S.cvBusy = false; btn.disabled = false; f.querySelector('#cv-status').textContent = m; f.querySelector('#cv-status').style.color = err ? 'var(--warn)' : ''; };
  f.querySelector('#cv-prog').hidden = false;
  if (!files.length) return stop('Choisissez au moins une vidéo.');
  const cid = S.selected;
  const meta = { date: f.querySelector('#cv-date').value || localDate(), ex: f.querySelector('#cv-ex').value.trim(), title: f.querySelector('#cv-title').value.trim(),
    note: f.querySelector('#cv-note').value.trim(), visible: f.querySelector('#cv-visible').checked };
  S.cvBusy = true; btn.disabled = true;
  const bar = f.querySelector('#cv-bar'), status = f.querySelector('#cv-status');
  let lock = null; try { lock = await navigator.wakeLock?.request('screen'); } catch (_) {}
  let ok = 0;
  for (let i = 0; i < files.length; i++) {
    const file = files[i]; const tag = files.length > 1 ? ` (${i + 1}/${files.length})` : '';
    let blob = file, type = file.type || 'video/mp4', ext = (file.name.split('.').pop() || 'mp4').toLowerCase().replace(/[^a-z0-9]/g, '') || 'mp4';
    try {
      if (file.size > MAX_UPLOAD) {
        if (!canCompress()) { stop(`« ${file.name} » fait ${mb(file.size)} : trop lourde (max 48 Mo) et ce navigateur ne peut pas la compresser. Coupez-la ou exportez-la en 720p.`); break; }
        status.style.color = ''; status.textContent = `Compression en 720p${tag}… gardez l’écran allumé`;
        const r = await compressVideo(file, { onProgress: (p) => { bar.style.width = `${Math.round(p * 50)}%`; } });
        if (r.blob.size > MAX_UPLOAD) { stop(`« ${file.name} » reste trop lourde après compression (${mb(r.blob.size)}). Coupez-la en plusieurs parties.`); break; }
        ({ blob, type, ext } = r);
      }
      const path = `${cid}/${crypto.randomUUID()}.${ext}`;
      const base = file.size > MAX_UPLOAD ? 50 : 0;
      status.style.color = ''; status.textContent = `Envoi${tag}… ${mb(blob.size)}`;
      await uploadWithProgress('client-videos', path, blob.type ? blob : new Blob([blob], { type }), (p) => { bar.style.width = `${Math.round(base + p * (100 - base))}%`; });
      const title = meta.title ? meta.title + (files.length > 1 ? ` ${i + 1}` : '') : '';
      const { error } = await sb.from('client_videos').insert({ client_id: cid, video_date: meta.date, title, exercise: meta.ex, note: meta.note, path, visible: meta.visible, size_bytes: blob.size });
      if (error) { await sb.storage.from('client-videos').remove([path]); throw error; }
      ok++;
    } catch (e) {
      stop(/bucket|not found/i.test(e.message || '') ? 'Exécutez d’abord le SQL « migration-011 » dans Supabase.' : `Échec pour « ${file.name} » : ${e.message || e}`);
      break;
    }
  }
  try { await lock?.release(); } catch (_) {}
  S.cvBusy = false;
  if (ok) { S.msg = `${ok} vidéo${ok > 1 ? 's' : ''} ajoutée${ok > 1 ? 's' : ''}${meta.visible ? ` (visible${ok > 1 ? 's' : ''} par le client)` : ` (privée${ok > 1 ? 's' : ''})`}.`; S.err = false; await loadClientVideos(cid); }
}

async function toggleVideo(id) {
  const v = S.cvideos.find((x) => x.id === id); if (!v) return;
  const { error } = await sb.from('client_videos').update({ visible: !v.visible }).eq('id', id);
  if (error) return flash(`Erreur : ${error.message}`, true);
  v.visible = !v.visible; render();
}

async function deleteVideo(id) {
  const v = S.cvideos.find((x) => x.id === id); if (!v) return;
  if (!confirm(`Supprimer la vidéo « ${v.title || v.exercise || 'sans titre'} » ?`)) return;
  await sb.storage.from('client-videos').remove([v.path]);
  const { error } = await sb.from('client_videos').delete().eq('id', id);
  if (error) return flash(`Erreur : ${error.message}`, true);
  S.cvideos = S.cvideos.filter((x) => x.id !== id); S.msg = 'Vidéo supprimée.'; S.err = false; render();
}

// =====================================================================
// Rappels personnalisés (notifications push)
// =====================================================================
Object.assign(S, { npriv: null, nset: null, nmsgs: [], nsubs: 0, nlog: [], needMig12: false, setupKeys: null, coachPush: null, nPreview: '' });
registerSW();

async function loadNotifs(id) {
  const [pv, st, ms, sc, lg] = await Promise.all([
    sb.from('client_private').select('*').eq('client_id', id).maybeSingle(),
    sb.from('notif_settings').select('*').eq('client_id', id).maybeSingle(),
    sb.from('notif_messages').select('*').or(`client_id.eq.${id},client_id.is.null`).order('created_at', { ascending: false }),
    sb.from('push_subscriptions').select('id', { count: 'exact', head: true }).eq('user_id', id),
    sb.from('notif_log').select('*').eq('client_id', id).order('sent_at', { ascending: false }).limit(15),
  ]);
  S.needMig12 = !!(pv.error || st.error);
  S.npriv = pv.data || null; S.nset = st.data || null; S.nmsgs = ms.data || []; S.nsubs = sc.count || 0; S.nlog = lg.data || [];
}

const NKIND = { workout: 'Entraînements', rehab: 'Posturo · Rehab', any: 'Tous', manual: 'Envoi manuel' };
const NIDEAS = [
  '{prénom}, 10 minutes pour « {programme} » et la journée est gagnée 💪',
  '{prénom}, ton corps te remerciera ce soir. « {programme} » t’attend 🙏',
  'Petit rappel amical, {prénom} : la régularité bat la perfection. On y va ?',
  '{prénom}, pense à ton objectif : chaque séance t’en rapproche 🔥',
];
const nameFor = (c) => (S.npriv?.nickname || '').trim() || first(c);
const fillMsg = (txt, c) => String(txt || '').replace(/\{(prénom|prenom|name|nom)\}/gi, nameFor(c)).replace(/\{(programme|program|entraînement|entrainement)\}/gi, 'Rehab épaule').trim();

function cNotifs(c) {
  if (S.needMig12) return '<p class="msg err">Action requise : exécutez le SQL « migration-012 » dans Supabase pour activer les rappels.</p>';
  const nm = esc(nameFor(c));
  const st = { workout_on: true, workout_times: ['12:00'], rehab_on: true, rehab_times: ['08:00'], only_if_not_done: true, ...(S.nset || {}) };
  const t2 = (arr, i) => esc((arr || [])[i] || '');
  const kinds = S.cplans.filter((p) => p.active).map((p) => (p.workouts?.format === 'rehab' ? 'rehab' : 'workout'));
  const mine = S.nmsgs.filter((m) => m.client_id === c.id);
  const msgRow = (m) => `<div class="nmsg ${m.active ? '' : 'off'}">
      <div class="row" style="gap:8px;flex-wrap:nowrap;align-items:flex-start"><span class="tag ${m.kind === 'rehab' ? 'tag-rehab' : ''}">${NKIND[m.kind]}</span>
        <span class="small muted" style="flex:1;text-align:right">${m.last_used_at ? `envoyé le ${fmtDate(m.last_used_at, { day: 'numeric', month: 'short' })}` : 'jamais envoyé'}</span></div>
      ${m.title ? `<strong>${esc(m.title)}</strong>` : ''}<p style="margin:0;line-height:1.5">${esc(m.body)}</p>
      <div class="row" style="gap:8px;justify-content:flex-end"><button class="btn outline small" data-nmtoggle="${m.id}">${m.active ? 'Mettre en pause' : 'Réactiver'}</button>
        <button class="btn danger small" data-nmdel="${m.id}">Supprimer</button></div></div>`;
  const status = !S.vapidPub
    ? `<div class="card stack pend-card" style="gap:10px"><strong>Activez d’abord les notifications (une seule fois)</strong>
        <p class="small muted" style="margin:0;line-height:1.5">Quelques étapes dans Supabase, guidées pas à pas. Ensuite, chaque client pourra recevoir vos rappels.</p>
        <button class="btn small" data-pushsetup>Configurer les notifications</button></div>`
    : `<div class="card row nstatus" style="gap:12px;flex-wrap:nowrap;justify-content:flex-start"><span class="pend-ico" aria-hidden="true">${S.nsubs ? '🔔' : '🔕'}</span>
        <span class="small" style="line-height:1.5">${S.nsubs ? `<strong>Rappels activés</strong> sur ${S.nsubs} appareil${S.nsubs > 1 ? 's' : ''} de ${nm}.` : `<strong>${nm} n’a pas encore activé les rappels.</strong> Dans son app : « Activer les rappels » (sur iPhone, l’app doit être ajoutée à l’écran d’accueil).`}</span></div>`;
  return `${status}
    <form id="f-cpriv" class="card stack" style="gap:10px">
      <div class="row"><strong>Ce que je sais de ${nm}</strong><span class="small muted">🔒 vous seulement</span></div>
      <div class="field"><label for="np-nick">Prénom ou surnom dans les messages</label><input class="input" id="np-nick" value="${esc(S.npriv?.nickname || '')}" placeholder="${esc(first(c))}"></div>
      <div class="field"><label for="np-int">Goûts, passions, famille, objectifs, ce qui le motive…</label>
        <textarea class="input" id="np-int" rows="4" placeholder="Fan du Canadien · 2 enfants (Léa et Tom) · veut courir le demi-marathon en mai · aime les défis">${esc(S.npriv?.interests || '')}</textarea></div>
      <button class="btn outline small" type="submit">Enregistrer</button></form>

    <form id="f-nset" class="card stack" style="gap:12px">
      <strong>Heures des rappels</strong>
      <div class="nslot"><label class="chk"><input type="checkbox" id="ns-won" ${st.workout_on ? 'checked' : ''}> <strong>Entraînements</strong> <span class="muted">(Circuit, Gym)</span></label>
        <div class="row" style="gap:8px;flex-wrap:nowrap"><input class="input" type="time" step="900" id="ns-w1" value="${t2(st.workout_times, 0)}" aria-label="Heure 1"><input class="input" type="time" step="900" id="ns-w2" value="${t2(st.workout_times, 1)}" aria-label="Heure 2 (facultatif)"></div></div>
      <div class="nslot"><label class="chk"><input type="checkbox" id="ns-ron" ${st.rehab_on ? 'checked' : ''}> <strong>Posturo · Rehab</strong></label>
        <div class="row" style="gap:8px;flex-wrap:nowrap"><input class="input" type="time" step="900" id="ns-r1" value="${t2(st.rehab_times, 0)}" aria-label="Heure 1"><input class="input" type="time" step="900" id="ns-r2" value="${t2(st.rehab_times, 1)}" aria-label="Heure 2 (facultatif)"></div></div>
      <label class="chk"><input type="checkbox" id="ns-only" ${st.only_if_not_done ? 'checked' : ''}> Seulement s’il ne l’a pas encore fait</label>
      <p class="small muted" style="margin:0;line-height:1.5">Le rappel part uniquement les jours prévus dans son plan (onglet Entraîn.), à l’heure de Montréal, au quart d’heure près.${kinds.length ? '' : ` <strong>${nm} n’a encore aucun entraînement actif.</strong>`} Deuxième heure facultative (ex. rehab matin et soir).</p>
      <button class="btn outline small" type="submit">Enregistrer les heures</button></form>

    <div class="card stack" style="gap:12px">
      <div class="row"><strong>Mes messages pour ${nm}</strong><span class="small muted">${mine.length} message${mine.length > 1 ? 's' : ''}</span></div>
      <p class="small muted" style="margin:0;line-height:1.5">Les messages tournent : celui qui n’a pas servi depuis le plus longtemps part en premier. Sans message, un rappel standard est envoyé.</p>
      ${S.npriv?.interests ? `<p class="exnote-v priv" style="margin:0"><span class="lock">🔒</span>${esc(S.npriv.interests)}</p>` : ''}
      <form id="f-nmsg" class="stack" style="gap:10px">
        <div class="segbtns nkind" role="group" aria-label="Pour">${['workout', 'rehab', 'any'].map((k) => `<button type="button" data-nmkind="${k}" aria-pressed="${(S.nKind || 'workout') === k}">${NKIND[k]}</button>`).join('')}</div>
        <div class="field"><label for="nm-title">Titre (facultatif)</label><input class="input" id="nm-title" maxlength="80" placeholder="Functional Body Method"></div>
        <div class="field"><label for="nm-body">Message</label><textarea class="input" id="nm-body" rows="3" maxlength="240" required placeholder="{prénom}, le Canadien joue ce soir : « {programme} » avant le match ? 🏒"></textarea></div>
        <div class="row" style="gap:6px;justify-content:flex-start"><button type="button" class="chipbtn" data-nmins="{prénom}">+ {prénom}</button><button type="button" class="chipbtn" data-nmins="{programme}">+ {programme}</button><button type="button" class="chipbtn" data-nmidea>💡 Idée</button></div>
        <div class="npreview" id="nm-prev" aria-live="polite">${S.nPreview ? esc(fillMsg(S.nPreview, c)) : '<span class="muted">Aperçu sur son téléphone…</span>'}</div>
        <button class="btn" type="submit">Ajouter le message</button></form>
      ${mine.map(msgRow).join('')}
    </div>

    <form id="f-nsend" class="card stack" style="gap:10px">
      <strong>Envoyer maintenant</strong>
      <div class="field"><label for="nx-title">Titre (facultatif)</label><input class="input" id="nx-title" maxlength="80" placeholder="Functional Body Method"></div>
      <div class="field"><label for="nx-body">Message</label><textarea class="input" id="nx-body" rows="2" maxlength="240" required placeholder="Bonne fête ${nm} ! 🎉"></textarea></div>
      <button class="btn ink" type="submit" ${S.vapidPub && S.nsubs ? '' : 'disabled'}>Envoyer à ${nm}</button>
      ${S.vapidPub && !S.nsubs ? `<p class="small muted" style="margin:0">Disponible quand ${nm} aura activé les rappels.</p>` : ''}</form>

    ${S.nlog.length ? `<div class="card stack" style="gap:0"><strong style="margin-bottom:6px">Derniers envois</strong>${S.nlog.map((l) => `<div class="nlog">
        <span class="small muted">${new Intl.DateTimeFormat('fr-CA', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(l.sent_at))} · ${NKIND[l.kind] || l.kind} · ${l.delivered}/${l.devices} appareil${l.devices > 1 ? 's' : ''}</span>
        <span>${esc(l.body)}</span></div>`).join('')}</div>` : ''}
    ${S.vapidPub ? '<button class="btn outline small" data-pushsetup style="align-self:flex-start">⚙️ Configuration des notifications</button>' : ''}`;
}

async function callNotify(body) {
  const { data, error } = await sb.functions.invoke('notify', { body });
  if (error) {
    let msg = error.message;
    try { const j = await error.context?.json?.(); if (j?.error) msg = j.error; } catch (_) {}
    if (/Failed to send|not found|404|FunctionsFetchError|FunctionsRelayError/i.test(msg)) msg = 'La fonction « notify » n’est pas encore installée dans Supabase (voir Configurer les notifications).';
    throw new Error(msg);
  }
  return data;
}

async function notifSubmit(f) {
  const c = S.clients.find((x) => x.id === S.selected); if (!c) return;
  const v = (id) => f.querySelector(id)?.value.trim() || '';
  if (f.id === 'f-cpriv') {
    const row = { client_id: c.id, nickname: v('#np-nick'), interests: v('#np-int'), updated_at: new Date().toISOString() };
    const { error } = await sb.from('client_private').upsert(row);
    if (error) return flash(`Erreur : ${error.message}`, true);
    S.npriv = row; S.msg = 'Enregistré (visible par vous seulement).'; S.err = false; return render();
  }
  if (f.id === 'f-nset') {
    const times = (a, b) => [v(a), v(b)].filter((x) => /^\d{2}:\d{2}$/.test(x)).filter((x, i, arr) => arr.indexOf(x) === i);
    const row = { client_id: c.id, workout_on: f.querySelector('#ns-won').checked, workout_times: times('#ns-w1', '#ns-w2'),
      rehab_on: f.querySelector('#ns-ron').checked, rehab_times: times('#ns-r1', '#ns-r2'), only_if_not_done: f.querySelector('#ns-only').checked, updated_at: new Date().toISOString() };
    if ((row.workout_on && !row.workout_times.length) || (row.rehab_on && !row.rehab_times.length)) return flash('Indiquez au moins une heure pour chaque type activé.', true);
    const { error } = await sb.from('notif_settings').upsert(row);
    if (error) return flash(`Erreur : ${error.message}`, true);
    S.nset = row; S.msg = 'Heures enregistrées.'; S.err = false; return render();
  }
  if (f.id === 'f-nmsg') {
    const row = { client_id: c.id, kind: S.nKind || 'workout', title: v('#nm-title'), body: v('#nm-body') };
    if (!row.body) return flash('Écrivez le message.', true);
    const { data, error } = await sb.from('notif_messages').insert(row).select().single();
    if (error) return flash(`Erreur : ${error.message}`, true);
    S.nmsgs = [data || { ...row, id: 'tmp', active: true }, ...S.nmsgs]; S.nPreview = ''; S.msg = 'Message ajouté.'; S.err = false; return render();
  }
  if (f.id === 'f-nsend') {
    const body = v('#nx-body'); if (!body) return flash('Écrivez le message.', true);
    try {
      const r = await callNotify({ mode: 'send', client_id: c.id, title: v('#nx-title') || undefined, body: fillMsg(body, c) });
      S.msg = r.delivered ? `Envoyé sur ${r.delivered} appareil${r.delivered > 1 ? 's' : ''} ✓` : 'Aucun appareil n’a reçu le message (rappels désactivés ?).'; S.err = !r.delivered;
      await loadNotifs(c.id); return render();
    } catch (e) { return flash(e.message, true); }
  }
}

function notifClick(b) {
  if (b.hasAttribute('data-pushsetup')) { S.view = 'pushsetup'; S.msg = ''; window.scrollTo(0, 0); render(); pushState().then((st) => { S.coachPush = st; if (S.view === 'pushsetup') render(); }); return true; }
  if (b.dataset.nmkind) { S.nKind = b.dataset.nmkind; el.querySelectorAll('[data-nmkind]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); return true; }
  if (b.dataset.nmins || b.hasAttribute('data-nmidea')) {
    const ta = el.querySelector('#nm-body'); if (!ta) return true;
    if (b.dataset.nmins) { const p = ta.selectionStart ?? ta.value.length; ta.value = ta.value.slice(0, p) + b.dataset.nmins + ta.value.slice(ta.selectionEnd ?? p); }
    else { S.nIdea = ((S.nIdea ?? -1) + 1) % NIDEAS.length; ta.value = NIDEAS[S.nIdea]; }
    ta.focus(); ta.dispatchEvent(new Event('input', { bubbles: true })); return true;
  }
  if (b.dataset.nmtoggle) {
    const m = S.nmsgs.find((x) => x.id === b.dataset.nmtoggle);
    sb.from('notif_messages').update({ active: !m.active }).eq('id', m.id).then(({ error }) => { if (error) return flash(error.message, true); m.active = !m.active; render(); });
    return true;
  }
  if (b.dataset.nmdel) {
    if (!confirm('Supprimer ce message ?')) return true;
    sb.from('notif_messages').delete().eq('id', b.dataset.nmdel).then(({ error }) => { if (error) return flash(error.message, true); S.nmsgs = S.nmsgs.filter((x) => x.id !== b.dataset.nmdel); render(); });
    return true;
  }
  return pushSetupClick(b);
}

el.addEventListener('input', (ev) => {
  if (ev.target.id !== 'nm-body') return;
  S.nPreview = ev.target.value;
  const c = S.clients.find((x) => x.id === S.selected); const box = el.querySelector('#nm-prev');
  if (box && c) box.textContent = S.nPreview ? fillMsg(S.nPreview, c) : 'Aperçu sur son téléphone…';
});

// ---------- Configuration (une seule fois) ----------
const FN_URL = `${SUPABASE_URL}/functions/v1/notify`;
const cronSQL = (secret) => `create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.unschedule('fbm-rappels') where exists (select 1 from cron.job where jobname = 'fbm-rappels');
select cron.schedule('fbm-rappels', '*/15 * * * *', $$
  select net.http_post(
    url := '${FN_URL}',
    headers := '{"Content-Type": "application/json", "x-cron-secret": "${secret}"}'::jsonb,
    body := '{}'::jsonb
  );
$$);`;

function viewPushSetup() {
  const k = S.setupKeys;
  const copyRow = (label, val, id) => `<div class="field"><label>${label}</label><div class="row" style="gap:8px;flex-wrap:nowrap">
      <input class="input mono" id="${id}" value="${esc(val)}" readonly style="height:44px"><button type="button" class="btn outline small" data-copy="${id}">Copier</button></div></div>`;
  const step = (n, title, body) => `<div class="card stack setup-step" style="gap:10px"><div class="row" style="justify-content:flex-start;gap:10px;flex-wrap:nowrap"><span class="stepnum">${n}</span><strong>${title}</strong></div>${body}</div>`;
  return header('Notifications', 'Configuration · une seule fois', true) + `<div class="section" style="gap:12px">${msgBox()}
    ${S.vapidPub && !k ? `<p class="msg">Les clés sont déjà créées. Ne les recréez que si vous recommencez la configuration (les téléphones se réabonneront tout seuls).</p>` : ''}
    ${step(1, 'Créer les clés', k ? `${copyRow('VAPID_PUBLIC_KEY', k.pub, 'k-pub')}${copyRow('VAPID_PRIVATE_KEY · secrète', k.priv, 'k-priv')}${copyRow('VAPID_SUBJECT', 'mailto:contact@functionalbodymethod.com', 'k-sub')}${copyRow('CRON_SECRET · secret', k.cron, 'k-cron')}
        <p class="small" style="margin:0;color:var(--warn);line-height:1.5">Ces valeurs ne sont affichées qu’une fois : gardez cette page ouverte jusqu’à l’étape 3. Ne partagez jamais la clé privée ni le CRON_SECRET (pas même avec Claude).</p>`
      : `<p class="small muted" style="margin:0;line-height:1.5">Les clés sont créées dans votre navigateur. La clé publique est enregistrée dans l’app ; les secrets vont dans Supabase.</p><button type="button" class="btn small" data-genkeys>Créer les clés</button>`)}
    ${step(2, 'Installer la fonction « notify »', `<ol class="small setup-ol"><li>Supabase → <strong>Edge Functions</strong> → <strong>Deploy a new function</strong> → <strong>Via Editor</strong>.</li>
        <li>Nom : <code>notify</code>. Effacez le code d’exemple et collez le code copié ci-dessous.</li><li><strong>Deploy</strong>. Puis dans <strong>Details</strong> de la fonction, désactivez <strong>Verify JWT</strong> (« Enforce JWT verification ») et enregistrez.</li></ol>
        <button type="button" class="btn outline small" data-copyfn>Copier le code de la fonction</button>`)}
    ${step(3, 'Ajouter les secrets', `<ol class="small setup-ol"><li>Supabase → <strong>Edge Functions</strong> → <strong>Secrets</strong>.</li><li>Ajoutez les 4 valeurs de l’étape 1 (même nom, même valeur), puis <strong>Save</strong>.</li></ol>`)}
    ${step(4, 'Programmer les rappels (toutes les 15 min)', k ? `<p class="small muted" style="margin:0">Supabase → <strong>SQL Editor</strong> → New query → collez → <strong>Run</strong>.</p>
        <textarea class="input mono" id="k-sql" rows="9" readonly>${esc(cronSQL(k.cron))}</textarea><button type="button" class="btn outline small" data-copy="k-sql">Copier le SQL</button>`
      : '<p class="small muted" style="margin:0">Le SQL apparaîtra ici après l’étape 1 (il contient votre CRON_SECRET).</p>')}
    ${step(5, 'Tester sur votre téléphone', `<p class="small muted" style="margin:0;line-height:1.5">Ouvrez cette page sur votre téléphone (app installée), activez les notifications, puis envoyez-vous un test.</p>
        <div class="row" style="gap:8px"><button type="button" class="btn small" data-coachpush>${S.coachPush === 'on' ? '🔔 Activées sur cet appareil' : 'Activer sur cet appareil'}</button>
        <button type="button" class="btn ink small" data-pushtest>M’envoyer un test</button><button type="button" class="btn outline small" data-pushcheck>Vérifier la configuration</button></div>`)}
  </div>`;
}

function pushSetupClick(b) {
  if (b.hasAttribute('data-genkeys')) { genKeys(); return true; }
  if (b.dataset.copy) { const i = el.querySelector('#' + b.dataset.copy); navigator.clipboard?.writeText(i.value).then(() => { b.textContent = 'Copié ✓'; }, () => { i.select(); }); return true; }
  if (b.hasAttribute('data-copyfn')) {
    fetch(`supabase/functions/notify/index.ts?v=${Date.now()}`).then((r) => r.text()).then((code) => navigator.clipboard.writeText(code)).then(() => { b.textContent = 'Code copié ✓'; }, () => flash('Copie impossible : ouvrez supabase/functions/notify/index.ts sur GitHub.', true));
    return true;
  }
  if (b.hasAttribute('data-coachpush')) {
    enablePush().then(async (ok) => { S.coachPush = await pushState(); S.msg = ok ? 'Notifications activées sur cet appareil.' : 'Impossible d’activer ici (autorisez les notifications, ou utilisez l’app installée).'; S.err = !ok; render(); });
    return true;
  }
  if (b.hasAttribute('data-pushtest')) {
    callNotify({ mode: 'send', client_id: S.coachId, title: 'Functional Body Method', body: 'Test réussi 🎉 Vos clients recevront leurs rappels comme ceci.' })
      .then((r) => { S.msg = r.delivered ? 'Test envoyé ✓ Regardez votre téléphone.' : 'La fonction répond, mais aucun appareil de votre compte n’est abonné : touchez « Activer sur cet appareil ».'; S.err = !r.delivered; render(); })
      .catch((e) => flash(e.message, true));
    return true;
  }
  if (b.hasAttribute('data-pushcheck')) {
    callNotify({ mode: 'status' }).then((r) => {
      const okKey = r.publicKey && r.publicKey === S.vapidPub;
      S.msg = `Fonction installée ✓ · clé privée ${r.vapid ? '✓' : '✗ manquante'} · CRON_SECRET ${r.cron ? '✓' : '✗ manquant'} · clé publique ${okKey ? 'identique ✓' : '✗ différente de celle de l’app'}`;
      S.err = !(r.vapid && r.cron && okKey); render();
    }).catch((e) => flash(e.message, true));
    return true;
  }
  return false;
}

async function genKeys() {
  if (S.vapidPub && !confirm('Recréer les clés ? Il faudra refaire les étapes 3 et 4.')) return;
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const raw = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
  const b64u = (u) => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const pub = b64u(raw), priv = (await crypto.subtle.exportKey('jwk', kp.privateKey)).d;
  const cron = [...crypto.getRandomValues(new Uint8Array(24))].map((x) => x.toString(16).padStart(2, '0')).join('');
  const { error } = await sb.from('app_settings').upsert({ key: 'vapid_public', value: pub });
  if (error) return flash(/app_settings/.test(error.message) ? 'Exécutez d’abord le SQL « migration-012 » dans Supabase.' : `Erreur : ${error.message}`, true);
  S.vapidPub = pub; S.setupKeys = { pub, priv, cron }; S.msg = 'Clés créées. Passez aux étapes 2 à 4.'; S.err = false; render();
}
