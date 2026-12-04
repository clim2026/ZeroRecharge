import { db } from '../api.js';
import { state, hasPerm } from '../store.js';
import { refresh } from '../router.js';
import { CONFIG } from '../config.js';
import { esc, rupees, fmtDate, friendlyError } from '../util.js';
import { adminShell, statCard, statusBadge, table, msg } from './layout.js';
import { SERVICES } from './home.js';
import { adminSlider, adminOfferBanners } from './slider-admin.js';

// These pages only DISPLAY what the database allows this person to read.
// Every change goes through a SQL function that re-checks the permission on the server.

const gate = (perm) => (perm ? { guard: 'admin', perm } : { guard: 'admin' });
const short = (id) => esc(String(id || '').slice(0, 8));

async function names(ids) {
  // Resolve user ids to names/emails (only works if this admin may read profiles).
  const uniq = [...new Set(ids.filter(Boolean))];
  if (!uniq.length || !hasPerm('users')) return {};
  const rows = await db.select('profiles', { select: 'id,full_name,email', id: `in.(${uniq.join(',')})` });
  return Object.fromEntries(rows.map((r) => [r.id, r.full_name || r.email || r.id.slice(0, 8)]));
}
const who = (map, id) => esc(map[id] || String(id || '').slice(0, 8));

// ------------------------------------------------------------ Dashboard
export const adminHome = {
  title: 'Admin Dashboard', ...gate(),
  async render() {
    const s = await db.rpc('admin_stats');
    const rc = s.recharges || {};
    const total = Object.values(rc).reduce((a, b) => a + b, 0);
    const [orders, tickets] = await Promise.all([
      hasPerm('recharges') ? db.select('recharge_orders', { order: 'created_at.desc', limit: 6 }) : [],
      hasPerm('support') ? db.select('support_tickets', { order: 'created_at.desc', limit: 5, status: 'in.(open,in_progress)' }) : [],
    ]);
    const nm = await names(orders.map((o) => o.user_id));
    return adminShell({
      title: 'Admin Dashboard', subtitle: `Signed in as ${esc(state.profile?.email || '')} (${esc(state.role.replace('_', ' '))})`, active: '/admin',
      body: `<div class="stats">
        ${statCard('Total users', s.users, '', 'user')}
        ${statCard('Wallet liability', rupees(s.wallet_liability_paise), 'owed to customers', 'wallet')}
        ${statCard('Total credits', rupees(s.credits_paise), '', 'plus')}
        ${statCard('Total debits', rupees(s.debits_paise), '', 'chart')}
        ${statCard('Recharge orders', total, `${rc.pending || 0} pending · ${rc.successful || 0} ok · ${rc.failed || 0} failed`, 'phone')}
        ${statCard('Referrals', s.referrals_total, `${s.referrals_verified} verified`, 'share')}</div>
      ${hasPerm('recharges') ? `<div class="panel"><h2>Recent recharge orders</h2>${table(['Date', 'User', 'Target', 'Amount', 'Status'], orders.map((o) => [esc(fmtDate(o.created_at)), who(nm, o.user_id), esc(o.target), rupees(o.amount_paise), statusBadge(o.status)]), 'No orders yet.')}</div>` : ''}
      ${hasPerm('support') ? `<div class="panel"><h2>Open support tickets</h2>${table(['Date', 'Subject', 'Status'], tickets.map((t) => [esc(fmtDate(t.created_at)), esc(t.subject), statusBadge(t.status)]), 'No open tickets.')}<a href="#/admin/support">Open support desk</a></div>` : ''}`,
    });
  },
};

