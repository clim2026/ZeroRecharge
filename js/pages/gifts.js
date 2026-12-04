import { db, callFunction, uploadObject, deleteObject } from '../api.js';
import { state } from '../store.js';
import { refresh } from '../router.js';
import { esc, rupees, fmtDate, uuid, friendlyError } from '../util.js';
import { userShell, statusBadge, table, msg } from './layout.js';
import { shell } from './shared.js';

// Surprise Gifts. The sender reserves wallet money for a recharge plan; the recipient opens a short link and claims it.
// All money rules (reserve, claim, expiry, refund) are enforced by the database; this file only shows them.

const base = () => location.href.split('#')[0].replace(/[^/]*$/, '');
export const giftUrl = (slug, token) => `${base()}g/${slug}.${token}`;
const clip = (v, n) => String(v || '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n);
const rnd = (n) => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
const money = (p) => rupees(p).replace('.00', '');
const slugify = (v) => String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30);
const planLines = (p) => [p.validity && `Validity: ${p.validity}`, p.data && `Data: ${p.data}`, p.calling && `Calls: ${p.calling}`, p.other && p.other].filter(Boolean).map((x) => `<li>${esc(x)}</li>`).join('');
const wallet = async () => (await db.select('wallet_accounts', { user_id: `eq.${state.user.id}` }))?.[0]?.balance_paise ?? 0;

// ---------- photo handling: shrink in the browser, keep full resolution up to 2400px, never touch the original file ----------
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
async function compressPhoto(file) {
  if (!PHOTO_TYPES.includes(file.type)) throw new Error('photo_type');
  if (file.size > 15 * 1024 * 1024) throw new Error('photo_big');
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale); const h = Math.round(bmp.height * scale);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const cx = cv.getContext('2d'); cx.imageSmoothingQuality = 'high'; cx.drawImage(bmp, 0, 0, w, h); bmp.close?.();
  const toBlob = (type, q) => new Promise((r) => cv.toBlob(r, type, q));
  let out = await toBlob('image/webp', 0.9); if (!out || out.type !== 'image/webp') out = await toBlob('image/jpeg', 0.9);
  // keep the smaller of "re-encoded" and "original" so quality is never lost for nothing
  const best = out && (out.size < file.size || file.size > 3 * 1024 * 1024) ? out : file;
  if (best.size > 3 * 1024 * 1024) { const again = await toBlob('image/jpeg', 0.8); if (again && again.size <= 3 * 1024 * 1024) return again; throw new Error('photo_big'); }
  return best;
}
const extOf = (t) => (t === 'image/png' ? 'png' : t === 'image/webp' ? 'webp' : 'jpg');

const QMAP = { photo_type: 'Please choose a JPG, PNG or WebP photo.', photo_big: 'That photo is too large. Please pick a smaller one.' };
const explain = (e) => QMAP[e.message] || friendlyError(e);

