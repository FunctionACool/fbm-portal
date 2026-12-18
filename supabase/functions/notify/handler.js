// Fonction Supabase « notify » : rappels planifiés (toutes les 15 min) + envoi manuel par le coach.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { sendPush } from './webpush.js';
import { planReminders } from './core.js';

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
