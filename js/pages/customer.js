import { icon } from '../icons.js';
import { db, callFunction } from '../api.js';
import { state, loadMe } from '../store.js';
import { go, refresh } from '../router.js';
import { esc, rupees, toPaise, fmtDate, uuid, friendlyError } from '../util.js';
import { userShell, statCard, statusBadge, table, msg } from './layout.js';

const uid = () => state.user.id;
const SITE_URL = () => location.origin + location.pathname;
const TEST_HTML = `<div class="notice notice-warn" role="note"><strong>TEST MODE.</strong> The platform is not live yet, so wallet money here is test money. Nothing real is charged or recharged.</div>`;
const liveFlag = async () => { try { return (await db.rpc('payment_options')).live === true; } catch { return false; } };
const note = async () => ((await liveFlag()) ? '' : TEST_HTML);

async function wallet() {
  const rows = await db.select('wallet_accounts', { user_id: `eq.${uid()}` });
  return rows?.[0]?.balance_paise ?? 0;
}

// ---------------------------------------------------------------- Dashboard
export const dashboard = {
  title: 'Dashboard', guard: 'auth',
  async render() {
    const [bal, orders, ledger, refs, unread, orderCount] = await Promise.all([
      wallet(),
      db.select('recharge_orders', { order: 'created_at.desc', limit: 5, user_id: `eq.${uid()}` }),
      db.select('wallet_ledger', { order: 'created_at.desc', limit: 5, user_id: `eq.${uid()}` }),
      db.select('referrals', { select: 'status', referrer_id: `eq.${uid()}` }),
      db.count('notifications', { user_id: `eq.${uid()}`, is_read: 'eq.false' }),
      db.count('recharge_orders', { user_id: `eq.${uid()}` }),
    ]);
    const verified = refs.filter((r) => r.status === 'verified').length;
    const name = esc((state.profile?.full_name || '').split(' ')[0] || 'there');
    const recent = [
      ...orders.map((o) => ({ t: o.created_at, a: `${esc(o.operator)} ${o.service === 'dth' ? 'DTH' : 'Recharge'} – ${esc(o.target)}`, v: '-' + rupees(o.amount_paise), s: statusBadge(o.status) })),
      ...ledger.filter((l) => l.entry_type !== 'recharge_debit').map((l) => ({ t: l.created_at, a: l.entry_type.replace(/_/g, ' '), v: (l.direction === 'credit' ? '+' : '-') + rupees(l.amount_paise), s: statusBadge(l.status) })),
    ].sort((a, b) => new Date(b.t) - new Date(a.t)).slice(0, 6);

    return userShell({
      title: `Welcome back, ${name}!`, subtitle: 'Everything below comes from your own account records.', active: '/dashboard',
      body: `${await note()}
      <div class="wallet-card"><div><span class="wc-label">Wallet Balance</span><div class="wc-amt">${rupees(bal)}</div></div><a class="btn btn-yellow btn-small" href="#/wallet/add-money">Add Money</a></div>
      <div class="stats">
        ${statCard('Total recharges', orderCount, '', 'phone')}
        ${statCard('Verified referrals', `${verified} / 10`, `${refs.length} invited`, 'share')}
        ${statCard('Free recharges', `<a href="#/referral/progress">View</a>`, 'Invite friends who add money', 'gift')}
        ${statCard('Unread notifications', unread, '<a href="#/notifications">Open</a>', 'info')}
      </div>
      <div class="panel"><h2>Quick actions</h2><div class="quick">
        <a class="btn btn-primary btn-small" href="#/recharge/mobile">${icon('phone')} Mobile Recharge</a>
        <a class="btn btn-primary btn-small" href="#/recharge/dth">${icon('dish')} DTH Recharge</a>
        <a class="btn btn-outline btn-small" href="#/referral/code">${icon('share')} Refer a friend</a>
        <a class="btn btn-outline btn-small" href="#/support/new-ticket">${icon('headset')} Get help</a></div></div>
      <div class="panel"><h2>Recent activity</h2>${table(['Date', 'Activity', 'Amount', 'Status'], recent.map((r) => [esc(fmtDate(r.t)), r.a, r.v, r.s]), 'No activity yet. Add test money and try a recharge.')}</div>`,
    });
  },
};

