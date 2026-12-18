// Fonction Supabase « notify » · Functional Body Method
// Fichier assemblé par tools/build-notify.sh : modifiez webpush.js, core.js ou handler.js puis relancez le script.
import { createClient } from 'npm:@supabase/supabase-js@2';
// Web Push sans dépendance (WebCrypto) : chiffrement RFC 8291 (aes128gcm) + signature VAPID (RFC 8292).
// Fonctionne dans Deno (Supabase Edge Functions), Node 20+ et les navigateurs.

const enc = new TextEncoder();
const b64u = {
  encode(bytes) {
    let s = ''; const b = new Uint8Array(bytes);
    for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  },
  decode(str) {
    const s = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
    const bin = atob(s); const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  },
};
const concat = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};
async function hmac(key, data) {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, data));
}
// Clé privée P-256 (32 octets) + clé publique non compressée (65 octets) → CryptoKey
async function importPrivate(privRaw, pubRaw, usage) {
  const jwk = { kty: 'EC', crv: 'P-256', d: b64u.encode(privRaw), x: b64u.encode(pubRaw.slice(1, 33)), y: b64u.encode(pubRaw.slice(33, 65)), ext: true };
  return crypto.subtle.importKey('jwk', jwk, usage === 'ecdh' ? { name: 'ECDH', namedCurve: 'P-256' } : { name: 'ECDSA', namedCurve: 'P-256' }, false, usage === 'ecdh' ? ['deriveBits'] : ['sign']);
}

// Chiffre `payload` pour un abonnement (clés p256dh et auth du navigateur).
// `fixed` sert seulement aux tests (sel et clé serveur imposés).
async function encryptPayload(p256dh, authSecret, payload, fixed = null) {
  const uaPublic = typeof p256dh === 'string' ? b64u.decode(p256dh) : p256dh;
  const auth = typeof authSecret === 'string' ? b64u.decode(authSecret) : authSecret;
  const plain = typeof payload === 'string' ? enc.encode(payload) : payload;
  let asPublic, asPrivKey;
  if (fixed) {
    asPublic = b64u.decode(fixed.asPublic);
    asPrivKey = await importPrivate(b64u.decode(fixed.asPrivate), asPublic, 'ecdh');
  } else {
    const kp = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
    asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
    asPrivKey = kp.privateKey;
  }
  const salt = fixed ? b64u.decode(fixed.salt) : crypto.getRandomValues(new Uint8Array(16));
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, asPrivKey, 256));
  const prkKey = await hmac(auth, ecdh);
  const ikm = await hmac(prkKey, concat(enc.encode('WebPush: info\0'), uaPublic, asPublic, new Uint8Array([1])));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, concat(enc.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, concat(enc.encode('Content-Encoding: nonce\0'), new Uint8Array([1])))).slice(0, 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce, tagLength: 128 }, key, concat(plain, new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 0x10, 0]);   // taille d'enregistrement 4096
  const body = concat(salt, rs, new Uint8Array([asPublic.length]), asPublic, cipher);
  return { body, cek, nonce };
}

// En-tête Authorization VAPID pour l'URL du service de push
async function vapidAuth(endpoint, subject, publicKey, privateKey) {
  const pub = b64u.decode(publicKey);
  const key = await importPrivate(b64u.decode(privateKey), pub, 'ecdsa');
  const header = b64u.encode(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = b64u.encode(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject })));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(`${header}.${claims}`)));
  return `vapid t=${header}.${claims}.${b64u.encode(sig)}, k=${publicKey}`;
}

// Envoie une notification. Retourne le code HTTP (201 = reçue ; 404/410 = abonnement expiré).
async function sendPush(sub, data, vapid, fetchImpl = fetch) {
  const { body } = await encryptPayload(sub.p256dh, sub.auth, JSON.stringify(data));
  const res = await fetchImpl(sub.endpoint, {
    method: 'POST',
    headers: {
      Authorization: await vapidAuth(sub.endpoint, vapid.subject, vapid.publicKey, vapid.privateKey),
      'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '43200', Urgency: 'normal',
    },
    body,
  });
  return res.status;
}
// Logique des rappels (sans accès réseau) : qui reçoit quoi, et quand.

