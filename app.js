// Portail client · Functional Body Method
import { sb, configured, esc, localDate, daysAgo, LOGO, WORDMARK, ICON_PLAY, ICON_CHECK, ICON_BACK } from './lib.js?v=202612181241';
import { BOOKING_URL } from './config.js?v=202612181241';
import { fmtDur, fmtDelta, planStats, buildSteps, itemSummary, estimate, inkOn, SIDE_STEP } from './workouts.js?v=202612181241';
import { monthGrid, groupSets, progression, perfPanel, exerciseNames, fmtW } from './calendar.js?v=202612181241';
import { startPsy } from './psy.js?v=202612181241';
import { registerSW, pushState, enablePush, disablePush } from './push.js?v=202612181241';
import { signedUrls } from './video-tools.js?v=202612181241';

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
    hello: 'Bonjour', today: 'Exercices correctifs du jour', session: "Séance du jour",
    tabExos: 'Exercices', tabNotes: 'Notes', tabSessions: 'Calendrier', tabProgress: 'Progrès',
    notesTitle: 'Notes d’Andrés', noNotes: 'Les notes et conseils d’Andrés apparaîtront ici.',
    pushTitle: '🔔 Vos rappels', pushText: 'Andrés peut vous envoyer un petit rappel les jours d’entraînement. Vous pourrez les couper à tout moment.', pushOn: 'Activer les rappels',
    pushIOS: 'Pour recevoir les rappels d’Andrés sur iPhone, ajoutez d’abord l’app à l’écran d’accueil (Partager → « Sur l’écran d’accueil »), puis ouvrez-la depuis l’icône.',
    pushDenied: 'Les notifications sont bloquées : autorisez-les dans les réglages du navigateur pour recevoir les rappels.', pushActive: '🔔 Rappels activés · Couper', pushOff: '🔕 Activer les rappels', pushDone: 'Rappels activés ✓', pushFail: 'Impossible d’activer les rappels sur cet appareil.',
    myVideos: 'Mes vidéos', allVideos: (n) => `Voir les ${n} vidéos`, lessVideos: 'Voir moins', videoBy: 'Filmée pendant votre séance',
    sessionsTitle: 'Votre calendrier', noSessions: 'Vos séances avec Andrés apparaîtront ici, avec les charges de chaque exercice.', noDay: 'Aucune séance ce jour-là.', myProg: 'Ma progression', noLoads: 'Vos charges apparaîtront ici après vos séances avec Andrés.', nextSession: 'Prochaine séance', at: 'à', set: 'Série',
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
    hello: 'Hello', today: "Today's corrective exercises", session: "Today's session",
    tabExos: 'Exercises', tabNotes: 'Notes', tabSessions: 'Calendar', tabProgress: 'Progress',
    notesTitle: 'Notes from Andrés', noNotes: 'Notes and advice from Andrés will appear here.',
    pushTitle: '🔔 Your reminders', pushText: 'Andrés can send you a short reminder on training days. You can turn them off at any time.', pushOn: 'Turn on reminders',
    pushIOS: 'To get Andrés’s reminders on iPhone, first add the app to your home screen (Share → “Add to Home Screen”), then open it from the icon.',
    pushDenied: 'Notifications are blocked: allow them in your browser settings to get reminders.', pushActive: '🔔 Reminders on · Turn off', pushOff: '🔕 Turn on reminders', pushDone: 'Reminders on ✓', pushFail: 'Reminders cannot be turned on on this device.',
    myVideos: 'My videos', allVideos: (n) => `See all ${n} videos`, lessVideos: 'See less', videoBy: 'Filmed during your session',
    sessionsTitle: 'Your calendar', noSessions: 'Your sessions with Andrés will appear here, with the weights for each exercise.', noDay: 'No session on this day.', myProg: 'My progress', noLoads: 'Your weights will appear here after your sessions with Andrés.', nextSession: 'Next session', at: 'at', set: 'Set',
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
  pain: {}, videoUrls: {}, ssets: [], exnotes: [], pMetric: 'top', calMonth: null, calDay: null, progEx: '', cws: [], wsessions: [], tab: 'exos', notes: [], sessions: [], logs30: [],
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
  return `<div class="section install-card"><div class="card stack" style="gap:10px;border:1px solid var(--blue-soft)">
      <strong>${t('installTitle')}</strong>
      <p class="small muted" style="margin:0;line-height:1.5">${isIOS ? t('installIOS') : installEvt ? t('installAndroid') : t('installMenu')}</p>
      <div class="row" style="justify-content:flex-start;gap:8px">
        ${!isIOS && installEvt ? `<button class="btn small" id="b-install">${t('installBtn')}</button>` : ''}
        <button class="btn outline small" id="b-install-off">${t('later')}</button></div></div></div>`;
}