// ------------------------------------------------------------ Users
export const adminUsers = {
  title: 'Users', ...gate('users'),
  async render() {
    const [users, wallets] = await Promise.all([
      db.select('profiles', { order: 'created_at.desc', limit: 300 }),
      hasPerm('wallet') ? db.select('wallet_accounts', { select: 'user_id,balance_paise' }) : [],
    ]);
    const bal = Object.fromEntries(wallets.map((w) => [w.user_id, w.balance_paise]));
    return adminShell({
      title: 'Users', subtitle: `${users.length} most recent customers`, active: '/admin/users',
      body: `<div class="panel"><div class="field"><label for="uq">Search name, email or mobile</label><input id="uq" type="search"></div><div id="formMsg" aria-live="polite"></div>
      ${table(['Name', 'Email', 'Mobile', 'Balance', 'Status', 'Joined', 'Action'], users.map((u) => [esc(u.full_name), esc(u.email), esc(u.mobile || ''), hasPerm('wallet') ? rupees(bal[u.id] || 0) : '–', statusBadge(u.status), esc(fmtDate(u.created_at)),
        u.id === state.user.id ? '<em>you</em>' : `<button class="btn btn-outline btn-small" data-user="${esc(u.id)}" data-to="${u.status === 'active' ? 'suspended' : 'active'}">${u.status === 'active' ? 'Suspend' : 'Activate'}</button>`]), 'No users yet.')}</div>`,
    });
  },
  mount(root) {
    const out = root.querySelector('#formMsg');
    root.querySelector('#uq').addEventListener('input', (e) => {
      const q = e.target.value.toLowerCase();
      root.querySelectorAll('tbody tr').forEach((tr) => { tr.hidden = q && !tr.textContent.toLowerCase().includes(q); });
    });
    root.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-user]'); if (!b) return;
      if (!confirm(`${b.dataset.to === 'suspended' ? 'Suspend' : 'Activate'} this account?`)) return;
      try { await db.rpc('admin_set_user_status', { p_target: b.dataset.user, p_status: b.dataset.to }); refresh(); }
      catch (err) { out.innerHTML = msg('err', friendlyError(err)); }
    });
  },
};

// ------------------------------------------------------------ Transactions
export const adminTransactions = {
  title: 'Transactions', ...gate('wallet'),
  async render() {
    const [ledger, pays] = await Promise.all([
      db.select('wallet_ledger', { order: 'created_at.desc', limit: 150 }),
      db.select('payment_orders', { order: 'created_at.desc', limit: 50 }),
    ]);
    const nm = await names([...ledger.map((l) => l.user_id), ...pays.map((p) => p.user_id)]);
    const failed = pays.filter((p) => p.status === 'failed');
    return adminShell({
      title: 'Transactions', subtitle: 'Wallet ledger (append-only) and online payment attempts.', active: '/admin/transactions',
      body: `<div class="panel"><h2>Wallet ledger</h2>${table(['Date', 'User', 'Type', 'Amount', 'Before → After', 'Status', 'Ref'], ledger.map((l) => [esc(fmtDate(l.created_at)), who(nm, l.user_id), esc(l.entry_type.replace(/_/g, ' ')) + (l.is_test ? ' <span class="badge badge-muted">test</span>' : ''), `<span class="${l.direction === 'credit' ? 'pos' : 'neg'}">${l.direction === 'credit' ? '+' : '-'}${rupees(l.amount_paise)}</span>`, `${rupees(l.balance_before_paise)} → ${rupees(l.balance_after_paise)}`, statusBadge(l.status), `<code>${short(l.reference_id)}</code>`]), 'No ledger entries yet.')}</div>
      <div class="panel"><h2>Online payments (gateway)</h2>${table(['Date', 'User', 'Amount', 'Status', 'Gateway order'], pays.map((p) => [esc(fmtDate(p.created_at)), who(nm, p.user_id), rupees(p.amount_paise), statusBadge(p.status), `<code>${esc(p.gateway_order_id || '')}</code>`]), 'No online payments yet.')}</div>
      <div class="panel"><h2>Failed payment report</h2>${failed.length ? `<p>${failed.length} failed attempts in the latest 50.</p>` : '<div class="empty">No failed payments.</div>'}</div>`,
    });
  },
};

// ------------------------------------------------------------ Recharges
export const adminRecharges = {
  title: 'Recharges', ...gate('recharges'),
  async render() {
    const orders = await db.select('recharge_orders', { order: 'created_at.desc', limit: 200 });
    const nm = await names(orders.map((o) => o.user_id));
    return adminShell({
      title: 'Recharges', subtitle: 'Monitor every order. Test orders are resolved here; real orders are handled in Super Admin → API Connectors.', active: '/admin/recharges',
      body: `<div class="panel"><div id="formMsg" aria-live="polite"></div>${table(['Date', 'User', 'Service', 'Number / ID', 'Operator', 'Amount', 'Status', 'Action'], orders.map((o) => [esc(fmtDate(o.created_at)), who(nm, o.user_id), esc(o.service.replace(/_/g, ' ')), esc(o.target), esc(o.operator), rupees(o.amount_paise), statusBadge(o.status) + (o.is_test ? ' <span class="badge badge-muted">test</span>' : ''),
        o.status === 'pending' && o.is_test ? `<button class="btn btn-outline btn-small" data-ord="${esc(o.id)}" data-out="successful">Mark successful</button> <button class="btn btn-outline btn-small" data-ord="${esc(o.id)}" data-out="failed">Fail &amp; refund</button>` : '']), 'No orders yet.')}</div>`,
    });
  },
  mount(root) {
    root.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-ord]'); if (!b) return;
      if (!confirm(b.dataset.out === 'failed' ? 'Mark failed and reverse the wallet debit?' : 'Mark this test order successful?')) return;
      try { await db.rpc('admin_sandbox_resolve_recharge', { p_order: b.dataset.ord, p_outcome: b.dataset.out }); refresh(); }
      catch (err) { root.querySelector('#formMsg').innerHTML = msg('err', friendlyError(err)); }
    });
  },
};

