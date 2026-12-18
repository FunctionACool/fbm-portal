// Outils vidéo : compression dans le navigateur (720p) et envoi avec barre de progression
import { sb } from './lib.js?v=202612181219';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js?v=202612181219';

export const MAX_UPLOAD = 48 * 1024 * 1024;          // sous la limite de 50 Mo du plan gratuit

export function canCompress() {
  const v = document.createElement('video');
  return typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement.prototype.captureStream === 'function' && !!v;
}

function pickType() {
  const types = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  return types.find((t) => MediaRecorder.isTypeSupported(t)) || '';
}

// Réencode la vidéo en 720p max, au débit qui tient sous `maxBytes`. Prend le temps de la vidéo (lecture en temps réel).
export function compressVideo(file, { maxBytes = 44 * 1024 * 1024, onProgress = () => {} } = {}) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.src = url; v.muted = true; v.playsInline = true; v.preload = 'auto';
    v.style.cssText = 'position:fixed;left:-9999px;width:2px;height:2px';
    document.body.appendChild(v);
    const cleanup = () => { try { v.pause(); } catch (_) {} v.remove(); URL.revokeObjectURL(url); };
    v.onerror = () => { cleanup(); reject(new Error('Vidéo illisible sur cet appareil')); };
    v.onloadedmetadata = async () => {
      const dur = v.duration;
      if (!isFinite(dur) || dur <= 0) { cleanup(); return reject(new Error('Durée de la vidéo inconnue')); }
      const scale = Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight));
      const W = Math.round((v.videoWidth * scale) / 2) * 2, H = Math.round((v.videoHeight * scale) / 2) * 2;
      const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
      const ctx = canvas.getContext('2d');
      const stream = canvas.captureStream(30);
      try { const src = v.captureStream ? v.captureStream() : v.mozCaptureStream?.(); src?.getAudioTracks().forEach((t) => stream.addTrack(t)); } catch (_) {}
      const type = pickType();
      const bits = Math.max(600_000, Math.min(4_000_000, ((maxBytes * 8) / dur) * 0.85 - 128_000));
      let rec;
      try { rec = new MediaRecorder(stream, { mimeType: type || undefined, videoBitsPerSecond: Math.round(bits), audioBitsPerSecond: 96_000 }); }
      catch (e) { cleanup(); return reject(e); }
      const chunks = [];
      rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      rec.onstop = () => {
        cleanup();
        const mime = (rec.mimeType || type || 'video/webm').split(';')[0];
        resolve({ blob: new Blob(chunks, { type: mime }), type: mime, ext: mime.includes('mp4') ? 'mp4' : 'webm' });
      };
      let stopped = false;
      const draw = () => {
        if (stopped) return;
        ctx.drawImage(v, 0, 0, W, H);
        onProgress(Math.min(1, v.currentTime / dur));
        if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(draw); else requestAnimationFrame(draw);
      };
      v.onended = () => { stopped = true; onProgress(1); setTimeout(() => rec.state !== 'inactive' && rec.stop(), 150); };
      rec.start(1000);
      try { await v.play(); } catch (e) { stopped = true; rec.stop(); return reject(e); }
      draw();
    };
  });
}

// Envoi direct au stockage Supabase avec progression (0 → 1)
export async function uploadWithProgress(bucket, path, blob, onProgress = () => {}) {
  const { data } = await sb.auth.getSession();
  const token = data?.session?.access_token;
  if (!token) throw new Error('Session expirée : reconnectez-vous.');
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${SUPABASE_URL}/storage/v1/object/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`);
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.setRequestHeader('apikey', SUPABASE_ANON_KEY);
    xhr.setRequestHeader('Content-Type', blob.type || 'video/mp4');
    xhr.setRequestHeader('cache-control', 'max-age=604800');
    xhr.setRequestHeader('x-upsert', 'false');
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      let msg = xhr.responseText; try { msg = JSON.parse(xhr.responseText).message || msg; } catch (_) {}
      reject(new Error(msg || `Erreur ${xhr.status}`));
    };
    xhr.onerror = () => reject(new Error('Connexion perdue pendant l’envoi'));
    xhr.send(blob);
  });
}

// Liens temporaires (6 h) pour lire les vidéos d'un bucket privé
export async function signedUrls(bucket, paths) {
  if (!paths.length) return {};
  const { data } = await sb.storage.from(bucket).createSignedUrls(paths, 60 * 60 * 6);
  return Object.fromEntries((data || []).filter((x) => x.signedUrl).map((x) => [x.path, x.signedUrl]));
}
