// Abonnement aux rappels (notifications push) depuis l'app du client ou du coach
import { sb } from './lib.js?v=202612181241';

const b64ToBytes = (s) => {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
};
const bytesToB64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

let regP = null;
export function registerSW() {
  if (!('serviceWorker' in navigator)) return null;
  if (!regP) regP = navigator.serviceWorker.register('sw.js').catch(() => null);
  return regP;
}

export async function vapidKey() {
  const { data, error } = await sb.from('app_settings').select('value').eq('key', 'vapid_public').maybeSingle();
  return error ? null : (data?.value || null);
}

// 'unsupported' | 'ios-install' | 'not-ready' | 'denied' | 'off' | 'on'
export async function pushState() {
  if (isIOS() && !isStandalone()) return 'ios-install';
  if (!pushSupported()) return 'unsupported';
  const key = await vapidKey();
  if (!key) return 'not-ready';
  if (Notification.permission === 'denied') return 'denied';
  const reg = await registerSW(); if (!reg) return 'unsupported';
  const sub = await reg.pushManager.getSubscription();
  if (!sub || Notification.permission !== 'granted') return 'off';
  // clé changée par le coach → réabonner sans rien demander
  const cur = sub.options?.applicationServerKey ? bytesToB64(sub.options.applicationServerKey) : key;
  if (cur !== key) { await sub.unsubscribe(); return (await enablePush(true)) ? 'on' : 'off'; }
  return 'on';
}

async function save(sub) {
  const { data } = await sb.auth.getSession();
  const uid = data?.session?.user?.id; if (!uid) return false;
  const j = sub.toJSON();
  const { error } = await sb.from('push_subscriptions').upsert({ user_id: uid, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, user_agent: navigator.userAgent.slice(0, 200) }, { onConflict: 'endpoint' });
  return !error;
}

export async function enablePush(silent = false) {
  const key = await vapidKey(); if (!key) return false;
  if (!silent && Notification.permission !== 'granted') {
    const p = await Notification.requestPermission();
    if (p !== 'granted') return false;
  }
  const reg = await registerSW(); if (!reg) return false;
  await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key) });
  return save(sub);
}

export async function disablePush() {
  const reg = await registerSW(); const sub = await reg?.pushManager.getSubscription();
  if (!sub) return true;
  await sb.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
  await sub.unsubscribe();
  return true;
}
