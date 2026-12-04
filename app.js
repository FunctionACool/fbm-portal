// Portail client · Functional Body Method
import { sb, configured, esc, localDate, LOGO, WORDMARK, ICON_PLAY, ICON_CHECK, ICON_BACK } from './lib.js';
import { BOOKING_URL } from './config.js';

const T = {
  fr: {
    eyebrow: 'Espace client privé', exclusive: 'Accès sur invitation · Données hébergées au Canada', privacyShort: 'Confidentialité', allDone: 'Tout est fait. Bravo !', left: (n) => `${n} exercice${n > 1 ? 's' : ''} à faire`,
    noAppt: 'Aucun rendez-vous prévu', exercise: 'Exercice', painLow: 'Aucune', painHigh: 'Maximale', save: 'Mettre à jour',
    tagline: 'Votre corps,<br><em>entre nos séances.</em>',
    intro: 'Un programme conçu pour vous par Andrés Romero : vos exercices, vos vidéos, votre progression.',
    email: 'Adresse courriel', sendCode: 'Recevoir mon accès',
    codeSent: (e) => `Votre lien d’accès vient d’être envoyé à ${e}. Ouvrez-le sur cet appareil. Pensez à vérifier vos indésirables.`,
    code: 'Code (facultatif)', verify: 'Entrer', otherEmail: 'Utiliser un autre courriel',
    notInvited: "Ce courriel n'a pas encore accès. Écrivez à Andrés pour recevoir une invitation.",
    badCode: 'Code invalide ou expiré. Réessayez ou demandez un nouveau code.',
    privacyNote: 'Aucun mot de passe. Vos données de santé restent confidentielles (Loi 25).',
    consentTitle: 'Avant de commencer',
    consentText: "Ce portail conserve vos exercices, les exercices faits et le niveau de douleur que vous indiquez. Seul Andrés Romero y a accès, uniquement pour adapter votre suivi. Les données sont hébergées au Canada. Vous pouvez demander leur suppression en tout temps.",
    consentBox: "J'ai lu la politique de confidentialité et j'accepte que ces renseignements soient conservés.",
    privacy: 'Politique de confidentialité', accept: 'Continuer',
    hello: 'Bonjour', today: "Exercices d'aujourd'hui", session: "Séance du jour",
    noProgramme: "Andrés n'a pas encore ajouté d'exercices à votre programme. Ils apparaîtront ici.",
    nextAppt: 'Prochain rendez-vous', book: 'Réserver une séance', coachNote: "Note d'Andrés",
    painQ: 'Douleur ressentie (0 à 10)', done: 'Marquer comme fait',
    doneToday: 'Fait aujourd’hui', undo: 'Annuler', noVideo: 'Vidéo à venir', back: 'Retour',
    logout: 'Se déconnecter', coachPanel: 'Panneau coach', error: 'Une erreur est survenue. Réessayez.',
    notConfigured: "Le portail n'est pas encore configuré (config.js).",
  },
  en: {
    eyebrow: 'Private client space', exclusive: 'By invitation only · Data hosted in Canada', privacyShort: 'Privacy', allDone: 'All done. Well done!', left: (n) => `${n} exercise${n > 1 ? 's' : ''} to go`,
    noAppt: 'No appointment scheduled', exercise: 'Exercise', painLow: 'None', painHigh: 'Worst', save: 'Update',
    tagline: 'Your body,<br><em>between our sessions.</em>',
    intro: 'A programme designed for you by Andrés Romero: your exercises, your videos, your progress.',
    email: 'Email address', sendCode: 'Request access',
    codeSent: (e) => `Your access link has just been sent to ${e}. Open it on this device. Remember to check your spam folder.`,
    code: 'Code (optional)', verify: 'Enter', otherEmail: 'Use another email',
    notInvited: "This email doesn't have access yet. Contact Andrés for an invitation.",
    badCode: 'Invalid or expired code. Try again or request a new code.',
    privacyNote: 'No password. Your health information stays confidential (Quebec Law 25).',
    consentTitle: 'Before you start',
    consentText: 'This portal stores your exercises, the exercises you complete and the pain level you report. Only Andrés Romero can see them, solely to adapt your care. Data is hosted in Canada. You can ask for it to be deleted at any time.',
    consentBox: 'I have read the privacy policy and agree that this information may be stored.',
    privacy: 'Privacy policy', accept: 'Continue',
    hello: 'Hello', today: "Today's exercises", session: "Today's session",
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
  user: null, profile: null, items: [], logs: {}, email: '', step: 'email', msg: '', err: false,
  pain: {}, videoUrls: {},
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

const ARROW = `<svg width="18" height="10" viewBox="0 0 18 10" aria-hidden="true"><path d="M0 5h16M12 1l4 4-4 4" stroke="currentColor" stroke-width="1.2" fill="none"/></svg>`;

function viewLogin() {
  const msg = S.msg ? `<p class="lux-msg ${S.err ? 'err' : ''}" role="status">${esc(S.msg)}</p>` : '';
  const form = S.step === 'email'
    ? `<form id="f-email" class="stack" style="gap:26px">
        <div class="lux-field"><label for="email">${t('email')}</label>
        <input class="lux-input" id="email" type="email" autocomplete="email" required placeholder="vous@exemple.com" value="${esc(S.email)}"></div>
        ${msg}
        <button class="lux-btn" type="submit">${t('sendCode')} ${ARROW}</button></form>`
    : `<form id="f-code" class="stack" style="gap:22px">
        <p class="lux-msg">${esc(t('codeSent', S.email))}</p>
        ${msg}
        <div class="lux-field"><label for="code">${t('code')}</label>
        <input class="lux-input" id="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,10}" maxlength="10" required placeholder="— — — — — —"></div>
        <button class="lux-btn" type="submit">${t('verify')} ${ARROW}</button>
        <button class="lux-link" type="button" id="b-other">${t('otherEmail')}</button></form>`;
  return `<div class="login">
    <div class="login-bg" aria-hidden="true"></div>
    <div class="lux-top"><img src="img/logo-mark-white.png" alt="" width="30" height="27"><span class="lux-name">Functional Body Method</span></div>
    <div class="stack" style="gap:30px">
      <div class="lux-body">
        <p class="lux-eyebrow">${t('eyebrow')}</p>
        <h1>${t('tagline')}</h1>
        ${S.step === 'email' ? `<p class="lux-lead">${t('intro')}</p>` : ''}
        ${form}
        <p class="lux-note">${t('exclusive')}</p>
      </div>
      <div class="lux-foot">
        <button data-lang="fr" aria-pressed="${S.lang === 'fr'}">Français</button><span class="sep"></span>
        <button data-lang="en" aria-pressed="${S.lang === 'en'}">English</button><span class="sep"></span>
        <a href="privacy.html">${t('privacyShort')}</a>
      </div>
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

function viewHome() {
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
  return `<div class="hero dark stack" style="gap:24px">
      <div class="row"><span class="brand">${LOGO}${WORDMARK}</span>${langToggle()}</div>
      <div class="stack" style="gap:6px"><p class="eyebrow">${esc(p.programme_title || t('session'))}</p>
        <h1 style="font-size:32px;line-height:1.05">${t('hello')} ${first}</h1></div>
      <div class="today">${ring(done, total)}
        <div class="stack" style="gap:4px"><strong style="font-size:17px">${t('session')}</strong>
        <span class="small" style="color:var(--muted-dark)">${status}</span></div></div>
    </div>
    <div class="section">
      <p class="eyebrow" style="margin:0 2px 4px">${t('today')}</p>
      ${list}
    </div>
    ${p.coach_note ? `<div class="section"><div class="card note"><p class="eyebrow" style="margin-bottom:6px">${t('coachNote')}</p><p style="margin:0;line-height:1.55;white-space:pre-line">${esc(p.coach_note)}</p></div></div>` : ''}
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

function viewExo(id) {
  const k = S.items.findIndex((x) => x.id === id);
  const i = S.items[k];
  if (!i) { location.hash = ''; return viewHome(); }
  const ex = i.exercises;
  const log = S.logs[id];
  const cur = S.pain[id] ?? log?.pain ?? null;
  const url = S.videoUrls[ex.video_path];
  const video = ex.video_path
    ? (url ? `<video src="${esc(url)}" controls playsinline preload="metadata"></video>` : `<span class="small" style="color:#aab3cc">…</span>`)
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
  if (!S.user) el.innerHTML = viewLogin();
  else if (!S.profile) el.innerHTML = '<p style="padding:24px">…</p>';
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
  const { data: prof, error } = await sb.from('profiles').select('*').eq('id', uid).single();
  if (error) { S.msg = t('error'); S.err = true; return render(); }
  S.profile = prof;
  if (!localStorage.getItem('fbm-lang') && prof.lang) S.lang = prof.lang;
  const { data: items } = await sb.from('assignments')
    .select('id, dose, sort, exercises(id, name_fr, name_en, cue_fr, cue_en, default_dose, video_path)')
    .eq('client_id', uid).eq('active', true).order('sort').order('created_at');
  S.items = (items || []).filter((i) => i.exercises);
  const { data: logs } = await sb.from('logs').select('*').eq('client_id', uid).eq('done_on', localDate());
  S.logs = Object.fromEntries((logs || []).map((l) => [l.assignment_id, l]));
  render();
}

async function loadVideo(id) {
  const i = S.items.find((x) => x.id === id);
  const path = i?.exercises.video_path;
  if (!path || S.videoUrls[path]) return;
  const { data } = await sb.storage.from('videos').createSignedUrl(path, 60 * 60 * 4);
  if (data?.signedUrl) { S.videoUrls[path] = data.signedUrl; render(); }
}

// ---------------- Événements ----------------

el.addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.lang) return setLang(b.dataset.lang);
  if (b.dataset.open) { S.msg = ''; location.hash = `exo/${b.dataset.open}`; return; }
  if (b.id === 'b-back') { S.msg = ''; history.length > 1 ? history.back() : (location.hash = ''); return; }
  if (b.dataset.pain) {
    const id = location.hash.split('/')[1];
    S.pain[id] = Number(b.dataset.pain);
    return render();
  }
  if (b.id === 'b-other') { S.step = 'email'; S.msg = ''; return render(); }
  if (b.id === 'b-logout') { await sb.auth.signOut(); return; }
  if (b.id === 'b-done') {
    const id = b.dataset.id;
    b.disabled = true;
    const row = { assignment_id: id, client_id: S.user.id, done_on: localDate(), pain: S.pain[id] ?? S.logs[id]?.pain ?? null };
    const { data, error } = await sb.from('logs').upsert(row, { onConflict: 'assignment_id,done_on' }).select().single();
    if (error) { S.msg = t('error'); S.err = true; return render(); }
    S.logs[id] = data; S.msg = ''; delete S.pain[id];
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
  if (f.id === 'f-email') {
    S.email = f.querySelector('#email').value.trim().toLowerCase();
    const { error } = await sb.auth.signInWithOtp({
      email: S.email,
      options: { shouldCreateUser: true, emailRedirectTo: location.origin + location.pathname },
    });
    if (error) { S.msg = /invit|database|saving new user/i.test(error.message) ? t('notInvited') : `${t('error')} (${error.message})`; S.err = true; }
    else S.step = 'code';
    return render();
  }
  if (f.id === 'f-code') {
    const token = f.querySelector('#code').value.trim();
    const { error } = await sb.auth.verifyOtp({ email: S.email, token, type: 'email' });
    if (error) { S.msg = t('badCode'); S.err = true; return render(); }
    return; // onAuthStateChange prend le relais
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
    if (u && S.user?.id === u.id && S.profile) return; // simple rafraîchissement de jeton
    S.user = u; S.profile = null;
    // setTimeout : ne pas appeler Supabase à l'intérieur du rappel (évite un blocage connu).
    if (u) { S.step = 'email'; S.msg = ''; setTimeout(loadAll, 0); } else render();
  });
}
render();
