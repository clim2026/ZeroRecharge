// Minimal Supabase client (Auth + PostgREST + Edge Functions) written with plain fetch.
// Why not supabase-js: no third-party script is loaded, so the site has no CDN dependency.
// Only the PUBLIC anon key is used here. The service-role key must never appear in this repo.

import { CONFIG } from './config.js';

const BASE = () => CONFIG.supabase.url.replace(/\/+$/, '');
const KEY = () => CONFIG.supabase.anonKey;
const STORE = 'zr.session.v1';

let session = null;
let refreshing = null;
const listeners = new Set();

function load() {
  try { session = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch { session = null; }
}
function save(s) {
  session = s;
  try { s ? localStorage.setItem(STORE, JSON.stringify(s)) : localStorage.removeItem(STORE); } catch { /* storage blocked: stay in memory */ }
  listeners.forEach((fn) => fn(session));
}
load();

export const isConfigured = () => !!(CONFIG.supabase.url && CONFIG.supabase.anonKey);
export const getSession = () => session;
export const onSession = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

export class ApiError extends Error {
  constructor(message, status, code) { super(message); this.status = status; this.code = code; }
}

async function parse(res) {
  const text = await res.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  if (!res.ok) {
    const msg = (body && (body.message || body.msg || body.error_description || body.error || body.hint)) || res.statusText || 'Request failed';
    throw new ApiError(String(msg), res.status, body && (body.code || body.error_code));
  }
  return { body, res };
}

function sessionFrom(data) {
  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: data.expires_at || Math.floor(Date.now() / 1000) + (data.expires_in || 3600),
    user: data.user,
  };
}

async function refresh() {
  if (!session?.refresh_token) return null;
  if (refreshing) return refreshing;
  refreshing = (async () => {
    try {
      const { body } = await parse(await fetch(`${BASE()}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: { apikey: KEY(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: session.refresh_token }),
      }));
      save(sessionFrom(body));
      return session;
    } catch (e) {
      if (e.status === 400 || e.status === 401) save(null); // refresh token no longer valid
      return null;
    } finally { refreshing = null; }
  })();
  return refreshing;
}

async function token() {
  if (session && session.expires_at - 60 < Date.now() / 1000) await refresh();
  return session?.access_token || KEY();
}

async function authed(url, init = {}, retry = true) {
  const t = await token();
  const res = await fetch(url, { ...init, headers: { apikey: KEY(), Authorization: `Bearer ${t}`, ...(init.headers || {}) } });
  if (res.status === 401 && retry && session) {
    if (await refresh()) return authed(url, init, false);
  }
  return res;
}

// ---------- Auth ----------
export const auth = {
  async signUp({ email, password, data, redirectTo }) {
    const q = redirectTo ? `?redirect_to=${encodeURIComponent(redirectTo)}` : '';
    const { body } = await parse(await fetch(`${BASE()}/auth/v1/signup${q}`, {
      method: 'POST', headers: { apikey: KEY(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, data }),
    }));
    if (body?.access_token) { save(sessionFrom(body)); return { session, needsConfirmation: false }; }
    return { session: null, needsConfirmation: true };
  },
  async signIn(email, password) {
    const { body } = await parse(await fetch(`${BASE()}/auth/v1/token?grant_type=password`, {
      method: 'POST', headers: { apikey: KEY(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    }));
    save(sessionFrom(body));
    return session;
  },
  async signOut() {
    const t = session?.access_token;
    save(null);
    if (t) { try { await fetch(`${BASE()}/auth/v1/logout`, { method: 'POST', headers: { apikey: KEY(), Authorization: `Bearer ${t}` } }); } catch { /* already signed out locally */ } }
  },
  async recover(email, redirectTo) {
    const q = redirectTo ? `?redirect_to=${encodeURIComponent(redirectTo)}` : '';
    await parse(await fetch(`${BASE()}/auth/v1/recover${q}`, {
      method: 'POST', headers: { apikey: KEY(), 'Content-Type': 'application/json' }, body: JSON.stringify({ email }),
    }));
  },
  async updatePassword(password) {
    await parse(await authed(`${BASE()}/auth/v1/user`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) }));
  },
  // Used when the e-mail link brings tokens back in the URL hash.
  async adoptTokens({ access_token, refresh_token, expires_in }) {
    const { body } = await parse(await fetch(`${BASE()}/auth/v1/user`, { headers: { apikey: KEY(), Authorization: `Bearer ${access_token}` } }));
    save({ access_token, refresh_token, expires_at: Math.floor(Date.now() / 1000) + Number(expires_in || 3600), user: body });
    return session;
  },
};

// ---------- Database (PostgREST) ----------
function qs(params = {}) {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null) u.set(k, v);
  const s = u.toString();
  return s ? `?${s}` : '';
}

export const db = {
  // db.select('wallet_ledger', { select: '*', order: 'created_at.desc', limit: 50, user_id: 'eq.<uuid>' })
  async select(table, params = {}, { count = false } = {}) {
    const { body, res } = await parse(await authed(`${BASE()}/rest/v1/${table}${qs({ select: '*', ...params })}`, {
      headers: { Accept: 'application/json', ...(count ? { Prefer: 'count=exact' } : {}) },
    }));
    if (!count) return body;
    const range = res.headers.get('content-range') || '';
    return { rows: body, count: Number(range.split('/')[1]) || 0 };
  },
  async count(table, params = {}) {
    const r = await authed(`${BASE()}/rest/v1/${table}${qs({ select: 'id', limit: 1, ...params })}`, { headers: { Prefer: 'count=exact' } });
    if (!r.ok) { await parse(r); }
    return Number((r.headers.get('content-range') || '').split('/')[1]) || 0;
  },
  async insert(table, row) {
    const { body } = await parse(await authed(`${BASE()}/rest/v1/${table}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: JSON.stringify(row),
    }));
    return body?.[0] ?? body;
  },
  async update(table, params, patch) {
    const { body } = await parse(await authed(`${BASE()}/rest/v1/${table}${qs(params)}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: JSON.stringify(patch),
    }));
    return body;
  },
  async rpc(fn, args = {}) {
    const { body } = await parse(await authed(`${BASE()}/rest/v1/rpc/${fn}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(args),
    }));
    return body;
  },
};

// ---------- Private file storage (gift photos) ----------
export async function uploadObject(bucket, path, blob) {
  const { body } = await parse(await authed(`${BASE()}/storage/v1/object/${bucket}/${path}`, { method: 'POST', headers: { 'Content-Type': blob.type, 'x-upsert': 'false' }, body: blob }));
  return body;
}
export async function deleteObject(bucket, path) {
  try { await authed(`${BASE()}/storage/v1/object/${bucket}/${path}`, { method: 'DELETE' }); } catch { /* best effort */ }
}

// ---------- Edge Functions ----------
export async function callFunction(name, payload) {
  const { body } = await parse(await authed(`${BASE()}/functions/v1/${name}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload || {}),
  }));
  return body;
}

// Public site settings (anon can read every key except "system.*").
export async function fetchPublicSettings() {
  const rows = await db.select('site_settings', { select: 'key,value' });
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}
