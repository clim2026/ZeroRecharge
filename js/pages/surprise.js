import { state } from '../store.js';
import { shell, esc } from './shared.js';

// Happy New Year surprise: a fun, virtual greeting. Everything travels inside the link (no data is stored by us),
// everything is shown escaped, and no real prizes are promised here – real free recharge follows the published rules.
const DEFAULT_GIFTS = ['A big warm hug 🤗', 'Chai on me ☕', 'A movie night 🎬', 'A special wish ✨', 'A sweet treat 🍬', 'A happy dance 💃'];
const COLORS = ['#1e6bff', '#f08a00', '#12a150', '#8a45f0', '#e0457b', '#1597e5'];
const clip = (v, n) => String(v || '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n);
const enc = (o) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function dec(s) {
  try {
    const b = atob(String(s).replace(/-/g, '+').replace(/_/g, '/')); const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(b, (c) => c.charCodeAt(0))));
    const t = o.t === 'quiz' ? 'quiz' : 'wheel';
    const out = { t, f: clip(o.f, 30) || 'Your friend', to: clip(o.to, 30) || 'Friend', m: clip(o.m, 160), ref: String(o.ref || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 20) };
    if (t === 'quiz') { out.q = clip(o.q, 120); out.o = (Array.isArray(o.o) ? o.o : []).slice(0, 3).map((x) => clip(x, 50)); out.a = Number.isInteger(o.a) && o.a >= 0 && o.a < out.o.length ? o.a : 0; if (!out.q || out.o.length < 2) return null; }
    else out.g = (Array.isArray(o.g) && o.g.length >= 2 ? o.g : DEFAULT_GIFTS).slice(0, 6).map((x) => clip(x, 28));
    return out;
  } catch { return null; }
}
const rnd = (n) => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
const confetti = () => Array.from({ length: 22 }, (_, i) => `<span class="cf" style="left:${(i * 4.7) % 100}%;animation-delay:${(i % 7) * .35}s">${['🎉', '✨', '🎊', '⭐'][i % 4]}</span>`).join('');

function wheelSvg(gifts) {
  const n = gifts.length; const R = 140; const seg = 360 / n;
  const pt = (deg, r) => [150 + r * Math.sin((deg * Math.PI) / 180), 150 - r * Math.cos((deg * Math.PI) / 180)];
  return `<svg viewBox="0 0 300 300" class="wheel-svg" role="img" aria-label="Prize wheel"><g id="wheelG" style="transform-origin:150px 150px">${gifts.map((g, i) => {
    const [x1, y1] = pt(i * seg, R); const [x2, y2] = pt((i + 1) * seg, R); const [tx, ty] = pt(i * seg + seg / 2, R * 0.62);
    return `<path d="M150 150 L${x1} ${y1} A${R} ${R} 0 0 1 ${x2} ${y2} Z" fill="${COLORS[i % 6]}" stroke="#fff" stroke-width="2"/><text x="${tx}" y="${ty}" fill="#fff" font-size="11" font-weight="800" text-anchor="middle" transform="rotate(${i * seg + seg / 2} ${tx} ${ty})">${esc(g.split(' ').slice(0, 3).join(' ').slice(0, 16))}</text>`;
  }).join('')}</g><circle cx="150" cy="150" r="16" fill="#fff" stroke="#ffd24a" stroke-width="4"/><path d="M150 4 l-10 20 h20 z" fill="#ffd24a" stroke="#fff" stroke-width="2"/></svg>`;
}

const card = (d) => `<div class="panel surprise-card"><div class="confetti" aria-hidden="true">${confetti()}</div>
  <h2>🎉 Happy New Year, ${esc(d.to)}! 🎉</h2>${d.m ? `<p class="sp-msg">“${esc(d.m)}”</p>` : ''}<p>– with love from <strong>${esc(d.f)}</strong></p>
  <p class="hint">This is a fun virtual surprise, not a money prize.</p>
  <hr><h3>Want a free recharge too?</h3><p>Join ZERO RECHARGE and invite friends. Read the <a href="#/free-recharge-rules">simple rules</a>.</p>
  <a class="btn btn-yellow" href="#/register${d.ref ? '?ref=' + encodeURIComponent(d.ref) : ''}">Join ZERO RECHARGE</a></div>`;