// ------------------------------------------------------------ Referrals & rewards
export const adminReferrals = {
  title: 'Referrals', ...gate('referrals'),
  async render() {
    const rows = await db.select('referrals', { order: 'created_at.desc', limit: 200 });
    const nm = await names(rows.flatMap((r) => [r.referrer_id, r.referred_id]));
    return adminShell({
      title: 'Referrals', subtitle: 'Who referred whom, and whether the signup is verified.', active: '/admin/referrals',
      body: `<div class="panel">${table(['Date', 'Referrer', 'Referred', 'Status', 'Verified'], rows.map((r) => [esc(fmtDate(r.created_at)), who(nm, r.referrer_id), who(nm, r.referred_id), statusBadge(r.status), esc(fmtDate(r.verified_at))]), 'No referrals yet.')}</div>`,
    });
  },
};

export const adminRewards = {
  title: 'Rewards', ...gate('referrals'),
  async render() {
    const rows = await db.select('referrals', { select: 'referrer_id,status', limit: 1000 });
    const by = {};
    rows.forEach((r) => { by[r.referrer_id] ||= { v: 0, t: 0 }; by[r.referrer_id].t++; if (r.status === 'verified') by[r.referrer_id].v++; });
    const top = Object.entries(by).sort((a, b) => b[1].v - a[1].v).slice(0, 50);
    const nm = await names(top.map(([id]) => id));
    return adminShell({
      title: 'Rewards', subtitle: 'Referrers and their verified counts.', active: '/admin/rewards',
      body: `<div class="notice notice-warn" role="note"><strong>Reward crediting is not built yet.</strong> This page shows verified referral counts only. Rewards must be funded from a separate marketing budget and approved rules before any credit is made.</div>
      <div class="panel">${table(['Referrer', 'Verified', 'Total invited', 'Goal (10)'], top.map(([id, c]) => [who(nm, id), c.v, c.t, c.v >= 10 ? statusBadge('verified') : `${c.v}/10`]), 'No referrals yet.')}</div>`,
    });
  },
};

