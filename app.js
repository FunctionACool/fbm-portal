// Portail client · Functional Body Method
import { sb, configured, esc, localDate, daysAgo, LOGO, WORDMARK, ICON_PLAY, ICON_CHECK, ICON_BACK } from './lib.js?v=202612061808';
import { BOOKING_URL } from './config.js?v=202612061808';
import { startPsy } from './psy.js?v=202612061808';

// Fond de l'écran de connexion : « Flux » animé par défaut.
// Aperçus possibles : ?fond=psy, ?fond=iris, ?fond=photo.
const FOND = new URLSearchParams(location.search).get('fond') || 'flux';
const PSY = ['psy', 'iris', 'flux'].includes(FOND);
if (PSY) startPsy(FOND);

const T = {
  fr: {
    eyebrow: 'Portail client', allDone: 'Tout est fait. Bravo !', left: (n) => `${n} exercice${n > 1 ? 's' : ''} à faire`,
    noAppt: 'Aucun rendez-vous prévu', exercise: 'Exercice', painLow: 'Aucune', painHigh: 'Maximale', save: 'Mettre à jour',
    tagline: 'Votre programme, entre deux séances.',
    intro: 'Exercices correctifs, vidéos et suivi de votre progression, préparés par Andrés.',
    email: 'Courriel', password: 'Mot de passe', newPassword: 'Choisissez un mot de passe (8 caractères min.)',
    login: 'Se connecter', signup: 'Créer mon compte', forgot: 'Mot de passe oublié ?',
    toSignup: 'Première visite ? Créer mon compte', toLogin: 'J’ai déjà un compte · Se connecter',
    sendReset: 'Recevoir un lien de réinitialisation', resetSent: (e) => `Un lien pour choisir un nouveau mot de passe a été envoyé à ${e}. Ouvrez-le sur cet appareil.`,
    resetTitle: 'Nouveau mot de passe', saveNew: 'Enregistrer et entrer',
    badLogin: 'Courriel ou mot de passe incorrect.', short: 'Le mot de passe doit contenir au moins 8 caractères.',
    exists: 'Un compte existe déjà avec ce courriel. Connectez-vous ou utilisez « Mot de passe oublié ».',
    confirmSent: (e) => `Compte créé. Confirmez-le avec le lien envoyé à ${e}, puis connectez-vous.`,
    show: 'Afficher', hide: 'Masquer', noProfile: 'Votre compte existe, mais votre profil est introuvable. Écrivez à Andrés.', rate: 'Trop de courriels envoyés pour l’instant. Réessayez dans environ une heure.',
    notInvited: "Ce courriel n'a pas encore accès. Écrivez à Andrés pour recevoir une invitation.",
    privacyNote: 'Accès sur invitation. Vos données de santé restent confidentielles (Loi 25).',
    consentTitle: 'Avant de commencer',
    consentText: "Ce portail conserve vos exercices, les exercices faits et le niveau de douleur que vous indiquez. Seul Andrés Romero y a accès, uniquement pour adapter votre suivi. Les données sont hébergées au Canada. Vous pouvez demander leur suppression en tout temps.",
    consentBox: "J'ai lu la politique de confidentialité et j'accepte que ces renseignements soient conservés.",
    privacy: 'Politique de confidentialité', accept: 'Continuer',
    installTitle: 'Installez l’app sur votre téléphone', installAndroid: 'Elle s’ouvrira en plein écran et vous resterez connecté.', installBtn: 'Installer', installMenu: 'Ouvrez le menu ⋮ du navigateur, puis « Ajouter à l’écran d’accueil ». Vous resterez connecté et l’app s’ouvrira en plein écran.', installIOS: 'Touchez le bouton Partager, puis « Sur l’écran d’accueil ». Vous resterez connecté et l’app s’ouvrira en plein écran.', later: 'Plus tard',
    hello: 'Bonjour', today: "Exercices d'aujourd'hui", session: "Séance du jour",
    tabExos: 'Exercices', tabNotes: 'Notes', tabSessions: 'Séances', tabProgress: 'Progrès',
    notesTitle: 'Notes d’Andrés', noNotes: 'Les notes et conseils d’Andrés apparaîtront ici.',
    sessionsTitle: 'Vos séances', noSessions: 'Le résumé de vos séances avec Andrés apparaîtra ici.',
    progressTitle: 'Votre progression', daysActive: 'Jours actifs (7 j)', streak: 'Série en cours',
    days: (n) => `${n} jour${n > 1 ? 's' : ''}`, doneMonth: 'Exercices faits (30 j)', avgPain: 'Douleur moyenne (7 j)',
    painTrend: 'Douleur moyenne par jour, 30 derniers jours', noPainData: 'Notez votre douleur après chaque exercice pour voir votre courbe ici.',
    painChartLabel: 'Douleur moyenne par jour', locale: 'fr-CA',
    noProgramme: "Andrés n'a pas encore ajouté d'exercices à votre programme. Ils apparaîtront ici.",
    nextAppt: 'Prochain rendez-vous', book: 'Réserver une séance', coachNote: "Note d'Andrés",
    painQ: 'Douleur ressentie (0 à 10)', done: 'Marquer comme fait',
    doneToday: 'Fait aujourd’hui', undo: 'Annuler', noVideo: 'Vidéo à venir', back: 'Retour',
    logout: 'Se déconnecter', coachPanel: 'Panneau coach', error: 'Une erreur est survenue. Réessayez.',
    notConfigured: "Le portail n'est pas encore configuré (config.js).",
  },
  en: {
    eyebrow: 'Client portal', allDone: 'All done. Well done!', left: (n) => `${n} exercise${n > 1 ? 's' : ''} to go`,
    noAppt: 'No appointment scheduled', exercise: 'Exercise', painLow: 'None', painHigh: 'Worst', save: 'Update',
    tagline: 'Your programme, between sessions.',
    intro: 'Corrective exercises, videos and progress tracking, prepared by Andrés.',
    email: 'Email', password: 'Password', newPassword: 'Choose a password (8+ characters)',
    login: 'Log in', signup: 'Create my account', forgot: 'Forgot password?',
    toSignup: 'First visit? Create my account', toLogin: 'I already have an account · Log in',
    sendReset: 'Send me a reset link', resetSent: (e) => `A link to choose a new password was sent to ${e}. Open it on this device.`,
    resetTitle: 'New password', saveNew: 'Save and continue',
    badLogin: 'Incorrect email or password.', short: 'Password must be at least 8 characters.',
    exists: 'An account already exists for this email. Log in or use “Forgot password”.',
    confirmSent: (e) => `Account created. Confirm it with the link sent to ${e}, then log in.`,
    show: 'Show', hide: 'Hide', noProfile: 'Your account exists but your profile could not be found. Please contact Andrés.', rate: 'Too many emails sent for now. Please try again in about an hour.',
    notInvited: "This email doesn't have access yet. Contact Andrés for an invitation.",
    privacyNote: 'By invitation only. Your health information stays confidential (Quebec Law 25).',
    consentTitle: 'Before you start',
    consentText: 'This portal stores your exercises, the exercises you complete and the pain level you report. Only Andrés Romero can see them, solely to adapt your care. Data is hosted in Canada. You can ask for it to be deleted at any time.',
    consentBox: 'I have read the privacy policy and agree that this information may be stored.',
    privacy: 'Privacy policy', accept: 'Continue',
    installTitle: 'Install the app on your phone', installAndroid: 'It will open full screen and keep you logged in.', installBtn: 'Install', installMenu: 'Open the browser menu ⋮, then “Add to Home screen”. You will stay logged in and the app will open full screen.', installIOS: 'Tap the Share button, then “Add to Home Screen”. You will stay logged in and the app will open full screen.', later: 'Later',
    hello: 'Hello', today: "Today's exercises", session: "Today's session",
    tabExos: 'Exercises', tabNotes: 'Notes', tabSessions: 'Sessions', tabProgress: 'Progress',
    notesTitle: 'Notes from Andrés', noNotes: 'Notes and advice from Andrés will appear here.',
    sessionsTitle: 'Your sessions', noSessions: 'Summaries of your sessions with Andrés will appear here.',
    progressTitle: 'Your progress', daysActive: 'Active days (7 d)', streak: 'Current streak',
    days: (n) => `${n} day${n > 1 ? 's' : ''}`, doneMonth: 'Exercises done (30 d)', avgPain: 'Average pain (7 d)',
    painTrend: 'Average pain per day, last 30 days', noPainData: 'Rate your pain after each exercise to see your curve here.',
    painChartLabel: 'Average pain per day', locale: 'en-CA',
    noProgramme: "Andrés hasn't added exercises to your programme yet. They will appear here.",
    nextAppt: 'Next appointment', book: 'Book a session', coachNote: 'Note from Andrés',
    painQ: 'Pain felt (0 to 10)', done: 'Mark as done',
    doneToday: 'Done today', undo: 'Undo', noVideo: 'Video coming soon', back: 'Back',
    logout: 'Log out', coachPanel: 'Coach panel', error: 'Something went wrong. Please try again.',
    notConfigured: 'The portal is not configured yet (config.js).',
  },
};

