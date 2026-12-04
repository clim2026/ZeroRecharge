import { CONFIG } from '../config.js';
import { icon } from '../icons.js';
import { shell, notice, statePage, esc } from './shared.js';
import { db } from '../api.js';
import { ready, isLoggedIn } from '../store.js';
import { fmtDate } from '../util.js';
import { rulesBox } from './rules.js';
import { sliderHtml, mountSlider } from './home.js';

const cardLink = (ic, title, text, to) =>
  `<a class="mini-card" href="#${to}"><span class="ico">${icon(ic)}</span><span><h3>${title}</h3><p>${text}</p></span></a>`;

export const firstRecharge = {
  title: 'First Recharge Free',
  render: async () => shell({
    title: 'First Recharge Free!',
    subtitle: 'Register, verify your account and become eligible for a promotional first recharge.',
    crumb: 'First Recharge Free',
    body: `
    ${notice('warn', '<strong>Terms and conditions apply.</strong> Free recharge is earned by inviting friends who add money to their own wallet. Read the rules below and the <a href="#/promotional-offer-terms">Promotional Offer Terms</a>.')}
    ${await rulesBox()}
    <div class="panel"><h2>How it works</h2>
      <ol class="steps">
        <li><strong>Create your account</strong><br>Register with your email and mobile number.</li>
        <li><strong>Verify</strong><br>Verify your account so that every offer goes to a real person.</li>
        <li><strong>Invite friends and unlock</strong><br>When enough friends have each added the minimum amount to their wallet, you can claim your free recharge. Every recharge status is shown honestly: Pending, Successful, Failed, Refund Pending or Refunded.</li>
      </ol>
      <div class="actions" style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn btn-primary" href="#/register">Register now</a><a class="btn btn-outline" href="#/promotional-offer-terms">Read offer terms</a></div>
    </div>
    <div class="panel"><h2>Fair-use conditions</h2>
      <ul><li>One offer per person and per verified mobile number.</li><li>You do not pay anything for your free recharge, but your friends must each add the minimum amount to their own wallet.</li><li>Duplicate accounts and automated sign-ups are not eligible.</li><li>The reward has no cash value.</li></ul>
    </div>`,
  }),
};

export const referral = {
  title: 'Refer & Earn',
  async render() { await ready; return referralView(isLoggedIn(), await rulesBox()); },
};

const referralView = (loggedIn, rules) => shell({
    title: 'Refer & Earn', subtitle: 'Invite friends and earn promotional recharge rewards.', crumb: 'Refer & Earn', path: '/referral',
    body: `
    ${rules}
    ${loggedIn ? notice('ok', 'You are logged in – <a href="#/referral/code">get your referral link</a> or <a href="#/referral/progress">see your progress</a>.') : notice('info', 'Log in to get your personal referral code and link.')}
    <div class="panel"><h2>The idea</h2>
      <ol class="steps">
        <li><strong>Share</strong><br>Get your unique code and link from your referral page.</li>
        <li><strong>Friends join and add money</strong><br>Each friend registers, verifies and adds at least the minimum amount to their own wallet.</li>
        <li><strong>Track progress</strong><br>Watch friends who added money grow towards your next free recharge.</li>
        <li><strong>Claim your free recharge</strong><br>Every set of qualifying friends gives one free recharge, up to the maximum per account.</li>
      </ol>
      <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="10" aria-valuenow="0" aria-label="Example progress bar, 0 of 10"><span></span></div>
      <p style="font-size:.85rem;color:var(--muted)">Illustration only – your real progress is on your <a href="#/referral/progress">progress page</a>.</p>
      <div style="display:flex;gap:10px;flex-wrap:wrap">${loggedIn ? '<a class="btn btn-primary" href="#/referral/code">Get my referral link</a>' : '<a class="btn btn-primary" href="#/login?next=/referral/code">Login to start referring</a><a class="btn btn-outline" href="#/register">Create account</a>'}</div>
    </div>
    <div class="panel"><h2>Clear conditions</h2>
      <ul><li>Your friends must each add the minimum amount to their own wallet. It stays their money.</li><li>Free recharges come from our marketing budget – never from other users’ money.</li><li>Self-referrals, duplicate or fake accounts and bots do not count.</li><li>Rule details are configured by ZERO RECHARGE and listed in the <a href="#/referral-terms">Referral Programme Terms</a>.</li></ul>
    </div>`,
  });

