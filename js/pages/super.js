import { db } from '../api.js';
import { state } from '../store.js';
import { refresh } from '../router.js';
import { esc, rupees, fmtDate, friendlyError } from '../util.js';
import { superShell, statCard, statusBadge, table, msg } from './layout.js';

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
      body: `<div class="stats">${statCard('Users', s.users, '', 'user')}${statCard('Wallet liability', rupees(s.wallet_liability_paise), 'test money', 'wallet')}${statCard('Credits', rupees(s.credits_paise), '', 'plus')}${statCard('Debits', rupees(s.debits_paise), '', 'chart')}</div>
      <div class="panel"><h2>System switches</h2><dl class="kv">
        <div><dt>Test wallet</dt><dd>${flag('system.sandbox_wallet_enabled') ? statusBadge('active') : statusBadge('closed')}</dd></div>
        <div><dt>Recharge</dt><dd>${flag('system.recharge_enabled') ? statusBadge('active') : statusBadge('closed')}</dd></div>
        <div><dt>Real online payments</dt><dd>${flag('system.real_payments_enabled') ? statusBadge('active') : statusBadge('closed')}</dd></div></dl>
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
  ['system.sandbox_wallet_enabled', 'Test wallet top-ups', 'Lets customers add simulated test money. Turn off before real money is introduced.'],
  ['system.recharge_enabled', 'Recharge orders', 'Allows customers to place recharge orders (sandbox provider).'],
  ['system.real_payments_enabled', 'Real online payments', 'DANGER: allows the payment gateway to credit real money. Keep OFF until your merchant account, KYC and wallet compliance are approved.'],
];

export const systemSettings = {
  title: 'System Settings', ...gate,
  async render() {
    const rows = await db.select('site_settings', { select: 'key,value,updated_at', key: 'like.system.*' });
    const val = (k) => rows.find((r) => r.key === k)?.value === true;
    return superShell({
      title: 'System Settings', subtitle: 'Sensitive switches. Every change is written to the audit log.', active: '/super-admin/system-settings',
      body: `<div id="formMsg" aria-live="polite"></div>${SWITCHES.map(([k, t, d]) => `<div class="panel switch ${k.endsWith('real_payments_enabled') ? 'danger' : ''}"><div><h2>${esc(t)}</h2><p>${esc(d)}</p></div><button class="btn ${val(k) ? 'btn-yellow' : 'btn-outline'}" data-key="${k}" data-to="${!val(k)}">${val(k) ? 'ON – turn off' : 'OFF – turn on'}</button></div>`).join('')}`,
    });
  },
  mount(root) {
    root.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-key]'); if (!b) return;
      const to = b.dataset.to === 'true';
      if (b.dataset.key.endsWith('real_payments_enabled') && to && !confirm('Enable REAL payments? Only do this after your gateway and compliance approvals are complete.')) return;
      try { await db.rpc('admin_update_setting', { p_key: b.dataset.key, p_value: to }); refresh(); }
      catch (err) { root.querySelector('#formMsg').innerHTML = msg('err', friendlyError(err)); }
    });
  },
};

// ------------------------------------------------------------ API providers
export const providers = {
  title: 'API Providers', ...gate,
  render: () => superShell({
    title: 'API Provider Management', subtitle: 'Recharge and payment providers.', active: '/super-admin/providers',
    body: `<div class="notice notice-warn" role="note"><strong>No live provider is connected.</strong> All recharges currently go to the built-in <strong>sandbox</strong>, which never contacts a real operator.</div>
    <div class="panel"><h2>Current setup</h2><dl class="kv"><div><dt>Recharge provider</dt><dd>Sandbox (built-in)</dd></div><div><dt>Payment gateway</dt><dd>Razorpay adapter written, not connected</dd></div><div><dt>Mode</dt><dd>Test</dd></div></dl></div>
    <div class="panel"><h2>Where credentials go</h2><p>API keys are <strong>never</strong> typed into this website or stored in the browser. They are stored as encrypted secrets on the server (Supabase Edge Function secrets) and used only by server code.</p>
      <ul><li><code>RAZORPAY_KEY_ID</code>, <code>RAZORPAY_KEY_SECRET</code>, <code>RAZORPAY_WEBHOOK_SECRET</code> – payment gateway</li><li>Recharge provider key / base URL – added when a provider is chosen and approved</li></ul></div>
    <div class="panel"><h2>Before going live</h2><ol><li>Choose and onboard an authorised recharge / BBPS provider (business KYC needed).</li><li>Open an approved payment gateway merchant account.</li><li>Confirm wallet compliance with your legal / RBI adviser.</li><li>Add secrets, run sandbox tests, then switch on real payments in System Settings.</li></ol></div>`,
  }),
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
  '/super-admin/system-settings': systemSettings, '/super-admin/providers': providers, '/super-admin/security': security,
  '/super-admin/audit-logs': auditLogs, '/super-admin/backups': backups,
};