// ================================================================ create a gift
export const giftNew = {
  title: 'Send a Surprise Gift', guard: 'auth',
  async render() {
    let cfg; try { cfg = await db.rpc('gift_config'); } catch (e) { return userShell({ title: 'Send a Surprise Gift', active: '/gift/new', body: msg('err', friendlyError(e)) }); }
    const bal = await wallet(); const r = cfg.rules;
    const off = !r.enabled || !cfg.recharge_available || !cfg.plans.length;
    const ops = [...new Set(cfg.plans.map((p) => p.operator))];
    return userShell({
      title: 'Send a Surprise Gift', subtitle: 'Gift a real mobile recharge with a personal message.', active: '/gift/new',
      body: `${cfg.live ? '' : '<div class="notice notice-warn" role="note"><strong>TEST MODE.</strong> Gifts use test money. No real recharge is sent.</div>'}
      ${off ? `<div class="notice notice-info" role="note"><strong>Surprise gifts are not switched on yet.</strong> ${!r.enabled ? 'The feature is off.' : !cfg.recharge_available ? 'The recharge service is not connected.' : 'No recharge plans have been added yet.'} Please check back soon.</div>` : ''}
      <form class="panel" id="gForm" novalidate ${off ? 'hidden' : ''}>
        <h2>1. Choose the recharge</h2>
        <div class="field"><label for="gOp">Operator</label><select id="gOp"><option value="">Select operator</option>${ops.map((o) => `<option>${esc(o)}</option>`).join('')}</select></div>
        <div id="gPlans" class="plans" role="radiogroup" aria-label="Recharge plans"></div>
        <p class="hint">Plans and prices are exactly the ones the site owner entered from the operator’s list. We never invent plans.</p>
        <div class="field"><label for="gMob">Recipient’s mobile number</label><input id="gMob" inputmode="numeric" maxlength="10" autocomplete="off"></div>
        <h2>2. Names and link</h2>
        <div class="field"><label for="gFrom">Your name</label><input id="gFrom" maxlength="30" value="${esc((state.profile?.full_name || '').split(' ')[0] || '')}"></div>
        <div class="field"><label for="gTo">Recipient’s name</label><input id="gTo" maxlength="30"></div>
        <div class="field"><label for="gSlug">Your short link name</label><input id="gSlug" maxlength="30" autocomplete="off" placeholder="e.g. rahul-2027">
          <span class="hint" id="gPrev"></span><span id="gSlugMsg" aria-live="polite"></span><div id="gSug" class="quick"></div></div>
        <h2>3. Personal touch (optional)</h2>
        <div class="field"><label for="gMsg">Your message</label><textarea id="gMsg" rows="3" maxlength="300" placeholder="Thank you for being a special part of my life."></textarea></div>
        <div class="field"><label for="gQ">One question for them</label><input id="gQ" maxlength="150" placeholder="What is your favourite memory of us?">
          ${r.wheel_enabled && cfg.questions.length ? '<button type="button" class="btn btn-outline btn-small" id="wheelOpen">🎡 Pick a question with the wheel</button>' : ''}</div>
        <div id="wheelBox" hidden class="panel"><div class="wheel-wrap" id="wheelSvg"></div><button type="button" class="btn btn-yellow btn-small" id="wheelSpin">Spin</button> <button type="button" class="btn btn-primary btn-small" id="wheelUse" disabled>Use this question</button><p id="wheelRes" aria-live="polite"></p><p class="hint">Spinning only picks a question. It never creates or pays for a gift.</p></div>
        ${r.photos_enabled ? `<div class="field"><label for="gPh">Photos (up to 2, JPG / PNG / WebP)</label><input id="gPh" type="file" accept="image/jpeg,image/png,image/webp" multiple><span class="hint">Photos are shrunk to save data without visible loss. Your original files are never changed. Photos stay private.</span><div id="gPhList" class="photo-list"></div></div>` : ''}
        <h2>4. Pay from your wallet</h2>
        <div class="summary" id="gSum"><p>Wallet balance: <strong>${rupees(bal)}</strong></p><p id="gSumLine">Choose a plan to see the amount.</p></div>
        <div id="gFund"></div>
        <div id="formMsg" aria-live="polite"></div>
        <button class="btn btn-primary btn-block" id="gGo" type="submit" disabled>Reserve amount &amp; create gift</button>
        <p class="hint">The plan amount is reserved from your wallet and held for this gift. If the gift is cancelled or expires unopened, it returns to your wallet. The recharge is sent only when the recipient claims it.</p>
      </form>
      <div id="gDone"></div>`,
    });
  },
  mount(root) {
    const form = root.querySelector('#gForm'); if (!form || form.hidden) return;
    let cfg = null; let plan = null; let photos = []; let key = uuid(); let slugOk = false; let timer = null; let bal = 0;
    const out = root.querySelector('#formMsg'); const go = root.querySelector('#gGo');
    const $ = (s) => root.querySelector(s);
    Promise.all([db.rpc('gift_config'), wallet()]).then(([c, b]) => { cfg = c; bal = b; });
    const plansBox = $('#gPlans');
    const sync = () => {
      const line = $('#gSumLine'); const fund = $('#gFund');
      if (!plan) { line.textContent = 'Choose a plan to see the amount.'; fund.innerHTML = ''; }
      else {
        const short = plan.amount_paise - bal;
        line.innerHTML = `Gift amount: <strong>${rupees(plan.amount_paise)}</strong> → balance after reserving: <strong>${rupees(Math.max(0, bal - plan.amount_paise))}</strong>`;
        fund.innerHTML = short > 0 ? `<div class="notice notice-warn" role="note">Your wallet is short by <strong>${rupees(short)}</strong>. <a class="btn btn-yellow btn-small" href="#/wallet/add-money">Add money</a> and come back.</div>` : '';
      }
      go.disabled = !(plan && slugOk && bal >= plan.amount_paise);
    };
    const drawPlans = () => {
      const op = $('#gOp').value; plan = null;
      plansBox.innerHTML = !op ? '' : (cfg?.plans || []).filter((p) => p.operator === op).map((p) => `<label class="plan"><input type="radio" name="plan" value="${esc(p.id)}"><span class="plan-card"><strong>${money(p.amount_paise)}</strong><ul>${planLines(p)}</ul></span></label>`).join('') || '<p class="hint">No plans for this operator yet.</p>';
      sync();
    };
    $('#gOp').addEventListener('change', async () => { if (!cfg) cfg = await db.rpc('gift_config'); drawPlans(); });
    plansBox.addEventListener('change', (e) => { plan = (cfg?.plans || []).find((p) => p.id === e.target.value) || null; sync(); });
    const slugIn = $('#gSlug');
    const prev = () => { $('#gPrev').innerHTML = `Preview: <code>${esc(base())}g/<strong>${esc(slugIn.value || 'your-name')}</strong>.••••••••••••</code> (a private code is added for safety)`; };
    prev();
    const check = async () => {
      const s = slugIn.value.trim().toLowerCase(); slugOk = false; $('#gSug').innerHTML = '';
      if (!s) { $('#gSlugMsg').textContent = ''; return sync(); }
      try {
        const r = await db.rpc('check_gift_slug', { p_slug: s });
        if (!r.valid) $('#gSlugMsg').innerHTML = '<span class="neg">Use 3–30 letters, numbers or single dashes.</span>';
        else if (r.available) { slugOk = true; $('#gSlugMsg').innerHTML = '<span class="pos">✅ This name is free.</span>'; }
        else { $('#gSlugMsg').innerHTML = '<span class="neg">❌ Already taken. Try one of these:</span>'; $('#gSug').innerHTML = (r.suggestions || []).map((x) => `<button type="button" class="chip" data-s="${esc(x)}">${esc(x)}</button>`).join(''); }
      } catch (e) { $('#gSlugMsg').innerHTML = `<span class="neg">${esc(friendlyError(e))}</span>`; }
      sync();
    };
    slugIn.addEventListener('input', () => { slugIn.value = slugIn.value.toLowerCase().replace(/[^a-z0-9-]/g, ''); prev(); slugOk = false; sync(); clearTimeout(timer); timer = setTimeout(check, 450); });
    $('#gSug').addEventListener('click', (e) => { const b = e.target.closest('[data-s]'); if (b) { slugIn.value = b.dataset.s; prev(); check(); } });
    $('#gTo').addEventListener('blur', () => { if (!slugIn.value && $('#gTo').value) { slugIn.value = slugify($('#gTo').value + '-2027'); prev(); check(); } });
    $('#gMob').addEventListener('input', (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 10); });

    // question wheel
    const wo = $('#wheelOpen');
    if (wo) {
      let picked = null; let spun = 0;
      const qs = () => (cfg?.questions || []).map((q) => q.text).slice(0, 8);
      wo.addEventListener('click', async () => {
        if (!cfg) cfg = await db.rpc('gift_config'); const list = qs(); const n = list.length; const seg = 360 / n; const R = 140;
        const pt = (d, r) => [150 + r * Math.sin((d * Math.PI) / 180), 150 - r * Math.cos((d * Math.PI) / 180)];
        const C = ['#1e6bff', '#f08a00', '#12a150', '#8a45f0', '#e0457b', '#1597e5', '#0f766e', '#b45309'];
        $('#wheelSvg').innerHTML = `<svg viewBox="0 0 300 300" class="wheel-svg" role="img" aria-label="Question wheel"><g id="wG" style="transform-origin:150px 150px">${list.map((t, i) => { const [x1, y1] = pt(i * seg, R); const [x2, y2] = pt((i + 1) * seg, R); const [tx, ty] = pt(i * seg + seg / 2, R * 0.6); return `<path d="M150 150 L${x1} ${y1} A${R} ${R} 0 0 1 ${x2} ${y2} Z" fill="${C[i % 8]}" stroke="#fff" stroke-width="2"/><text x="${tx}" y="${ty}" fill="#fff" font-size="10" font-weight="800" text-anchor="middle" transform="rotate(${i * seg + seg / 2} ${tx} ${ty})">${esc(t.slice(0, 16))}</text>`; }).join('')}</g><circle cx="150" cy="150" r="14" fill="#fff"/><path d="M150 4 l-10 20 h20 z" fill="#ffd24a" stroke="#fff" stroke-width="2"/></svg>`;
        $('#wheelBox').hidden = false;
      });
      $('#wheelSpin').addEventListener('click', () => {
        const list = qs(); const n = list.length; const seg = 360 / n; const win = rnd(n); spun += 1; const g = $('#wG');
        const deg = 360 * (4 + spun * 2) + (360 - (win * seg + seg / 2));
        g.style.transition = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'none' : 'transform 3.4s cubic-bezier(.12,.7,.1,1)'; g.style.transform = `rotate(${deg}deg)`;
        $('#wheelUse').disabled = true;
        setTimeout(() => { picked = list[win]; $('#wheelRes').innerHTML = `<strong>${esc(picked)}</strong> – spin again or use it.`; $('#wheelUse').disabled = false; }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 50 : 3600);
      });
      $('#wheelUse').addEventListener('click', () => { if (picked) { $('#gQ').value = picked; $('#gQ').focus(); $('#wheelBox').hidden = true; } });
    }

    // photos
    const phIn = $('#gPh'); const phList = $('#gPhList');
    const drawPh = () => { phList.innerHTML = photos.map((p, i) => `<div class="photo"><img src="${p.url}" alt="Photo ${i + 1} preview"><button type="button" class="btn btn-outline btn-small" data-rm="${i}">Remove</button></div>`).join(''); };
    if (phIn) {
      phIn.addEventListener('change', async () => {
        const files = [...phIn.files]; phIn.value = '';
        for (const f of files) {
          if (photos.length >= 2) { out.innerHTML = msg('err', 'You can add up to 2 photos.'); break; }
          try {
            out.innerHTML = msg('info', 'Preparing photo…'); const blob = await compressPhoto(f);
            const path = `${state.user.id}/${uuid().replace(/-/g, '')}.${extOf(blob.type)}`;
            await uploadObject('gift-photos', path, blob);
            photos.push({ path, url: URL.createObjectURL(blob) }); drawPh(); out.innerHTML = '';
          } catch (e) { out.innerHTML = msg('err', explain(e)); }
        }
      });
      phList.addEventListener('click', async (e) => { const b = e.target.closest('[data-rm]'); if (!b) return; const [p] = photos.splice(Number(b.dataset.rm), 1); drawPh(); if (p) await deleteObject('gift-photos', p.path); });
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault(); out.innerHTML = '';
      const mob = $('#gMob').value.trim(); const from = clip($('#gFrom').value, 30); const to = clip($('#gTo').value, 30);
      if (!plan) return void (out.innerHTML = msg('err', 'Please choose a recharge plan.'));
      if (!/^[6-9]\d{9}$/.test(mob)) return void (out.innerHTML = msg('err', 'Enter a valid 10-digit mobile number.'));
      if (!from || !to) return void (out.innerHTML = msg('err', 'Please write your name and the recipient’s name.'));
      if (!slugOk) return void (out.innerHTML = msg('err', 'Please choose a free link name.'));
      if (!confirm(`Reserve ${rupees(plan.amount_paise)} from your wallet for a ${plan.operator} recharge gift to ${mob.slice(0, 2)}XXXXXX${mob.slice(-2)}?`)) return;
      go.disabled = true;
      try {
        const r = await db.rpc('create_gift', { p_slug: slugIn.value.trim().toLowerCase(), p_sender: from, p_recipient: to, p_mobile: mob, p_plan: plan.id, p_circle: null, p_message: clip($('#gMsg').value, 300) || null, p_question: clip($('#gQ').value, 150) || null, p_photos: photos.map((p) => p.path), p_key: key });
        key = uuid(); const link = giftUrl(r.slug, r.token || (await db.rpc('my_gift_link', { p_id: r.id })).token);
        form.hidden = true;
        $('#gDone').innerHTML = `<div class="panel surprise-card"><h2>🎁 Your gift is ready!</h2><p>${rupees(plan.amount_paise)} is reserved for ${esc(to)}. Share this link:</p>
          <div class="field"><input id="gLink" readonly value="${esc(link)}"></div>
          <div class="quick" style="justify-content:center"><button class="btn btn-outline btn-small" id="gCopy" type="button">Copy link</button><a class="btn btn-primary btn-small" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${encodeURIComponent(`🎁 ${from} sent you a surprise! Open it: ${link}`)}">Send on WhatsApp</a><a class="btn btn-outline btn-small" href="#/gift/my">My gifts</a></div>
          <p class="hint">Keep the whole link: the last part is a private code. The gift expires on ${esc(fmtDate(r.expires_at))} if not opened.</p></div>`;
        $('#gCopy').onclick = async () => { try { await navigator.clipboard.writeText(link); $('#gCopy').textContent = 'Copied ✓'; } catch { $('#gLink').select(); } };
        window.scrollTo(0, 0);
      } catch (err) { out.innerHTML = msg('err', explain(err)); go.disabled = false; }
    });
  },
};