// ---------------------------------------------------------------- Wallet
export const walletHome = {
  title: 'Wallet', guard: 'auth',
  async render() {
    const [bal, orders] = await Promise.all([wallet(), db.select('recharge_orders', { select: 'status', user_id: `eq.${uid()}` })]);
    const c = (s) => orders.filter((o) => o.status === s).length;
    const reservedGifts = (await db.rpc('my_gifts').catch(() => [])).filter((g) => g.status === 'active').reduce((a, g) => a + g.amount_paise, 0);
    return userShell({
      title: 'Your Wallet', subtitle: 'Secure, Fast & Reliable Transactions.', active: '/wallet',
      body: `${await note()}
      <div class="wallet-card"><div><span class="wc-label">Available balance</span><div class="wc-amt">${rupees(bal)}</div></div><a class="btn btn-yellow btn-small" href="#/wallet/add-money">Add Money</a></div>
      ${reservedGifts ? `<div class="notice notice-info" role="note">Reserved for unopened gifts: <strong>${rupees(reservedGifts)}</strong>. It is already taken out of your available balance. <a href="#/gift/my">See gifts</a></div>` : ''}
      <div class="stats">${statCard('Pending', c('pending'), '', 'clock')}${statCard('Successful', c('successful'), '', 'check')}${statCard('Failed', c('failed') + c('refunded') + c('refund_pending'), '', 'close')}</div>
      <div class="cards-2">
        <a class="mini-card" href="#/wallet/transactions"><span class="ico">${icon('list')}</span><span><h3>Transaction History</h3><p>Every credit and debit.</p></span></a>
        <a class="mini-card" href="#/wallet/payments"><span class="ico">${icon('wallet')}</span><span><h3>Payment History</h3><p>Money you added.</p></span></a>
        <a class="mini-card" href="#/wallet/withdraw"><span class="ico">${icon('wallet')}</span><span><h3>Withdraw to Bank</h3><p>Request money back to your bank account.</p></span></a>
        <a class="mini-card" href="#/wallet/refunds"><span class="ico">${icon('refresh')}</span><span><h3>Refund History</h3><p>Reversals for failed recharges.</p></span></a>
        <a class="mini-card" href="#/wallet/rewards"><span class="ico">${icon('gift')}</span><span><h3>Promotional Rewards</h3><p>Rewards credited to you.</p></span></a>
      </div>`,
    });
  },
};

const TYPE = { sandbox_topup: 'Test top-up', gateway_topup: 'Top-up', topup: 'Top-up', recharge_debit: 'Recharge payment', recharge_reversal: 'Refund (reversal)', reward_credit: 'Free recharge reward', gift_reserve: 'Gift reserved', gift_release: 'Gift money released', withdrawal_hold: 'Withdrawal (requested)', withdrawal_release: 'Withdrawal returned', admin_adjustment: 'Adjustment' };

function ledgerTable(rows) {
  return table(['Date', 'Type', 'Amount', 'Balance after', 'Status', 'Reference'],
    rows.map((l) => [esc(fmtDate(l.created_at)), esc(TYPE[l.entry_type] || l.entry_type) + (l.is_test ? ' <span class="badge badge-muted">test</span>' : ''),
      `<span class="${l.direction === 'credit' ? 'pos' : 'neg'}">${l.direction === 'credit' ? '+' : '-'}${rupees(l.amount_paise)}</span>`, rupees(l.balance_after_paise), statusBadge(l.status), `<code>${esc((l.reference_id || '').slice(0, 13))}</code>`]),
    'No transactions yet.');
}

function ledgerPage({ title, subtitle, path, types, empty }) {
  return {
    title, guard: 'auth',
    async render() {
      const q = { order: 'created_at.desc', limit: 50, user_id: `eq.${uid()}` };
      if (types) q.entry_type = `in.(${types.join(',')})`;
      const rows = await db.select('wallet_ledger', q);
      return userShell({ title, subtitle, active: '/wallet', body: `<div class="panel">${rows.length ? ledgerTable(rows) : `<div class="empty">${esc(empty)}</div>`}</div>` });
    },
  };
}

export const walletTransactions = ledgerPage({ title: 'Transaction History', subtitle: 'Every wallet credit and debit, newest first.', types: null, empty: 'No transactions yet.' });
export const walletRefunds = ledgerPage({ title: 'Refund History', subtitle: 'Automatic reversals when a recharge definitively fails.', types: ['recharge_reversal'], empty: 'No refunds. Reversals appear here if a recharge fails.' });

export const walletPayments = {
  title: 'Payment History', guard: 'auth',
  async render() {
    const [ledger, gateway] = await Promise.all([
      db.select('wallet_ledger', { order: 'created_at.desc', limit: 50, user_id: `eq.${uid()}`, entry_type: 'in.(sandbox_topup,topup)' }),
      db.select('payment_orders', { order: 'created_at.desc', limit: 20, user_id: `eq.${uid()}` }),
    ]);
    return userShell({
      title: 'Payment History', subtitle: 'Money added to your wallet.', active: '/wallet',
      body: `<div class="panel"><h2>Wallet top-ups</h2>${ledger.length ? ledgerTable(ledger) : '<div class="empty">No top-ups yet.</div>'}</div>
      <div class="panel"><h2>Online payment attempts</h2>${table(['Date', 'Amount', 'Status', 'Gateway'], gateway.map((g) => [esc(fmtDate(g.created_at)), rupees(g.amount_paise), statusBadge(g.status), esc(g.gateway)]), 'No online payments yet.')}</div>`,
    });
  },
};

