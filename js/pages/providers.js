import { db, callFunction } from '../api.js';
import { refresh } from '../router.js';
import { esc, rupees, fmtDate, friendlyError } from '../util.js';
import { superShell, statCard, statusBadge, table, msg } from './layout.js';

// Super Admin: connect the payment gateway and the recharge provider WITHOUT editing code.
// Secrets typed here go straight to the server (encrypted Vault) and are never shown again.
// Every check is repeated on the server; this page is only the control panel.

const admin = (action, extra = {}) => callFunction('zr/admin', { action, ...extra });
let last = null; // latest data loaded by render(), used by the edit buttons

const RECHARGE_TEMPLATE = {
  auth: { type: 'header', name: 'Authorization', value: 'Bearer {{api_key}}' },
  recharge: { method: 'POST', path: '/recharge', content_type: 'json', body: { mobile: '{{target}}', operator: '{{operator_code}}', circle: '{{circle_code}}', amount: '{{amount_rupees}}', client_ref: '{{order_id}}' } },
  status: { method: 'GET', path: '/status', query: { client_ref: '{{order_id}}' } },
  balance: { method: 'GET', path: '/balance', value_path: 'data.balance' },
  response: { status_path: 'status', ref_path: 'txn_id', message_path: 'message', success_values: ['SUCCESS'], failed_values: ['FAILED'], pending_values: ['PENDING'] },
  operators: { Jio: 'JIO', Airtel: 'AIRTEL', Vi: 'VI', BSNL: 'BSNL' },
  services: ['mobile_prepaid', 'dth'],
  webhook: { mode: 'token', order_ref_path: 'client_ref' },
};

const badge = (t, kind) => `<span class="badge badge-${kind}">${esc(t)}</span>`;
const modeBadge = (m) => badge(m === 'live' ? 'LIVE (real money)' : 'sandbox', m === 'live' ? 'err' : 'muted');
const checkBadge = (c) => (c.last_check_ok === true ? badge('connected', 'ok') : c.last_check_ok === false ? badge('failed', 'err') : badge('not tested', 'muted'));

function card(c, base) {
  const hook = `${base}/${c.kind === 'payment' ? 'payment-webhook' : 'recharge-webhook'}?c=${c.id}`;
  const secrets = (c.secret_names || []).length ? c.secret_names.map((s) => `<code>${esc(s)}</code>`).join(' ') : 'none yet';
  return `<div class="panel conn" data-id="${esc(c.id)}">
    <h3>${esc(c.name)} ${c.is_enabled ? badge('ENABLED', 'ok') : badge('disabled', 'muted')} ${modeBadge(c.mode)} ${checkBadge(c)}</h3>
    <dl class="kv">
      <div><dt>Type</dt><dd>${c.adapter === 'razorpay' ? 'Razorpay payment gateway' : 'Generic REST recharge API'}</dd></div>
      <div><dt>Secrets stored (hidden)</dt><dd>${secrets}</dd></div>
      <div><dt>Last test</dt><dd>${c.last_check_at ? esc(fmtDate(c.last_check_at)) + ' – ' + esc(c.last_check_msg || '') : 'never'}</dd></div>
    </dl>
    <div class="field"><label>Webhook URL (give this to the provider)</label><input readonly value="${esc(hook)}" onclick="this.select()"></div>
    <div class="quick">
      <button class="btn btn-outline btn-small" data-act="test" data-id="${esc(c.id)}">Test connection</button>
      <button class="btn ${c.is_enabled ? 'btn-outline' : 'btn-primary'} btn-small" data-act="${c.is_enabled ? 'disable' : 'enable'}" data-id="${esc(c.id)}">${c.is_enabled ? 'Disable' : 'Enable'}</button>
      <button class="btn btn-outline btn-small" data-act="edit" data-id="${esc(c.id)}">Edit</button>
      <button class="btn btn-outline btn-small" data-act="delete" data-id="${esc(c.id)}">Delete</button>
    </div></div>`;
}

const secretField = (name, label, hint = '') => `<div class="field"><label for="s_${name}">${label}</label><input id="s_${name}" data-secret="${name}" type="password" autocomplete="new-password" placeholder="leave blank to keep the saved value">${hint ? `<span class="hint">${hint}</span>` : ''}</div>`;