// ================================================================ my gifts
const STATUS_TEXT = { active: 'Waiting to be opened', processing: 'Recharge in progress', claimed: 'Recharge sent ✅', failed: 'Recharge failed – money returned to your wallet', expired: 'Expired – money returned to your wallet', cancelled: 'Cancelled – money returned to your wallet' };
const STATUS_BADGE = { active: 'pending', processing: 'pending', claimed: 'successful', failed: 'failed', expired: 'closed', cancelled: 'closed' };
export const giftMy = {
  title: 'My Gifts', guard: 'auth',
  async render() {
    const rows = await db.rpc('my_gifts').catch(() => []);
    const reserved = rows.filter((g) => g.status === 'active').reduce((a, g) => a + g.amount_paise, 0);
    return userShell({
      title: 'My Gifts', subtitle: 'Gifts you sent, their status and answers.', active: '/gift/my',
      body: `<div id="formMsg" aria-live="polite"></div><div class="quick"><a class="btn btn-primary btn-small" href="#/gift/new">Send a new gift</a></div>
      ${reserved ? `<div class="notice notice-info" role="note">Reserved for unopened gifts: <strong>${rupees(reserved)}</strong> (held out of your available balance).</div>` : ''}
      <div class="panel">${table(['Date', 'To', 'Gift', 'Status', 'Expires', 'Answer', ''], rows.map((g) => [esc(fmtDate(g.created_at)), `${esc(g.recipient_name)} <small>(${esc(g.operator)} ••${esc(g.mobile_last2)})</small>`, money(g.amount_paise) + (g.is_test ? ' <span class="badge badge-muted">test</span>' : ''), statusBadge(STATUS_BADGE[g.status]) + ' ' + esc(STATUS_TEXT[g.status] || g.status), esc(fmtDate(g.expires_at)), g.question ? `<small>Q: ${esc(g.question)}</small><br>${g.answer ? esc(g.answer) : '<em>no answer yet</em>'}` : '–',
        `${['active', 'processing', 'claimed'].includes(g.status) ? `<button class="btn btn-outline btn-small" data-link="${esc(g.id)}">Copy link</button>` : ''} ${g.status === 'active' ? `<button class="btn btn-outline btn-small" data-cancel="${esc(g.id)}">Cancel</button>` : ''}`]), 'You have not sent any gifts yet.')}</div>`,
    });
  },
  mount(root) {
    const out = root.querySelector('#formMsg');
    root.addEventListener('click', async (e) => {
      const l = e.target.closest('[data-link]'); const c = e.target.closest('[data-cancel]');
      try {
        if (l) { const r = await db.rpc('my_gift_link', { p_id: l.dataset.link }); const url = giftUrl(r.slug, r.token); try { await navigator.clipboard.writeText(url); out.innerHTML = msg('ok', 'Link copied.'); } catch { out.innerHTML = msg('info', url); } }
        if (c) { if (!confirm('Cancel this gift? The reserved money returns to your wallet.')) return; await db.rpc('cancel_gift', { p_id: c.dataset.cancel }); refresh(); }
      } catch (err) { out.innerHTML = msg('err', friendlyError(err)); }
    });
  },
};

