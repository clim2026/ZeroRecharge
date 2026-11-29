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

export const home = {
  title: 'Recharge, Pay & Book',
  render() {
    const KEYS = ['mobile', 'dth', 'electricity', 'water', 'movie', 'bus', 'train', 'more'];
    const off = new Set(CONFIG.services.filter((x) => x.enabled === false).map((x) => x.key));
    const services = SERVICES.filter((_, i) => !off.has(KEYS[i])).map(([label, path, ic, c, tint]) =>
      `<a class="service-card tilt" href="#${path}" style="--c:${c};--tint:${tint}"><span class="ico">${icon(ic)}</span><span>${label}</span></a>`).join('');
    const why = WHY.map(([label, ic, c, sub, path]) =>
      `<a class="why-card tilt" href="#${path}" style="--c:${c};text-decoration:none">${icon(ic)}<span>${label}</span><small>${sub}</small></a>`).join('');
    return `
    <div class="container hero-wrap">
      <section class="hero" aria-labelledby="heroTitle">
        <div class="hero-copy">
          <div class="hero-pill">${icon('crown')} ZERO RECHARGE</div>
          <h1 id="heroTitle">${esc(CONFIG.hero.heading)} <span class="free">${esc(CONFIG.hero.highlight)}</span></h1>
          <p class="hero-sub">${esc(CONFIG.hero.subheading)}</p>
          <a class="btn btn-yellow" href="#/first-recharge">${esc(CONFIG.hero.cta)} ${icon('arrow')}</a>
          <p class="hero-note">${esc(CONFIG.hero.note)}</p>
        </div>
        <div class="hero-art"><span class="coin coin-1" aria-hidden="true"></span><span class="coin coin-2" aria-hidden="true"></span><span class="coin coin-3" aria-hidden="true"></span>
          <img src="assets/img/hero-person.png" alt="Smiling woman holding a phone with the ZERO RECHARGE app and pointing at a gift box" width="1038" height="918" fetchpriority="high">
          <div class="hero-badge">${icon('shield')}<span>Security-first<br>platform</span></div>
        </div>
      </section>
    </div>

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
