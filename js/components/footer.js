import { CONFIG } from '../config.js';
import { icon } from '../icons.js';
import { SECTIONS, LEGAL } from '../nav.js';
import { logo } from './header.js';

const list = (items) => `<ul>${items.map(([l, p]) => `<li><a href="#${p}">${l}</a></li>`).join('')}</ul>`;

// Escape text coming from config before putting it into HTML.
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function contactBlock() {
  const c = CONFIG.contact;
  const rows = [];
  if (c.email) rows.push(`<li>${icon('mail')}<a href="mailto:${esc(c.email)}">${esc(c.email)}</a></li>`);
  if (c.phone) rows.push(`<li>${icon('phone')}<a href="tel:${esc(c.phone.replace(/\s/g, ''))}">${esc(c.phone)}</a></li>`);
  if (c.address) rows.push(`<li>${icon('pin')}<span>${esc(c.address)}</span></li>`);
  if (c.hours) rows.push(`<li>${icon('clock')}<span>${esc(c.hours)}</span></li>`);
  if (!rows.length) rows.push(`<li>${icon('info')}<span>Contact details will be published here soon.</span></li>`);
  rows.push(`<li>${icon('headset')}<a href="#/support/contact">Contact Us page</a></li>`);

  const socials = Object.entries(CONFIG.social)
    .filter(([, url]) => /^https?:\/\//i.test(url))
    .map(([name, url]) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(name)}</a>`)
    .join('');
  return `<h4>Contact</h4><ul class="footer-contact">${rows.join('')}</ul>${socials ? `<div class="socials" aria-label="Social media">${socials}</div>` : ''}`;
}

export function renderFooter() {
  const quick = [['Home', '/'], ['Recharge', '/recharge'], ['Wallet', '/wallet'], ['Referral', '/referral'], ['Offers', '/offers'], ['Free Recharge Rules', '/free-recharge-rules'], ['Send a Surprise Gift', '/gift/new'], ['New Year Surprise', '/surprise'], ['Support', '/support']];
  return `<footer class="site-footer">
    <div class="container footer-grid">
      <div class="footer-brand">${logo(true)}<p>${esc(CONFIG.brand.footerTagline)}</p><p>${esc(CONFIG.brand.description)}</p></div>
      <div><h4>Quick Links</h4>${list(quick)}</div>
      <div><h4>Recharge</h4>${list(SECTIONS.recharge.items)}</div>
      <div><h4>Booking</h4>${list(SECTIONS.booking.items)}</div>
      <div><h4>Legal</h4>${list(LEGAL)}</div>
      <div>${contactBlock()}</div>
    </div>
    <div class="container footer-bottom">
      <span>© ${new Date().getFullYear()} ${esc(CONFIG.brand.name)}. All rights reserved.</span>
      <span>Test-mode platform · Terms apply</span>
    </div>
  </footer>`;
}
