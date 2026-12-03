// Panneau coach · Functional Body Method (français seulement)
import { sb, configured, esc, daysAgo, LOGO } from './lib.js';
import { BOOKING_URL } from './config.js';

const el = document.getElementById('app');
const dlg = document.getElementById('dlg');
const S = {
  tab: 'clients', clients: [], invites: [], exercises: [], selected: null,
  assignments: [], logs: [], weekLogs: [], msg: '', err: false, busy: false,
};
const MAX_VIDEO_MB = 50; // limite par fichier du plan gratuit Supabase

const flash = (m, err = false) => { S.msg = m; S.err = err; render(); };
const msgBox = () => S.msg ? `<p class="msg ${S.err ? 'err' : ''}" role="status" style="margin:0">${esc(S.msg)}</p>` : '';

// ---------------- Chargement ----------------

async function loadBase() {
  const since = daysAgo(6);
  const [c, i, e, w] = await Promise.all([
    sb.from('profiles').select('*').eq('is_coach', false).order('full_name'),
    sb.from('invites').select('*').eq('is_coach', false).order('created_at', { ascending: false }),
    sb.from('exercises').select('*').order('name_fr'),
    sb.from('logs').select('client_id, done_on, assignment_id').gte('done_on', since),
  ]);
  const { data: act } = await sb.from('assignments').select('client_id').eq('active', true);
  S.clients = c.data || [];
  const emails = new Set(S.clients.map((x) => x.email));
  S.invites = (i.data || []).filter((x) => !emails.has(x.email));
  S.exercises = e.data || [];
  S.weekLogs = w.data || [];
  S.activeCount = {};
  (act || []).forEach((a) => { S.activeCount[a.client_id] = (S.activeCount[a.client_id] || 0) + 1; });
  if (!S.selected && S.clients[0]) S.selected = S.clients[0].id;
  if (S.selected) await loadClient(S.selected); else render();
}

async function loadClient(id) {
  S.selected = id;
  const [a, l] = await Promise.all([
    sb.from('assignments').select('*, exercises(name_fr, default_dose)').eq('client_id', id).order('sort').order('created_at'),
    sb.from('logs').select('*').eq('client_id', id).gte('done_on', daysAgo(13)).order('done_on'),
  ]);
  S.assignments = a.data || [];
  S.logs = l.data || [];
  render();
}

function adherence(clientId) {
  const n = S.activeCount?.[clientId] || 0;
  if (!n) return null;
  const done = S.weekLogs.filter((l) => l.client_id === clientId).length;
  return Math.min(100, Math.round((done / (n * 7)) * 100));
}

// ---------------- Vues ----------------

function nav() {
  const b = (tab, label) => `<button data-tab="${tab}" ${S.tab === tab ? 'aria-current="page"' : ''}>${label}</button>`;
  return `<nav><div class="brand">${LOGO}<span>Functional<br>Body Method</span></div>
    <div class="links">${b('clients', 'Clients')}${b('library', "Bibliothèque d'exercices")}
      <a href="${BOOKING_URL}" target="_blank" rel="noopener">Agenda (Setmore) ↗</a>
      <a href="index.html">Voir le portail client</a>
      <button id="b-logout">Se déconnecter</button></div></nav>`;
}

function viewClients() {
  const rows = S.clients.map((c) => {
    const a = adherence(c.id);
    const col = a === null ? 'var(--muted)' : a >= 60 ? 'var(--blue)' : a >= 30 ? 'var(--ink)' : 'var(--warn)';
    return `<button data-client="${c.id}" aria-current="${c.id === S.selected}">
      <span><strong>${esc(c.full_name || c.email)}</strong><br><span class="small muted">${esc(c.programme_title || c.email)}</span></span>
      <strong style="color:${col}">${a === null ? '—' : a + ' %'}</strong></button>`;
  }).join('');
  const pend = S.invites.map((i) => `<div style="padding:12px 18px;border-top:1px solid var(--line)" class="row">
      <span><strong>${esc(i.full_name || i.email)}</strong><br><span class="small muted">Invité · pas encore connecté · ${esc(i.email)}</span></span>
      <button class="btn danger small" data-uninvite="${esc(i.email)}">Retirer</button></div>`).join('');
  return `<div class="row"><h1 style="font-size:30px">Clients</h1>
      <button class="btn small" id="b-invite">+ Nouveau client</button></div>
    ${msgBox()}
    <div class="cols">
      <section class="list" aria-label="Liste des clients">
        <div class="row small muted" style="padding:12px 18px;border-bottom:1px solid var(--line)"><span>Client</span><span>Assiduité 7 j</span></div>
        ${rows || '<p class="muted" style="padding:18px;margin:0">Aucun client connecté pour l’instant.</p>'}
        ${pend}
      </section>
      <section style="flex:2 1 420px;min-width:0" class="stack">${S.selected ? viewDetail() : ''}</section>
    </div>`;
}

