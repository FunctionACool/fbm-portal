// Web Push sans dépendance (WebCrypto) : chiffrement RFC 8291 (aes128gcm) + signature VAPID (RFC 8292).
// Fonctionne dans Deno (Supabase Edge Functions), Node 20+ et les navigateurs.

const enc = new TextEncoder();
export const b64u = {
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
export async function encryptPayload(p256dh, authSecret, payload, fixed = null) {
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
export async function vapidAuth(endpoint, subject, publicKey, privateKey) {
  const pub = b64u.decode(publicKey);
  const key = await importPrivate(b64u.decode(privateKey), pub, 'ecdsa');
  const header = b64u.encode(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = b64u.encode(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject })));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(`${header}.${claims}`)));
  return `vapid t=${header}.${claims}.${b64u.encode(sig)}, k=${publicKey}`;
}

// Envoie une notification. Retourne le code HTTP (201 = reçue ; 404/410 = abonnement expiré).
export async function sendPush(sub, data, vapid, fetchImpl = fetch) {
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
