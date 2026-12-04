// Portail client · Functional Body Method
import { sb, configured, esc, localDate, LOGO, ICON_PLAY, ICON_CHECK, ICON_BACK } from './lib.js';
import { BOOKING_URL } from './config.js';

const T = {
  fr: {
    tagline: 'Votre programme, entre deux séances.',
    intro: 'Exercices correctifs, vidéos et suivi de votre progression, préparés par Andrés.',
    email: 'Courriel', sendCode: 'Recevoir mon lien de connexion',
    codeSent: (e) => `Un courriel a été envoyé à ${e}. Ouvrez le lien qu’il contient sur cet appareil (vérifiez aussi vos indésirables). Si le courriel contient un code, vous pouvez aussi l’entrer ci-dessous.`,
    code: 'Code (facultatif)', verify: 'Se connecter', otherEmail: 'Utiliser un autre courriel',
    notInvited: "Ce courriel n'a pas encore accès. Écrivez à Andrés pour recevoir une invitation.",
    badCode: 'Code invalide ou expiré. Réessayez ou demandez un nouveau code.',
    privacyNote: 'Aucun mot de passe. Vos données de santé restent confidentielles (Loi 25).',
    consentTitle: 'Avant de commencer',
    consentText: "Ce portail conserve vos exercices, les exercices faits et le niveau de douleur que vous indiquez. Seul Andrés Romero y a accès, uniquement pour adapter votre suivi. Les données sont hébergées au Canada. Vous pouvez demander leur suppression en tout temps.",
    consentBox: "J'ai lu la politique de confidentialité et j'accepte que ces renseignements soient conservés.",
    privacy: 'Politique de confidentialité', accept: 'Continuer',
    hello: 'Bonjour,', today: "Exercices d'aujourd'hui", session: "Séance du jour",
    noProgramme: "Andrés n'a pas encore ajouté d'exercices à votre programme. Ils apparaîtront ici.",
    nextAppt: 'Prochain rendez-vous', book: 'Réserver une séance', coachNote: "Note d'Andrés",
    painQ: 'Douleur ressentie (0 = aucune, 10 = maximale)', done: 'Marquer comme fait',
    doneToday: 'Fait aujourd’hui', undo: 'Annuler', noVideo: 'Vidéo à venir', back: 'Retour',
    logout: 'Se déconnecter', coachPanel: 'Panneau coach', error: 'Une erreur est survenue. Réessayez.',
    notConfigured: "Le portail n'est pas encore configuré (config.js).",
  },
  en: {
    tagline: 'Your programme, between sessions.',
    intro: 'Corrective exercises, videos and progress tracking, prepared by Andrés.',
    email: 'Email', sendCode: 'Send me a login link',
    codeSent: (e) => `An email was sent to ${e}. Open the link inside it on this device (check your spam folder too). If the email contains a code, you can also enter it below.`,
    code: 'Code (optional)', verify: 'Log in', otherEmail: 'Use another email',
    notInvited: "This email doesn't have access yet. Contact Andrés for an invitation.",
    badCode: 'Invalid or expired code. Try again or request a new code.',
    privacyNote: 'No password. Your health information stays confidential (Quebec Law 25).',
    consentTitle: 'Before you start',
    consentText: 'This portal stores your exercises, the exercises you complete and the pain level you report. Only Andrés Romero can see them, solely to adapt your care. Data is hosted in Canada. You can ask for it to be deleted at any time.',
    consentBox: 'I have read the privacy policy and agree that this information may be stored.',
    privacy: 'Privacy policy', accept: 'Continue',
    hello: 'Hello,', today: "Today's exercises", session: "Today's session",
    noProgramme: "Andrés hasn't added exercises to your programme yet. They will appear here.",
    nextAppt: 'Next appointment', book: 'Book a session', coachNote: 'Note from Andrés',
    painQ: 'Pain felt (0 = none, 10 = worst)', done: 'Mark as done',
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

const brand = () => `<div class="brand">${LOGO}<span>Functional<br>Body Method</span></div>`;
const msgBox = () => S.msg ? `<p class="msg ${S.err ? 'err' : ''}" role="status">${esc(S.msg)}</p>` : '';

// ---------------- Vues ----------------

function viewLogin() {
  const form = S.step === 'email'
    ? `<form id="f-email" class="stack">
        <div class="field"><label for="email" style="color:var(--muted-dark)">${t('email')}</label>
        <input class="input" id="email" type="email" autocomplete="email" required placeholder="vous@exemple.com" value="${esc(S.email)}"></div>
        <button class="btn" type="submit">${t('sendCode')}</button></form>`
    : `<form id="f-code" class="stack">
        <p class="small" style="margin:0;color:var(--muted-dark)">${esc(t('codeSent', S.email))}</p>
        <div class="field"><label for="code" style="color:var(--muted-dark)">${t('code')}</label>
        <input class="input" id="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,10}" maxlength="10" required></div>
        <button class="btn" type="submit">${t('verify')}</button>
        <button class="btn ghost small" type="button" id="b-other">${t('otherEmail')}</button></form>`;
  return `<div class="dark" style="flex:1;display:flex;flex-direction:column;gap:28px;padding:calc(env(safe-area-inset-top) + 40px) 24px 32px">
    <div class="row">${brand()}${langToggle()}</div>
    <div style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:14px">
      <h1 style="font-size:38px;line-height:1.05">${t('tagline')}</h1>
      <p style="margin:0;font-size:16px;line-height:1.5;color:var(--muted-dark)">${t('intro')}</p>
    </div>
    ${msgBox()}${form}
    <p class="small" style="margin:0;text-align:center;color:#8d97b5">${t('privacyNote')} · <a href="privacy.html" style="color:#aab3cc">${t('privacy')}</a></p>
  </div>`;
}

function viewConsent() {
  return `<div style="padding:calc(env(safe-area-inset-top) + 40px) 24px 32px;display:flex;flex-direction:column;gap:20px">
    <div class="row">${brand().replace('<span>', '<span style="color:var(--ink)">')}${''}</div>
    <h1 style="font-size:28px">${t('consentTitle')}</h1>
    <p style="margin:0;line-height:1.55">${t('consentText')}</p>
    <p style="margin:0"><a href="privacy.html" target="_blank">${t('privacy')}</a></p>
    <form id="f-consent" class="stack">
      <label style="display:flex;gap:12px;align-items:flex-start;line-height:1.45">
        <input type="checkbox" id="consent" required style="width:22px;height:22px;margin-top:2px;flex-shrink:0"> ${t('consentBox')}</label>
      ${msgBox()}
      <button class="btn" type="submit">${t('accept')}</button>
    </form></div>`;
}

function exName(ex) { return (S.lang === 'en' && ex.name_en) || ex.name_fr; }
function exCue(ex) { return (S.lang === 'en' && ex.cue_en) || ex.cue_fr; }

function viewHome() {
  const p = S.profile;
  const total = S.items.length;
  const done = S.items.filter((i) => S.logs[i.id]).length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const list = total
    ? S.items.map((i) => `<button class="exo" data-open="${i.id}">
        <span class="thumb">${ICON_PLAY}</span>
        <span style="flex:1;display:flex;flex-direction:column;gap:2px">
          <span style="font-weight:600;font-size:15px">${esc(exName(i.exercises))}</span>
          <span class="small muted">${esc(i.dose || i.exercises.default_dose)}</span></span>
        <span class="tick ${S.logs[i.id] ? 'on' : ''}">${S.logs[i.id] ? ICON_CHECK : ''}</span></button>`).join('')
    : `<p class="card muted" style="margin:0">${t('noProgramme')}</p>`;
  return `<div class="dark" style="padding:calc(env(safe-area-inset-top) + 28px) 22px 24px;display:flex;flex-direction:column;gap:18px">
      <div class="row"><div><p style="margin:0;font-size:14px;color:#aab3cc">${t('hello')}</p>
        <h1 style="font-size:28px">${esc((p.full_name || '').split(' ')[0] || '')}</h1></div>${langToggle()}</div>
      <div style="background:var(--navy);border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:10px">
        <div class="row" style="font-size:14px"><span style="color:var(--muted-dark)">${esc(p.programme_title || t('session'))}</span><strong>${done} / ${total}</strong></div>
        <div class="progress"><div style="width:${pct}%"></div></div>
      </div></div>
    <div style="padding:20px 18px 28px;display:flex;flex-direction:column;gap:10px">
      <h2 style="font-size:18px;font-weight:600;margin-bottom:4px">${t('today')}</h2>
      ${list}
      ${p.coach_note ? `<div class="card"><strong>${t('coachNote')}</strong><p style="margin:6px 0 0;line-height:1.5;white-space:pre-line">${esc(p.coach_note)}</p></div>` : ''}
      <div class="card stack" style="margin-top:6px">
        ${p.next_appointment ? `<span class="small muted">${t('nextAppt')}</span><strong>${esc(p.next_appointment)}</strong>` : ''}
        <a class="btn ink" href="${BOOKING_URL}" target="_blank" rel="noopener">${t('book')}</a>
      </div>
      <div class="row" style="justify-content:center;gap:18px;margin-top:8px">
        ${p.is_coach ? `<a href="coach.html">${t('coachPanel')}</a>` : ''}
        <a href="privacy.html">${t('privacy')}</a>
        <button id="b-logout" style="background:none;border:0;color:var(--blue);padding:10px">${t('logout')}</button>
      </div></div>`;
}

function viewExo(id) {
  const i = S.items.find((x) => x.id === id);
  if (!i) { location.hash = ''; return viewHome(); }
  const ex = i.exercises;
  const log = S.logs[id];
  const cur = S.pain[id] ?? log?.pain ?? null;
  const url = S.videoUrls[ex.video_path];
  const video = ex.video_path
    ? (url ? `<video src="${esc(url)}" controls playsinline preload="metadata"></video>` : `<span class="small" style="color:#aab3cc">…</span>`)
    : `<span class="small" style="color:#aab3cc">${t('noVideo')}</span>`;
  const pains = Array.from({ length: 11 }, (_, n) => `<button data-pain="${n}" aria-pressed="${cur === n}">${n}</button>`).join('');
  return `<div class="video"><button class="back" id="b-back" aria-label="${t('back')}">${ICON_BACK}</button>${video}</div>
    <div style="padding:20px 18px 32px;display:flex;flex-direction:column;gap:16px">
      <div><h1 style="font-size:26px">${esc(exName(ex))}</h1>
        <p style="margin:4px 0 0;color:var(--blue);font-weight:600">${esc(i.dose || ex.default_dose)}</p></div>
      ${exCue(ex) ? `<div class="card" style="line-height:1.5;white-space:pre-line"><strong>${t('coachNote')}</strong><br>${esc(exCue(ex))}</div>` : ''}
      <div class="stack" style="gap:10px"><strong style="font-size:14px">${t('painQ')}</strong><div class="pain">${pains}</div></div>
      ${msgBox()}
      ${log
        ? `<p class="msg" style="margin:0">✓ ${t('doneToday')}</p>
           <div class="row" style="justify-content:stretch;gap:10px"><button class="btn" id="b-done" data-id="${id}" style="flex:1">${t('done')}</button><button class="btn outline" id="b-undo" data-id="${id}">${t('undo')}</button></div>`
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