const B = (cat, theme, art, title, highlight, text) => ({ category: cat, theme, art, pill: cat.toUpperCase(), title, highlight, text, cta: 'Send a Surprise', link: '/gift/new', note: '' });
export const DEFAULT_BANNERS = () => [
  B('Friends', 'blue', 'gift', 'Send a Special Recharge Gift to Your', 'Best Friend', 'Pick a real recharge plan and add a personal message.'),
  B('Wife', 'purple', 'gift', 'A Little Surprise for', 'My Wife', 'Say thank you with a recharge she will remember.'),
  B('Husband', 'night', 'gift', 'Something Thoughtful for', 'My Husband', 'A small gift, a big smile.'),
  B('Girlfriend', 'gold', 'refer', 'Something Special for Someone', 'I Love', 'Add a photo and a sweet question.'),
  B('Boyfriend', 'green', 'gift', 'Surprise Your', 'Boyfriend', 'A recharge gift with a message from the heart.'),
  B('Mother', 'gold', 'gift', 'A Special Gift for', 'Mom', 'Keep her connected with a recharge from you.'),
  B('Father', 'night', 'wallet', 'A Thoughtful Gift for', 'Dad', 'Recharge his phone and make his day.'),
  B('Family', 'green', 'refer', 'Surprise Your', 'Family', 'Gift a recharge to someone at home this New Year.'),
  B('Special Person', 'purple', 'gift', 'For Someone', 'Special', 'Tell them they matter, with a recharge gift.'),
  B('Birthday Surprise', 'gold', 'gift', 'Birthday', 'Surprise!', 'Send a birthday recharge with a wish.'),
  B('Anniversary Surprise', 'purple', 'refer', 'Happy', 'Anniversary', 'Celebrate together, even from far away.'),
  B('New Year 2027 Surprise', 'blue', 'gift', 'Happy New Year', '2027!', 'Start the year with a surprise recharge gift.'),
];
const todayStr = () => new Date().toISOString().slice(0, 10);
export const offers = {
  title: 'Special Offers',
  mount(root) { mountSlider(root); },
  render: () => shell({
    title: 'Special Offers', subtitle: 'Promotions, surprise gifts and campaigns.', crumb: 'Offers', path: '/offers',
    body: `<div class="offer-slider">${sliderHtml((CONFIG.offerBanners && CONFIG.offerBanners.length ? CONFIG.offerBanners : DEFAULT_BANNERS()).filter((b) => (!b.start || b.start <= todayStr()) && (!b.end || b.end >= todayStr())))}</div>
    <div class="cards-2" style="margin-top:18px">
      ${cardLink('gift', 'Send a Surprise Gift', 'Gift a real recharge with a message, photos and a short link.', '/gift/new')}
      ${cardLink('gift', 'First Recharge Free', 'A promotional first recharge for eligible new users.', '/first-recharge')}
      ${cardLink('share', 'Refer & Earn', 'Invite friends and earn promotional recharge rewards.', '/referral')}
      ${cardLink('tag', 'Coupons', 'Coupon codes will be listed here when available.', '/coupons')}
      ${cardLink('star', 'Promotional Campaigns', 'Seasonal and partner campaigns.', '/offers/campaigns')}
    </div>
    <p style="margin-top:18px;font-size:.9rem;color:var(--muted)">All offers are subject to the <a href="#/promotional-offer-terms">Promotional Offer Terms</a>.</p>`,
  }),
};

export const coupons = {
  title: 'Coupons',
  async render() {
    let rows = null;
    try { rows = await db.select('coupons', { order: 'created_at.desc' }); } catch { rows = null; }
    const body = rows === null
      ? statePage({ ico: 'tag', heading: 'Coupons could not be loaded', text: 'Please check your connection and try again.', actions: [{ label: 'See special offers', to: '/offers' }] })
      : rows.length === 0
        ? statePage({ ico: 'tag', heading: 'No active coupons right now', text: 'When coupons are available they will appear here with their conditions and expiry dates.', actions: [{ label: 'See special offers', to: '/offers' }] })
        : `<div class="cards-2">${rows.map((c) => `<div class="mini-card"><span class="ico">${icon('tag')}</span><span><h3>${esc(c.title)} ${c.discount_label ? `<span class="badge badge-ok">${esc(c.discount_label)}</span>` : ''}</h3><p>${esc(c.description)}</p><p><code>${esc(c.code)}</code> · ${c.valid_until ? 'valid until ' + esc(fmtDate(c.valid_until)) : 'no expiry'}</p></span></div>`).join('')}</div>
           <p style="margin-top:14px;font-size:.88rem;color:var(--muted)">Coupon codes are listed for information. Automatic redemption at checkout is not available yet.</p>`;
    return shell({ title: 'Coupons', subtitle: 'Coupon codes you can use on eligible services.', crumb: 'Coupons', path: '/coupons', body });
  },
};

