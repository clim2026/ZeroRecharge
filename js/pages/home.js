import { icon } from '../icons.js';
import { CONFIG } from '../config.js';
import { esc } from '../util.js';

export const SERVICES = [
  ['Mobile Recharge', '/recharge/mobile', 'phone', '#12a150', '#e3f7ec'],
  ['DTH Recharge', '/recharge/dth', 'dish', '#1e6bff', '#e8f0ff'],
  ['Electricity Bill Payment', '/recharge/electricity', 'bolt', '#f08a00', '#fff1d6'],
  ['Water Bill Payment', '/recharge/water', 'drop', '#1597e5', '#e1f3fd'],
  ['Movie Tickets', '/booking/movie', 'film', '#26324d', '#e8ebf2'],
  ['Bus Tickets', '/booking/bus', 'bus', '#1e6bff', '#e8f0ff'],
  ['Train Tickets', '/booking/train', 'train', '#123bbd', '#e5ebfb'],
  ['More Services Coming Soon', '/services/coming-soon', 'plus', '#26324d', '#eef1f6'],
];

const WHY = [
  ['First Recharge Offer', 'gift', '#f08a00', 'Terms apply', '/first-recharge'],
  ['Secure Transactions', 'shield', '#1e6bff', 'Security first', '/privacy-policy'],
  ['Fast Service', 'bolt', '#12a150', 'Built for speed', '/about'],
  ['Customer Support', 'headset', '#6d3bd6', 'We are here to help', '/support'],
  ['Special Offers', 'tag', '#e0457b', 'Coupons & campaigns', '/offers'],
];

const referArt = `<svg viewBox="0 0 220 150" role="img" aria-label="Friends connected through referrals">
  <g stroke="#9db8ff" stroke-width="2" fill="none" stroke-dasharray="4 4">
    <line x1="110" y1="78" x2="40" y2="36"/><line x1="110" y1="78" x2="180" y2="36"/><line x1="110" y1="78" x2="40" y2="120"/><line x1="110" y1="78" x2="180" y2="120"/>
  </g>
  ${[[40, 36], [180, 36], [40, 120], [180, 120]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="20" fill="${['#ffc928', '#ff7a59', '#4fd1c5', '#a78bfa'][i]}"/><circle cx="${x}" cy="${y - 5}" r="7" fill="#fff"/><path d="M${x - 12} ${y + 16}a12 12 0 0 1 24 0z" fill="#fff"/>`).join('')}
  <circle cx="110" cy="78" r="30" fill="#fff" stroke="#ffc928" stroke-width="4"/><circle cx="110" cy="70" r="10" fill="#1e6bff"/><path d="M92 98a18 18 0 0 1 36 0z" fill="#1e6bff"/>
</svg>`;

const walletArt = `<svg viewBox="0 0 200 190" role="img" aria-label="Secure wallet shield">
  <defs><linearGradient id="sg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7fc4ff"/><stop offset="1" stop-color="#2a7bff"/></linearGradient></defs>
  <path d="M100 8 28 36v56c0 46 31 76 72 90 41-14 72-44 72-90V36z" fill="url(#sg)" opacity=".9" stroke="#cfe6ff" stroke-width="5"/>
  <rect x="68" y="84" width="64" height="52" rx="9" fill="#fff"/>
  <path d="M82 84V68a18 18 0 0 1 36 0v16" fill="none" stroke="#fff" stroke-width="9"/>
  <circle cx="100" cy="106" r="7" fill="#f5a300"/><rect x="97" y="108" width="6" height="16" rx="3" fill="#f5a300"/>