export const walletRewards = {
  title: 'Promotional Rewards', guard: 'auth',
  render: () => userShell({
    title: 'Promotional Rewards', subtitle: 'Rewards credited to your account.', active: '/wallet',
    body: `<div class="panel state"><div class="big">${icon('gift')}</div><h2>No rewards yet</h2><p>The reward programme is not switched on yet, so nothing has been credited. Verified referrals are already being counted, and the rules will be published in the <a href="#/referral-terms">Referral Programme Terms</a>.</p><div class="actions"><a class="btn btn-primary" href="#/referral/progress">See referral progress</a></div></div>`,
  }),
};

// ---------------------------------------------------------------- Add money
const CHIPS = [10000, 20000, 30000, 50000, 100000, 200000];

export const addMoney = {
  title: 'Add Money', guard: 'auth',
  async render() {
    const [bal, opt] = await Promise.all([wallet(), db.rpc('payment_options').catch(() => ({ available: false }))]);
    return userShell({
      title: 'Add Money', subtitle: 'Choose an amount to add.', active: '/wallet',
      body: `${opt.live ? '' : TEST_HTML}
      <div class="panel">
        <p>Current balance: <strong>${rupees(bal)}</strong></p>
        ${opt.available ? `<div class="chips" role="group" aria-label="Amount">${CHIPS.map((p) => `<button type="button" class="chip" data-paise="${p}">${rupees(p).replace('.00', '')}</button>`).join('')}<button type="button" class="chip" data-custom>Custom</button></div>
        <div class="field" id="customBox" hidden><label for="amt">Custom amount (₹100 – ₹50,000)</label><input id="amt" inputmode="decimal" placeholder="e.g. 750"></div>
        <p>Selected: <strong id="selAmt">–</strong></p>
        <div id="formMsg" aria-live="polite"></div>
        <button class="btn btn-primary" id="gatewayBtn" type="button" disabled>Pay online (UPI / Cards / Net Banking)</button>
        <p class="hint">${opt.live ? 'Payment is taken by our payment gateway. Your wallet is credited only after the server confirms the payment.' : 'Test payments use the gateway’s test mode – no real money moves.'}</p>`
        : `<div class="notice notice-info" role="note">Adding money is not switched on yet. It will start as soon as the payment gateway is connected by the site owner.</div>`}
      </div>`,
    });
  },
  mount(root) {
    const gw = root.querySelector('#gatewayBtn'); if (!gw) return;
    let paise = null;
    const sel = root.querySelector('#selAmt'); const custom = root.querySelector('#customBox'); const input = root.querySelector('#amt'); const out = root.querySelector('#formMsg');
    const set = (p) => { paise = p && p >= 10000 && p <= 5000000 ? p : null; sel.textContent = paise ? rupees(paise) : '–'; gw.disabled = !paise; };
    root.querySelectorAll('.chip').forEach((b) => b.addEventListener('click', () => {
      root.querySelectorAll('.chip').forEach((x) => x.classList.remove('on')); b.classList.add('on');
      if (b.hasAttribute('data-custom')) { custom.hidden = false; input.focus(); set(toPaise(input.value)); }
      else { custom.hidden = true; set(Number(b.dataset.paise)); }
    }));
    input.addEventListener('input', () => set(toPaise(input.value)));
    gw.addEventListener('click', async () => {
      if (!paise) return; gw.disabled = true; out.innerHTML = msg('info', 'Opening secure checkout…');
      try {
        const o = await callFunction('zr/payments', { action: 'create_order', amount_paise: paise });
        const pay = await openCheckout(o);
        out.innerHTML = msg('info', 'Confirming your payment with the server…');
        const r = await callFunction('zr/payments', { action: 'verify', order_id: o.order_id, razorpay_payment_id: pay.razorpay_payment_id, razorpay_signature: pay.razorpay_signature });
        if (r.status === 'paid') { out.innerHTML = msg('ok', 'Payment confirmed. Money added to your wallet.'); setTimeout(() => go('/wallet'), 1200); }
        else if (r.status === 'pending') out.innerHTML = msg('info', 'Payment received by the gateway but not confirmed yet. Your wallet will be credited automatically once it is confirmed – please check again in a few minutes. Do not pay again.');
        else out.innerHTML = msg('err', 'The payment did not complete. If money was deducted it will be returned by your bank.');
      } catch (e) {
        out.innerHTML = e.message === 'cancelled' ? msg('warn', 'Payment cancelled. Nothing was charged.') : msg('err', friendlyError(e));
      } finally { gw.disabled = !paise; }
    });
  },
};