export const campaigns = {
  title: 'Promotional Campaigns',
  render: () => shell({
    title: 'Promotional Campaigns', subtitle: 'Seasonal and partner campaigns.', crumb: 'Offers / Campaigns', path: '/offers/campaigns',
    body: statePage({ ico: 'star', heading: 'No campaigns running yet', text: 'Campaigns will be announced here before they start, together with their terms.', actions: [{ label: 'See special offers', to: '/offers' }] }),
  }),
};

const FAQ = [
  ['Is ZERO RECHARGE live?', 'Not yet for real money. The platform is in test mode, so no real recharge, payment or booking is processed. We will announce clearly when services go live.'],
  ['How does First Recharge Free work?', 'Eligible new users who register and verify their account can receive a promotional first recharge. Conditions are explained on the <a href="#/first-recharge">First Recharge Free</a> page.'],
  ['Do I have to deposit money to get a free recharge?', 'You do not pay for your free recharge. But your friends must each add the minimum amount to their own wallet, because sharing alone does not unlock it. See the <a href="#/free-recharge-rules">Free Recharge Rules</a>.'],
  ['How will I know if my recharge worked?', 'Every order will show a status – Pending, Successful, Failed, Refund Pending or Refunded – and "Successful" will be shown only after the provider confirms it.'],
  ['What happens if a payment fails?', 'Please read the <a href="#/refund-policy">Refund Policy</a>. Failed transactions are refunded as described there.'],
  ['How can I reach support?', 'Use the <a href="#/support/contact">Contact Us</a> page. After accounts launch you can also raise a support ticket and track it.'],
];

export const help = {
  title: 'Help Center',
  render: () => shell({
    title: 'Help Center', subtitle: 'Answers to common questions.', crumb: 'Support', path: '/support',
    body: `<div class="panel"><h2>Frequently asked questions</h2>${FAQ.map(([q, a]) => `<details class="faq"><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>
    <div class="cards-2">
      ${cardLink('headset', 'Contact Us', 'See how to reach us.', '/support/contact')}
      ${cardLink('ticket', 'Raise a Support Ticket', 'Log in to create and follow a ticket.', '/support/new-ticket')}
    </div>`,
  }),
};

export const contact = {
  title: 'Contact Us',
  render: () => {
    const c = CONFIG.contact;
    const rows = [];
    if (c.email) rows.push(['Email', `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>`]);
    if (c.phone) rows.push(['Phone', `<a href="tel:${esc(c.phone.replace(/\s/g, ''))}">${esc(c.phone)}</a>`]);
    if (c.address) rows.push(['Address', esc(c.address)]);
    if (c.hours) rows.push(['Support hours', esc(c.hours)]);
    return shell({
      title: 'Contact Us', subtitle: 'We are happy to help.', crumb: 'Support / Contact', path: '/support/contact',
      body: `<div class="panel"><h2>Contact details</h2>
        ${rows.length ? `<dl class="kv">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>` : notice('info', 'Official contact details will be published here soon. Until then, please use the <a href="#/support">Help Center</a>.')}
      </div>
      <div class="panel"><h2>Need help with an order?</h2><p>After you log in, you can raise a support ticket and follow its progress.</p><a class="btn btn-primary" href="#/support/new-ticket">Raise a support ticket</a></div>`,
    });
  },
};

export const comingServices = {
  title: 'More Services',
  render: () => shell({
    title: 'More Services Coming Soon', subtitle: 'ZERO RECHARGE is built to grow.', crumb: 'Services',
    body: statePage({ ico: 'plus', heading: 'New services are on the way', text: 'We plan to add more digital services over time. Meanwhile, explore everything that is already designed.', actions: [{ label: 'Mobile Recharge', to: '/recharge/mobile' }, { label: 'Back to Home', to: '/', kind: 'btn-outline' }] }),
  }),
};

export const notFound = {
  title: 'Page not found',
  render: () => shell({
    title: 'Page not found', subtitle: 'That address does not exist.',
    body: statePage({ ico: 'info', heading: 'We could not find this page', text: 'Check the address, or go back to the home page.', actions: [{ label: 'Back to Home', to: '/' }, { label: 'Help Center', to: '/support', kind: 'btn-outline' }] }),
  }),
};