const el = document.getElementById('app');
const S = {
  lang: localStorage.getItem('fbm-lang') || (navigator.language.startsWith('en') ? 'en' : 'fr'),
  user: null, profile: null, items: [], logs: {}, email: '', mode: 'login', recovery: false, showPw: false, msg: '', err: false,
  pain: {}, videoUrls: {}, tab: 'exos', notes: [], sessions: [], logs30: [],
};
const t = (k, ...a) => { const v = T[S.lang][k]; return typeof v === 'function' ? v(...a) : v; };

function setLang(l) {
  S.lang = l;
  try { localStorage.setItem('fbm-lang', l); } catch (_) {}
  document.documentElement.lang = l;
  if (S.profile) sb.from('profiles').update({ lang: l }).eq('id', S.user.id).then(() => {});
  render();
}

const langToggle = () => `<div class="lang" role="group" aria-label="Langue / Language">
  <button data-lang="fr" aria-pressed="${S.lang === 'fr'}">FR</button>
  <button data-lang="en" aria-pressed="${S.lang === 'en'}">EN</button></div>`;

const msgBox = () => S.msg ? `<p class="msg ${S.err ? 'err' : ''}" role="status">${esc(S.msg)}</p>` : '';

// ---------------- Vues ----------------

function viewLogin() {
  const m = S.recovery ? 'reset' : S.mode;
  const emailField = `<label for="email" style="position:absolute;left:-9999px">${t('email')}</label>
    <input class="input" id="email" type="email" autocomplete="email" required placeholder="${t('email')}" value="${esc(S.email)}">`;
  const pwField = (ac, ph) => `<div style="position:relative">
    <label for="pw" style="position:absolute;left:-9999px">${ph}</label>
    <input class="input" id="pw" type="${S.showPw ? 'text' : 'password'}" autocomplete="${ac}" required minlength="${ac === 'current-password' ? 1 : 8}" placeholder="${ph}" style="padding-right:96px">
    <button type="button" id="b-showpw" style="position:absolute;right:6px;top:5px;height:44px;padding:0 12px;background:none;border:0;color:#c9d0e4;font-size:14px">${S.showPw ? t('hide') : t('show')}</button></div>`;
  const link = (id, label) => `<button type="button" id="${id}" style="background:none;border:0;color:#c9d0e4;padding:10px 4px;font-size:15px">${label}</button>`;
  const forms = {
    login: `<form id="f-login" class="stack">${emailField}${pwField('current-password', t('password'))}
        <button class="btn" type="submit">${t('login')}</button>
        <div class="row" style="justify-content:space-between">${link('b-forgot', t('forgot'))}</div>
        <button class="btn ghost small" type="button" id="b-tosignup">${t('toSignup')}</button></form>`,
    signup: `<form id="f-signup" class="stack">${emailField}${pwField('new-password', t('newPassword'))}
        <button class="btn" type="submit">${t('signup')}</button>
        <button class="btn ghost small" type="button" id="b-tologin">${t('toLogin')}</button></form>`,
    forgot: `<form id="f-forgot" class="stack">${emailField}
        <button class="btn" type="submit">${t('sendReset')}</button>
        <button class="btn ghost small" type="button" id="b-tologin">${t('toLogin')}</button></form>`,
    reset: `<form id="f-reset" class="stack"><strong style="font-size:18px">${t('resetTitle')}</strong>${pwField('new-password', t('newPassword'))}
        <button class="btn" type="submit">${t('saveNew')}</button></form>`,
  };
  const form = forms[m];
  return `<div class="login${PSY ? ' psy-on' : ''}">${PSY ? '<canvas class="psy" aria-hidden="true"></canvas>' : ''}
    <div class="row"><span class="brand">${LOGO}${WORDMARK}</span>${langToggle()}</div>
    <div class="stack" style="gap:22px">
      <div class="stack" style="gap:12px">
        <p class="eyebrow">${t('eyebrow')}</p>
        <h1>${t('tagline')}</h1>
        <p class="lead">${t('intro')}</p>
      </div>
      ${S.msg ? `<p class="msg ${S.err ? 'err' : ''}" role="status">${esc(S.msg)}</p>` : ''}
      ${form}
      <p class="small" style="margin:0;text-align:center;color:#8d97b5;line-height:1.5">${t('privacyNote')}<br><a href="privacy.html" style="color:#c9d0e4">${t('privacy')}</a></p>
    </div>
  </div>`;
}

