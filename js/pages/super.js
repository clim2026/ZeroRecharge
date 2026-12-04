import { db } from '../api.js';
import { state } from '../store.js';
import { refresh } from '../router.js';
import { esc, rupees, fmtDate, friendlyError } from '../util.js';
import { superShell, statCard, statusBadge, table, msg } from './layout.js';
import { providers, superWallet, superWithdrawals } from './providers.js';
import { superGifts } from './gifts-admin.js';

// Super Admin: roles, permissions, system switches, logs. UI is a convenience only –
// every action below is re-checked inside the database function (is_super_admin()).

const gate = { guard: 'super' };
export const PERMS = [['users', 'Users'], ['wallet', 'Wallet & transactions'], ['recharges', 'Recharges'], ['referrals', 'Referrals & rewards'], ['content', 'Website content'], ['offers', 'Offers & coupons'], ['support', 'Support desk']];

async function people() {
  const [profiles, roles] = await Promise.all([
    db.select('profiles', { select: 'id,full_name,email,status,created_at', order: 'created_at.desc', limit: 500 }),
    db.select('user_roles', { select: 'user_id,role,permissions' }),
  ]);
  const r = Object.fromEntries(roles.map((x) => [x.user_id, x]));
  return profiles.map((p) => ({ ...p, role: r[p.id]?.role || 'customer', perms: r[p.id]?.permissions || {} }));
}

const permSummary = (p) => PERMS.filter(([k]) => String(p?.[k]) === 'true').map(([, l]) => l).join(', ') || '–';

// ------------------------------------------------------------ Overview
export const superHome = {
  title: 'Super Admin', ...gate,
  async render() {
    const [s, settings, audit] = await Promise.all([
      db.rpc('admin_stats'),
      db.select('site_settings', { select: 'key,value', key: 'like.system.*' }),
      db.select('admin_audit_logs', { order: 'created_at.desc', limit: 8 }),
    ]);
    const flag = (k) => settings.find((x) => x.key === k)?.value === true;
    return superShell({
      title: 'Super Admin Control', subtitle: 'Full platform oversight.', active: '/super-admin',
      body: `<div class="stats">${statCard('Users', s.users, '', 'user')}${statCard('Wallet liability', rupees(s.wallet_liability_paise), '<a href="#/super-admin/wallet">Platform wallet</a>', 'wallet')}${statCard('Credits', rupees(s.credits_paise), '', 'plus')}${statCard('Debits', rupees(s.debits_paise), '', 'chart')}</div>
      <div class="panel"><h2>System switches</h2><dl class="kv">
        <div><dt>Platform mode</dt><dd>${flag('system.real_payments_enabled') ? statusBadge('active') + ' LIVE' : 'TEST'}</dd></div>
        <div><dt>Recharge</dt><dd>${flag('system.recharge_enabled') ? statusBadge('active') : statusBadge('closed')}</dd></div></dl>
        <a class="btn btn-outline btn-small" href="#/super-admin/system-settings">Change switches</a></div>
      <div class="panel"><h2>Latest audit entries</h2>${table(['When', 'Action', 'Target'], audit.map((a) => [esc(fmtDate(a.created_at)), esc(a.action), `<code>${esc(String(a.target || '').slice(0, 24))}</code>`]), 'No audit entries yet.')}<a href="#/super-admin/audit-logs">All audit logs</a></div>`,
    });
  },
};