export const providers = {
  title: 'API Connectors', guard: 'super',
  async render() {
    let d;
    try { d = await admin('list'); } catch (e) { return superShell({ title: 'API Connectors', active: '/super-admin/providers', body: msg('err', 'Could not load connectors. ' + friendlyError(e)) }); }
    last = d;
    const pending = await db.select('recharge_orders', { status: 'eq.pending', is_test: 'eq.false', order: 'created_at.asc', limit: 50 }).catch(() => []);
    const pay = d.connectors.filter((c) => c.kind === 'payment');
    const rc = d.connectors.filter((c) => c.kind === 'recharge');
    const payLive = pay.find((c) => c.is_enabled && c.mode === 'live');
    const rcOn = rc.find((c) => c.is_enabled);
    const checks = [
      [!!payLive, 'A payment gateway connector is enabled in LIVE mode'],
      [!rcOn || rcOn.mode === 'live', 'The recharge connector (if any) is in LIVE mode'],
      [d.pending_test_orders === 0, `No pending test recharge orders (${d.pending_test_orders} now)`],
    ];
    return superShell({
      title: 'API Connectors', subtitle: 'Connect the payment gateway and the recharge provider. No code needed.', active: '/super-admin/providers',
      body: `<div id="formMsg" aria-live="polite"></div>
      <div class="panel ${d.live ? '' : 'switch'}"><div><h2>Platform mode: ${d.live ? badge('LIVE – real money', 'err') : badge('TEST', 'warn')}</h2>
        ${d.live ? '<p>Customers can add and spend real money. Use the kill switch if something goes wrong; money already in wallets stays safe, spending simply stops.</p>'
        : `<p>Customers only see test money until you go live. Going live <strong>erases all remaining test money</strong> from wallets so it can never buy a real recharge.</p>
        <ul class="checks">${checks.map(([ok, t]) => `<li>${ok ? '✅' : '⬜'} ${esc(t)}</li>`).join('')}</ul>
        <label class="check"><input type="checkbox" id="c1"><span>I hold the business authorisation or authorised-provider arrangement required to accept customer money and keep wallet balances.</span></label>
        <label class="check"><input type="checkbox" id="c2"><span>The payment gateway and recharge provider have approved my business (KYC complete).</span></label>
        <label class="check"><input type="checkbox" id="c3"><span>Terms, Privacy and Refund pages have been reviewed by a qualified adviser.</span></label>`}</div>
        ${d.live ? '<button class="btn btn-outline" data-act="gotest">Kill switch – back to TEST</button>' : `<button class="btn btn-yellow" data-act="golive" ${checks.every(([ok]) => ok) ? '' : 'disabled'}>Go live</button>`}</div>

      <h2 class="h-sec">Payment gateway (Razorpay)</h2>
      ${pay.map((c) => card(c, d.webhook_base)).join('') || '<div class="empty">No payment gateway connected yet.</div>'}
      <form class="panel" id="payForm" novalidate><h3 id="payTitle">Add payment gateway</h3><input type="hidden" name="id">
        <div class="field"><label for="pn">Name</label><input id="pn" name="name" value="Razorpay" maxlength="60" required></div>
        <div class="field"><label for="pm">Mode</label><select id="pm" name="mode"><option value="sandbox">Sandbox (Razorpay test keys, rzp_test_…)</option><option value="live">Live (real money, rzp_live_…)</option></select></div>
        ${secretField('key_id', 'Key ID', 'Starts with rzp_test_ or rzp_live_')}
        ${secretField('key_secret', 'Key Secret')}
        ${secretField('webhook_secret', 'Webhook secret', 'Create it in Razorpay → Settings → Webhooks, with events payment.captured and order.paid. Required for live mode.')}
        <button class="btn btn-primary btn-small" type="submit">Save gateway</button> <button class="btn btn-outline btn-small" type="reset" data-act="resetpay">Clear</button></form>

      <h2 class="h-sec">Recharge provider (REST API)</h2>
      ${rc.map((c) => card(c, d.webhook_base)).join('') || '<div class="empty">No recharge provider connected yet.</div>'}
      <form class="panel" id="rcForm" novalidate><h3 id="rcTitle">Add recharge provider</h3><input type="hidden" name="id">
        <div class="field"><label for="rn">Provider name</label><input id="rn" name="name" maxlength="60" required placeholder="e.g. the provider's name"></div>
        <div class="field"><label for="rm">Mode</label><select id="rm" name="mode"><option value="sandbox">Sandbox / test API</option><option value="live">Live (real recharges)</option></select></div>
        <div class="field"><label for="rb">API base URL (https)</label><input id="rb" name="base_url" placeholder="https://api.provider.example" required></div>
        ${secretField('api_key', 'API key / token', 'Used as {{api_key}} in the settings below')}
        ${secretField('api_secret', 'API secret (if the provider gives one)', 'Used as {{api_secret}}')}
        ${secretField('webhook_token', 'Webhook token (if the provider calls back)', 'The provider must send it back as ?k=… on the webhook URL')}
        <div class="field"><label for="rcfg">API mapping (JSON)</label><textarea id="rcfg" name="config" rows="18" spellcheck="false" style="font-family:monospace;font-size:.85rem">${esc(JSON.stringify(RECHARGE_TEMPLATE, null, 2))}</textarea>
          <span class="hint"><strong>This is an example layout only.</strong> Copy the endpoint paths, field names and status words from your provider's documentation. Placeholders you can use: <code>{{target}}</code> <code>{{operator_code}}</code> <code>{{circle_code}}</code> <code>{{amount_rupees}}</code> <code>{{amount_paise}}</code> <code>{{order_id}}</code> <code>{{service_code}}</code> <code>{{api_key}}</code> <code>{{api_secret}}</code>. Unknown status words are treated as PENDING, never as success.</span></div>
        <button class="btn btn-primary btn-small" type="submit">Save recharge provider</button> <button class="btn btn-outline btn-small" type="button" data-act="resettpl">Reset example</button></form>

      <div class="panel"><h2>Live recharge orders waiting for a result (${pending.length})</h2>
        <p>The system re-checks pending orders when customers open their history. You can also check now. If a provider confirms by other means, resolve the order here – a reason is required and the action is audited.</p>
        <button class="btn btn-outline btn-small" data-act="reconcile">Check all pending now</button>
        ${table(['Date', 'Service', 'Target', 'Amount', 'Provider status', 'Action'], pending.map((o) => [esc(fmtDate(o.created_at)), esc(o.service.replace(/_/g, ' ')), esc(o.target), rupees(o.amount_paise), esc(o.provider_status || (o.dispatched_at ? 'waiting' : 'not sent yet')),
          `<button class="btn btn-outline btn-small" data-act="resolve" data-id="${esc(o.id)}" data-out="successful">Mark successful</button> <button class="btn btn-outline btn-small" data-act="resolve" data-id="${esc(o.id)}" data-out="failed">Fail &amp; refund</button>`]), 'Nothing is waiting.')}</div>

      <div class="panel"><h2>Recent webhook calls</h2>${table(['When', 'Source', 'Result'], d.events.map((e) => [esc(fmtDate(e.created_at)), esc(e.source.split(':')[0]), esc(e.result || '')]), 'No webhook calls yet.')}</div>`,
    });
  },
  mount(root) {
    const out = root.querySelector('#formMsg');
    const say = (type, text) => { out.innerHTML = msg(type, text); out.scrollIntoView({ block: 'nearest' }); };
    const run = async (fn, okText) => { try { const r = await fn(); if (okText) say('ok', typeof okText === 'function' ? okText(r) : okText); setTimeout(refresh, 900); } catch (e) { say('err', explain(e)); } };
    const explain = (e) => ({ key_mode_mismatch: 'The key type does not match the selected mode (rzp_test_ = sandbox, rzp_live_ = live).', disable_before_changing_mode: 'Disable the connector before changing its mode.', run_connection_test_first: 'Click “Test connection” first – it must succeed.', fix_connection_test_first: 'The last connection test failed. Fix the details and test again.', connector_incomplete: 'Key ID and Key Secret must be saved first.', webhook_secret_required_for_live: 'Save the webhook secret before enabling live mode.', response_mapping_required: 'The mapping needs response.status_path, success_values and failed_values.', recharge_path_required: 'The mapping needs recharge.path starting with “/”.', https_required: 'The base URL must start with https://', host_not_allowed: 'That address is not allowed (use a normal public https domain name).', invalid_json: 'The mapping is not valid JSON.', disable_first: 'Disable the connector before deleting it.', use_go_live_flow: 'Use the Go live button.', resolve_pending_test_orders_first: 'Resolve the pending TEST recharge orders first (Admin → Recharges).', live_payment_connector_required: 'Enable a LIVE payment gateway first.', recharge_connector_must_be_live: 'The enabled recharge connector must be in LIVE mode.', confirmation_required: 'Tick all three confirmations.', reason_required: 'Please write a reason (at least 5 characters).' }[(e.message || '').trim()] || friendlyError(e));
    const secretsOf = (form) => Object.fromEntries([...form.querySelectorAll('[data-secret]')].map((i) => [i.dataset.secret, i.value.trim()]).filter(([, v]) => v));
    const clearSecrets = (form) => form.querySelectorAll('[data-secret]').forEach((i) => { i.value = ''; });

    const payForm = root.querySelector('#payForm'); const rcForm = root.querySelector('#rcForm');
    payForm.addEventListener('submit', (e) => { e.preventDefault(); run(async () => { const r = await admin('save', { id: payForm.id.value || undefined, kind: 'payment', adapter: 'razorpay', name: payForm.name.value, mode: payForm.mode.value, secrets: secretsOf(payForm) }); clearSecrets(payForm); return r; }, 'Gateway saved. Click “Test connection”, then Enable.'); });
    rcForm.addEventListener('submit', (e) => {
      e.preventDefault(); let config; try { config = JSON.parse(rcForm.config.value); } catch { return say('err', explain({ message: 'invalid_json' })); }
      run(async () => { const r = await admin('save', { id: rcForm.id.value || undefined, kind: 'recharge', adapter: 'generic_rest', name: rcForm.name.value, mode: rcForm.mode.value, base_url: rcForm.base_url.value.trim(), config, secrets: secretsOf(rcForm) }); clearSecrets(rcForm); return r; }, 'Provider saved. Click “Test connection”, then Enable.');
    });

    root.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-act]'); if (!b) return; const id = b.dataset.id; const act = b.dataset.act;
      if (act === 'test') { b.disabled = true; say('info', 'Testing…'); return run(() => admin('test', { id }), (r) => (r.ok === true ? '✅ ' : r.ok === false ? '❌ ' : 'ℹ️ ') + r.message); }
      if (act === 'enable') return run(() => admin('set_enabled', { id, enabled: true }), 'Enabled.');
      if (act === 'disable') return run(() => admin('set_enabled', { id, enabled: false }), 'Disabled.');
      if (act === 'delete') { if (!confirm('Delete this connector and its saved secrets?')) return; return run(() => admin('delete', { id }), 'Deleted.'); }
      if (act === 'edit') {
        const c = last.connectors.find((x) => x.id === id); if (!c) return;
        const f = c.kind === 'payment' ? payForm : rcForm;
        f.id.value = c.id; f.name.value = c.name; f.mode.value = c.mode;
        if (c.kind === 'recharge') { f.base_url.value = c.base_url || ''; f.config.value = JSON.stringify(c.config || {}, null, 2); }
        root.querySelector(c.kind === 'payment' ? '#payTitle' : '#rcTitle').textContent = `Editing: ${c.name}`;
        f.scrollIntoView({ behavior: 'smooth', block: 'center' }); return;
      }
      if (act === 'resettpl') { rcForm.config.value = JSON.stringify(RECHARGE_TEMPLATE, null, 2); return; }
      if (act === 'reconcile') return run(() => callFunction('zr/recharge', { action: 'reconcile' }), (r) => `Checked ${r.scanned} pending order(s): ${r.resolved} resolved.`);
      if (act === 'resolve') {
        const reason = prompt(b.dataset.out === 'failed' ? 'Reason for failing this order (the customer will be refunded):' : 'Reason / how did you confirm it succeeded?');
        if (reason === null) return;
        return run(() => db.rpc('admin_resolve_pending_recharge', { p_order: id, p_outcome: b.dataset.out, p_ref: null, p_reason: reason }), 'Order updated.');
      }
      if (act === 'golive') {
        if (!['c1', 'c2', 'c3'].every((k) => root.querySelector('#' + k).checked)) return say('err', explain({ message: 'confirmation_required' }));
        if (!confirm('GO LIVE with real money?\n\nAll remaining TEST money in wallets will be erased. This is recorded in the audit log.')) return;
        return run(() => db.rpc('admin_go_live', { p_confirm: { authorised: true, kyc: true, legal: true } }), (r) => `Platform is LIVE. Test balances cleared for ${r.test_balances_cleared} customer(s).`);
      }
      if (act === 'gotest') { if (!confirm('Switch the platform back to TEST mode? Real payments and real recharges will stop immediately.')) return; return run(() => db.rpc('admin_go_test'), 'Back in TEST mode.'); }
    });
  },
};