function viewConsent() {
  return `<div class="hero dark stack" style="gap:26px;padding-bottom:30px">
      <span class="brand">${LOGO}${WORDMARK}</span>
      <div class="stack" style="gap:10px"><p class="eyebrow">Loi 25</p><h1 style="font-size:30px">${t('consentTitle')}</h1></div></div>
    <div class="section" style="gap:16px;padding-bottom:32px">
      <div class="card" style="line-height:1.6">${t('consentText')}<p style="margin:12px 0 0"><a href="privacy.html" target="_blank">${t('privacy')} →</a></p></div>
      <form id="f-consent" class="stack" style="gap:16px">
        <label class="card" style="display:flex;gap:14px;align-items:flex-start;line-height:1.45">
          <input type="checkbox" id="consent" required style="width:22px;height:22px;margin-top:1px;flex-shrink:0;accent-color:var(--blue)"> ${t('consentBox')}</label>
        ${msgBox()}
        <button class="btn" type="submit">${t('accept')}</button>
      </form></div>`;
}

function exName(ex) { return (S.lang === 'en' && ex.name_en) || ex.name_fr; }
function exCue(ex) { return (S.lang === 'en' && ex.cue_en) || ex.cue_fr; }
const two = (n) => String(n).padStart(2, '0');

function ring(done, total) {
  const r = 31, c = 2 * Math.PI * r, f = total ? done / total : 0;
  return `<svg class="ring" viewBox="0 0 76 76" role="img" aria-label="${done} / ${total}">
    <circle class="bgc" cx="38" cy="38" r="${r}"/><circle class="fg" cx="38" cy="38" r="${r}" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - f)).toFixed(1)}"/>
    <text x="38" y="44" text-anchor="middle">${done}/${total}</text></svg>`;
}

