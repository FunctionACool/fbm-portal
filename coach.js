// Panneau coach · Functional Body Method (mobile d'abord, français)
import { sb, configured, esc, daysAgo, localDate, LOGO, WORDMARK } from './lib.js?v=202612061823';
import { BOOKING_URL } from './config.js?v=202612061823';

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
};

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
  const cur = S.view === 'client' ? 'clients' : S.view;
  const b = (k, label) => `<button data-view="${k}" ${cur === k ? 'aria-current="page"' : ''}>${icon(k)}<span>${label}</span></button>`;
  return `<nav class="tabbar three" aria-label="Navigation coach">${b('dash', 'Aujourd’hui')}${b('clients', 'Clients')}${b('library', 'Exercices')}</nav>`;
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
    + `<div class="section">${msgBox()}<div class="stats">
        ${tile(S.clients.length, 'Clients')}${tile(avgAdh, 'Assiduité moyenne (7 j)')}
        ${tile(week, 'Exercices faits (7 j)')}${tile(todayN, 'Clients actifs aujourd’hui')}</div></div>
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
  const tabs = [['notes', 'Notes'], ['exos', 'Exercices'], ['sessions', 'Séances'], ['progress', 'Progrès'], ['infos', 'Infos']]
    .map(([k, l]) => `<button data-ctab="${k}" ${S.ctab === k ? 'aria-current="page"' : ''}>${l}</button>`).join('');
  const body = { notes: cNotes, exos: cExos, sessions: cSessions, progress: cProgress, infos: cInfos }[S.ctab](c, st);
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
        <button class="btn small" type="submit">Ajouter au programme</button></form>`
      : '<p class="card muted" style="margin:0">Ajoutez d’abord des exercices dans l’onglet Exercices, en bas.</p>'}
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
  return header('Exercices', `${S.exercises.length} dans la bibliothèque`)
    + `<div class="section">${msgBox()}
        <button class="btn" data-edit="new">+ Nouvel exercice</button>
        <div class="card list-card">${rows || '<p class="muted" style="margin:0;padding:6px 2px">Aucun exercice. Commencez par en ajouter un, avec sa vidéo.</p>'}</div></div>`;
}

function render() {
  const v = { dash: viewDash, clients: viewClients, client: viewClient, library: viewLibrary }[S.view] || viewDash;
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

el.addEventListener('input', (ev) => { if (ev.target.id === 'q') { S.q = ev.target.value; render(); } });

el.addEventListener('click', async (ev) => {
  const b = ev.target.closest('button');
  if (!b) return;
  if (b.id === 'b-install' && installEvt) { installEvt.prompt(); await installEvt.userChoice; installEvt = null; return render(); }
  if (b.dataset.view) { S.view = b.dataset.view; S.msg = ''; window.scrollTo(0, 0); return render(); }
  if (b.dataset.ctab) { S.ctab = b.dataset.ctab; S.msg = ''; return render(); }
  if (b.id === 'b-back') { S.view = 'clients'; S.msg = ''; return render(); }
  if (b.id === 'b-logout') { await sb.auth.signOut(); location.href = 'index.html'; return; }
  if (b.dataset.client) { S.view = 'client'; S.ctab = 'notes'; S.msg = ''; window.scrollTo(0, 0); return loadClient(b.dataset.client); }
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