// ------------------------------------------------------------ Platform wallet (main account)
export const superWallet = {
  title: 'Platform Wallet', guard: 'super',
  async render() {
    const [s, ledger] = await Promise.all([db.rpc('super_wallet_summary'), db.select('wallet_ledger', { order: 'created_at.desc', limit: 50 })]);
    return superShell({
      title: 'Platform Wallet', subtitle: 'The main account view: all customer money, in and out. Real and test money are kept apart.', active: '/super-admin/wallet',
      body: `${s.live ? '' : '<div class="notice notice-warn" role="note"><strong>Platform is in TEST mode.</strong> No real money has moved. Numbers marked real will stay at zero until you go live.</div>'}
      <div class="stats">
        ${statCard('Customer wallet balances', rupees(s.customer_balances_paise), `${s.wallets} wallet(s) – owed to customers${s.live ? '' : ' (test money)'}`, 'wallet')}
        ${statCard('Real money received', rupees(s.real_topups_paise), `${s.payments_paid} confirmed payment(s)`, 'plus')}
        ${statCard('Spent on recharges', rupees(s.real_recharge_spend_paise), 'real, debited from wallets', 'phone')}
        ${statCard('Refunded to wallets', rupees(s.real_refunds_paise), 'failed recharges', 'refresh')}
        ${statCard('Recharges waiting', rupees(s.real_pending_paise), `${s.real_pending_count} pending order(s)`, 'clock')}
        ${statCard('Test money issued', rupees(s.test_credits_paise), 'never real', 'info')}
      </div>
      <div class="panel"><h2>How money moves</h2><ul><li><strong>In:</strong> customers pay through the gateway; the wallet is credited only after the server verifies the payment.</li><li><strong>Out:</strong> a successful recharge keeps the debit; a failed one is reversed to the customer's wallet automatically.</li><li>Paying out to bank accounts is not part of this system.</li><li>Your provider balance is shown when you click “Test connection” on the recharge connector.</li></ul></div>
      <div class="panel"><h2>Latest ledger entries (all customers)</h2>${table(['Date', 'Type', 'Amount', 'Balance after', 'Status'], ledger.map((l) => [esc(fmtDate(l.created_at)), esc(l.entry_type.replace(/_/g, ' ')) + (l.is_test ? ' <span class="badge badge-muted">test</span>' : ''), `<span class="${l.direction === 'credit' ? 'pos' : 'neg'}">${l.direction === 'credit' ? '+' : '-'}${rupees(l.amount_paise)}</span>`, rupees(l.balance_after_paise), statusBadge(l.status)]), 'No ledger entries yet.')}</div>`,
    });
  },
};