// ------------------------------------------------------------ Admin management
export const adminManagement = {
  title: 'Manage Admins', ...gate,
  async render() {
    const list = await people();
    const admins = list.filter((p) => p.role !== 'customer');
    const row = (p) => [esc(p.full_name || '–'), esc(p.email || ''), `<span class="badge badge-${p.role === 'super_admin' ? 'ok' : p.role === 'admin' ? 'info' : 'muted'}">${esc(p.role.replace('_', ' '))}</span>`, esc(p.role === 'admin' ? permSummary(p.perms) : p.role === 'super_admin' ? 'Everything' : '–'),
      p.id === state.user.id ? '<em>you</em>' : `<button class="btn btn-outline btn-small" data-edit="${esc(p.id)}">Edit</button>`];
    return superShell({
      title: 'Manage Admins', subtitle: 'Give someone admin access with only the permissions they need.', active: '/super-admin/admin-management',
      body: `<div id="formMsg" aria-live="polite"></div>
      <div class="panel"><h2>Staff</h2>${table(['Name', 'Email', 'Role', 'Permissions', ''], admins.map(row), 'No admins yet.')}</div>
      <div class="panel"><h2>Find a customer to promote</h2><p class="hint">The person must register on the website first.</p><div class="field"><label for="pq">Search by email or name</label><input id="pq" type="search"></div><div id="pres"></div></div>
      <form class="panel" id="roleForm" hidden><h2>Edit access: <span id="roleWho"></span></h2><input type="hidden" name="id">
        <div class="field"><label for="rr">Role</label><select id="rr" name="role"><option value="customer">Customer (no admin access)</option><option value="admin">Admin (only the ticked permissions)</option><option value="super_admin">Super Admin (everything)</option></select></div>
        <fieldset class="perms"><legend>Admin permissions</legend>${PERMS.map(([k, l]) => `<label class="check"><input type="checkbox" name="p_${k}"><span>${esc(l)}</span></label>`).join('')}</fieldset>
        <div class="quick"><button class="btn btn-primary" type="submit">Save access</button><button class="btn btn-outline" type="button" id="roleCancel">Cancel</button></div></form>`,
    });
  },
  async mount(root) {
    const list = await people();
    const form = root.querySelector('#roleForm'); const out = root.querySelector('#formMsg');
    const open = (id) => {
      const p = list.find((x) => x.id === id); if (!p) return;
      form.hidden = false; form.id.value = p.id; form.role.value = p.role;
      root.querySelector('#roleWho').textContent = p.email || p.full_name;
      PERMS.forEach(([k]) => { form[`p_${k}`].checked = String(p.perms?.[k]) === 'true'; });
      form.scrollIntoView({ behavior: 'smooth' });
    };
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-edit]'); if (b) open(b.dataset.edit); if (e.target.id === 'roleCancel') form.hidden = true; });
    root.querySelector('#pq').addEventListener('input', (e) => {
      const q = e.target.value.trim().toLowerCase(); const box = root.querySelector('#pres');
      if (q.length < 3) { box.innerHTML = ''; return; }
      const hits = list.filter((p) => p.id !== state.user.id && (`${p.email} ${p.full_name}`).toLowerCase().includes(q)).slice(0, 8);
      box.innerHTML = hits.length ? hits.map((p) => `<div class="pick"><span>${esc(p.full_name || '–')} · ${esc(p.email)} · <em>${esc(p.role.replace('_', ' '))}</em></span><button class="btn btn-outline btn-small" data-edit="${esc(p.id)}">Edit access</button></div>`).join('') : '<div class="empty">No match.</div>';
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const role = form.role.value;
      if (role === 'super_admin' && !confirm('Super Admin has full control of the platform, including money settings. Continue?')) return;
      const permissions = Object.fromEntries(PERMS.map(([k]) => [k, !!form[`p_${k}`].checked]));
      try { await db.rpc('admin_set_role', { p_target: form.id.value, p_role: role, p_permissions: role === 'admin' ? permissions : {} }); refresh(); }
      catch (err) { out.innerHTML = msg('err', friendlyError(err)); }
    });
  },
};

export const permissionsPage = {
  title: 'Permissions', ...gate,
  async render() {
    const admins = (await people()).filter((p) => p.role !== 'customer');
    return superShell({
      title: 'Permissions', subtitle: 'Who can do what. Edit from Manage Admins.', active: '/super-admin/permissions',
      body: `<div class="panel">${table(['Admin', ...PERMS.map(([, l]) => l)], admins.map((p) => [esc(p.email || p.full_name), ...PERMS.map(([k]) => (p.role === 'super_admin' || String(p.perms?.[k]) === 'true' ? '✔' : '–'))]), 'No admins yet.')}<a class="btn btn-outline btn-small" href="#/super-admin/admin-management">Edit admins</a></div>
      <div class="panel"><h2>Rules enforced by the database</h2><ul><li>Only a Super Admin can change roles or system switches.</li><li>You cannot change your own role.</li><li>Admins can only use the permissions ticked above, even if they edit the web address.</li></ul></div>`,
    });
  },
};

// ------------------------------------------------------------ System settings
const SWITCHES = [
  ['system.withdrawals_enabled', 'Customer withdrawals to bank', 'Lets customers request money back to their bank. Works only in LIVE mode. You pay each request yourself and record the bank reference (Super Admin → Withdrawals). Turn on only after your legal and RBI requirements are met.'],
  ['system.recharge_enabled', 'Recharge orders', 'Allows customers to place recharge orders. Needs a recharge provider connector (API Connectors).'],
];


