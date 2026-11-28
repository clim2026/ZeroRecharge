import { CONFIG } from '../config.js';
import { icon, boltLogo } from '../icons.js';
import { SECTIONS, HEADER_NAV, sectionOf } from '../nav.js';

export function logo(light = false) {
  return `<a class="logo ${light ? 'logo-light' : ''}" href="#/" aria-label="ZERO RECHARGE – Home">${boltLogo()}<span class="logo-text">ZERO<br>RECHARGE</span></a>`;
}

function desktopNav() {
  return HEADER_NAV.map((n) => {
    const key = n.section || 'home';
    const href = n.path || SECTIONS[n.section].path;
    if (!n.dropdown) {
      return `<a class="nav-link" data-section="${key}" href="#${href}">${n.label}</a>`;
    }
    const items = SECTIONS[n.section].items
      .map(([label, path]) => `<a href="#${path}">${label}</a>`)
      .join('');
    return `<div class="has-dd">
      <button class="nav-link" data-section="${key}" type="button" aria-haspopup="true" aria-expanded="false">${n.label} ${icon('chevron')}</button>
      <div class="dd">${items}</div>
    </div>`;
  }).join('');
}

function mobileNav() {
  const groups = HEADER_NAV.map((n) => {
    if (!n.section) return `<a href="#${n.path}">${n.label}</a>`;
    const s = SECTIONS[n.section];
    const items = s.items.map(([label, path]) => `<a href="#${path}">${label}</a>`).join('');
    return `<details><summary>${s.label} ${icon('chevron')}</summary><div class="sub">${items}</div></details>`;
  }).join('');
  return `${groups}
    <div class="m-actions">
      <a class="btn btn-outline" href="#/login">Login</a>
      <a class="btn btn-primary" href="#/register">Register</a>
    </div>`;
}

export function renderHeader() {
  const bar = CONFIG.testMode
    ? `<div class="testbar" role="note"><strong>TEST MODE</strong> – demo platform only. No real recharge, payment or booking is processed yet.</div>`
    : '';
  return `${bar}
  <header class="site-header">
    <div class="container header-inner">
      ${logo()}
      <nav class="nav-desktop" aria-label="Main">${desktopNav()}</nav>
      <div class="header-actions">
        <a class="btn btn-outline btn-small" href="#/login">Login</a>
        <a class="btn btn-primary btn-small" href="#/register">Register</a>
      </div>
      <button class="menu-toggle" type="button" id="menuToggle" aria-expanded="false" aria-controls="navMobile" aria-label="Open menu">${icon('menu')}</button>
    </div>
    <nav class="nav-mobile" id="navMobile" aria-label="Mobile">${mobileNav()}</nav>
  </header>`;
}

export function mountHeader(root) {
  const toggle = root.querySelector('#menuToggle');
  const panel = root.querySelector('#navMobile');
  const setOpen = (open) => {
    panel.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    toggle.innerHTML = icon(open ? 'close' : 'menu');
  };
  toggle.addEventListener('click', () => setOpen(!panel.classList.contains('open')));
  panel.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });

  // Desktop dropdowns also open on click/tap (hover and keyboard focus are handled in CSS).
  root.querySelectorAll('.has-dd > button').forEach((btn) => {
    btn.addEventListener('click', () => {
      const wrap = btn.parentElement;
      const open = !wrap.classList.contains('open');
      root.querySelectorAll('.has-dd.open').forEach((w) => w.classList.remove('open'));
      wrap.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', String(open));
    });
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.has-dd')) root.querySelectorAll('.has-dd.open').forEach((w) => w.classList.remove('open'));
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { root.querySelectorAll('.has-dd.open').forEach((w) => w.classList.remove('open')); setOpen(false); }
  });
  root.querySelectorAll('.dd a').forEach((a) => a.addEventListener('click', () => {
    root.querySelectorAll('.has-dd.open').forEach((w) => w.classList.remove('open'));
    if (document.activeElement) document.activeElement.blur();
  }));
}

export function updateHeader(root, ctx) {
  const current = sectionOf(ctx.path);
  root.querySelectorAll('.nav-link').forEach((el) => {
    el.classList.toggle('active', el.dataset.section === current);
  });
  const panel = root.querySelector('#navMobile');
  if (panel) panel.classList.remove('open');
}