// ------------------------------------------------------------ Withdrawals (Super Admin pays, then records the bank reference)
export const superWithdrawals = {
  title: 'Withdrawals', guard: 'super',
  async render() {
    const rows = await db.select('withdrawal_requests', { order: 'created_at.desc', limit: 100 });
    const open = rows.filter((r) => r.status === 'requested');
    return superShell({
      title: 'Withdrawals', subtitle: 'Customer requests to move wallet money to a bank account.', active: '/super-admin/withdrawals',
      body: `<div id="formMsg" aria-live="polite"></div>
      <div class="panel"><h2>How it works</h2><ol><li>The amount is already held from the customer's wallet.</li><li>Check the bank details, pay the customer yourself from your bank or gateway dashboard, then click <strong>Mark paid</strong> and enter the bank reference (UTR).</li><li>If you cannot pay, click <strong>Reject</strong> with a reason and the money returns to the wallet.</li></ol>
      <p class="hint">Bank details are private: only you and the customer can see them. Pay only to the account holder named by the customer.</p></div>
      <div class="panel"><h2>Waiting for payment (${open.length})</h2>${table(['Date', 'Amount', 'Holder', 'Account', 'IFSC', 'Action'], open.map((r) => [esc(fmtDate(r.created_at)), rupees(r.amount_paise), esc(r.holder_name), `<code>${esc(r.account_number)}</code>`, `<code>${esc(r.ifsc)}</code>`, `<button class="btn btn-primary btn-small" data-wd="${esc(r.id)}" data-out="paid">Mark paid</button> <button class="btn btn-outline btn-small" data-wd="${esc(r.id)}" data-out="rejected">Reject</button>`]), 'No requests waiting.')}</div>
      <div class="panel"><h2>History</h2>${table(['Date', 'Amount', 'Holder', 'Status', 'Reference / reason'], rows.filter((r) => r.status !== 'requested').map((r) => [esc(fmtDate(r.created_at)), rupees(r.amount_paise), esc(r.holder_name), statusBadge(r.status === 'paid' ? 'successful' : r.status === 'rejected' ? 'failed' : 'closed') + ' ' + esc(r.status), esc(r.payout_ref || r.note || '')]), 'Nothing yet.')}</div>`,
    });
  },
  mount(root) {
    const out = root.querySelector('#formMsg');
    root.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-wd]'); if (!b) return;
      const paid = b.dataset.out === 'paid';
      const v = prompt(paid ? 'Bank reference (UTR) of your payment:' : 'Reason for rejecting (shown to the customer):'); if (v === null) return;
      try { await db.rpc('admin_resolve_withdrawal', { p_id: b.dataset.wd, p_outcome: b.dataset.out, p_ref: paid ? v : null, p_reason: paid ? null : v }); refresh(); }
      catch (err) { out.innerHTML = msg('err', friendlyError(err)); }
    });
  },
};