export const systemSettings = {
  title: 'System Settings', ...gate,
  async render() {
    const rows = await db.select('site_settings', { select: 'key,value,updated_at', key: 'like.system.*' });
    const val = (k) => rows.find((r) => r.key === k)?.value === true;
    const rr = await db.rpc('public_reward_rules').catch(() => ({ enabled: false, friends_per_reward: 10, min_deposit_paise: 10000, reward_paise: 10000, max_rewards: 10 }));
    return superShell({
      title: 'System Settings', subtitle: 'Sensitive switches. Every change is written to the audit log.', active: '/super-admin/system-settings',
      body: `<div id="formMsg" aria-live="polite"></div><div class="notice notice-info" role="note">Real payments are switched on only from <a href="#/super-admin/providers">API Connectors → Go live</a>, which also clears leftover test money safely.</div><form class="panel" id="rwForm" novalidate><h2>Free recharge reward rules</h2>
        <p>Friends must each add real money to their own wallet. Free recharge is paid from your marketing budget (your recharge provider balance). Numbers shown to customers update by themselves.</p>
        <label class="check"><input type="checkbox" name="enabled" ${rr.enabled ? 'checked' : ''}><span>Reward is ON (customers can claim)</span></label>
        <div class="field"><label>Friends needed for 1 free recharge</label><input name="n" inputmode="numeric" value="${rr.friends_per_reward}"></div>
        <div class="field"><label>Minimum deposit each friend must add (₹)</label><input name="min" inputmode="numeric" value="${rr.min_deposit_paise / 100}"></div>
        <div class="field"><label>Value of one free recharge (₹)</label><input name="amt" inputmode="numeric" value="${rr.reward_paise / 100}"></div>
        <div class="field"><label>Maximum free recharges per account</label><input name="max" inputmode="numeric" value="${rr.max_rewards}"></div>
        <button class="btn btn-primary btn-small" type="submit">Save rules</button></form>${SWITCHES.map(([k, t, d]) => `<div class="panel switch"><div><h2>${esc(t)}</h2><p>${esc(d)}</p></div><button class="btn ${val(k) ? 'btn-yellow' : 'btn-outline'}" data-key="${k}" data-to="${!val(k)}">${val(k) ? 'ON – turn off' : 'OFF – turn on'}</button></div>`).join('')}`,
    });
  },
  mount(root) {
    const rw = root.querySelector('#rwForm');
    rw.addEventListener('submit', async (e) => {
      e.preventDefault(); const f = rw; const n = parseInt(f.n.value, 10); const mn = Math.round(Number(f.min.value) * 100); const am = Math.round(Number(f.amt.value) * 100); const mx = parseInt(f.max.value, 10);
      const out = root.querySelector('#formMsg');
      if (!(n >= 1 && n <= 100) || !(mn >= 10000 && mn <= 5000000) || !(am >= 1000 && am <= 100000) || !(mx >= 1 && mx <= 50)) return void (out.innerHTML = msg('err', 'Check the numbers: friends 1–100, minimum deposit ₹100–₹50,000, free recharge ₹10–₹1,000, maximum 1–50.'));
      if (f.enabled.checked && !confirm('Turn the free recharge reward ON? Customers who qualify can claim free recharge value that you pay for.')) return;
      try { await db.rpc('admin_update_setting', { p_key: 'system.reward_rules', p_value: { enabled: f.enabled.checked, friends_per_reward: n, min_deposit_paise: mn, reward_paise: am, max_rewards: mx } }); out.innerHTML = msg('ok', 'Rules saved.'); setTimeout(refresh, 700); }
      catch (err) { out.innerHTML = msg('err', friendlyError(err)); }
    });
    root.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-key]'); if (!b) return;
      const to = b.dataset.to === 'true';
      try { await db.rpc('admin_update_setting', { p_key: b.dataset.key, p_value: to }); refresh(); }
      catch (err) { root.querySelector('#formMsg').innerHTML = msg('err', friendlyError(err)); }
    });
  },
};