// ------------------------------------------------------------ Offers & coupons
export const adminOffers = {
  title: 'Offers & Coupons', ...gate('offers'),
  async render() {
    const rows = await db.select('coupons', { order: 'created_at.desc' });
    return adminShell({
      title: 'Offers & Coupons', subtitle: 'Listings shown on the public Coupons page.', active: '/admin/offers',
      body: `<div class="notice notice-warn" role="note">Coupons are <strong>displayed</strong> to visitors. Automatic redemption at checkout is not built yet.</div>
      <form class="panel" id="cpForm" novalidate><h2>Add coupon</h2>
        <div class="grid-form"><div class="field"><label for="cc">Code (A–Z, 0–9)</label><input id="cc" name="code" maxlength="20" required></div>
        <div class="field"><label for="ct">Title</label><input id="ct" name="title" maxlength="80" required></div>
        <div class="field"><label for="cl">Discount label</label><input id="cl" name="label" maxlength="40" placeholder="e.g. ₹10 off"></div>
        <div class="field"><label for="cv">Valid until (optional)</label><input id="cv" name="until" type="date"></div></div>
        <div class="field"><label for="cd">Description</label><input id="cd" name="desc" maxlength="300"></div>
        <div id="formMsg" aria-live="polite"></div><button class="btn btn-primary" type="submit">Save coupon</button></form>
      <div class="panel"><h2>All coupons</h2>${table(['Code', 'Title', 'Label', 'Valid until', 'Active', 'Action'], rows.map((c) => [`<code>${esc(c.code)}</code>`, esc(c.title), esc(c.discount_label), esc(c.valid_until ? fmtDate(c.valid_until) : 'No expiry'), c.is_active ? statusBadge('active') : statusBadge('closed'),
        `<button class="btn btn-outline btn-small" data-toggle="${esc(c.id)}">${c.is_active ? 'Deactivate' : 'Activate'}</button> <button class="btn btn-outline btn-small" data-del="${esc(c.id)}">Delete</button>`]), 'No coupons yet.')}</div>`,
    });
  },
  async mount(root) {
    const rows = await db.select('coupons', { order: 'created_at.desc' });
    const f = root.querySelector('#cpForm'); const out = root.querySelector('#formMsg');
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const code = f.code.value.trim().toUpperCase();
      if (!/^[A-Z0-9]{3,20}$/.test(code)) return void (out.innerHTML = msg('err', 'Code must be 3–20 letters/numbers.'));
      try {
        await db.rpc('admin_upsert_coupon', { p_id: null, p_code: code, p_title: f.title.value.trim(), p_description: f.desc.value.trim(), p_discount_label: f.label.value.trim(), p_valid_until: f.until.value ? new Date(f.until.value + 'T23:59:59+05:30').toISOString() : null, p_active: true });
        refresh();
      } catch (err) { out.innerHTML = msg('err', friendlyError(err)); }
    });
    root.addEventListener('click', async (e) => {
      const t = e.target.closest('[data-toggle]'); const d = e.target.closest('[data-del]');
      try {
        if (t) { const c = rows.find((x) => x.id === t.dataset.toggle); await db.rpc('admin_upsert_coupon', { p_id: c.id, p_code: c.code, p_title: c.title, p_description: c.description, p_discount_label: c.discount_label, p_valid_until: c.valid_until, p_active: !c.is_active }); refresh(); }
        if (d && confirm('Delete this coupon?')) { await db.rpc('admin_delete_coupon', { p_id: d.dataset.del }); refresh(); }
      } catch (err) { out.innerHTML = msg('err', friendlyError(err)); }
    });
  },
};

// ------------------------------------------------------------ Support desk
export const adminSupport = {
  title: 'Support', ...gate('support'),
  async render() {
    const rows = await db.select('support_tickets', { order: 'created_at.desc', limit: 100 });
    const nm = await names(rows.map((t) => t.user_id));
    return adminShell({
      title: 'Support desk', subtitle: 'Reply to customer tickets. The customer is notified.', active: '/admin/support',
      body: `<div id="formMsg" aria-live="polite"></div>${rows.length ? rows.map((t) => `<article class="ticket panel"><header><strong>${esc(t.subject)}</strong>${statusBadge(t.status)}<span>${who(nm, t.user_id)}</span><time>${esc(fmtDate(t.created_at))}</time></header><p>${esc(t.message)}</p>${t.admin_reply ? `<div class="reply"><strong>Your reply</strong><p>${esc(t.admin_reply)}</p></div>` : ''}
        <form data-ticket="${esc(t.id)}"><div class="field"><label>Reply</label><textarea name="reply" rows="3" maxlength="2000"></textarea></div><div class="quick"><select name="status" aria-label="Status">${['open', 'in_progress', 'resolved', 'closed'].map((s) => `<option value="${s}" ${s === t.status ? 'selected' : ''}>${s.replace('_', ' ')}</option>`).join('')}</select><button class="btn btn-primary btn-small" type="submit">Save</button></div></form></article>`).join('') : '<div class="panel empty">No tickets yet.</div>'}`,
    });
  },
  mount(root) {
    root.addEventListener('submit', async (e) => {
      const f = e.target.closest('[data-ticket]'); if (!f) return; e.preventDefault();
      try { await db.rpc('admin_reply_ticket', { p_id: f.dataset.ticket, p_reply: f.reply.value.trim() || null, p_status: f.status.value }); refresh(); }
      catch (err) { root.querySelector('#formMsg').innerHTML = msg('err', friendlyError(err)); }
    });
  },
};