function pushCard() {
  let snooze = 0; try { snooze = +localStorage.getItem('fbm-push-later') || 0; } catch (_) {}
  if (Date.now() < snooze) return '';
  if (S.push === 'off') return `<div class="section"><div class="card stack push-card" style="gap:10px">
      <strong>${t('pushTitle')}</strong><p class="small muted" style="margin:0;line-height:1.5">${t('pushText')}</p>
      <div class="row" style="justify-content:flex-start;gap:8px"><button class="btn small" data-push-on>${t('pushOn')}</button><button class="btn outline small" data-push-later>${t('later')}</button></div></div></div>`;
  if (S.push === 'ios-install') return `<div class="section"><div class="card stack push-card" style="gap:8px"><strong>${t('pushTitle')}</strong>
      <p class="small muted" style="margin:0;line-height:1.5">${t('pushIOS')}</p><div><button class="btn outline small" data-push-later>${t('later')}</button></div></div></div>`;
  return '';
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
    + (S.msg && location.hash === '' ? `<div class="section">${msgBox()}</div>` : '') + installCard() + pushCard() + workoutsSection() + `<div class="section"><p class="eyebrow" style="margin:0 2px 4px">${t('today')}</p>${S.items.length || !S.cws.length ? list : ''}</div>
    <div class="section">
      <div class="appt">
        <p class="eyebrow">${t('nextAppt')}</p>
        <strong style="font:600 19px/1.3 Saira,sans-serif">${(() => { const nx = nextSession(); return nx ? `${esc(nx.service || '')} · ${fmtDate(nx.session_date, { weekday: 'long', day: 'numeric', month: 'long' })}${nx.start_time ? ` ${t('at')} ${hhmm(nx.start_time)}` : ''}` : p.next_appointment ? esc(p.next_appointment) : t('noAppt'); })()}</strong>
        <a class="btn white" style="margin-top:12px" href="${BOOKING_URL}" target="_blank" rel="noopener">${t('book')}</a>
      </div>
    </div>
    <div class="foot">
      ${p.is_coach ? `<a href="coach.html" style="color:var(--blue);font-weight:600">${t('coachPanel')}</a>` : ''}
      ${S.push === 'on' ? `<button data-push-off>${t('pushActive')}</button>` : S.push === 'off' ? `<button data-push-on>${t('pushOff')}</button>` : S.push === 'denied' ? `<span class="small muted">${t('pushDenied')}</span>` : ''}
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

const hhmm = (tm) => (tm ? String(tm).slice(0, 5).replace(':', S.lang === 'en' ? ':' : ' h ') : '');
function nextSession() {
  const today = localDate();
  return S.sessions.filter((x) => x.session_date >= today).sort((a, b) => (a.session_date + (a.start_time || '')).localeCompare(b.session_date + (b.start_time || '')))[0];
}

function tabSessions() {
  if (!S.calMonth) { const n = new Date(); S.calMonth = new Date(n.getFullYear(), n.getMonth(), 1); }
  if (!S.calDay) { const past = S.sessions.filter((x) => x.session_date <= localDate()).sort((a, b) => b.session_date.localeCompare(a.session_date))[0]; S.calDay = past ? past.session_date : localDate(); if (past) S.calMonth = new Date(+past.session_date.slice(0, 4), +past.session_date.slice(5, 7) - 1, 1); }
  const day = S.calDay;
  const list = S.sessions.filter((x) => x.session_date === day).sort((a, b) => String(a.start_time || '').localeCompare(String(b.start_time || '')));
  const cards = list.map((x) => {
    const groups = groupSets(S.ssets.filter((st) => st.session_id === x.id)).map((g) => ({ ...g, notes: [] }));
    S.exnotes.filter((n) => n.session_id === x.id).forEach((n) => {
      let g = groups.find((y) => y.exercise.trim().toLowerCase() === n.exercise.trim().toLowerCase());
      if (!g) { g = { exercise: n.exercise, sets: [], notes: [] }; groups.push(g); }
      g.notes.push(n);
    });
    return `<article class="card stack" style="gap:10px">
      <div class="row"><strong style="font:600 17px Saira,sans-serif">${esc(x.service || '—')}</strong>
        <span class="small muted">${x.start_time ? hhmm(x.start_time) : ''}</span></div>
      ${x.summary ? `<p style="margin:0;line-height:1.6;white-space:pre-line">${esc(x.summary)}</p>` : ''}
      ${groups.map((g) => `<div class="stack" style="gap:6px"><strong style="font-size:15px">${esc(g.exercise)}</strong>
        ${g.sets.length ? `<div class="setline">${g.sets.map((st) => `<span class="setpill">${t('set')} ${st.set_no} · ${fmtW(st.weight)} ${st.unit}${st.reps !== null && st.reps !== undefined ? ` × ${st.reps}` : ''}</span>`).join('')}</div>` : ''}
        ${g.notes.map((n) => `<p class="exnote-v">${esc(n.note)}</p>`).join('')}</div>`).join('')}
    </article>`;
  }).join('');
  const vids = S.cvideos || [];
  const vcard = (v) => { const url = (S.cvUrls || {})[v.path]; return `<article class="card cv-card">
      ${url ? `<video controls playsinline preload="metadata" src="${esc(url)}#t=0.1"></video>` : ''}
      <div class="stack" style="gap:4px;padding:12px 14px 14px"><strong>${esc(v.title || v.exercise || t('myVideos'))}</strong>
        <span class="small muted">${fmtDate(v.video_date, { weekday: 'short', day: 'numeric', month: 'short' })}${v.exercise && v.title ? ` · ${esc(v.exercise)}` : ''}</span>
        ${v.note ? `<p class="exnote-v" style="margin:4px 0 0">${esc(v.note)}</p>` : ''}</div></article>`; };
  const dayVids = vids.filter((v) => v.video_date === day);
  const shownVids = S.allVids ? vids : vids.slice(0, 4);
  const nx = nextSession();
  const names = exerciseNames(S.ssets);
  if (!S.progEx || !names.includes(S.progEx)) S.progEx = names[0] || '';
  const prog = S.progEx ? progression(S.progEx, S.ssets, S.sessions) : { points: [] };
  return hero(`<h1 style="font-size:30px">${t('sessionsTitle')}</h1>
      ${nx ? `<p style="margin:0;color:var(--muted-dark)">${t('nextSession')} : <strong style="color:#fff">${fmtDate(nx.session_date, { weekday: 'long', day: 'numeric', month: 'long' })}${nx.start_time ? ` ${t('at')} ${hhmm(nx.start_time)}` : ''}</strong></p>` : ''}`)
    + `<div class="section" style="gap:12px">
      ${S.sessions.length ? '' : `<p class="card muted" style="margin:0;line-height:1.5">${t('noSessions')}</p>`}
      <div class="cal-layout">
        <div class="card cal-card">${monthGrid(S.calMonth, S.sessions, day, S.lang)}</div>
        <div class="stack cal-day" style="gap:12px">
          <p class="eyebrow" style="margin:4px 2px 0">${fmtDate(day, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          ${cards || (dayVids.length ? '' : `<p class="muted" style="margin:0 4px">${t('noDay')}</p>`)}
          ${dayVids.map(vcard).join('')}</div></div>
      ${vids.length ? `<p class="eyebrow" style="margin:10px 2px 0">${t('myVideos')} · ${vids.length}</p><div class="cv-grid">${shownVids.map(vcard).join('')}</div>
        ${vids.length > 4 ? `<button class="btn outline small" data-allvids>${S.allVids ? t('lessVideos') : t('allVideos', vids.length)}</button>` : ''}` : ''}
      <div class="card stack" style="margin-top:6px"><strong>${t('myProg')}</strong>
        ${names.length ? `<select class="input" data-progex aria-label="${t('myProg')}">${names.map((n) => `<option ${n === S.progEx ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>${perfPanel(prog, S.pMetric, S.lang)}`
          : `<p class="muted" style="margin:0">${t('noLoads')}</p>`}</div>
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
  const coachBar = S.profile?.is_coach ? `<a class="coachbar" href="coach.html">Vue client · <strong>Retour au panneau coach</strong></a>` : '';
  return `${coachBar}<div class="with-tabbar">${body()}</div>${tabBar()}`;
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
    const h = location.hash;
    // Aperçu du coach : on ne montre jamais l'interface client ; on revient au panneau.
    if (S.preview && !((h === '#run' && RUN) || (h === '#wkdone' && RUN?.duration !== undefined))) {
      RUN = null; saveRun(); location.replace('coach.html'); return;
    }
    const m = h.match(/^#exo\/([0-9a-f-]{36})$/);
    const wkm = h.match(/^#wk\/([\w-]+)$/);
    if (h === '#run' && RUN) { el.innerHTML = viewRun(); ensureTick(); return; }
    if (h === '#wkdone' && RUN?.duration !== undefined) { el.innerHTML = viewDone(); return; }
    el.innerHTML = wkm ? viewWorkout(wkm[1]) : m ? viewExo(m[1]) : viewHome();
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
  const PREVIEW = new URLSearchParams(location.search).get('preview');
  if (prof.is_coach && PREVIEW) { S.profile = prof; return startPreview(PREVIEW); }
  if (prof.is_coach && !new URLSearchParams(location.search).has('client')) { location.replace('coach.html'); return; }
  S.profile = prof;
  registerSW(); pushState().then((st) => { S.push = st; render(); }).catch(() => {});
  if (!localStorage.getItem('fbm-lang') && prof.lang) S.lang = prof.lang;
  const { data: items } = await sb.from('assignments')
    .select('id, dose, sort, exercises(id, name_fr, name_en, cue_fr, cue_en, default_dose, video_path)')
    .eq('client_id', uid).eq('active', true).order('sort').order('created_at');
  S.items = (items || []).filter((i) => i.exercises);
  const { data: logs } = await sb.from('logs').select('*').eq('client_id', uid).eq('done_on', localDate());
  S.logs = Object.fromEntries((logs || []).map((l) => [l.assignment_id, l]));
  render();
  const [cwr, wsr, n, se, l30] = await Promise.all([
    sb.from('client_workouts').select('*, workouts(*, workout_items(*, exercises(name_fr, name_en, video_path)))').eq('client_id', uid).eq('active', true).order('created_at'),
    sb.from('workout_sessions').select('*').eq('client_id', uid).order('finished_at', { ascending: false }).limit(300),
    sb.from('notes').select('*').eq('client_id', uid).order('created_at', { ascending: false }),
    sb.from('sessions').select('*').eq('client_id', uid).order('session_date', { ascending: false }),
    sb.from('logs').select('assignment_id, done_on, pain').eq('client_id', uid).gte('done_on', daysAgo(29)),
  ]);
  if (!S.preview) { S.cws = cwr.data || []; S.wsessions = wsr.data || []; }
  S.notes = n.data || [];
  const ss = await sb.from('session_sets').select('*').eq('client_id', uid).order('sort').order('set_no');
  S.ssets = ss.data || []; S.sessions = se.data || []; S.logs30 = l30.data || [];
  const cv = await sb.from('client_videos').select('*').eq('client_id', uid).order('video_date', { ascending: false }).order('created_at', { ascending: false });
  S.cvideos = cv.error ? [] : (cv.data || []);
  S.cvUrls = { ...(S.cvUrls || {}), ...(await signedUrls('client-videos', S.cvideos.map((v) => v.path).filter((p) => !(S.cvUrls || {})[p]))) };
  const xn = await sb.from('session_exercise_notes').select('*').eq('client_id', uid);
  S.exnotes = xn.error ? [] : (xn.data || []).filter((x) => !x.private);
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
  if (workoutClick(b)) return;
  if (b.dataset.calNav) { S.calMonth = new Date(S.calMonth.getFullYear(), S.calMonth.getMonth() + +b.dataset.calNav, 1); return render(); }
  if (b.dataset.calDay) { S.calDay = b.dataset.calDay; return render(); }
  if (b.dataset.pmetric) { S.pMetric = b.dataset.pmetric; return render(); }
  if (b.hasAttribute('data-allvids')) { S.allVids = !S.allVids; return render(); }
  if (b.id === 'b-install' && installEvt) { installEvt.prompt(); await installEvt.userChoice; installEvt = null; return render(); }
  if (b.hasAttribute('data-push-on')) {
    b.disabled = true;
    let ok = false; try { ok = await enablePush(); } catch (_) {}
    S.push = await pushState(); S.msg = ok ? t('pushDone') : (S.push === 'denied' ? t('pushDenied') : t('pushFail')); S.err = !ok; return render();
  }
  if (b.hasAttribute('data-push-off')) { await disablePush(); S.push = await pushState(); return render(); }
  if (b.hasAttribute('data-push-later')) { try { localStorage.setItem('fbm-push-later', String(Date.now() + 7 * 864e5)); } catch (_) {} return render(); }
  if (b.id === 'b-install-off') { try { localStorage.setItem('fbm-install-off', '1'); } catch (_) {} return render(); }
  if (b.dataset.tab) { if (S.tab !== b.dataset.tab) history.pushState({ fbmTab: b.dataset.tab }, ''); S.tab = b.dataset.tab; window.scrollTo(0, 0); return render(); }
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
  if (f.id === 'f-wkdone') { f.querySelector('button[type=submit]').disabled = true; return saveWorkout(f); }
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
el.addEventListener('change', (e) => { if (e.target.dataset && e.target.dataset.progex !== undefined) { S.progEx = e.target.value; render(); } });
// Bouton « retour » : revenir à l'onglet précédent plutôt que quitter l'app
if (!history.state) history.replaceState({ fbmTab: 'exos' }, '');
window.addEventListener('popstate', (ev) => {
  if (ev.state && ev.state.fbmTab && !location.hash.slice(1)) { S.tab = ev.state.fbmTab; render(); }
});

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

// =====================================================================
// Entraînements (côté client) : liste, aperçu, lecteur guidé, fin
// =====================================================================

const WT = {
  fr: {
    wkTitle: 'Entraînements', start: 'Commencer', go: 'Démarrer l’entraînement', todayBadge: 'Prévu aujourd’hui', doneTodayBadge: 'Fait aujourd’hui ✓',
    plan: (w, W, d, p) => `Semaine ${w}/${W} · ${d}/${p} séances`, circuit: (r) => `Circuit · ${r} tour${r > 1 ? 's' : ''}`, series: 'Séries', est: (m) => `≈ ${m} min`,
    last: 'Dernière fois', best: 'Meilleur temps', history: 'Historique', noHistory: 'Pas encore fait. Votre temps apparaîtra ici.',
    set: (s, n) => `Série ${s}/${n}`, round: (r, n) => `Tour ${r}/${n}`, rest: 'Repos', roundRest: 'Repos entre les tours', next: 'Ensuite',
    doneSet: 'Série faite', doneStep: 'Fait', skip: 'Passer', pause: 'Pause', resume: 'Reprendre', quit: 'Quitter',
    quitQ: 'Quitter cet entraînement ? Il ne sera pas enregistré.', paused: 'En pause', step: (i, n) => `Étape ${i}/${n}`,
    finished: 'Entraînement terminé', total: 'Temps total', vsLast: 'par rapport à la dernière fois', faster: 'plus rapide', slower: 'plus lent', first: 'Première fois : c’est votre temps de référence.',
    effortQ: 'Effort ressenti (1 = facile, 10 = maximal)', pain2: 'Douleur (0 à 10)', weightsQ: 'Charges utilisées (facultatif)', notesQ: 'Commentaire pour Andrés (facultatif)',
    rehab: 'Posturo · Rehab', hold: 'tenir', tempo: 'Tempo', painBefore: 'Douleur avant la séance (0 à 10)', painAfter: 'Douleur maintenant (0 à 10)',
    rehabDone: 'Séance terminée', rehabMsg: 'Bravo pour votre régularité : c’est elle qui fait la différence.', holdEach: (d) => `tenir ${d} à chaque répétition`,
    saveWk: 'Enregistrer', saved: 'Bravo ! Entraînement enregistré.', resumeRun: 'Reprendre l’entraînement en cours', reps: 'rép.', plus15: '+15 s', ofPlan: 'du plan', painWord: 'douleur',
  },
  en: {
    wkTitle: 'Workouts', start: 'Start', go: 'Start workout', todayBadge: 'Planned today', doneTodayBadge: 'Done today ✓',
    plan: (w, W, d, p) => `Week ${w}/${W} · ${d}/${p} sessions`, circuit: (r) => `Circuit · ${r} round${r > 1 ? 's' : ''}`, series: 'Sets', est: (m) => `≈ ${m} min`,
    last: 'Last time', best: 'Best time', history: 'History', noHistory: 'Not done yet. Your time will appear here.',
    set: (s, n) => `Set ${s}/${n}`, round: (r, n) => `Round ${r}/${n}`, rest: 'Rest', roundRest: 'Rest between rounds', next: 'Next',
    doneSet: 'Set done', doneStep: 'Done', skip: 'Skip', pause: 'Pause', resume: 'Resume', quit: 'Quit',
    quitQ: 'Quit this workout? It will not be saved.', paused: 'Paused', step: (i, n) => `Step ${i}/${n}`,
    finished: 'Workout complete', total: 'Total time', vsLast: 'compared with last time', faster: 'faster', slower: 'slower', first: 'First time: this is your reference time.',
    effortQ: 'Perceived effort (1 = easy, 10 = max)', pain2: 'Pain (0 to 10)', weightsQ: 'Weights used (optional)', notesQ: 'Comment for Andrés (optional)',
    rehab: 'Posture · Rehab', hold: 'hold', tempo: 'Tempo', painBefore: 'Pain before the session (0 to 10)', painAfter: 'Pain now (0 to 10)',
    rehabDone: 'Session complete', rehabMsg: 'Well done for staying consistent: that is what makes the difference.', holdEach: (d) => `hold ${d} on each rep`,
    saveWk: 'Save', saved: 'Well done! Workout saved.', resumeRun: 'Resume workout in progress', reps: 'reps', plus15: '+15 s', ofPlan: 'of plan', painWord: 'pain',
  },
};
const w = (k, ...a) => { const v = WT[S.lang][k]; return typeof v === 'function' ? v(...a) : v; };
const fmtLabel = (wk) => (wk.format === 'circuit' ? w('circuit', wk.rounds) : wk.format === 'rehab' ? w('rehab') : w('series'));
// En rehab, « 10 rép. × tenir 5 s » se valide à la main ; le maintien seul (30 s) est chronométré
const timedSec = (wk, it) => (it.duration_sec && !(wk.format === 'rehab' && it.reps) ? it.duration_sec : 0);
const itName = (it) => (it.exercises ? exName(it.exercises) : '') || it.name || '—';
const cwById = (id) => S.cws.find((x) => x.id === id);
const sessionsOf = (cw) => S.wsessions.filter((s) => s.workout_id === cw.workout_id);

// ---------- Liste (dans l'onglet Exercices) ----------
function workoutsSection() {
  if (!S.cws.length) return '';
  const running = RUN && cwById(RUN.cwId);
  const cards = S.cws.map((cw) => {
    const wk = cw.workouts; if (!wk) return '';
    const st = planStats(cw, S.wsessions);
    const hist = sessionsOf(cw);
    const best = hist.length ? Math.min(...hist.map((x) => x.duration_sec)) : null;
    const badge = st.doneToday ? `<span class="tag">${w('doneTodayBadge')}</span>` : st.todayPlanned ? `<span class="tag tag-today">${w('todayBadge')}</span>` : '';
    return `<article class="card stack wk-card" style="gap:10px">
      <div class="row"><span class="eyebrow">${fmtLabel(wk)} · ${w('est', estimate(wk, wk.workout_items || []))}</span>${badge}</div>
      <strong style="font:600 20px/1.2 Saira,sans-serif">${esc(wk.title)}</strong>
      <span class="small muted">${w('plan', st.week, st.weeks, st.done, st.planned)}${best !== null ? ` · ${w('best')} ${fmtDur(best)}` : ''}</span>
      <div class="planbar"><div style="width:${st.planned ? Math.min(100, Math.round((st.done / st.planned) * 100)) : 0}%"></div></div>
      <button class="btn" data-wk="${cw.id}">${w('start')}</button></article>`;
  }).join('');
  return `<div class="section"><p class="eyebrow" style="margin:0 2px 4px">${w('wkTitle')}</p>
    ${running ? `<button class="btn ink" data-resume-run>${w('resumeRun')} · ${fmtDur(activeSec(), true)}</button>` : ''}${cards}</div>`;
}

// ---------- Aperçu d'un entraînement ----------
function viewWorkout(cwId) {
  const cw = cwById(cwId);
  if (!cw?.workouts) { location.hash = ''; return viewHome(); }
  const wk = cw.workouts, items = [...(wk.workout_items || [])].sort((a, b) => a.sort - b.sort);
  const st = planStats(cw, S.wsessions);
  const hist = sessionsOf(cw);
  const rows = items.map((it, i) => `<div class="lrow" style="cursor:default">${wk.format === 'circuit' && it.color ? `<span class="dot" style="background:${it.color};width:14px;height:14px"></span>` : `<span class="num" style="font:700 18px Saira,sans-serif;color:var(--blue);width:26px">${two(i + 1)}</span>`}
      <span style="flex:1;min-width:0"><strong>${esc(itName(it))}</strong><br><span class="small muted">${esc(itemSummary(it, wk.format, S.lang))}</span>
      ${it.notes ? `<br><span class="small" style="color:var(--ink)">${esc(it.notes)}</span>` : ''}</span></div>`).join('');
  const histRows = hist.map((h, i) => {
    const prev = hist[i + 1];
    const d = prev ? h.duration_sec - prev.duration_sec : null;
    return `<div class="lrow" style="cursor:default"><span style="flex:1"><strong>${fmtDur(h.duration_sec)}</strong>
      ${d !== null && d !== 0 ? `<span class="small" style="color:${d < 0 ? 'var(--blue)' : 'var(--warn)'}"> ${fmtDelta(d)}</span>` : ''}<br>
      <span class="small muted">${fmtDate(h.finished_at, { weekday: 'short', day: 'numeric', month: 'short' })}${h.effort ? ` · effort ${h.effort}/10` : ''}${h.pain_before !== null && h.pain_before !== undefined ? ` · ${w('painWord')} ${h.pain_before} → ${h.pain ?? '—'}/10` : h.pain !== null && h.pain !== undefined ? ` · ${w('painWord')} ${h.pain}/10` : ''}</span></span></div>`;
  }).join('');
  return `<div class="hero dark stack" style="gap:14px">
      <div class="row" style="flex-wrap:nowrap"><button class="iconbtn" id="b-back-home" aria-label="${t('back')}">${ICON_BACK}</button><span class="small" style="color:var(--muted-dark)">${w('plan', st.week, st.weeks, st.done, st.planned)}</span></div>
      <p class="eyebrow">${fmtLabel(wk)} · ${w('est', estimate(wk, items))}</p>
      <h1 style="font-size:30px;line-height:1.1">${esc(wk.title)}</h1>
      ${wk.description ? `<p style="margin:0;color:var(--muted-dark);line-height:1.5;white-space:pre-line">${esc(wk.description)}</p>` : ''}
      <button class="btn" data-go="${cw.id}" style="margin-top:6px">${w('go')}</button></div>
    <div class="section"><div class="card list-card">${rows}</div></div>
    ${wk.format === 'circuit' && wk.round_rest_sec ? `<div class="section" style="padding-top:8px"><p class="small muted" style="margin:0 4px">${w('roundRest')} : ${fmtDur(wk.round_rest_sec)}</p></div>` : ''}
    <div class="section" style="padding-bottom:40px"><p class="eyebrow" style="margin:0 2px 4px">${w('history')}</p>
      <div class="card list-card">${histRows || `<p class="muted" style="margin:0;padding:6px 2px">${w('noHistory')}</p>`}</div></div>`;
}

// ---------- Lecteur guidé ----------
var RUN = null;            // { cwId, startedAt, idx, pausedMs, pausedAt, stepStart, bonus }
var STEPS = [];
var tick = null, audio = null, wakeLock = null;
try { RUN = JSON.parse(localStorage.getItem('fbm-run') || 'null'); } catch (_) { RUN = null; }
if (RUN?.cwId === 'preview' && !new URLSearchParams(location.search).get('preview')) { RUN = null; try { localStorage.removeItem('fbm-run'); } catch (_) {} }
const saveRun = () => { try { RUN ? localStorage.setItem('fbm-run', JSON.stringify(RUN)) : localStorage.removeItem('fbm-run'); } catch (_) {} };
if (RUN && Date.now() - RUN.startedAt > 6 * 3600e3 && RUN.duration === undefined) { RUN = null; try { localStorage.removeItem('fbm-run'); } catch (_) {} }
function activeMs() { if (!RUN) return 0; const now = RUN.pausedAt || Date.now(); return now - RUN.startedAt - RUN.pausedMs; }
const activeSec = () => Math.max(0, Math.floor(activeMs() / 1000));
function stepsFor(cw) { const wk = cw.workouts; return buildSteps(wk, wk.workout_items || []); }

// Son « départ de course » : pi… pi… pi… PIII !
function tone(f, ms, vol = 0.22) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const t0 = audio.currentTime, o = audio.createOscillator(), o2 = audio.createOscillator(), g = audio.createGain();
    o.type = 'square'; o2.type = 'triangle'; o.frequency.value = f; o2.frequency.value = f * 2;
    o.connect(g); o2.connect(g); g.connect(audio.destination);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    g.gain.setValueAtTime(vol, t0 + ms / 1000 * 0.75); g.gain.exponentialRampToValueAtTime(0.0001, t0 + ms / 1000);
    o.start(t0); o2.start(t0); o.stop(t0 + ms / 1000 + 0.02); o2.stop(t0 + ms / 1000 + 0.02);
  } catch (_) {}
}
const beepCount = () => { tone(440, 220); try { navigator.vibrate && navigator.vibrate(80); } catch (_) {} };
const beepGo = () => { tone(880, 700, 0.26); try { navigator.vibrate && navigator.vibrate([60, 40, 260]); } catch (_) {} };
function beep(f = 880) { if (f >= 800) beepGo(); else beepCount(); }
async function keepAwake() { try { if ('wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } } catch (_) {} }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && RUN && location.hash === '#run') keepAwake(); });

function startRun(cwId) {
  RUN = { cwId, startedAt: Date.now() + 3000, idx: 0, pausedMs: 0, pausedAt: null, stepStart: 0, bonus: 0, intro: true };
  saveRun(); tone(440, 1); keepAwake();
  location.hash = 'run';
}
function stepSec(st) { const cw = RUN && cwById(RUN.cwId); return st.type === 'rest' ? st.sec : timedSec(cw?.workouts || {}, st.item); }
function stepRemaining(st) {
  const sec = stepSec(st);
  if (!sec) return null;
  return sec + RUN.bonus / 1000 - (activeMs() - RUN.stepStart) / 1000;
}
function advance() {
  RUN.idx++; RUN.stepStart = activeMs(); RUN.bonus = 0;
  if (RUN.idx >= STEPS.length) { RUN.finishedAt = Date.now(); RUN.duration = activeSec(); saveRun(); beepGo(); location.hash = 'wkdone'; return; }
  saveRun(); render();
}
function ensureTick() {
  if (tick) return;
  tick = setInterval(() => {
    if (!RUN || location.hash !== '#run') { clearInterval(tick); tick = null; return; }
    const tot = document.getElementById('run-total'); if (tot) tot.textContent = fmtDur(activeSec(), true);
    if (RUN.intro) {
      const left = Math.ceil(-activeMs() / 1000);
      const n = document.getElementById('run-intro');
      if (left > 0) { if (RUN._lastIntro !== left) { RUN._lastIntro = left; beepCount(); if (n) n.textContent = left; } return; }
      RUN.intro = false; saveRun(); beepGo(); render(); return;
    }
    const st = STEPS[RUN.idx]; if (!st || RUN.pausedAt) return;
    const rem = stepRemaining(st);
    if (rem === null) return;
    const c = document.getElementById('run-count'); if (c) c.textContent = fmtDur(Math.ceil(Math.max(0, rem)), true);
    const total = stepSec(st) + RUN.bonus / 1000;
    const ring = document.getElementById('run-ring'); if (ring) ring.style.strokeDashoffset = String(565.5 * (1 - Math.max(0, rem) / total));
    if (rem <= 3.05 && rem > 2.8 && !st._b3) { st._b3 = 1; beepCount(); }
    if (rem <= 2.05 && rem > 1.8 && !st._b2) { st._b2 = 1; beepCount(); }
    if (rem <= 1.05 && rem > 0.8 && !st._b1) { st._b1 = 1; beepCount(); }
    if (rem <= 0) { beepGo(); advance(); }
  }, 200);
}

function viewRun() {
  const cw = RUN && cwById(RUN.cwId);
  if (!cw) { RUN = null; saveRun(); location.hash = ''; return viewHome(); }
  STEPS = stepsFor(cw);
  const st = STEPS[RUN.idx];
  if (!st) { location.hash = 'wkdone'; return ''; }
  const wk = cw.workouts;
  if (RUN.intro) {
    const first = STEPS.find((x) => x.type === 'work');
    const c = first?.color;
    return `<div class="${c ? 'runwrap colored' : 'runwrap dark'}" ${c ? `style="--stepbg:${c};--stepink:${inkOn(c)}"` : ''}>
      <div class="stack" style="flex:1;align-items:center;justify-content:center;gap:10px">
        <p class="eyebrow">${esc(wk.title)}</p>
        <div id="run-intro" class="runintro">${Math.max(1, Math.ceil(-activeMs() / 1000))}</div>
        <p class="runnext" style="margin:0">${w('next')} : <strong>${esc(first ? itName(first.item) : '')}</strong></p></div></div>`;
  }
  const top = `<div class="runtop"><button class="iconbtn" data-quit aria-label="${w('quit')}">✕</button>
      <div style="text-align:center"><div class="small" style="color:var(--muted-dark)">${w('step', RUN.idx + 1, STEPS.length)}</div>
      <div id="run-total" class="runtotal">${fmtDur(activeSec(), true)}</div></div>
      <button class="iconbtn" data-pause aria-label="${RUN.pausedAt ? w('resume') : w('pause')}">${RUN.pausedAt ? '▶' : 'Ⅱ'}</button></div>
    <div class="runbar"><div style="width:${Math.round((RUN.idx / STEPS.length) * 100)}%"></div></div>`;
  const rem = stepRemaining(st);
  const bg = wk.format === 'circuit' ? (st.color || (st.type === 'rest' ? '' : '')) : '';
  const wrapAttr = bg ? `class="runwrap colored" style="--stepbg:${bg};--stepink:${inkOn(bg)}"` : `class="runwrap dark${wk.format === 'rehab' ? ' rehab' : ''}"`;
  const ring = (label) => `<div class="ringbig"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="90" class="bgc"/><circle id="run-ring" cx="100" cy="100" r="90" class="fg" stroke-dasharray="565.5" stroke-dashoffset="${565.5 * (1 - Math.max(0, rem) / (stepSec(st) + RUN.bonus / 1000))}"/></svg>
      <div class="ringtxt"><div id="run-count">${fmtDur(Math.ceil(Math.max(0, rem)), true)}</div><div class="small" style="color:var(--muted-dark)">${label}</div></div></div>`;
  if (st.type === 'rest') {
    return `<div ${wrapAttr}>${top}
      <div class="stack" style="align-items:center;gap:18px;padding:28px 22px;flex:1;justify-content:center">
        <p class="eyebrow">${st.roundRest ? w('roundRest') : esc(st.label || w('rest'))}</p>${ring(RUN.pausedAt ? w('paused') : '')}
        <p class="runnext" style="margin:0">${w('next')} : <strong>${esc(itName(st.next))}</strong></p></div>
      <div class="runact"><button class="btn ghost" data-bonus style="flex:1">${w('plus15')}</button><button class="btn" data-next style="flex:2">${w('skip')}</button></div></div>`;
  }
  const it = st.item;
  const path = it.exercises?.video_path;
  const url = path && S.videoUrls[path];
  if (path && !url) loadVideoPath(path);
  const label = wk.format === 'circuit' ? w('round', st.round, st.rounds) : w('set', st.set, st.sets);
  const timed = timedSec(wk, it);
  const target = timed ? '' : `<div class="runtarget">${esc(it.reps || '—')} <span>${w('reps')}</span>${wk.format === 'rehab' && it.duration_sec ? `<small>${w('holdEach', fmtDur(it.duration_sec))}</small>` : ''}</div>`;
  const sideTxt = wk.format === 'rehab' && st.side ? SIDE_STEP[S.lang][st.side] : '';
  const nxt = STEPS.slice(RUN.idx + 1).find((x) => x.type === 'work');
  return `<div ${wrapAttr}>${top}
    ${url ? `<div class="runvideo"><video src="${esc(url)}" autoplay muted loop playsinline></video></div>` : ''}
    <div class="stack" style="gap:12px;padding:22px;flex:1;${url ? '' : 'justify-content:center'}">
      <p class="eyebrow">${label} · ${two(st.pos)}/${two(st.count)}</p>
      <h1 style="font-size:30px;line-height:1.1">${esc(itName(it))}</h1>
      ${sideTxt ? `<span class="sidebadge">${esc(sideTxt)}</span>` : ''}
      ${timed ? ring(RUN.pausedAt ? w('paused') : '') : target}
      <div class="row" style="justify-content:flex-start;gap:8px">${wk.format === 'rehab' && it.tempo ? `<span class="chip">${w('tempo')} ${esc(it.tempo)}</span>` : ''}${it.weight ? `<span class="chip">${esc(it.weight)}</span>` : ''}${it.rest_sec ? `<span class="chip" style="background:rgba(255,255,255,.08);color:#c9d0e4">${w('rest')} ${fmtDur(it.rest_sec)}</span>` : ''}</div>
      ${it.notes ? `<p style="margin:0;color:var(--muted-dark);line-height:1.5">${esc(it.notes)}</p>` : ''}
      ${nxt ? `<p class="small" style="margin:0;color:#8d97b5">${w('next')} : ${esc(itName(nxt.item))}${wk.format === 'rehab' && nxt.side ? ` · ${esc(SIDE_STEP[S.lang][nxt.side] || '')}` : ''}</p>` : ''}
    </div>
    <div class="runact">${timed ? `<button class="btn" data-next style="flex:1">${w('skip')}</button>` : `<button class="btn" data-next style="flex:1;height:60px;font-size:18px">${wk.format === 'circuit' ? w('doneStep') : w('doneSet')} ✓</button>`}</div></div>`;
}

// ---------- Fin de l'entraînement ----------
const DONE = { effort: null, pain: null, painb: null };
function viewDone() {
  const cw = RUN && cwById(RUN.cwId);
  if (!cw) { location.hash = ''; return viewHome(); }
  if (S.preview) {
    return `<div class="hero dark stack" style="gap:12px;align-items:flex-start;min-height:100vh;justify-content:center">
      <p class="eyebrow">Aperçu terminé · non enregistré</p><h1 style="font-size:28px">${esc(cw.workouts.title)}</h1>
      <div class="runtotal" style="font-size:54px">${fmtDur(RUN.duration, true)}</div>
      <p style="margin:0;color:var(--muted-dark)">C’est ce que verra votre client. Son temps sera enregistré automatiquement.</p>
      <button class="btn" data-preview-close style="align-self:stretch;margin-top:12px">Retour au panneau</button>
      <button class="btn ghost small" data-preview-again style="align-self:stretch">Recommencer</button></div>`;
  }
  const wk = cw.workouts, items = [...(wk.workout_items || [])].sort((a, b) => a.sort - b.sort);
  const prev = sessionsOf(cw)[0];
  const d = prev ? RUN.duration - prev.duration_sec : null;
  const cmp = prev
    ? `<p style="margin:0;font-size:17px;color:${d <= 0 ? '#8db4ff' : '#f0b48d'}"><strong>${fmtDelta(d)}</strong> ${d < 0 ? w('faster') : d > 0 ? w('slower') : ''} <span style="color:var(--muted-dark)">${w('vsLast')} (${fmtDur(prev.duration_sec)})</span></p>`
    : `<p style="margin:0;color:var(--muted-dark)">${w('first')}</p>`;
  const scale = (key, from, to) => `<div class="pain" style="grid-template-columns:repeat(${to - from + 1}, minmax(0,1fr))">${Array.from({ length: to - from + 1 }, (_, i) => from + i)
    .map((n) => `<button type="button" data-${key}="${n}" aria-pressed="${DONE[key] === n}">${n}</button>`).join('')}</div>`;
  const rehab = wk.format === 'rehab';
  const weights = rehab ? '' : items.map((it) => `<div class="row" style="flex-wrap:nowrap;gap:10px"><label for="wt-${it.id}" style="flex:1;font-size:14px">${esc(itName(it))}</label>
      <input class="input" id="wt-${it.id}" data-wt="${it.id}" value="${esc(it.weight)}" placeholder="kg" style="width:110px;height:44px"></div>`).join('');
  return `<div class="hero dark stack" style="gap:12px;align-items:flex-start">
      <p class="eyebrow">${rehab ? w('rehabDone') : w('finished')}</p><h1 style="font-size:28px;line-height:1.1">${esc(wk.title)}</h1>
      <div class="runtotal" style="font-size:54px">${fmtDur(RUN.duration, true)}</div>
      <span class="small" style="color:var(--muted-dark)">${w('total')}</span>${rehab ? `<p style="margin:0;color:var(--muted-dark)">${w('rehabMsg')}</p>` : cmp}</div>
    <form id="f-wkdone" class="section stack" style="gap:18px;padding-bottom:40px">
      <div class="card stack"><strong>${w('effortQ')}</strong>${scale('effort', 1, 10)}</div>
      ${rehab ? `<div class="card stack"><strong>${w('painBefore')}</strong>${scale('painb', 0, 10)}</div>` : ''}
      <div class="card stack"><strong>${rehab ? w('painAfter') : w('pain2')}</strong>${scale('pain', 0, 10)}</div>
      ${weights ? `<div class="card stack"><strong>${w('weightsQ')}</strong>${weights}</div>` : ''}
      <div class="card stack"><label for="wk-notes"><strong>${w('notesQ')}</strong></label><textarea class="input" id="wk-notes"></textarea></div>
      ${msgBox()}
      <button class="btn" type="submit">${w('saveWk')}</button>
      <button class="btn outline small" type="button" data-quit>${w('quit')}</button></form>`;
}

async function saveWorkout(f) {
  const cw = cwById(RUN.cwId);
  const results = [...f.querySelectorAll('[data-wt]')].map((i) => ({ item_id: i.dataset.wt, name: i.closest('.row').querySelector('label').textContent, weight: i.value.trim() }));
  const row = {
    client_workout_id: cw.id, client_id: S.user.id, workout_id: cw.workout_id,
    started_at: new Date(RUN.startedAt).toISOString(), finished_at: new Date(RUN.finishedAt || Date.now()).toISOString(),
    duration_sec: RUN.duration, effort: DONE.effort, pain: DONE.pain, notes: f.querySelector('#wk-notes').value.trim(), results,
  };
  if (cw.workouts?.format === 'rehab' && DONE.painb !== null) row.pain_before = DONE.painb;
  let { data, error } = await sb.from('workout_sessions').insert(row).select().single();
  if (error && /pain_before/.test(error.message)) { delete row.pain_before; ({ data, error } = await sb.from('workout_sessions').insert(row).select().single()); }
  if (error) { S.msg = `${t('error')} (${error.message})`; S.err = true; return render(); }
  S.wsessions.unshift(data);
  RUN = null; saveRun(); DONE.effort = DONE.pain = DONE.painb = null;
  S.msg = w('saved'); S.err = false;
  location.hash = `wk/${cw.id}`;
}

async function loadVideoPath(path) {
  if (!path || S.videoUrls[path] || S._loading?.[path]) return;
  S._loading = S._loading || {}; S._loading[path] = 1;
  const key = 'fbm-v:' + path;
  try { const c = JSON.parse(localStorage.getItem(key) || 'null'); if (c && c.exp > Date.now()) { S.videoUrls[path] = c.url; return render(); } } catch (_) {}
  const { data } = await sb.storage.from('videos').createSignedUrl(path, 60 * 60 * 24 * 7);
  if (data?.signedUrl) {
    S.videoUrls[path] = data.signedUrl;
    try { localStorage.setItem(key, JSON.stringify({ url: data.signedUrl, exp: Date.now() + 6 * 864e5 })); } catch (_) {}
    render();
  }
}

function workoutClick(b) {
  if (b.dataset.wk) { S.msg = ''; location.hash = `wk/${b.dataset.wk}`; return true; }
  if (b.id === 'b-back-home') { S.msg = ''; location.hash = ''; return true; }
  if (b.dataset.go) { startRun(b.dataset.go); return true; }
  if (b.hasAttribute('data-resume-run')) { keepAwake(); location.hash = 'run'; return true; }
  if (b.hasAttribute('data-next')) { advance(); return true; }
  if (b.hasAttribute('data-bonus')) { RUN.bonus += 15000; saveRun(); render(); return true; }
  if (b.hasAttribute('data-pause')) {
    if (RUN.pausedAt) { RUN.pausedMs += Date.now() - RUN.pausedAt; RUN.pausedAt = null; } else RUN.pausedAt = Date.now();
    saveRun(); render(); return true;
  }
  if (b.hasAttribute('data-quit')) {
    if (!confirm(w('quitQ'))) return true;
    const id = RUN?.cwId; RUN = null; saveRun();
    if (S.preview) { location.href = 'coach.html'; return true; }
    location.hash = id ? `wk/${id}` : ''; return true;
  }
  if (b.hasAttribute('data-preview-close')) { RUN = null; saveRun(); location.href = 'coach.html'; return true; }
  if (b.hasAttribute('data-preview-again')) { startRun('preview'); return true; }
  if (b.dataset.effort !== undefined) { DONE.effort = +b.dataset.effort; render(); return true; }
  if (b.dataset.painb !== undefined) { DONE.painb = +b.dataset.painb; render(); return true; }
  if (b.dataset.pain !== undefined && location.hash === '#wkdone') { DONE.pain = +b.dataset.pain; render(); return true; }
  return false;
}

// ---------- Aperçu pour le coach (?preview=<id>) : rien n'est enregistré ----------
async function startPreview(id) {
  const { data, error } = await sb.from('workouts').select('*, workout_items(*, exercises(name_fr, name_en, video_path))').eq('id', id).maybeSingle();
  if (error || !data) { S.loadError = error?.message || 'Entraînement introuvable.'; S.profile = null; return render(); }
  S.preview = true;
  S.cws = [{ id: 'preview', workout_id: id, start_date: localDate(), weeks: 1, days: [], workouts: data }];
  S.wsessions = [];
  startRun('preview');
}
