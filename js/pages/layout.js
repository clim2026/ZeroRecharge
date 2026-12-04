import { icon } from '../icons.js';
import { esc } from '../util.js';
import { state, hasPerm, isSuper } from '../store.js';

// Sidebar layouts for the logged-in areas (customer, admin, super admin).

const USER_NAV = [
  ['Dashboard', '/dashboard', 'chart'],
  ['Recharge', '/recharge/mobile', 'phone'],
  ['Wallet', '/wallet', 'wallet'],
  ['Send a Gift', '/gift/new', 'gift'],
  ['My Gifts', '/gift/my', 'list'],
  ['Referral', '/referral/progress', 'share'],
  ['Offers', '/offers', 'tag'],
  ['History', '/recharge/history', 'list'],
  ['Notifications', '/notifications', 'info'],
  ['Support', '/support/tickets', 'headset'],
  ['Settings', '/account', 'settings'],
];

const ADMIN_NAV = [
  ['Dashboard', '/admin', 'chart', null],
  ['Users', '/admin/users', 'user', 'users'],
  ['Transactions', '/admin/transactions', 'wallet', 'wallet'],
  ['Recharges', '/admin/recharges', 'phone', 'recharges'],
  ['Referrals', '/admin/referrals', 'share', 'referrals'],
  ['Rewards', '/admin/rewards', 'gift', 'referrals'],
  ['Offers & Coupons', '/admin/offers', 'tag', 'offers'],
  ['Support', '/admin/support', 'headset', 'support'],
  ['Home Slider', '/admin/slider', 'star', 'content'],
  ['Offer Banners', '/admin/offer-banners', 'tag', 'content'],
  ['Website Settings', '/admin/settings', 'settings', 'content'],
];

const SUPER_NAV = [
  ['Overview', '/super-admin', 'shield'],
  ['Manage Admins', '/super-admin/admin-management', 'user'],
  ['Permissions', '/super-admin/permissions', 'lock'],
  ['System Settings', '/super-admin/system-settings', 'settings'],
  ['Platform Wallet', '/super-admin/wallet', 'wallet'],
  ['Surprise Gifts', '/super-admin/gifts', 'gift'],
  ['Withdrawals', '/super-admin/withdrawals', 'list'],
  ['API Connectors', '/super-admin/providers', 'bolt'],
  ['Security', '/super-admin/security', 'shield'],
  ['Audit Logs', '/super-admin/audit-logs', 'list'],
  ['Backups & Export', '/super-admin/backups', 'database'],
];

function side(items, active, label) {
  return `<nav class="side" aria-label="${esc(label)}">${items
    .map(([l, p, ic]) => `<a href="#${p}" class="${p === active ? 'active' : ''}" ${p === active ? 'aria-current="page"' : ''}>${icon(ic)}<span>${l}</span></a>`)
    .join('')}<a href="#/logout" data-logout>${icon('close')}<span>Logout</span></a></nav>`;
}

function wrap(area, sideHtml, title, subtitle, body) {
  return `<div class="dash-head"><div class="container"><span class="area-tag">${esc(area)}</span><h1>${title}</h1>${subtitle ? `<p>${subtitle}</p>` : ''}</div></div>
  <div class="container dash">${sideHtml}<section class="dash-main">${body}</section></div>`;
}

export function userShell({ title, subtitle = '', active, body }) {
  const banner = state.profile?.status === 'suspended'
    ? `<div class="notice notice-err" role="alert">This account is suspended. Wallet and recharge actions are blocked. Please contact support.</div>` : '';
  return wrap('My Account', side(USER_NAV, active, 'Account menu'), title, subtitle, banner + body);
}

export function adminShell({ title, subtitle = '', active, body }) {
  const items = ADMIN_NAV.filter(([, , , perm]) => !perm || hasPerm(perm)).map(([l, p, ic]) => [l, p, ic]);
  if (isSuper()) items.push(['Super Admin ›', '/super-admin', 'shield']);
  return wrap('Admin Panel', side(items, active, 'Admin menu'), title, subtitle, body);
}

export function superShell({ title, subtitle = '', active, body }) {
  const items = [...SUPER_NAV, ['‹ Admin Panel', '/admin', 'chart']];
  return wrap('Super Admin', side(items, active, 'Super Admin menu'), title, subtitle, body);
}

export const statCard = (label, value, sub = '', ic = 'chart') =>
  `<div class="stat tilt"><span class="stat-ico">${icon(ic)}</span><div><div class="stat-val">${value}</div><div class="stat-label">${esc(label)}</div>${sub ? `<div class="stat-sub">${sub}</div>` : ''}</div></div>`;

export const statusBadge = (s) => {
  const map = { pending: 'warn', successful: 'ok', paid: 'ok', verified: 'ok', active: 'ok', resolved: 'ok', failed: 'err', suspended: 'err', rejected: 'err', refund_pending: 'warn', refunded: 'info', open: 'warn', in_progress: 'info', closed: 'muted', registered: 'info', created: 'muted' };
  return `<span class="badge badge-${map[s] || 'muted'}">${esc(String(s).replace(/_/g, ' '))}</span>`;
};

export function table(headers, rows, empty = 'Nothing here yet.') {
  if (!rows.length) return `<div class="empty">${esc(empty)}</div>`;
  return `<div class="table-wrap"><table class="tbl"><thead><tr>${headers.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows
    .map((r) => `<tr>${r.map((c, i) => `<td data-label="${esc(headers[i] || '')}">${c}</td>`).join('')}</tr>`)
    .join('')}</tbody></table></div>`;
}

export function msg(type, text) {
  return `<div class="notice notice-${type}" role="${type === 'err' ? 'alert' : 'status'}">${esc(text)}</div>`;
}
