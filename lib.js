import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js?v=202612061923';

export const configured = !SUPABASE_URL.includes('VOTRE-PROJET');

export const sb = configured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: true, detectSessionInUrl: true, flowType: 'implicit' },
    })
  : null;

// Échappe le texte avant de l'insérer dans le HTML.
export function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

// Date locale AAAA-MM-JJ (pas UTC, pour que « aujourd'hui » soit celui du client).
export function localDate(d = new Date()) {
  const z = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}

export function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return localDate(d);
}

export const LOGO = `<img class="logo" src="img/logo-mark-white.png" alt="" width="34" height="31">`;
export const LOGO_DARK = `<img class="logo" src="img/logo-mark.png" alt="" width="34" height="31">`;
export const WORDMARK = `<span class="wordmark"><b>Functional</b> Body <b>Method</b></span>`;

export const ICON_PLAY = `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="#fff"/></svg>`;
export const ICON_CHECK = `<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`;
export const ICON_BACK = `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>`;