// ================================================================ recipient page (public)
const parseParam = (p) => { const i = String(p || '').lastIndexOf('.'); return i > 0 ? { slug: p.slice(0, i), token: p.slice(i + 1) } : { slug: '', token: '' }; };
const photoGrid = (g) => (g.photos?.length ? `<div class="gift-photos">${g.photos.map((u, i) => `<img src="${esc(u)}" alt="Memory photo ${i + 1}" loading="lazy" referrerpolicy="no-referrer">`).join('')}</div>` : '');

export const giftOpen = {
  title: 'A Surprise for You',
  async render(ctx) {
    const { slug, token } = parseParam(ctx.param);
    let g;
    try { g = await callFunction('gift', { action: 'view', slug, token }); }
    catch (e) { return shell({ title: 'Gift', subtitle: '', crumb: 'Gift', path: '/g', body: `<div class="panel state"><h2>This gift link is not valid</h2><p>${esc(friendlyError(e))}</p><a class="btn btn-primary" href="#/">Go to ZERO RECHARGE</a></div>` }); }
    const gone = ['expired', 'cancelled'].includes(g.status);
    return shell({ title: `🎁 ${esc(g.sender_name)} sent you a surprise`, subtitle: '', crumb: 'Gift', path: '/g',
      body: `${g.is_test ? '<div class="notice notice-warn" role="note"><strong>TEST GIFT.</strong> No real recharge will be sent.</div>' : ''}
      <div id="giftRoot" class="panel surprise-play">${gone ? `<h2>This gift is no longer available</h2><p>It was ${g.status === 'expired' ? 'not opened in time' : 'cancelled by the sender'}.</p>`
        : `<button class="giftbox" id="openBox" type="button" aria-label="Open your gift"><span aria-hidden="true">🎁</span><strong>Tap to open your gift</strong></button><div id="giftBody" hidden></div>`}</div>`,
    });
  },
  mount(root, ctx) {
    const { slug, token } = parseParam(ctx.param); const box = root.querySelector('#openBox'); if (!box) return;
    let g = null; let polls = 0; let busy = false;
    const body = root.querySelector('#giftBody');
    const stateHtml = () => {
      if (g.status === 'claimed') return `<div class="notice notice-ok" role="status"><strong>🎉 Your recharge was successful!</strong> Enjoy.</div>`;
      if (g.status === 'failed') return `<div class="notice notice-err" role="alert"><strong>The recharge could not be completed.</strong> ${esc(g.note || 'Please ask the sender to try again.')} The sender’s money was returned.</div>`;
      if (g.status === 'processing') return `<div class="notice notice-info" role="status"><strong>Your recharge is being processed…</strong> We show success only after the operator confirms. This page updates by itself.</div>`;
      return `<button class="btn btn-yellow btn-block" id="claimBtn" type="button">Claim your recharge gift</button><p class="hint">The recharge goes to the number ending ${esc(String(g.masked_mobile).slice(-2))}, chosen by the sender.</p>`;
    };
    const draw = () => {
      const p = g.plan || {};
      body.innerHTML = `<div class="confetti" aria-hidden="true">${Array.from({ length: 18 }, (_, i) => `<span class="cf" style="left:${(i * 5.7) % 100}%;animation-delay:${(i % 6) * .4}s">${['🎉', '✨', '🎊', '⭐'][i % 4]}</span>`).join('')}</div>
        <h2>Hello ${esc(g.recipient_name)}! 🎉</h2><p><strong>${esc(g.sender_name)}</strong> sent you a special surprise.</p>
        ${g.message ? `<p class="sp-msg">“${esc(g.message)}”</p>` : ''}${photoGrid(g)}
        <div class="panel gift-plan"><h3>🎁 Your recharge gift</h3><p><strong>${esc(p.operator)} – ${money(p.amount_paise)}</strong></p><ul>${planLines({ validity: p.validity, data: p.data, calling: p.calling, other: p.other })}</ul></div>
        ${g.question ? `<div class="panel"><h3>${esc(g.sender_name)} asks:</h3><p><strong>${esc(g.question)}</strong></p>${g.answered ? `<p class="hint">Your answer: ${esc(g.my_answer || '')}</p>` : '<div class="field"><textarea id="ans" rows="2" maxlength="500" placeholder="Write your answer (optional)"></textarea></div><button class="btn btn-outline btn-small" id="ansBtn" type="button">Send my answer</button> <span id="ansMsg" aria-live="polite"></span>'}</div>` : ''}
        <div id="stateBox">${stateHtml()}</div><div id="formMsg" aria-live="polite"></div>
        <p class="hint">Want free recharge too? <a href="#/free-recharge-rules">See how</a> · <a href="#/register">Join ZERO RECHARGE</a></p>`;
    };
    const reload = async () => { g = await callFunction('gift', { action: 'view', slug, token }); g.note = g.recharge_note; };
    const poll = async () => { if (!document.body.contains(body) || polls > 40) return; polls += 1; try { await reload(); const sb = root.querySelector('#stateBox'); if (sb) sb.innerHTML = stateHtml(); bindClaim(); } catch { /* keep trying */ } if (g && g.status === 'processing') setTimeout(poll, 6000); };
    const bindClaim = () => {
      const c = root.querySelector('#claimBtn'); if (!c) return;
      c.addEventListener('click', async () => {
        if (busy) return; busy = true; c.disabled = true; const out = root.querySelector('#formMsg');
        try { await callFunction('gift', { action: 'claim', slug, token }); await reload(); root.querySelector('#stateBox').innerHTML = stateHtml(); if (g.status === 'processing') setTimeout(poll, 4000); }
        catch (e) { out.innerHTML = msg('err', friendlyError(e)); c.disabled = false; busy = false; }
      });
    };
    box.addEventListener('click', async () => {
      box.disabled = true;
      try { await reload(); } catch (e) { root.querySelector('#giftRoot').innerHTML = `<h2>Could not open this gift</h2><p>${esc(friendlyError(e))}</p>`; return; }
      box.classList.add('opened'); setTimeout(() => { box.hidden = true; body.hidden = false; draw(); bindClaim();
        const ab = root.querySelector('#ansBtn');
        if (ab) ab.addEventListener('click', async () => { const m = root.querySelector('#ansMsg'); try { await callFunction('gift', { action: 'answer', slug, token, answer: root.querySelector('#ans').value }); m.textContent = 'Sent ✓'; ab.disabled = true; } catch (e) { m.textContent = friendlyError(e); } });
        if (g.status === 'processing') setTimeout(poll, 4000);
      }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 700);
    });
  },
};
