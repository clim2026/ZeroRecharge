import { db } from '../api.js';
import { refresh } from '../router.js';
import { esc, rupees, fmtDate, friendlyError } from '../util.js';
import { superShell, statCard, statusBadge, table, msg } from './layout.js';

// Super Admin → Surprise Gifts: rules, recharge plans (entered from the operator's real list), wheel questions, reports.
const DEFAULTS = { enabled: false, expiry_days: 30, max_amount_paise: 100000, max_per_user_per_day: 5, max_gifts_per_day: 1000, photos_enabled: true, wheel_enabled: true };

export const superGifts = {
  title: 'Surprise Gifts', guard: 'super',
  async render() {
    const [set, plans, qs, rep] = await Promise.all([
      db.select('site_settings', { key: 'eq.system.gift_rules' }).catch(() => []),
      db.select('gift_plans', { order: 'operator.asc,amount_paise.asc' }).catch(() => []),
      db.select('gift_questions', { order: 'sort.asc' }).catch(() => []),
      db.rpc('admin_gift_report').catch(() => ({ counts: {}, recent: [] })),
    ]);
    const r = { ...DEFAULTS, ...(set[0]?.value || {}) };
    const chk = (n, label, v) => `<label class="check"><input type="checkbox" name="${n}" ${v ? 'checked' : ''}><span>${label}</span></label>`;
    const f = (n, label, v, hint = '') => `<div class="field"><label>${label}</label><input name="${n}" value="${esc(v ?? '')}">${hint ? `<span class="hint">${hint}</span>` : ''}</div>`;
    return superShell({
      title: 'Surprise Gifts', subtitle: 'Control the gift system. Real recharge gifts need the recharge connector in API Connectors.', active: '/super-admin/gifts',
      body: `<div id="formMsg" aria-live="polite"></div>
      <div class="stats">${statCard('Waiting to be opened', rep.counts.active || 0, `${rupees(rep.reserved_paise || 0)} reserved`, 'gift')}${statCard('Recharge in progress', rep.counts.processing || 0, '', 'clock')}${statCard('Recharge sent', rep.counts.claimed || 0, rupees(rep.claimed_paise || 0), 'check')}${statCard('Failed / expired / cancelled', (rep.counts.failed || 0) + (rep.counts.expired || 0) + (rep.counts.cancelled || 0), 'money returned to senders', 'close')}</div>
      <form class="panel" id="ruleForm" novalidate><h2>Gift rules</h2>
        ${chk('enabled', 'Surprise gift system is ON', r.enabled)}
        ${f('expiry_days', 'Gift expires after (days)', r.expiry_days)}${f('max_amount', 'Maximum gift amount (₹)', r.max_amount_paise / 100)}
        ${f('per_user', 'Maximum gifts per customer per day', r.max_per_user_per_day)}${f('per_day', 'Maximum gifts on the whole site per day', r.max_gifts_per_day)}
        ${f('campaign_start', 'Campaign starts (YYYY-MM-DD, optional)', r.campaign_start || '')}${f('campaign_end', 'Campaign ends (YYYY-MM-DD, optional)', r.campaign_end || '')}
        ${chk('photos_enabled', 'Allow memory photos', r.photos_enabled)}${chk('wheel_enabled', 'Allow the question wheel', r.wheel_enabled)}
        <p class="hint">Refund policy: if a gift is cancelled, expires unopened, or the recharge definitively fails, the money returns to the sender’s wallet (once). A pending recharge is never refunded or repeated until the provider result is known.</p>
        <button class="btn btn-primary btn-small" type="submit">Save rules</button> <button class="btn btn-outline btn-small" type="button" id="expireNow">Release expired gifts now</button></form>
      <div class="panel"><h2>Recharge plans people can gift</h2>
        <p>Enter plans exactly as the operator publishes them. The site never invents plans, and live plan fetching from the provider is not available in this version.</p>
        ${table(['Operator', 'Amount', 'Validity', 'Data', 'Calls', 'Other', 'Active', ''], plans.map((p) => [esc(p.operator), rupees(p.amount_paise), esc(p.validity || ''), esc(p.data_benefit || ''), esc(p.calling_benefit || ''), esc(p.other_benefit || ''), p.is_active ? statusBadge('active') : statusBadge('closed'), `<button class="btn btn-outline btn-small" data-plan="${esc(p.id)}" data-to="${!p.is_active}">${p.is_active ? 'Turn off' : 'Turn on'}</button>`]), 'No plans yet. Add one below.')}
        <form id="planForm" novalidate style="margin-top:14px"><h3>Add a plan</h3>
          ${f('operator', 'Operator (same name as in the recharge connector, e.g. Jio)', '')}${f('amount', 'Amount (₹)', '')}${f('validity', 'Validity (e.g. 28 days)', '')}${f('data', 'Data benefit', '')}${f('calls', 'Calling benefit', '')}${f('other', 'Other benefits', '')}
          <button class="btn btn-primary btn-small" type="submit">Add plan</button></form></div>
      <div class="panel"><h2>Wheel questions</h2>${table(['Question', 'Active', ''], qs.map((q) => [esc(q.text), q.is_active ? statusBadge('active') : statusBadge('closed'), `<button class="btn btn-outline btn-small" data-q="${esc(q.id)}" data-to="${!q.is_active}">${q.is_active ? 'Turn off' : 'Turn on'}</button>`]), 'No questions.')}
        <form id="qForm" novalidate style="margin-top:14px"><div class="field"><label>New question</label><input name="text" maxlength="150"></div><button class="btn btn-primary btn-small" type="submit">Add question</button></form></div>
      <div class="panel"><h2>Gift cards &amp; other gifts</h2><p>No authorised gift-card provider is connected, so gift cards are <strong>not offered</strong> to customers. Recharge is the only gift.</p></div>
      <div class="panel"><h2>Recent gifts</h2>${table(['Date', 'Sender', 'To', 'Gift', 'Status', 'Recharge'], (rep.recent || []).map((g) => [esc(fmtDate(g.created_at)), esc(g.sender || ''), esc(g.recipient_name), `${esc(g.operator)} ${rupees(g.amount_paise)}${g.is_test ? ' <span class="badge badge-muted">test</span>' : ''}`, esc(g.status), esc(g.recharge_status || '–')]), 'No gifts yet.')}</div>`,
    });
  },
  mount(root) {
    const out = root.querySelector('#formMsg'); const say = (t, x) => { out.innerHTML = msg(t, x); out.scrollIntoView({ block: 'nearest' }); };
    const run = async (fn, ok) => { try { await fn(); say('ok', ok); setTimeout(refresh, 800); } catch (e) { say('err', friendlyError(e)); } };
    const rf = root.querySelector('#ruleForm');
    rf.addEventListener('submit', (e) => {
      e.preventDefault(); const n = (k) => rf.elements[k].value.trim();
      const v = { enabled: rf.enabled.checked, expiry_days: parseInt(n('expiry_days'), 10), max_amount_paise: Math.round(Number(n('max_amount')) * 100), max_per_user_per_day: parseInt(n('per_user'), 10), max_gifts_per_day: parseInt(n('per_day'), 10), photos_enabled: rf.photos_enabled.checked, wheel_enabled: rf.wheel_enabled.checked };
      if (n('campaign_start')) v.campaign_start = n('campaign_start'); if (n('campaign_end')) v.campaign_end = n('campaign_end');
      if (!(v.expiry_days >= 1 && v.expiry_days <= 365) || !(v.max_amount_paise >= 1000 && v.max_amount_paise <= 500000) || !(v.max_per_user_per_day >= 1) || !(v.max_gifts_per_day >= 1)) return say('err', 'Check the numbers: expiry 1–365 days, amount ₹10–₹5,000, limits at least 1.');
      if ((v.campaign_start && !/^\d{4}-\d{2}-\d{2}$/.test(v.campaign_start)) || (v.campaign_end && !/^\d{4}-\d{2}-\d{2}$/.test(v.campaign_end))) return say('err', 'Dates must look like 2027-01-01.');
      if (v.enabled && !confirm('Turn gifts ON? Customers can then reserve wallet money for recharge gifts.')) return;
      run(() => db.rpc('admin_update_setting', { p_key: 'system.gift_rules', p_value: v }), 'Rules saved.');
    });
    root.querySelector('#expireNow').addEventListener('click', () => run(async () => { await db.rpc('admin_expire_gifts'); }, 'Expired gifts released.'));
    root.querySelector('#planForm').addEventListener('submit', (e) => {
      e.preventDefault(); const f = e.target; const amt = Math.round(Number(f.amount.value) * 100); const op = f.operator.value.trim();
      if (op.length < 2 || !(amt >= 1000 && amt <= 500000)) return say('err', 'Write the operator and an amount between ₹10 and ₹5,000.');
      run(() => db.insert('gift_plans', { operator: op, amount_paise: amt, validity: f.validity.value.trim() || null, data_benefit: f.data.value.trim() || null, calling_benefit: f.calls.value.trim() || null, other_benefit: f.other.value.trim() || null }), 'Plan added.');
    });
    root.querySelector('#qForm').addEventListener('submit', (e) => { e.preventDefault(); const t = e.target.text.value.trim(); if (t.length < 3) return say('err', 'Write the question.'); run(() => db.insert('gift_questions', { text: t }), 'Question added.'); });
    root.addEventListener('click', (e) => {
      const p = e.target.closest('[data-plan]'); const q = e.target.closest('[data-q]');
      if (p) run(() => db.update('gift_plans', { id: `eq.${p.dataset.plan}` }, { is_active: p.dataset.to === 'true' }), 'Updated.');
      if (q) run(() => db.update('gift_questions', { id: `eq.${q.dataset.q}` }, { is_active: q.dataset.to === 'true' }), 'Updated.');
    });
  },
};