function viewDetail() {
  const c = S.clients.find((x) => x.id === S.selected);
  if (!c) return '';
  // Douleur moyenne par jour sur 14 jours
  const days = Array.from({ length: 14 }, (_, k) => daysAgo(13 - k));
  const bars = days.map((d) => {
    const v = S.logs.filter((l) => l.done_on === d && l.pain !== null).map((l) => l.pain);
    if (!v.length) return `<div class="none" title="${d} : aucune donnée"></div>`;
    const avg = v.reduce((a, b) => a + b, 0) / v.length;
    return `<div style="height:${Math.max(4, avg * 10)}%" title="${d} : douleur moyenne ${avg.toFixed(1)}"></div>`;
  }).join('');
  const doneCount = (aid) => S.logs.filter((l) => l.assignment_id === aid && l.done_on >= daysAgo(6)).length;
  const lastPain = (aid) => { const l = S.logs.filter((x) => x.assignment_id === aid && x.pain !== null).pop(); return l ? l.pain : '—'; };
  const assigned = S.assignments.map((a) => `<div class="card stack" style="gap:8px;padding:12px;${a.active ? '' : 'opacity:.6'}">
      <strong>${esc(a.exercises?.name_fr || '?')}</strong>
      <label class="small muted" for="dose-${a.id}">Dosage</label>
      <input class="input" style="height:44px" id="dose-${a.id}" data-dose="${a.id}" value="${esc(a.dose)}" placeholder="${esc(a.exercises?.default_dose || '3 × 10')}">
      <span class="small muted">Fait ${doneCount(a.id)}/7 j · dernière douleur : ${lastPain(a.id)}</span>
      <div class="row" style="gap:8px;justify-content:flex-start">
        <button class="btn outline small" data-toggle="${a.id}">${a.active ? 'Mettre en pause' : 'Réactiver'}</button>
        <button class="btn danger small" data-unassign="${a.id}">Retirer</button></div></div>`).join('');
  const options = S.exercises.map((e) => `<option value="${e.id}">${esc(e.name_fr)}</option>`).join('');
  return `<div class="card stack">
      <div class="row"><h2 style="font-size:22px">${esc(c.full_name || c.email)}</h2><span class="small muted">${esc(c.email)} · ${c.lang.toUpperCase()}</span></div>
      <form id="f-profile" class="stack">
        <div class="field"><label for="p-name">Nom complet</label><input class="input" id="p-name" value="${esc(c.full_name)}"></div>
        <div class="field"><label for="p-title">Titre du programme (visible par le client)</label><input class="input" id="p-title" value="${esc(c.programme_title)}" placeholder="Programme postural · Semaine 1"></div>
        <div class="field"><label for="p-appt">Prochain rendez-vous (texte libre)</label><input class="input" id="p-appt" value="${esc(c.next_appointment)}" placeholder="Massothérapie · jeudi 11 déc., 9 h · X-Fit Saint-Laurent"></div>
        <div class="field"><label for="p-note">Note pour le client</label><textarea class="input" id="p-note">${esc(c.coach_note)}</textarea></div>
        <button class="btn small" type="submit" style="align-self:flex-start">Enregistrer</button>
      </form></div>
    <div class="card stack">
      <strong>Douleur déclarée (moyenne par jour, 0–10), 14 derniers jours</strong>
      <div class="bars" role="img" aria-label="Douleur moyenne par jour sur 14 jours">${bars}</div>
      <span class="small muted">Gris : aucun exercice noté ce jour-là.</span></div>
    <div class="card stack">
      <h2 style="font-size:20px">Exercices assignés</h2>
      <div class="grid2">${assigned || '<p class="muted" style="margin:0">Aucun exercice pour l’instant.</p>'}</div>
      ${S.exercises.length ? `<form id="f-assign" class="row" style="justify-content:flex-start;gap:8px">
        <label class="small" for="a-ex" style="width:100%">Ajouter depuis la bibliothèque</label>
        <select class="input" id="a-ex" style="flex:2 1 200px;height:44px">${options}</select>
        <input class="input" id="a-dose" style="flex:1 1 120px;height:44px" placeholder="Dosage (optionnel)" aria-label="Dosage">
        <button class="btn small" type="submit">Ajouter</button></form>`
        : '<p class="muted" style="margin:0">Ajoutez d’abord des exercices dans la bibliothèque.</p>'}
    </div>
    <div class="row" style="justify-content:flex-end"><button class="btn danger small" data-delete-client="${c.id}">Supprimer ce client et ses données</button></div>`;
}

function viewLibrary() {
  const cards = S.exercises.map((e) => `<div class="card stack" style="gap:6px">
      <strong>${esc(e.name_fr)}</strong><span class="small muted">${esc(e.name_en || '—')} · ${esc(e.default_dose || '—')}</span>
      <span class="small" style="color:${e.video_path ? 'var(--blue)' : 'var(--warn)'}">${e.video_path ? '✓ Vidéo' : 'Pas de vidéo'}</span>
      <button class="btn outline small" data-edit="${e.id}">Modifier</button></div>`).join('');
  return `<div class="row"><h1 style="font-size:30px">Bibliothèque d'exercices</h1>
      <button class="btn small" data-edit="new">+ Nouvel exercice</button></div>
    ${msgBox()}
    <div class="grid2">${cards || '<p class="muted">Aucun exercice. Commencez par en ajouter un.</p>'}</div>`;
}