// Hosted checkout of the approved gateway (Razorpay), loaded only when someone actually pays online.
function openCheckout(o) {
  return new Promise((resolve, reject) => {
    const run = () => { const rz = new window.Razorpay({ key: o.key_id, order_id: o.gateway_order_id, amount: o.amount_paise, currency: o.currency || 'INR', name: 'ZERO RECHARGE', prefill: { email: o.email || '' }, handler: resolve, modal: { ondismiss: () => reject(new Error('cancelled')) } }); rz.open(); };
    if (window.Razorpay) return run();
    const s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js'; s.onload = run; s.onerror = () => reject(new Error('checkout_load_failed'));
    document.head.appendChild(s);
  });
}

// ---------------------------------------------------------------- Recharge
const MOBILE_OPS = ['Jio', 'Airtel', 'Vi', 'BSNL'];
const DTH_OPS = ['Tata Play', 'Airtel Digital TV', 'Dish TV', 'Sun Direct', 'd2h'];
const CIRCLES = ['Andhra Pradesh & Telangana', 'Assam', 'Bihar & Jharkhand', 'Chennai', 'Delhi NCR', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu & Kashmir', 'Karnataka', 'Kerala', 'Kolkata', 'Madhya Pradesh & Chhattisgarh', 'Maharashtra & Goa', 'Mumbai', 'North East', 'Odisha', 'Punjab', 'Rajasthan', 'Tamil Nadu', 'UP East', 'UP West & Uttarakhand', 'West Bengal'];
const QUICK = [10000, 19900, 29900, 49900, 79900, 99900];

function rechargePage(dth) {
  const service = dth ? 'dth' : 'mobile_prepaid';
  const ops = dth ? DTH_OPS : MOBILE_OPS;
  const path = dth ? '/recharge/dth' : '/recharge/mobile';
  return {
    title: dth ? 'DTH Recharge' : 'Mobile Recharge', guard: 'auth',
    async render() {
      const [bal, opt] = await Promise.all([wallet(), db.rpc('recharge_options').catch(() => ({ available: false }))]);
      const OPS = opt.available && opt.operators?.length ? opt.operators : ops;
      return userShell({
        title: dth ? 'DTH Recharge' : 'Mobile Recharge', subtitle: dth ? 'Recharge your DTH connection from your wallet.' : 'Recharge your mobile instantly from your wallet.', active: path,
        body: `${opt.live ? '' : TEST_HTML + '<div class="notice notice-info" role="note">Test recharges stay <strong>Pending</strong> until an admin resolves them. Nothing is sent to a real operator.</div>'}
        ${!opt.available || !(opt.services || []).includes(service) ? '<div class="notice notice-info" role="note">This recharge service is not switched on yet. It starts when the recharge provider is connected by the site owner.</div>' : ''}
        <form class="panel" id="rcForm" novalidate>
          <p>Wallet balance: <strong id="rcBal">${rupees(bal)}</strong></p>
          <div class="field"><label for="rcTarget">${dth ? 'Subscriber ID' : 'Mobile number'}</label><input id="rcTarget" name="target" ${dth ? 'maxlength="15"' : 'inputmode="numeric" maxlength="10"'} autocomplete="off" required></div>
          <div class="field"><label for="rcOp">Operator</label><select id="rcOp" name="op" required><option value="">Select operator</option>${OPS.map((o) => `<option>${esc(o)}</option>`).join('')}</select></div>
          ${dth ? '' : `<div class="field"><label for="rcCircle">Circle / State</label><select id="rcCircle" name="circle"><option value="">Select circle</option>${CIRCLES.map((c) => `<option>${esc(c)}</option>`).join('')}</select></div>`}
          <div class="field"><label for="rcAmt">Amount (₹10 – ₹5,000)</label><input id="rcAmt" name="amt" inputmode="decimal" required></div>
          <div class="chips" aria-label="Quick amounts">${QUICK.map((p) => `<button type="button" class="chip" data-paise="${p}">${rupees(p).replace('.00', '')}</button>`).join('')}</div>
          <p class="hint">Enter the amount you want to recharge.</p>
          <div class="summary" id="rcSummary" hidden></div>
          <div id="formMsg" aria-live="polite"></div>
          <button class="btn btn-primary btn-block" id="rcBtn" type="submit">Review recharge</button>
        </form>`,
      });
    },
    mount(root) {
      const form = root.querySelector('#rcForm'); const out = root.querySelector('#formMsg'); const sum = root.querySelector('#rcSummary'); const btn = root.querySelector('#rcBtn');
      let reviewed = null; let key = uuid();
      const reset = () => { reviewed = null; sum.hidden = true; btn.textContent = 'Review recharge'; };
      root.querySelectorAll('.chip').forEach((b) => b.addEventListener('click', () => { form.amt.value = String(Number(b.dataset.paise) / 100); reset(); }));
      form.addEventListener('input', reset);
      form.addEventListener('submit', async (e) => {
        e.preventDefault(); out.innerHTML = '';
        if (!reviewed) {
          const target = form.target.value.trim(); const op = form.op.value; const paise = toPaise(form.amt.value);
          if (!dth && !/^[6-9]\d{9}$/.test(target)) return void (out.innerHTML = msg('err', 'Enter a valid 10-digit mobile number.'));
          if (dth && !/^[A-Za-z0-9]{6,15}$/.test(target)) return void (out.innerHTML = msg('err', 'Enter a valid subscriber ID (6–15 letters/numbers).'));
          if (!op) return void (out.innerHTML = msg('err', 'Please choose an operator.'));
          if (!paise || paise < 1000 || paise > 500000) return void (out.innerHTML = msg('err', 'Amount must be between ₹10 and ₹5,000.'));
          reviewed = { target, op, paise, circle: dth ? '' : form.circle.value };
          sum.hidden = false;
          sum.innerHTML = `<h3>Recharge summary</h3><dl class="kv"><div><dt>${dth ? 'Subscriber ID' : 'Mobile'}</dt><dd>${esc(target)}</dd></div><div><dt>Operator</dt><dd>${esc(op)}</dd></div>${reviewed.circle ? `<div><dt>Circle</dt><dd>${esc(reviewed.circle)}</dd></div>` : ''}<div><dt>Amount</dt><dd>${rupees(paise)}</dd></div><div><dt>Paid from</dt><dd>Wallet</dd></div></dl>`;
          btn.textContent = `Confirm & pay ${rupees(paise)} from wallet`;
          return;
        }
        btn.disabled = true;
        try {
          const r = await callFunction('zr/recharge', { action: 'place', service, target: reviewed.target, operator: reviewed.op, circle: reviewed.circle || null, amount_paise: reviewed.paise, idempotency_key: key });
          const o = r.order; key = uuid();
          out.innerHTML = msg(o.status === 'successful' ? 'ok' : 'info', o.status === 'failed' ? `Recharge failed${o.failure_reason ? ': ' + o.failure_reason : ''}. Your money was returned to the wallet.` : o.status === 'successful' ? 'Recharge successful.' : 'Order submitted – status: pending. We show a final result only after the provider confirms it; if it fails your money returns to the wallet automatically.');
          root.querySelector('#rcBal').textContent = rupees(await wallet());
          reset(); form.reset();
        } catch (err) { out.innerHTML = msg('err', friendlyError(err)); }
        finally { btn.disabled = false; }
      });
    },
  };
}
export const rechargeMobile = rechargePage(false);
export const rechargeDth = rechargePage(true);

export const rechargeHistory = {
  title: 'Recharge History', guard: 'auth',
  async render() {
    const rows = await db.select('recharge_orders', { order: 'created_at.desc', limit: 100, user_id: `eq.${uid()}` });
    return userShell({
      title: 'Recharge History', subtitle: 'Your orders with their real status.', active: '/recharge/history',
      body: `<div class="panel">${table(['Date', 'Service', 'Number / ID', 'Operator', 'Amount', 'Status', 'Note'],
        rows.map((o) => [esc(fmtDate(o.created_at)), o.service === 'dth' ? 'DTH' : 'Mobile', esc(o.target), esc(o.operator), rupees(o.amount_paise), statusBadge(o.status) + (o.is_test ? ' <span class="badge badge-muted">test</span>' : ''), esc(o.failure_reason || (o.status === 'pending' ? 'Awaiting provider confirmation' : ''))]),
        'No recharges yet.')}</div>`,
    });
  },
};

// ---------------------------------------------------------------- Referral
const refLink = () => `${SITE_URL()}#/register?ref=${encodeURIComponent(state.profile?.referral_code || '')}`;

export const referralCode = {
  title: 'My Referral Code', guard: 'auth',
  render() {
    const code = esc(state.profile?.referral_code || '');
    return userShell({
      title: 'My Referral Code & Link', subtitle: 'Share your link. Each friend who registers and verifies their email counts.', active: '/referral/progress',
      body: `<div class="panel"><h2>Your code</h2><div class="codebox"><code id="myCode">${code}</code><button class="btn btn-outline btn-small" id="copyCode" type="button">Copy</button></div>
        <h2 style="margin-top:20px">Your link</h2><div class="codebox"><code id="myLink" style="word-break:break-all">${esc(refLink())}</code><button class="btn btn-outline btn-small" id="copyLink" type="button">Copy</button></div>
        <div class="quick" style="margin-top:16px"><a class="btn btn-primary btn-small" id="waShare" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${encodeURIComponent('Join ZERO RECHARGE: ' + refLink())}">Share on WhatsApp</a><button class="btn btn-outline btn-small" id="nativeShare" type="button" hidden>Share…</button></div>
        <p class="hint" style="margin-top:14px">Self-referrals and duplicate accounts do not count. See the <a href="#/referral-terms">Referral Programme Terms</a>.</p><div id="formMsg" aria-live="polite"></div></div>`,
    });
  },
  mount(root) {
    const out = root.querySelector('#formMsg');
    const copy = async (t) => { try { await navigator.clipboard.writeText(t); out.innerHTML = msg('ok', 'Copied.'); } catch { out.innerHTML = msg('warn', 'Copy failed – select the text and copy it manually.'); } };
    root.querySelector('#copyCode').addEventListener('click', () => copy(state.profile?.referral_code || ''));
    root.querySelector('#copyLink').addEventListener('click', () => copy(refLink()));
    const ns = root.querySelector('#nativeShare');
    if (navigator.share) { ns.hidden = false; ns.addEventListener('click', () => navigator.share({ title: 'ZERO RECHARGE', url: refLink() }).catch(() => {})); }
  },
};

export const referralProgress = {
  title: 'Referral Progress', guard: 'auth',
  async render() {
    const [st, list] = await Promise.all([db.rpc('reward_status'), db.rpc('my_referral_list').catch(() => [])]);
    const R = st.rules; const N = R.friends_per_reward; const into = st.qualified % N; const pct = st.earned >= R.max_rewards ? 100 : Math.round((into / N) * 100);
    const money = (p) => rupees(p).replace('.00', '');
    return userShell({
      title: 'Referral Progress', subtitle: `Every ${N} friends who add ${money(R.min_deposit_paise)} = 1 free recharge.`, active: '/referral/progress',
      body: `${R.enabled ? '' : '<div class="notice notice-warn" role="note"><strong>Free recharge reward is not switched on yet.</strong> Your progress is counted already.</div>'}
      <div class="stats">${statCard('Friends joined', st.verified, 'verified', 'user')}${statCard('Friends who added money', st.qualified, `at least ${money(R.min_deposit_paise)} each`, 'check')}${statCard('Free recharges earned', `${st.earned} / ${R.max_rewards}`, `${st.claimed} claimed`, 'gift')}${statCard('Ready to claim', st.available, `${money(R.reward_paise)} each`, 'star')}</div>
      <div class="panel"><h2>Next free recharge</h2><div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="${N}" aria-valuenow="${into}"><span style="width:${pct}%"></span></div>
        <p>${st.earned >= R.max_rewards ? 'You reached the maximum.' : `${into} of ${N} friends have added money for your next free recharge.`}</p>
        <div id="formMsg" aria-live="polite"></div>
        <button class="btn btn-yellow" id="claimBtn" type="button" ${st.available > 0 && R.enabled ? '' : 'disabled'}>Claim free recharge (${money(R.reward_paise)})</button>
        <a class="btn btn-outline btn-small" href="#/referral/code">Get my link</a> <a class="btn btn-outline btn-small" href="#/free-recharge-rules">Rules</a>
        <p class="hint">Claimed money goes to your wallet and can be used only for recharges – not withdrawn.</p></div>
      <div class="panel"><h2>Your friends</h2>${table(['#', 'Friend', 'Joined', 'Verified', 'Added money'], list.map((r, i) => [list.length - i, esc(r.first_name || 'Friend'), esc(fmtDate(r.created_at)), statusBadge(r.status === 'verified' ? 'verified' : 'pending'), r.deposited ? '✅ Counts' : '⏳ Not yet']), 'Nobody has used your link yet.')}</div>`,
    });
  },
  mount(root) {
    const b = root.querySelector('#claimBtn'); const out = root.querySelector('#formMsg');
    b.addEventListener('click', async () => {
      b.disabled = true;
      try { await db.rpc('claim_reward'); out.innerHTML = msg('ok', 'Free recharge added to your wallet. Use it in Mobile Recharge.'); await loadMe().catch(() => {}); setTimeout(refresh, 1200); }
      catch (e) { out.innerHTML = msg('err', friendlyError(e)); b.disabled = false; }
    });
  },
};

export const referralRewards = referralProgress;

// ---------------------------------------------------------------- Notifications
export const notifications = {
  title: 'Notifications', guard: 'auth',
  async render() {
    const rows = await db.select('notifications', { order: 'created_at.desc', limit: 50, user_id: `eq.${uid()}` });
    const unread = rows.filter((n) => !n.is_read).length;
    return userShell({
      title: 'Notifications', subtitle: 'Updates about your recharges, wallet and tickets.', active: '/notifications',
      body: `<div class="panel">${unread ? `<button class="btn btn-outline btn-small" id="markRead" type="button">Mark all as read (${unread})</button>` : ''}
        <div id="formMsg" aria-live="polite"></div>
        ${rows.length ? `<ul class="notes">${rows.map((n) => `<li class="${n.is_read ? '' : 'unread'}"><strong>${esc(n.title)}</strong><span>${esc(n.body)}</span><time>${esc(fmtDate(n.created_at))}</time></li>`).join('')}</ul>` : '<div class="empty">No notifications yet.</div>'}</div>`,
    });
  },
  mount(root) {
    const b = root.querySelector('#markRead');
    if (b) b.addEventListener('click', async () => { try { await db.rpc('mark_notifications_read'); refresh(); } catch (e) { root.querySelector('#formMsg').innerHTML = msg('err', friendlyError(e)); } });
  },
};

// ---------------------------------------------------------------- Account
export const account = {
  title: 'My Account', guard: 'auth',
  render() {
    const p = state.profile || {};
    return userShell({
      title: 'My Account', subtitle: 'Your profile and settings.', active: '/account',
      body: `<form class="panel" id="profForm" novalidate><h2>Profile</h2>
        <div class="field"><label for="pn">Full name</label><input id="pn" name="name" maxlength="100" value="${esc(p.full_name || '')}" required></div>
        <div class="field"><label>Email</label><input value="${esc(p.email || state.user?.email || '')}" disabled></div>
        <div class="field"><label>Mobile</label><input value="${esc(p.mobile || '')}" disabled><span class="hint">To change your mobile number, contact support.</span></div>
        <div id="formMsg" aria-live="polite"></div><button class="btn btn-primary" type="submit">Save</button></form>
        <div class="panel"><h2>Security</h2><p>Forgot your password or want to change it? We will email you a secure link.</p><a class="btn btn-outline btn-small" href="#/forgot-password">Reset password by email</a></div>`,
    });
  },
  mount(root) {
    const f = root.querySelector('#profForm'); const out = root.querySelector('#formMsg');
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = f.name.value.trim();
      if (!name) return void (out.innerHTML = msg('err', 'Name cannot be empty.'));
      try { await db.update('profiles', { id: `eq.${uid()}` }, { full_name: name }); await loadMe(); out.innerHTML = msg('ok', 'Saved.'); }
      catch (err) { out.innerHTML = msg('err', friendlyError(err)); }
    });
  },
};

