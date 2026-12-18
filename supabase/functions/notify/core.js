// Logique des rappels (sans accès réseau) : qui reçoit quoi, et quand.

export const DEFAULTS = { workout_on: true, workout_times: ['12:00'], rehab_on: true, rehab_times: ['08:00'], only_if_not_done: true, tz: 'America/Toronto' };
export const WINDOW_MIN = 90;   // un rappel manqué est encore envoyé jusqu'à 90 min après l'heure prévue

const DEFAULT_MSG = {
  fr: {
    workout: ['{prénom}, votre entraînement « {programme} » vous attend aujourd’hui 💪', '{prénom}, c’est le moment : « {programme} » et votre journée est gagnée.'],
    rehab: ['{prénom}, quelques minutes pour votre rehab « {programme} » ? Votre corps vous remerciera 🙏', '{prénom}, votre séance « {programme} » est prête. Doucement, mais régulièrement.'],
    title: 'Functional Body Method',
  },
  en: {
    workout: ['{prénom}, your workout “{programme}” is waiting for you today 💪', '{prénom}, it’s time: “{programme}” and your day is won.'],
    rehab: ['{prénom}, a few minutes for your rehab “{programme}”? Your body will thank you 🙏', '{prénom}, your “{programme}” session is ready. Gently, but consistently.'],
    title: 'Functional Body Method',
  },
};

// Date, heure et jour (1 = lundi) dans un fuseau horaire
export function localParts(now, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' })
    .formatToParts(now).map((x) => [x.type, x.value]));
  const iso = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[p.weekday];
  return { date: `${p.year}-${p.month}-${p.day}`, hm: `${p.hour}:${p.minute}`, min: +p.hour * 60 + +p.minute, iso };
}
const toMin = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '').trim()); return m ? +m[1] * 60 + +m[2] : null; };
const addDays = (ymd, n) => { const d = new Date(`${ymd}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const kindOf = (format) => (format === 'rehab' ? 'rehab' : 'workout');

// Remplit {prénom} / {prenom} / {name} et {programme}
export function fill(text, vars) {
  return String(text || '')
    .replace(/\{(prénom|prenom|name|nom)\}/gi, vars.name || '')
    .replace(/\{(programme|program|entraînement|entrainement)\}/gi, vars.programme || '')
    .replace(/\s+([,.])/g, '$1').replace(/\s{2,}/g, ' ').trim();
}

// Choisit le message : ceux écrits pour ce client d'abord, puis ceux pour tous ; le moins utilisé récemment
export function pickMessage(messages, clientId, kind) {
  const ok = messages.filter((m) => m.active && (m.kind === kind || m.kind === 'any'));
  const mine = ok.filter((m) => m.client_id === clientId);
  const pool = mine.length ? mine : ok.filter((m) => !m.client_id);
  if (!pool.length) return null;
  return [...pool].sort((a, b) => (a.last_used_at || '').localeCompare(b.last_used_at || '') || (a.created_at || '').localeCompare(b.created_at || ''))[0];
}

/**
 * Calcule les rappels à envoyer maintenant.
 * data = { now, clients:[{id, full_name, lang}], privates:[{client_id, nickname}], settings:[...], plans:[{id, client_id, start_date, weeks, days, active, workouts:{title, format}}],
 *          sessions:[{client_workout_id, client_id, finished_at}], subs:[{user_id}], messages:[...], log:[{client_id, kind, slot}] }
 */
export function planReminders(data) {
  const out = [];
  const withSubs = new Set(data.subs.map((s) => s.user_id));
  for (const c of data.clients) {
    if (!withSubs.has(c.id)) continue;
    const st = { ...DEFAULTS, ...(data.settings.find((x) => x.client_id === c.id) || {}) };
    const L = localParts(data.now, st.tz || DEFAULTS.tz);
    const lang = c.lang === 'en' ? 'en' : 'fr';
    const priv = data.privates.find((x) => x.client_id === c.id);
    const name = (priv?.nickname || '').trim() || (c.full_name || '').trim().split(/\s+/)[0] || '';
    for (const kind of ['workout', 'rehab']) {
      if (!st[`${kind}_on`]) continue;
      for (const t of st[`${kind}_times`] || []) {
        const tm = toMin(t); if (tm === null) continue;
        if (L.min < tm || L.min - tm >= WINDOW_MIN) continue;
        const slot = `${L.date} ${t}`;
        if (data.log.some((x) => x.client_id === c.id && x.kind === kind && x.slot === slot)) continue;
        // plans de ce type prévus aujourd'hui
        const due = data.plans.filter((p) => {
          if (p.client_id !== c.id || !p.active || !p.workouts || kindOf(p.workouts.format) !== kind) return false;
          const end = addDays(p.start_date, p.weeks * 7 - 1);
          return L.date >= p.start_date && L.date <= end && (p.days || []).includes(L.iso);
        });
        if (!due.length) continue;
        const todo = st.only_if_not_done
          ? due.filter((p) => !data.sessions.some((s) => s.client_workout_id === p.id && localParts(new Date(s.finished_at), st.tz || DEFAULTS.tz).date === L.date))
          : due;
        if (!todo.length) continue;
        const msg = pickMessage(data.messages, c.id, kind);
        const vars = { name, programme: todo[0].workouts.title };
        const pool = DEFAULT_MSG[lang][kind];
        const body = fill(msg ? msg.body : pool[(L.iso + c.id.charCodeAt(0)) % pool.length], vars);
        const title = fill(msg?.title || DEFAULT_MSG[lang].title, vars);
        out.push({ client_id: c.id, kind, slot, title, body, message_id: msg?.id || null, url: `./index.html#wk/${todo[0].id}` });
        break;   // un seul rappel par type et par passage
      }
    }
  }
  return out;
}