function render() {
  el.innerHTML = `<div class="coach">${nav()}<main>${S.tab === 'clients' ? viewClients() : viewLibrary()}</main></div>`;
}

// ---------------- Dialogues ----------------

function openInvite() {
  dlg.innerHTML = `<form id="f-invite" class="stack">
    <h2 style="font-size:22px">Nouveau client</h2>
    <p class="small muted" style="margin:0">Le client pourra ensuite se connecter au portail avec ce courriel (un code lui sera envoyé).</p>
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

el.addEventListener('click', async (ev) => {
  const b = ev.target.closest('button');
  if (!b) return;
  S.msg = '';
  if (b.dataset.tab) { S.tab = b.dataset.tab; return render(); }
  if (b.id === 'b-logout') { await sb.auth.signOut(); location.href = 'index.html'; return; }
  if (b.dataset.client) return loadClient(b.dataset.client);
  if (b.id === 'b-invite') return openInvite();
  if (b.dataset.edit) return openExercise(b.dataset.edit);
  if (b.dataset.uninvite) {
    await sb.from('invites').delete().eq('email', b.dataset.uninvite);
    return loadBase();
  }
  if (b.dataset.toggle) {
    const a = S.assignments.find((x) => x.id === b.dataset.toggle);
    await sb.from('assignments').update({ active: !a.active }).eq('id', a.id);
    return loadBase();
  }
  if (b.dataset.unassign) {
    if (!confirm('Retirer cet exercice du programme ? L’historique de cet exercice sera aussi effacé.')) return;
    await sb.from('assignments').delete().eq('id', b.dataset.unassign);
    return loadBase();
  }
  if (b.dataset.deleteClient) {
    const c = S.clients.find((x) => x.id === b.dataset.deleteClient);
    if (!confirm(`Supprimer définitivement ${c.full_name || c.email}, son programme et tout son historique ?`)) return;
    await sb.from('profiles').delete().eq('id', c.id);
    await sb.from('invites').delete().eq('email', c.email);
    S.selected = null;
    flash(`Données supprimées. Pour terminer, supprimez aussi le compte ${c.email} dans Supabase → Authentication → Users.`);
    return loadBase();
  }
});

// Dosage modifié : enregistré quand on quitte le champ.
el.addEventListener('change', async (ev) => {
  const id = ev.target.dataset.dose;
  if (id) await sb.from('assignments').update({ dose: ev.target.value.trim() }).eq('id', id);
});

el.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const f = ev.target;
  if (f.id === 'f-profile') {
    const { error } = await sb.from('profiles').update({
      full_name: f.querySelector('#p-name').value.trim(),
      programme_title: f.querySelector('#p-title').value.trim(),
      next_appointment: f.querySelector('#p-appt').value.trim(),
      coach_note: f.querySelector('#p-note').value.trim(),
    }).eq('id', S.selected);
    flash(error ? `Erreur : ${error.message}` : 'Enregistré.', !!error);
    return loadBase();
  }
  if (f.id === 'f-assign') {
    const { error } = await sb.from('assignments').insert({
      client_id: S.selected,
      exercise_id: f.querySelector('#a-ex').value,
      dose: f.querySelector('#a-dose').value.trim(),
      sort: S.assignments.length,
    });
    if (error) flash(`Erreur : ${error.message}`, true);
    return loadBase();
  }
});

dlg.addEventListener('click', async (ev) => {
  const b = ev.target.closest('button');
  if (!b) return;
  if (b.hasAttribute('data-close')) return dlg.close();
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
    const { error } = await sb.from('invites').insert({ email, full_name: f.querySelector('#i-name').value.trim() });
    dlg.close();
    flash(error ? `Erreur : ${error.message}` : `${email} est invité. Envoyez-lui le lien du portail : ${location.origin}${location.pathname.replace('coach.html', '')}`, !!error);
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
      name_fr: f.querySelector('#e-fr').value.trim(),
      name_en: f.querySelector('#e-en').value.trim(),
      default_dose: f.querySelector('#e-dose').value.trim(),
      cue_fr: f.querySelector('#e-cfr').value.trim(),
      cue_en: f.querySelector('#e-cen').value.trim(),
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
      const { error } = await sb.storage.from('videos').upload(path, file, { contentType: file.type || 'video/mp4' });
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
  const { data: me } = await sb.from('profiles').select('is_coach').eq('id', session.user.id).single();
  if (!me?.is_coach) { el.innerHTML = '<p class="msg err" style="margin:24px">Accès réservé au coach. <a href="index.html">Retour au portail</a></p>'; return; }
  await loadBase();
})();