// ------------------------------------------------------------ Website settings (CMS)
const SECTIONS = [
  ['site.brand', 'Brand & footer text', [['name', 'Website name'], ['tagline', 'Tagline'], ['footerTagline', 'Footer tagline'], ['description', 'Footer description']]],
  ['site.hero', 'Homepage hero banner', [['heading', 'Heading'], ['highlight', 'Highlighted word'], ['subheading', 'Sub-heading'], ['cta', 'Button text'], ['note', 'Small note under button']]],
  ['site.contact', 'Contact details (shown in footer & Contact page)', [['email', 'Email'], ['phone', 'Phone'], ['address', 'Address'], ['hours', 'Support hours']]],
  ['site.social', 'Social media links (full https:// URLs)', [['Facebook', 'Facebook'], ['YouTube', 'YouTube'], ['Telegram', 'Telegram'], ['Instagram', 'Instagram']]],
];

export const adminSettings = {
  title: 'Website Settings', ...gate('content'),
  render() {
    const cur = { 'site.brand': CONFIG.brand, 'site.hero': CONFIG.hero, 'site.contact': CONFIG.contact, 'site.social': CONFIG.social };
    const forms = SECTIONS.map(([key, title, fields]) => `<form class="panel" data-key="${key}" novalidate><h2>${esc(title)}</h2>
      ${fields.map(([k, label]) => `<div class="field"><label>${esc(label)}</label><input name="${esc(k)}" maxlength="300" value="${esc(cur[key][k] || '')}"></div>`).join('')}
      <button class="btn btn-primary btn-small" type="submit">Save</button></form>`).join('');
    const t = CONFIG.testbar;
    const svc = CONFIG.services;
    return adminShell({
      title: 'Website Settings', subtitle: 'Edit what visitors see. Changes appear on the live site immediately.', active: '/admin/settings',
      body: `<div id="formMsg" aria-live="polite"></div>${forms}
      <form class="panel" data-key="site.testbar" novalidate><h2>Test-mode notice bar</h2><label class="check"><input type="checkbox" name="enabled" ${t.enabled ? 'checked' : ''}><span>Show the notice bar at the top</span></label><div class="field"><label>Text</label><input name="text" maxlength="200" value="${esc(t.text)}"></div><button class="btn btn-primary btn-small" type="submit">Save</button></form>
      <form class="panel" data-key="site.services" novalidate><h2>Service cards on the homepage</h2>${SERVICES.map(([label], i) => { const k = ['mobile', 'dth', 'electricity', 'water', 'movie', 'bus', 'train', 'more'][i]; const on = (svc.find((s) => s.key === k) || { enabled: true }).enabled; return `<label class="check"><input type="checkbox" name="${k}" ${on ? 'checked' : ''}><span>${esc(label)}</span></label>`; }).join('')}<button class="btn btn-primary btn-small" type="submit">Save</button></form>
      <div class="panel"><h2>Not editable here yet</h2><p>Logo image, banner images, page body text, legal pages and navigation menus are still defined in the site's code. Tell your developer if you need them moved here.</p></div>`,
    });
  },
  mount(root) {
    const out = root.querySelector('#formMsg');
    root.addEventListener('submit', async (e) => {
      const f = e.target.closest('[data-key]'); if (!f) return; e.preventDefault();
      const key = f.dataset.key; let value;
      if (key === 'site.testbar') value = { enabled: f.enabled.checked, text: f.text.value.trim() };
      else if (key === 'site.services') value = ['mobile', 'dth', 'electricity', 'water', 'movie', 'bus', 'train', 'more'].map((k) => ({ key: k, enabled: f[k].checked }));
      else { value = Object.fromEntries([...f.querySelectorAll('input[name]')].map((i) => [i.name, i.value.trim()])); }
      if (key === 'site.social' && Object.values(value).some((u) => u && !/^https:\/\//i.test(u))) return void (out.innerHTML = msg('err', 'Social links must start with https://'));
      try { await db.rpc('admin_update_setting', { p_key: key, p_value: value }); out.innerHTML = msg('ok', 'Saved. Reload the public site to see it.'); window.scrollTo(0, 0); }
      catch (err) { out.innerHTML = msg('err', friendlyError(err)); }
    });
  },
};

export const adminRoutes = {
  '/admin': adminHome, '/admin/users': adminUsers, '/admin/transactions': adminTransactions, '/admin/recharges': adminRecharges,
  '/admin/referrals': adminReferrals, '/admin/rewards': adminRewards, '/admin/offers': adminOffers, '/admin/support': adminSupport, '/admin/settings': adminSettings, '/admin/slider': adminSlider, '/admin/offer-banners': adminOfferBanners,
};