const ICONS = {
  exos: '<path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/>',
  notes: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
  sessions: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  progress: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
};
const icon = (k) => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k]}</svg>`;

function fmtDate(d, opts = { weekday: 'short', day: 'numeric', month: 'short' }) {
  const [y, m, dd] = String(d).slice(0, 10).split('-').map(Number);
  return new Intl.DateTimeFormat(t('locale'), opts).format(new Date(y, m - 1, dd));
}

function tabBar() {
  const b = (k, label) => `<button data-tab="${k}" ${S.tab === k ? 'aria-current="page"' : ''}>${icon(k)}<span>${label}</span></button>`;
  return `<nav class="tabbar" aria-label="Navigation">${b('exos', t('tabExos'))}${b('notes', t('tabNotes'))}${b('sessions', t('tabSessions'))}${b('progress', t('tabProgress'))}</nav>`;
}

function hero(inner) {
  return `<div class="hero dark stack" style="gap:22px">
      <div class="row" style="flex-wrap:nowrap"><span class="brand">${LOGO}${WORDMARK}</span>${langToggle()}</div>${inner}</div>`;
}

let installEvt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; if (S.profile) render(); });
const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
function installCard() {
  let off = false;
  try { off = localStorage.getItem('fbm-install-off') === '1'; } catch (_) {}
  if (standalone() || off) return '';
  return `<div class="section"><div class="card stack" style="gap:10px;border:1px solid var(--blue-soft)">
      <strong>${t('installTitle')}</strong>
      <p class="small muted" style="margin:0;line-height:1.5">${isIOS ? t('installIOS') : installEvt ? t('installAndroid') : t('installMenu')}</p>
      <div class="row" style="justify-content:flex-start;gap:8px">
        ${!isIOS && installEvt ? `<button class="btn small" id="b-install">${t('installBtn')}</button>` : ''}
        <button class="btn outline small" id="b-install-off">${t('later')}</button></div></div></div>`;
}

function tabExos() {
  const p = S.profile;
  const total = S.items.length;
  const done = S.items.filter((i) => S.logs[i.id]).length;
  const first = esc((p.full_name || '').split(' ')[0] || '');
  const list = total
    ? S.items.map((i, k) => `<button class="exo ${S.logs[i.id] ? 'is-done' : ''}" data-open="${i.id}">
        <span class="num">${two(k + 1)}</span>
        <span style="flex:1;display:flex;flex-direction:column;gap:3px;min-width:0">
          <span class="name">${esc(exName(i.exercises))}</span>
          <span class="small muted">${esc(i.dose || i.exercises.default_dose)}</span></span>
        <span class="play ${S.logs[i.id] ? 'on' : ''}">${S.logs[i.id] ? ICON_CHECK : ICON_PLAY}</span></button>`).join('')
    : `<p class="card muted" style="margin:0;line-height:1.5">${t('noProgramme')}</p>`;
  const status = !total ? '' : done === total ? t('allDone') : t('left', total - done);
  return hero(`<div class="stack" style="gap:6px"><p class="eyebrow">${esc(p.programme_title || t('session'))}</p>
        <h1 style="font-size:32px;line-height:1.05">${t('hello')} ${first}</h1></div>
      <div class="today">${ring(done, total)}
        <div class="stack" style="gap:4px"><strong style="font-size:17px">${t('session')}</strong>
        <span class="small" style="color:var(--muted-dark)">${status}</span></div></div>`)
    + installCard() + `<div class="section"><p class="eyebrow" style="margin:0 2px 4px">${t('today')}</p>${list}</div>
    <div class="section">
      <div class="appt">
        <p class="eyebrow">${t('nextAppt')}</p>
        <strong style="font:600 19px/1.3 Saira,sans-serif">${p.next_appointment ? esc(p.next_appointment) : t('noAppt')}</strong>
        <a class="btn white" style="margin-top:12px" href="${BOOKING_URL}" target="_blank" rel="noopener">${t('book')}</a>
      </div>
    </div>
    <div class="foot">
      ${p.is_coach ? `<a href="coach.html" style="color:var(--blue);font-weight:600">${t('coachPanel')}</a>` : ''}
      <a href="privacy.html">${t('privacy')}</a>
      <button id="b-logout">${t('logout')}</button>
    </div>`;
}

function tabNotes() {
  const list = S.notes.length
    ? S.notes.map((n) => `<article class="card note stack" style="gap:8px">
        <p class="eyebrow">${fmtDate(n.created_at, { day: 'numeric', month: 'long', year: 'numeric' })}</p>
        <p style="margin:0;line-height:1.6;white-space:pre-line">${esc(n.body)}</p></article>`).join('')
    : `<p class="card muted" style="margin:0;line-height:1.5">${t('noNotes')}</p>`;
  return hero(`<h1 style="font-size:30px">${t('notesTitle')}</h1>`) + `<div class="section" style="gap:12px">${list}</div>`;
}

function tabSessions() {
  const list = S.sessions.length
    ? S.sessions.map((x) => `<article class="card stack" style="gap:8px">
        <div class="row"><strong style="font:600 17px Saira,sans-serif">${esc(x.service || '—')}</strong>
          <span class="small muted">${fmtDate(x.session_date, { day: 'numeric', month: 'long', year: 'numeric' })}</span></div>
        ${x.summary ? `<p style="margin:0;line-height:1.6;white-space:pre-line">${esc(x.summary)}</p>` : ''}</article>`).join('')
    : `<p class="card muted" style="margin:0;line-height:1.5">${t('noSessions')}</p>`;
  return hero(`<h1 style="font-size:30px">${t('sessionsTitle')}</h1>`)
    + `<div class="section" style="gap:12px">${list}
      <a class="btn ink" href="${BOOKING_URL}" target="_blank" rel="noopener" style="margin-top:6px">${t('book')}</a></div>`;
}

function painBars(logs, nDays) {
  const days = Array.from({ length: nDays }, (_, k) => daysAgo(nDays - 1 - k));
  return days.map((d) => {
    const v = logs.filter((l) => l.done_on === d && l.pain !== null).map((l) => l.pain);
    if (!v.length) return '<div class="none"></div>';
    const avg = v.reduce((a, b) => a + b, 0) / v.length;
    return `<div style="height:${Math.max(4, avg * 10)}%" title="${d} : ${avg.toFixed(1)}"></div>`;
  }).join('');
}

function stats(logs) {
  const set = new Set(logs.map((l) => l.done_on));
  const active7 = Array.from({ length: 7 }, (_, k) => daysAgo(k)).filter((d) => set.has(d)).length;
  let streak = 0;
  for (let k = set.has(daysAgo(0)) ? 0 : 1; set.has(daysAgo(k)); k++) streak++;
  const p7 = logs.filter((l) => l.done_on >= daysAgo(6) && l.pain !== null).map((l) => l.pain);
  const avg7 = p7.length ? (p7.reduce((a, b) => a + b, 0) / p7.length).toFixed(1) : '—';
  return { active7, streak, total: logs.length, avg7 };
}

function tabProgress() {
  const s = stats(S.logs30);
  const hasPain = S.logs30.some((l) => l.pain !== null);
  const tile = (v, l) => `<div class="card stat"><strong>${v}</strong><span class="small muted">${l}</span></div>`;
  return hero(`<h1 style="font-size:30px">${t('progressTitle')}</h1>`)
    + `<div class="section"><div class="stats">
        ${tile(`${s.active7}/7`, t('daysActive'))}${tile(t('days', s.streak), t('streak'))}
        ${tile(s.total, t('doneMonth'))}${tile(s.avg7, t('avgPain'))}</div></div>
      <div class="section"><div class="card stack">
        <strong>${t('painTrend')}</strong>
        ${hasPain ? `<div class="bars" role="img" aria-label="${t('painChartLabel')}">${painBars(S.logs30, 30)}</div>
          <div class="pain-legend"><span>${fmtDate(daysAgo(29), { day: 'numeric', month: 'short' })}</span><span>${fmtDate(daysAgo(0), { day: 'numeric', month: 'short' })}</span></div>`
          : `<p class="muted" style="margin:0;line-height:1.5">${t('noPainData')}</p>`}
      </div></div>`;
}

function viewHome() {
  const body = { exos: tabExos, notes: tabNotes, sessions: tabSessions, progress: tabProgress }[S.tab] || tabExos;
  return `<div class="with-tabbar">${body()}</div>${tabBar()}`;
}

function viewExo(id) {
  const k = S.items.findIndex((x) => x.id === id);
  const i = S.items[k];
  if (!i) { location.hash = ''; return viewHome(); }
  const ex = i.exercises;
  const log = S.logs[id];
  const cur = S.pain[id] ?? log?.pain ?? null;
  const url = S.videoUrls[ex.video_path];
  const video = ex.video_path
    ? (url ? `<video src="${esc(url)}" controls playsinline loop preload="auto"></video>` : `<span class="small" style="color:#aab3cc">…</span>`)
    : `<span class="stack" style="align-items:center;gap:10px;color:#aab3cc">${LOGO.replace('width="34" height="31"', 'width="56" height="51" style="opacity:.35"')}<span class="small">${t('noVideo')}</span></span>`;
  const pains = Array.from({ length: 11 }, (_, n) => `<button data-pain="${n}" aria-pressed="${cur === n}">${n}</button>`).join('');
  return `<div class="video"><button class="back" id="b-back" aria-label="${t('back')}">${ICON_BACK}</button>${video}</div>
    <div class="sheet">
      <div class="stack" style="gap:10px">
        <p class="eyebrow">${t('exercise')} ${two(k + 1)} / ${two(S.items.length)}</p>
        <h1 style="font-size:28px;line-height:1.1">${esc(exName(ex))}</h1>
        ${(i.dose || ex.default_dose) ? `<span><span class="chip">${esc(i.dose || ex.default_dose)}</span></span>` : ''}
      </div>
      ${exCue(ex) ? `<div class="card note" style="line-height:1.55;white-space:pre-line"><p class="eyebrow" style="margin-bottom:6px">${t('coachNote')}</p>${esc(exCue(ex))}</div>` : ''}
      <div class="stack" style="gap:10px"><strong style="font-size:15px">${t('painQ')}</strong><div class="pain">${pains}</div>
        <div class="pain-legend"><span>${t('painLow')}</span><span>${t('painHigh')}</span></div></div>
      ${msgBox()}
      ${log
        ? `<p class="msg">✓ ${t('doneToday')}</p>
           <div class="row" style="gap:10px;flex-wrap:nowrap"><button class="btn" id="b-done" data-id="${id}" style="flex:1">${t('save')}</button><button class="btn outline" id="b-undo" data-id="${id}">${t('undo')}</button></div>`
        : `<button class="btn" id="b-done" data-id="${id}">${t('done')}</button>`}
    </div>`;
}

function render() {
  document.documentElement.lang = S.lang;
  if (!configured) { el.innerHTML = `<p class="msg err" style="margin:24px">${T.fr.notConfigured}</p>`; return; }
  if (!S.user || S.recovery) el.innerHTML = viewLogin();
  else if (!S.profile) el.innerHTML = S.loadError
    ? `<div class="section" style="padding-top:48px"><p class="msg err">${esc(S.loadError)}</p>
       <p class="small muted">${esc(S.user.email || '')}</p>
       <button class="btn outline" id="b-logout" style="margin-top:12px">${t('logout')}</button></div>`
    : '<p style="padding:24px">…</p>';
  else if (!S.profile.consent_at) el.innerHTML = viewConsent();
  else {
    const m = location.hash.match(/^#exo\/([0-9a-f-]{36})$/);
    el.innerHTML = m ? viewExo(m[1]) : viewHome();
    if (m) loadVideo(m[1]);
  }
}

// ---------------- Données ----------------

async function loadAll() {
  const uid = S.user.id;
  const { data: prof, error } = await sb.from('profiles').select('*').eq('id', uid).maybeSingle();
  if (error || !prof) {
    S.loadError = error ? error.message : t('noProfile');
    return render();
  }
  S.loadError = null;
  // Le coach arrive directement sur son panneau (?client=1 pour voir le portail client).
  if (prof.is_coach && !new URLSearchParams(location.search).has('client')) { location.replace('coach.html'); return; }
  S.profile = prof;
  if (!localStorage.getItem('fbm-lang') && prof.lang) S.lang = prof.lang;
  const { data: items } = await sb.from('assignments')
    .select('id, dose, sort, exercises(id, name_fr, name_en, cue_fr, cue_en, default_dose, video_path)')
    .eq('client_id', uid).eq('active', true).order('sort').order('created_at');
  S.items = (items || []).filter((i) => i.exercises);
  const { data: logs } = await sb.from('logs').select('*').eq('client_id', uid).eq('done_on', localDate());
  S.logs = Object.fromEntries((logs || []).map((l) => [l.assignment_id, l]));
  render();
  const [n, se, l30] = await Promise.all([
    sb.from('notes').select('*').eq('client_id', uid).order('created_at', { ascending: false }),
    sb.from('sessions').select('*').eq('client_id', uid).order('session_date', { ascending: false }),
    sb.from('logs').select('assignment_id, done_on, pain').eq('client_id', uid).gte('done_on', daysAgo(29)),
  ]);
  S.notes = n.data || []; S.sessions = se.data || []; S.logs30 = l30.data || [];
  render();
}

async function loadVideo(id) {
  const i = S.items.find((x) => x.id === id);
  const path = i?.exercises.video_path;
  if (!path || S.videoUrls[path]) return;
  // On garde le même lien signé 6 jours : le téléphone réutilise la vidéo déjà téléchargée
  // au lieu de la retélécharger à chaque visite (moins de données, lecture immédiate).
  const key = 'fbm-v:' + path;
  try {
    const c = JSON.parse(localStorage.getItem(key) || 'null');
    if (c && c.exp > Date.now()) { S.videoUrls[path] = c.url; return render(); }
  } catch (_) {}
  const { data } = await sb.storage.from('videos').createSignedUrl(path, 60 * 60 * 24 * 7);
  if (data?.signedUrl) {
    S.videoUrls[path] = data.signedUrl;
    try { localStorage.setItem(key, JSON.stringify({ url: data.signedUrl, exp: Date.now() + 6 * 864e5 })); } catch (_) {}
    render();
  }
}

// ---------------- Événements ----------------

el.addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.lang) return setLang(b.dataset.lang);
  if (b.id === 'b-install' && installEvt) { installEvt.prompt(); await installEvt.userChoice; installEvt = null; return render(); }
  if (b.id === 'b-install-off') { try { localStorage.setItem('fbm-install-off', '1'); } catch (_) {} return render(); }
  if (b.dataset.tab) { S.tab = b.dataset.tab; window.scrollTo(0, 0); return render(); }
  if (b.dataset.open) { S.msg = ''; location.hash = `exo/${b.dataset.open}`; return; }
  if (b.id === 'b-back') { S.msg = ''; history.length > 1 ? history.back() : (location.hash = ''); return; }
  if (b.dataset.pain) {
    const id = location.hash.split('/')[1];
    S.pain[id] = Number(b.dataset.pain);
    return render();
  }
  if (['b-forgot', 'b-tosignup', 'b-tologin'].includes(b.id)) {
    const em = el.querySelector('#email');
    if (em) S.email = em.value.trim();
    S.mode = { 'b-forgot': 'forgot', 'b-tosignup': 'signup', 'b-tologin': 'login' }[b.id];
    S.msg = ''; S.err = false; return render();
  }
  if (b.id === 'b-showpw') {
    const pw = el.querySelector('#pw');
    S.showPw = !S.showPw; pw.type = S.showPw ? 'text' : 'password'; b.textContent = S.showPw ? t('hide') : t('show');
    return;
  }
  if (b.id === 'b-logout') { await sb.auth.signOut(); return; }
  if (b.id === 'b-done') {
    const id = b.dataset.id;
    b.disabled = true;
    const row = { assignment_id: id, client_id: S.user.id, done_on: localDate(), pain: S.pain[id] ?? S.logs[id]?.pain ?? null };
    const { data, error } = await sb.from('logs').upsert(row, { onConflict: 'assignment_id,done_on' }).select().single();
    if (error) { S.msg = t('error'); S.err = true; return render(); }
    S.logs[id] = data; S.msg = ''; delete S.pain[id];
    S.logs30 = S.logs30.filter((l) => !(l.assignment_id === id && l.done_on === data.done_on)).concat([{ ...data }]);
    location.hash = '';
    return;
  }
  if (b.id === 'b-undo') {
    const id = b.dataset.id;
    await sb.from('logs').delete().eq('id', S.logs[id].id);
    delete S.logs[id];
    return render();
  }
});

el.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const btn = f.querySelector('button[type=submit]');
  btn.disabled = true;
  S.msg = ''; S.err = false;
  const val = (id) => f.querySelector(id)?.value.trim() ?? '';
  const fail = (m) => { S.msg = /rate limit/i.test(m) ? t('rate') : m; S.err = true; return render(); };
  if (f.id === 'f-login') {
    S.email = val('#email').toLowerCase();
    const { error } = await sb.auth.signInWithPassword({ email: S.email, password: f.querySelector('#pw').value });
    if (error) return fail(/confirm/i.test(error.message) ? t('confirmSent', S.email) : t('badLogin'));
    return; // onAuthStateChange prend le relais
  }
  if (f.id === 'f-signup') {
    S.email = val('#email').toLowerCase();
    const password = f.querySelector('#pw').value;
    if (password.length < 8) return fail(t('short'));
    const { data, error } = await sb.auth.signUp({ email: S.email, password, options: { emailRedirectTo: location.origin + location.pathname } });
    if (error) {
      if (/invit|database|saving new user/i.test(error.message)) return fail(t('notInvited'));
      if (/registered|exists/i.test(error.message)) return fail(t('exists'));
      return fail(`${t('error')} (${error.message})`);
    }
    // Courriel déjà inscrit : Supabase renvoie un utilisateur sans identité.
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) return fail(t('exists'));
    if (!data.session) { S.mode = 'login'; S.msg = t('confirmSent', S.email); S.err = false; return render(); }
    return;
  }
  if (f.id === 'f-forgot') {
    S.email = val('#email').toLowerCase();
    const { error } = await sb.auth.resetPasswordForEmail(S.email, { redirectTo: location.origin + location.pathname });
    if (error) return fail(`${t('error')} (${error.message})`);
    S.mode = 'login'; S.msg = t('resetSent', S.email); S.err = false; return render();
  }
  if (f.id === 'f-reset') {
    const password = f.querySelector('#pw').value;
    if (password.length < 8) return fail(t('short'));
    const { error } = await sb.auth.updateUser({ password });
    if (error) return fail(`${t('error')} (${error.message})`);
    S.recovery = false; S.msg = '';
    return loadAll();
  }
  if (f.id === 'f-consent') {
    const now = new Date().toISOString();
    const { error } = await sb.from('profiles').update({ consent_at: now, lang: S.lang }).eq('id', S.user.id);
    if (error) { S.msg = t('error'); S.err = true; btn.disabled = false; return render(); }
    S.profile.consent_at = now;
    return render();
  }
});

window.addEventListener('hashchange', render);

// ---------------- Démarrage ----------------

if (configured) {
  sb.auth.onAuthStateChange((event, session) => {
    const u = session?.user || null;
    if (event === 'PASSWORD_RECOVERY') { S.recovery = true; S.user = u; S.profile = null; S.msg = ''; return render(); }
    if (u && S.user?.id === u.id && S.profile) return; // simple rafraîchissement de jeton
    S.user = u; S.profile = null;
    // setTimeout : ne pas appeler Supabase à l'intérieur du rappel (évite un blocage connu).
    if (u) { S.msg = ''; setTimeout(loadAll, 0); } else render();
  });
}
render();
