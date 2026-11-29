// Who is logged in, and what are they allowed to see in the interface.
// IMPORTANT: this only decides what to SHOW. Real permission checks happen in the database
// (Row Level Security + SQL functions), so changing the URL or editing this file grants nothing.

import { db, getSession, onSession, isConfigured } from './api.js';

export const state = { ready: false, user: null, profile: null, role: 'guest', perms: {} };

let readyResolve;
export const ready = new Promise((r) => { readyResolve = r; });

function emit() { document.dispatchEvent(new CustomEvent('zr:auth')); }

export async function loadMe() {
  const s = getSession();
  if (!s || !isConfigured()) {
    Object.assign(state, { user: null, profile: null, role: 'guest', perms: {} });
  } else {
    try {
      const [profile, role] = await Promise.all([
        db.select('profiles', { id: `eq.${s.user.id}` }),
        db.select('user_roles', { user_id: `eq.${s.user.id}` }),
      ]);
      state.user = s.user;
      state.profile = profile?.[0] || null;
      state.role = role?.[0]?.role || 'customer';
      state.perms = role?.[0]?.permissions || {};
    } catch {
      // Network problem or expired session: treat as logged out rather than guessing.
      Object.assign(state, { user: s.user, profile: null, role: 'customer', perms: {} });
    }
  }
  state.ready = true;
  readyResolve();
  emit();
}

let last = null;
onSession((s) => {
  const id = s?.user?.id || null;
  if (id !== last) { last = id; loadMe(); }
});
last = getSession()?.user?.id || null;

export const isLoggedIn = () => state.role !== 'guest';
export const isAdmin = () => state.role === 'admin' || state.role === 'super_admin';
export const isSuper = () => state.role === 'super_admin';
export const hasPerm = (p) =>
  state.role === 'super_admin' || (state.role === 'admin' && String(state.perms?.[p]) === 'true');