const DEFAULTS = { workout_on: true, workout_times: ['12:00'], rehab_on: true, rehab_times: ['08:00'], only_if_not_done: true, tz: 'America/Toronto' };
const WINDOW_MIN = 90;   // un rappel manqué est encore envoyé jusqu'à 90 min après l'heure prévue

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
function localParts(now, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' })
    .formatToParts(now).map((x) => [x.type, x.value]));
  const iso = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[p.weekday];
  return { date: `${p.year}-${p.month}-${p.day}`, hm: `${p.hour}:${p.minute}`, min: +p.hour * 60 + +p.minute, iso };
}
const toMin = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '').trim()); return m ? +m[1] * 60 + +m[2] : null; };
const addDays = (ymd, n) => { const d = new Date(`${ymd}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const kindOf = (format) => (format === 'rehab' ? 'rehab' : 'workout');

// Remplit {prénom} / {prenom} / {name} et {programme}
function fill(text, vars) {
  return String(text || '')
    .replace(/\{(prénom|prenom|name|nom)\}/gi, vars.name || '')
    .replace(/\{(programme|program|entraînement|entrainement)\}/gi, vars.programme || '')
    .replace(/\s+([,.])/g, '$1').replace(/\s{2,}/g, ' ').trim();
}

// Choisit le message : ceux écrits pour ce client d'abord, puis ceux pour tous ; le moins utilisé récemment
function pickMessage(messages, clientId, kind) {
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
function planReminders(data) {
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
// Fonction Supabase « notify » : rappels planifiés (toutes les 15 min) + envoi manuel par le coach.

const env = (k) => Deno.env.get(k) || '';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

function vapid() {
  const v = { publicKey: env('VAPID_PUBLIC_KEY'), privateKey: env('VAPID_PRIVATE_KEY'), subject: env('VAPID_SUBJECT') || 'mailto:contact@functionalbodymethod.com' };
  if (!v.publicKey || !v.privateKey) throw new Error('VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY manquants dans les secrets de la fonction');
  return v;
}

// Envoie à tous les appareils d'un client, nettoie les abonnements expirés, écrit l'historique
async function deliver(db, clientId, note, kind, slot = '') {
  const { data: subs } = await db.from('push_subscriptions').select('*').eq('user_id', clientId);
  const V = vapid();
  let delivered = 0; const dead = [];
  for (const s of subs || []) {
    try {
      const code = await sendPush(s, note, V);
      if (code >= 200 && code < 300) { delivered++; await db.from('push_subscriptions').update({ last_ok_at: new Date().toISOString() }).eq('id', s.id); }
      else if (code === 404 || code === 410) dead.push(s.id);
      else console.error('push', code, s.endpoint.slice(0, 60));
    } catch (e) { console.error('push error', e.message); }
  }
  if (dead.length) await db.from('push_subscriptions').delete().in('id', dead);
  await db.from('notif_log').insert({ client_id: clientId, kind, slot, title: note.title, body: note.body, devices: (subs || []).length, delivered });
  return { devices: (subs || []).length, delivered };
}

async function sweep(db) {
  const since = new Date(Date.now() - 2 * 864e5).toISOString();
  const [subs, clients, privates, settings, plans, sessions, messages, log] = await Promise.all([
    db.from('push_subscriptions').select('user_id'),
    db.from('profiles').select('id, full_name, lang').eq('is_coach', false),
    db.from('client_private').select('client_id, nickname'),
    db.from('notif_settings').select('*'),
    db.from('client_workouts').select('id, client_id, start_date, weeks, days, active, workouts(title, format)').eq('active', true),
    db.from('workout_sessions').select('client_workout_id, client_id, finished_at').gte('finished_at', since),
    db.from('notif_messages').select('*').eq('active', true),
    db.from('notif_log').select('client_id, kind, slot').gte('sent_at', since),
  ]);
  const err = [subs, clients, privates, settings, plans, sessions, messages, log].find((r) => r.error);
  if (err) throw new Error(err.error.message);
  const todo = planReminders({ now: new Date(), subs: subs.data, clients: clients.data, privates: privates.data, settings: settings.data,
    plans: plans.data, sessions: sessions.data, messages: messages.data, log: log.data });
  const sent = [];
  for (const r of todo) {
    const res = await deliver(db, r.client_id, { title: r.title, body: r.body, url: r.url, tag: `fbm-${r.kind}` }, r.kind, r.slot);
    if (r.message_id) await db.from('notif_messages').update({ last_used_at: new Date().toISOString() }).eq('id', r.message_id);
    sent.push({ client: r.client_id, kind: r.kind, ...res });
  }
  return { checked: clients.data.length, sent };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
    const body = await req.json().catch(() => ({}));
    // 1) Passage planifié (pg_cron)
    const cron = env('CRON_SECRET');
    if (cron && req.headers.get('x-cron-secret') === cron) return json(await sweep(db));
    // 2) Appels du coach depuis le panneau
    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: u } = await db.auth.getUser(token);
    if (!u?.user) return json({ error: 'Non connecté' }, 401);
    const { data: me } = await db.from('profiles').select('is_coach').eq('id', u.user.id).single();
    if (!me?.is_coach) return json({ error: 'Réservé au coach' }, 403);
    if (body.mode === 'status') return json({ ok: true, vapid: !!env('VAPID_PRIVATE_KEY'), cron: !!cron, publicKey: env('VAPID_PUBLIC_KEY') });
    if (body.mode === 'send') {
      const title = String(body.title || 'Functional Body Method').slice(0, 80);
      const text = String(body.body || '').trim().slice(0, 240);
      if (!body.client_id || !text) return json({ error: 'Client et message requis' }, 400);
      return json(await deliver(db, body.client_id, { title, body: text, url: './index.html', tag: 'fbm-manual' }, 'manual'));
    }
    if (body.mode === 'sweep') return json(await sweep(db));
    return json({ error: 'Mode inconnu' }, 400);
  } catch (e) {
    return json({ error: e.message }, 500);
  }
});