</svg>`;

// ---- Home slider (slides can be edited in Admin → Home Slider) ----
export const DEFAULT_SLIDES = () => [
  { theme: 'blue', art: 'person', pill: 'ZERO RECHARGE', title: CONFIG.hero.heading, highlight: CONFIG.hero.highlight, text: CONFIG.hero.subheading, cta: CONFIG.hero.cta, link: '/free-recharge-rules', note: CONFIG.hero.note },
  { theme: 'gold', art: 'refer', pill: 'REFER & EARN', title: 'Invite Friends', highlight: 'Win!', text: 'Invite friends who add money to their own wallet and unlock free recharges.', cta: 'See the simple rules', link: '/free-recharge-rules', note: '*Terms and conditions apply.' },
  { theme: 'purple', art: 'gift', pill: 'HAPPY NEW YEAR', title: 'Surprise a Friend', highlight: 'Gift!', text: 'Send a New Year surprise – spin the wheel or answer a question together.', cta: 'Make a surprise', link: '/surprise', note: '' },
  { theme: 'green', art: 'wallet', pill: 'SECURE WALLET', title: 'Your Wallet,', highlight: 'Safe', text: 'Add money, recharge fast and see every transaction clearly.', cta: 'Open my wallet', link: '/wallet', note: '' },
];
const THEMES = new Set(['blue', 'gold', 'green', 'purple', 'night']);
const safeLink = (l) => (typeof l === 'string' && /^\/[A-Za-z0-9\-_/?=&%.]*$/.test(l) ? l : '/');
const safeImg = (u) => (typeof u === 'string' && /^https:\/\/[^\s"'<>]+$/.test(u) ? u : '');
function slideHtml(sl, i) {
  const theme = THEMES.has(sl.theme) ? sl.theme : 'blue';
  const hl = String(sl.highlight || '');
  const img = safeImg(sl.image);
  const art = img ? `<img src="${esc(img)}" alt="" loading="${i ? 'lazy' : 'eager'}" referrerpolicy="no-referrer">`
    : sl.art === 'person' ? `<span class="coin coin-1" aria-hidden="true"></span><span class="coin coin-2" aria-hidden="true"></span><span class="coin coin-3" aria-hidden="true"></span><img src="assets/img/hero-person.png" alt="Smiling woman holding a phone with the ZERO RECHARGE app and pointing at a gift box" width="1038" height="918" ${i ? '' : 'fetchpriority="high"'}>`
    : `<div class="slide-art" aria-hidden="true">${sl.art === 'refer' ? referArt : sl.art === 'wallet' ? walletArt : giftArt}</div>`;
  return `<section class="hero hero-slide t-${theme} ${i === 0 ? 'on' : ''}" ${i === 0 ? '' : 'aria-hidden="true"'} role="group" aria-roledescription="slide" aria-label="Slide ${i + 1}">
    <div class="hero-copy">
      ${sl.pill ? `<div class="hero-pill">${icon('crown')} ${esc(sl.pill)}</div>` : ''}
      <${i === 0 ? 'h1' : 'h2'} class="slide-h">${esc(sl.title)} ${hl ? `<span class="${hl.length <= 8 ? 'free' : 'hl'}">${esc(hl)}</span>` : ''}</${i === 0 ? 'h1' : 'h2'}>
      ${sl.text ? `<p class="hero-sub">${esc(sl.text)}</p>` : ''}
      ${sl.cta ? `<a class="btn btn-yellow" href="#${safeLink(sl.link)}" ${i ? 'tabindex="-1"' : ''}>${esc(sl.cta)} ${icon('arrow')}</a>` : ''}
      ${sl.note ? `<p class="hero-note">${esc(sl.note)}</p>` : ''}
    </div>
    <div class="hero-art">${art}${i === 0 ? `<div class="hero-badge">${icon('shield')}<span>Security-first<br>platform</span></div>` : ''}</div>
  </section>`;
}
export function sliderHtml(slidesArg) {
  const slides = (slidesArg || (CONFIG.slides && CONFIG.slides.length ? CONFIG.slides : DEFAULT_SLIDES())).slice(0, 12);
  return `<div class="slider" role="region" aria-roledescription="carousel" aria-label="Highlights" data-count="${slides.length}">
    <div class="slides" aria-live="off">${slides.map(slideHtml).join('')}</div>
    ${slides.length > 1 ? `<button class="slider-btn prev" type="button" aria-label="Previous slide">‹</button><button class="slider-btn next" type="button" aria-label="Next slide">›</button>
    <div class="slider-dots" role="group" aria-label="Choose slide">${slides.map((_, i) => `<button type="button" data-i="${i}" aria-label="Go to slide ${i + 1}" ${i === 0 ? 'aria-current="true"' : ''}></button>`).join('')}</div>` : ''}
  </div>`;
}
export function mountSlider(root) {
  const box = root.querySelector('.slider'); if (!box) return;
  const slides = [...box.querySelectorAll('.hero-slide')]; if (slides.length < 2) return;
  const dots = [...box.querySelectorAll('.slider-dots button')]; let cur = 0; let timer = null; let paused = false;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const show = (n) => {
    cur = (n + slides.length) % slides.length;
    slides.forEach((el, i) => { el.classList.toggle('on', i === cur); el.setAttribute('aria-hidden', i === cur ? 'false' : 'true'); el.querySelectorAll('a').forEach((a) => { a.tabIndex = i === cur ? 0 : -1; }); });
    dots.forEach((d, i) => (i === cur ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current')));
  };
  const stop = () => { clearInterval(timer); timer = null; };
  const start = () => { stop(); if (!reduce && !paused && document.body.contains(box)) timer = setInterval(() => { if (!document.body.contains(box)) return stop(); show(cur + 1); }, 6500); };
  box.querySelector('.prev').addEventListener('click', () => { show(cur - 1); start(); });
  box.querySelector('.next').addEventListener('click', () => { show(cur + 1); start(); });
  dots.forEach((d) => d.addEventListener('click', () => { show(Number(d.dataset.i)); start(); }));
  box.addEventListener('mouseenter', () => { paused = true; stop(); }); box.addEventListener('mouseleave', () => { paused = false; start(); });
  box.addEventListener('focusin', () => { paused = true; stop(); }); box.addEventListener('focusout', () => { paused = false; start(); });
  let x0 = null; box.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  box.addEventListener('touchend', (e) => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 45) { show(cur + (dx < 0 ? 1 : -1)); start(); } }, { passive: true });
  start();
}

const giftArt = `<svg viewBox="0 0 200 190" role="img" aria-label="Gift box">
  <rect x="34" y="84" width="132" height="86" rx="10" fill="#fff"/><rect x="26" y="62" width="148" height="30" rx="9" fill="#ffd24a"/>
  <rect x="92" y="62" width="16" height="108" fill="#ff5d8f"/><path d="M100 62c-20-34-52-26-44-8 6 12 30 10 44 8zm0 0c20-34 52-26 44-8-6 12-30 10-44 8z" fill="#ff5d8f"/>
  <circle cx="40" cy="30" r="5" fill="#fff"/><circle cx="168" cy="40" r="4" fill="#ffd24a"/><circle cx="150" cy="14" r="3" fill="#fff"/></svg>`;

export const home = {
  title: 'Free Recharge, Pay & Book',
  mount(root) { mountSlider(root); },
  render() {
    const KEYS = ['mobile', 'dth', 'electricity', 'water', 'movie', 'bus', 'train', 'more'];
    const off = new Set(CONFIG.services.filter((x) => x.enabled === false).map((x) => x.key));
    const services = SERVICES.filter((_, i) => !off.has(KEYS[i])).map(([label, path, ic, c, tint]) =>
      `<a class="service-card tilt" href="#${path}" style="--c:${c};--tint:${tint}"><span class="ico">${icon(ic)}</span><span>${label}</span></a>`).join('');
    const why = WHY.map(([label, ic, c, sub, path]) =>
      `<a class="why-card tilt" href="#${path}" style="--c:${c};text-decoration:none">${icon(ic)}<span>${label}</span><small>${sub}</small></a>`).join('');
    return `
    <div class="container hero-wrap">${sliderHtml()}</div>

    <section class="section" aria-labelledby="svcTitle"><div class="container">
      <h2 class="section-title" id="svcTitle">${icon('bolt')} Our Services</h2>
      <div class="grid-services">${services}</div>
    </div></section>

    <div class="container promo-grid">
      <section class="promo promo-refer tilt" aria-labelledby="referTitle">
        <div>
          <h2 id="referTitle">Refer &amp; Earn</h2>
          <p>Invite Friends &amp; Get Promotional Recharge Rewards!</p>
          <a class="btn btn-yellow btn-small" href="#/referral">Start Referring Now ${icon('arrow')}</a>
        </div>
        <div class="promo-art">${referArt}</div>
      </section>
      <section class="promo promo-wallet tilt" aria-labelledby="walletTitle">
        <div>
          <h2 id="walletTitle">Your Wallet,<br>Our Priority</h2>
          <p>Secure, Fast &amp; Reliable Transactions.</p>
          <a class="btn btn-yellow btn-small" href="#/wallet">Explore Wallet ${icon('arrow')}</a>
        </div>
        <div class="promo-art">${walletArt}</div>
      </section>
    </div>

    <section class="section" aria-labelledby="whyTitle"><div class="container">
      <h2 class="section-title" id="whyTitle">Why Choose ZERO RECHARGE?</h2>
      <div class="why-grid">${why}</div>
    </div></section>
    <div class="bottom-gap"></div>`;
  },
};