export const surprise = {
  title: 'Happy New Year Surprise',
  render(ctx) {
    const raw = ctx.query.get('d');
    if (raw) {
      const d = dec(raw);
      if (!d) return shell({ title: 'Surprise', subtitle: '', crumb: 'Surprise', path: '/surprise', body: '<div class="panel"><p>This surprise link looks broken. Ask your friend to send it again.</p><a class="btn btn-primary" href="#/surprise">Make my own surprise</a></div>' });
      return shell({ title: `🎁 ${d.f} sent you a surprise!`, subtitle: d.t === 'wheel' ? 'Spin the wheel and see what you get.' : 'Answer the question to open your gift.', crumb: 'Surprise', path: '/surprise',
        body: `<div class="panel surprise-play" id="play">${d.t === 'wheel' ? `<div class="wheel-wrap">${wheelSvg(d.g)}</div><button class="btn btn-yellow" id="spin" type="button">Spin the wheel!</button><p id="result" aria-live="polite"></p>`
          : `<h2>${esc(d.q)}</h2><div class="quiz-opts">${d.o.map((o, i) => `<button class="btn btn-outline" type="button" data-i="${i}">${esc(o)}</button>`).join('')}</div><p id="result" aria-live="polite"></p>`}</div><div id="reveal"></div>` });
    }
    const code = state.profile?.referral_code || '';
    return shell({ title: 'Happy New Year Surprise 🎁', subtitle: 'Make a surprise for a friend. Send it on WhatsApp in one minute.', crumb: 'Surprise', path: '/surprise',
      body: `<form class="panel" id="spForm" novalidate>
        <div class="field"><label for="sf">Your name</label><input id="sf" name="f" maxlength="30" required></div>
        <div class="field"><label for="st">Friend’s name</label><input id="st" name="to" maxlength="30" required></div>
        <div class="field"><label for="sm">Your New Year message</label><textarea id="sm" name="m" maxlength="160" rows="3" placeholder="Wishing you a bright and happy new year!"></textarea></div>
        <div class="field"><label for="sty">Type of surprise</label><select id="sty" name="t"><option value="wheel">🎡 Spin the wheel</option><option value="quiz">❓ Simple question</option></select></div>
        <div id="wheelBox" class="field"><label for="sg">Wheel gifts (one per line, 2 to 6, fun things only)</label><textarea id="sg" name="g" rows="6" placeholder="${esc(DEFAULT_GIFTS.join('\n'))}"></textarea><span class="hint">Leave empty to use ours.</span></div>
        <div id="quizBox" hidden><div class="field"><label for="sq">Question</label><input id="sq" name="q" maxlength="120" placeholder="Which month does the new year start?"></div>
          <div class="field"><label for="so1">Answer 1 (correct)</label><input id="so1" name="o1" maxlength="50"></div><div class="field"><label for="so2">Answer 2</label><input id="so2" name="o2" maxlength="50"></div><div class="field"><label for="so3">Answer 3</label><input id="so3" name="o3" maxlength="50"></div></div>
        <p class="hint">Gifts here are fun and virtual. ${code ? 'Your referral code is added to the link, so your friend can join under you.' : '<a href="#/login?next=/surprise">Log in</a> first to add your referral code to the link.'}</p>
        <div id="formMsg" aria-live="polite"></div><button class="btn btn-primary" type="submit">Make my surprise link</button>
        <div id="out" hidden><div class="field"><label>Your link</label><input id="lnk" readonly></div><div class="quick"><button class="btn btn-outline btn-small" id="cp" type="button">Copy</button><a class="btn btn-primary btn-small" id="wa" target="_blank" rel="noopener noreferrer">Send on WhatsApp</a><a class="btn btn-outline btn-small" id="pv" href="#/surprise">Preview</a></div></div></form>` });
  },
  mount(root, ctx) {
    const raw = ctx.query.get('d');
    if (raw) {
      const d = dec(raw); if (!d) return; const reveal = root.querySelector('#reveal'); const res = root.querySelector('#result');
      if (d.t === 'wheel') {
        const g = root.querySelector('#wheelG'); const btn = root.querySelector('#spin'); let spun = false;
        btn.addEventListener('click', () => {
          if (spun) return; spun = true; btn.disabled = true; const n = d.g.length; const win = rnd(n); const seg = 360 / n;
          const deg = 360 * 6 + (360 - (win * seg + seg / 2));
          g.style.transition = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'none' : 'transform 4.2s cubic-bezier(.12,.7,.1,1)'; g.style.transform = `rotate(${deg}deg)`;
          setTimeout(() => { res.innerHTML = `<strong class="sp-win">You got: ${esc(d.g[win])}</strong>`; reveal.innerHTML = card(d); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 50 : 4400);
        });
      } else {
        root.querySelectorAll('.quiz-opts [data-i]').forEach((b) => b.addEventListener('click', () => {
          if (Number(b.dataset.i) === d.a) { res.innerHTML = '<strong class="sp-win">Correct! 🎉</strong>'; root.querySelector('.quiz-opts').remove(); reveal.innerHTML = card(d); }
          else { res.textContent = 'Not quite – try another answer!'; b.disabled = true; }
        }));
      }
      return;
    }
    const f = root.querySelector('#spForm'); const out = root.querySelector('#formMsg'); const ty = f.t;
    ty.addEventListener('change', () => { root.querySelector('#wheelBox').hidden = ty.value !== 'wheel'; root.querySelector('#quizBox').hidden = ty.value !== 'quiz'; });
    f.addEventListener('submit', (e) => {
      e.preventDefault(); const name = clip(f.f.value, 30); const to = clip(f.to.value, 30);
      if (!name || !to) return void (out.innerHTML = '<div class="notice notice-err" role="alert">Please write your name and your friend’s name.</div>');
      const o = { t: ty.value, f: name, to, m: clip(f.m.value, 160), ref: (state.profile?.referral_code || '') };
      if (o.t === 'wheel') { const g = f.g.value.split('\n').map((x) => clip(x, 28)).filter(Boolean); if (g.length === 1 || g.length > 6) return void (out.innerHTML = '<div class="notice notice-err" role="alert">Write 2 to 6 gifts, or leave the box empty.</div>'); if (g.length) o.g = g; }
      else { o.q = clip(f.q.value, 120); o.o = [f.o1.value, f.o2.value, f.o3.value].map((x) => clip(x, 50)).filter(Boolean); o.a = 0; if (!o.q || o.o.length < 2) return void (out.innerHTML = '<div class="notice notice-err" role="alert">Write a question and at least 2 answers (the first answer is the correct one).</div>'); }
      // shuffle quiz answers so the correct one is not always first
      if (o.t === 'quiz') { const right = o.o[0]; o.o.sort(() => rnd(3) - 1); o.a = o.o.indexOf(right); }
      const link = `${location.origin}${location.pathname}#/surprise?d=${enc(o)}`;
      out.innerHTML = ''; root.querySelector('#out').hidden = false; root.querySelector('#lnk').value = link; root.querySelector('#pv').href = `#/surprise?d=${enc(o)}`;
      root.querySelector('#wa').href = `https://wa.me/?text=${encodeURIComponent(`🎁 ${name} sent you a Happy New Year surprise! Open it: ${link}`)}`;
      root.querySelector('#cp').onclick = async () => { try { await navigator.clipboard.writeText(link); out.innerHTML = '<div class="notice notice-ok" role="status">Copied!</div>'; } catch { root.querySelector('#lnk').select(); } };
    });
  },
};