// ---------------------------------------------------------------- Support
export const newTicket = {
  title: 'Raise Support Ticket', guard: 'auth',
  render: () => userShell({
    title: 'Raise a Support Ticket', subtitle: 'Tell us what went wrong. Include the number or order if relevant.', active: '/support/tickets',
    body: `<form class="panel" id="tkForm" novalidate>
      <div class="field"><label for="ts">Subject</label><input id="ts" name="subject" maxlength="120" required></div>
      <div class="field"><label for="tm">Message</label><textarea id="tm" name="message" rows="6" maxlength="2000" required></textarea></div>
      <div id="formMsg" aria-live="polite"></div><button class="btn btn-primary" type="submit">Submit ticket</button></form>`,
  }),
  mount(root) {
    const f = root.querySelector('#tkForm'); const out = root.querySelector('#formMsg');
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const subject = f.subject.value.trim(); const message = f.message.value.trim();
      if (subject.length < 3 || message.length < 3) return void (out.innerHTML = msg('err', 'Please fill in the subject and message.'));
      const btn = f.querySelector('button'); btn.disabled = true;
      try { await db.insert('support_tickets', { user_id: uid(), subject, message }); go('/support/tickets'); }
      catch (err) { out.innerHTML = msg('err', friendlyError(err)); btn.disabled = false; }
    });
  },
};