// ------------------------------------------------------------ Security & logs
export const security = {
  title: 'Security', ...gate,
  async render() {
    const list = await people();
    const audit = await db.select('admin_audit_logs', { order: 'created_at.desc', limit: 15 });
    const suspended = list.filter((p) => p.status === 'suspended');
    const admins = list.filter((p) => p.role !== 'customer');
    return superShell({
      title: 'Security Monitoring', subtitle: 'Access overview and recent sensitive actions.', active: '/super-admin/security',
      body: `<div class="stats">${statCard('Admins', admins.filter((p) => p.role === 'admin').length, '', 'user')}${statCard('Super Admins', admins.filter((p) => p.role === 'super_admin').length, 'Keep this number small', 'shield')}${statCard('Suspended accounts', suspended.length, '', 'lock')}</div>
      <div class="panel"><h2>Suspended accounts</h2>${table(['Name', 'Email'], suspended.map((p) => [esc(p.full_name), esc(p.email)]), 'None.')}</div>
      <div class="panel"><h2>Recent sensitive actions</h2>${table(['When', 'Action', 'Target'], audit.map((a) => [esc(fmtDate(a.created_at)), esc(a.action), `<code>${esc(String(a.target || '').slice(0, 24))}</code>`]), 'No entries yet.')}</div>`,
    });
  },
};

export const auditLogs = {
  title: 'Audit Logs', ...gate,
  async render() {
    const rows = await db.select('admin_audit_logs', { order: 'created_at.desc', limit: 200 });
    const ids = [...new Set(rows.map((r) => r.actor_id).filter(Boolean))];
    const prof = ids.length ? await db.select('profiles', { select: 'id,email', id: `in.(${ids.join(',')})` }) : [];
    const em = Object.fromEntries(prof.map((p) => [p.id, p.email]));
    return superShell({
      title: 'Audit Logs', subtitle: 'Append-only record of admin actions (latest 200).', active: '/super-admin/audit-logs',
      body: `<div class="panel">${table(['When', 'Who', 'Action', 'Target', 'Details'], rows.map((r) => [esc(fmtDate(r.created_at)), esc(em[r.actor_id] || (r.actor_id ? r.actor_id.slice(0, 8) : 'system')), esc(r.action), `<code>${esc(String(r.target || '').slice(0, 30))}</code>`, `<code>${esc(JSON.stringify(r.details).slice(0, 120))}</code>`]), 'No audit entries yet.')}</div>`,
    });
  },
};

// ------------------------------------------------------------ Backups & export
const csvCell = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; }; // blocks spreadsheet formula injection
function download(name, rows) {
  if (!rows.length) return false;
  const cols = Object.keys(rows[0]);
  const body = [cols.join(','), ...rows.map((r) => cols.map((c) => csvCell(typeof r[c] === 'object' ? JSON.stringify(r[c]) : r[c])).join(','))].join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type: 'text/csv' })); a.download = name; a.click(); URL.revokeObjectURL(a.href);
  return true;
}

export const backups = {
  title: 'Backups & Export', ...gate,
  render: () => superShell({
    title: 'Backups & Export', subtitle: 'Download records as CSV. Database backups live in your Supabase dashboard.', active: '/super-admin/backups',
    body: `<div class="panel"><h2>Export CSV</h2><div id="formMsg" aria-live="polite"></div><div class="quick">
      <button class="btn btn-outline btn-small" data-exp="profiles">Users</button><button class="btn btn-outline btn-small" data-exp="wallet_ledger">Wallet ledger</button><button class="btn btn-outline btn-small" data-exp="recharge_orders">Recharge orders</button><button class="btn btn-outline btn-small" data-exp="admin_audit_logs">Audit logs</button></div>
      <p class="hint">Exports contain personal data. Keep them private and delete them when no longer needed.</p></div>
    <div class="panel"><h2>Database backups &amp; recovery</h2><p>Open your project in the Supabase dashboard → <strong>Database → Backups</strong>. What is available (automatic daily backups, point-in-time recovery) depends on your Supabase plan, so check it before you take real money. Test a restore at least once.</p></div>`,
  }),
  mount(root) {
    root.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-exp]'); if (!b) return;
      try { const rows = await db.select(b.dataset.exp, { limit: 5000, order: 'created_at.desc' }); root.querySelector('#formMsg').innerHTML = download(`${b.dataset.exp}.csv`, rows) ? msg('ok', 'Downloaded.') : msg('info', 'Nothing to export yet.'); }
      catch (err) { root.querySelector('#formMsg').innerHTML = msg('err', friendlyError(err)); }
    });
  },
};

export const superRoutes = {
  '/super-admin': superHome, '/super-admin/admin-management': adminManagement, '/super-admin/permissions': permissionsPage,
  '/super-admin/system-settings': systemSettings, '/super-admin/providers': providers, '/super-admin/wallet': superWallet, '/super-admin/withdrawals': superWithdrawals, '/super-admin/gifts': superGifts, '/super-admin/security': security,
  '/super-admin/audit-logs': auditLogs, '/super-admin/backups': backups,
};