export const myTickets = {
  title: 'My Support Tickets', guard: 'auth',
  async render() {
    const rows = await db.select('support_tickets', { order: 'created_at.desc', limit: 50, user_id: `eq.${uid()}` });
    return userShell({
      title: 'My Support Tickets', subtitle: 'Follow your tickets and replies.', active: '/support/tickets',
      body: `<div class="panel"><a class="btn btn-primary btn-small" href="#/support/new-ticket">New ticket</a>
        ${rows.length ? rows.map((t) => `<article class="ticket"><header><strong>${esc(t.subject)}</strong>${statusBadge(t.status)}<time>${esc(fmtDate(t.created_at))}</time></header><p>${esc(t.message)}</p>${t.admin_reply ? `<div class="reply"><strong>Reply from support</strong><p>${esc(t.admin_reply)}</p></div>` : ''}</article>`).join('') : '<div class="empty">You have not raised any tickets.</div>'}</div>`,
    });
  },
};


// ---------------------------------------------------------------- Withdraw (manual payout, approved by the site owner)
const WD_STATUS = { requested: 'pending', paid: 'successful', rejected: 'failed', cancelled: 'closed' };
export const withdraw = {
  title: 'Withdraw to Bank', guard: 'auth',
  async render() {
    const [bal, opt, rows] = await Promise.all([wallet(), db.rpc('payment_options').catch(() => ({ live: false })), db.select('withdrawal_requests', { order: 'created_at.desc', limit: 20, user_id: `eq.${uid()}` })]);
    const open = rows.find((r) => r.status === 'requested');
    return userShell({
      title: 'Withdraw to Bank', subtitle: 'Send wallet money back to your bank account.', active: '/wallet',
      body: `${opt.live ? '' : '<div class="notice notice-warn" role="note"><strong>TEST MODE.</strong> Withdrawals work only with real money after the platform goes live.</div>'}
      <form class="panel" id="wdForm" novalidate>
        <p>Available balance: <strong>${rupees(bal)}</strong></p>
        ${open ? `<div class="notice notice-info" role="note">You already have a withdrawal request for <strong>${rupees(open.amount_paise)}</strong> waiting for payment. You can cancel it below.</div>` : `
        <div class="field"><label for="wdAmt">Amount (₹100 – ₹50,000)</label><input id="wdAmt" name="amt" inputmode="decimal" required></div>
        <div class="field"><label for="wdName">Account holder name</label><input id="wdName" name="holder" maxlength="80" autocomplete="off" required></div>
        <div class="field"><label for="wdAcc">Bank account number</label><input id="wdAcc" name="acc" inputmode="numeric" maxlength="20" autocomplete="off" required></div>
        <div class="field"><label for="wdIfsc">IFSC code</label><input id="wdIfsc" name="ifsc" maxlength="11" autocomplete="off" style="text-transform:uppercase" required></div>
        <p class="hint">The amount is held from your wallet at once. It is paid to your bank after the site owner approves it, or returned to your wallet if the request is rejected or cancelled. Only your own bank account may be used.</p>
        <div id="formMsg" aria-live="polite"></div>
        <button class="btn btn-primary" type="submit">Request withdrawal</button>`}
        ${open ? '<div id="formMsg" aria-live="polite"></div>' : ''}
      </form>
      <div class="panel"><h2>Your withdrawal requests</h2>${table(['Date', 'Amount', 'Bank', 'Status', 'Reference / note', ''], rows.map((r) => [esc(fmtDate(r.created_at)), rupees(r.amount_paise), `${esc(r.holder_name)} ••••${esc(r.account_number.slice(-4))}`, statusBadge(WD_STATUS[r.status] || r.status) + ' ' + esc(r.status), esc(r.payout_ref || r.note || ''), r.status === 'requested' ? `<button class="btn btn-outline btn-small" data-cancel="${esc(r.id)}">Cancel</button>` : '']), 'No withdrawal requests yet.')}</div>`,
    });
  },
  mount(root) {
    const out = root.querySelector('#formMsg'); const form = root.querySelector('#wdForm'); let key = uuid();
    root.querySelectorAll('[data-cancel]').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('Cancel this withdrawal? The money returns to your wallet.')) return;
      try { await db.rpc('cancel_withdrawal', { p_id: b.dataset.cancel }); refresh(); } catch (e) { out.innerHTML = msg('err', friendlyError(e)); }
    }));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const paise = toPaise(form.amt.value); const holder = form.holder.value.trim(); const acc = form.acc.value.trim(); const ifsc = form.ifsc.value.trim().toUpperCase();
      if (!paise || paise < 10000 || paise > 5000000) return void (out.innerHTML = msg('err', 'Amount must be between ₹100 and ₹50,000.'));
      if (holder.length < 2) return void (out.innerHTML = msg('err', 'Enter the account holder name.'));
      if (!/^[0-9]{6,20}$/.test(acc)) return void (out.innerHTML = msg('err', 'Enter a valid account number (digits only).'));
      if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) return void (out.innerHTML = msg('err', 'Enter a valid IFSC code, for example HDFC0001234.'));
      if (!confirm(`Withdraw ${rupees(paise)} to account ending ${acc.slice(-4)}?`)) return;
      try { await db.rpc('request_withdrawal', { p_amount_paise: paise, p_holder: holder, p_account: acc, p_ifsc: ifsc, p_key: key }); key = uuid(); out.innerHTML = msg('ok', 'Request sent. It will be paid after approval.'); setTimeout(refresh, 900); }
      catch (err) { out.innerHTML = msg('err', friendlyError(err)); }
    });
  },
};
