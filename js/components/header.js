import { CONFIG } from '../config.js';
import { icon, boltLogo } from '../icons.js';
import { SECTIONS, HEADER_NAV, sectionOf } from '../nav.js';
import { state, isLoggedIn, isAdmin, isSuper } from '../store.js';
import { esc } from '../util.js';
import { auth } from '../api.js';
import { go } from '../router.js';

export function logo(light = false) {
  return `<a class="logo ${light ? 'logo-light' : ''}" href="#/" aria-label="${esc(CONFIG.brand.name)} – Home">${boltLogo()}<span class="logo-text">ZERO<br>RECHARGE</span></a>`;
}

function desktopNav() {
  return HEADER_NAV.map((n) => {
    const key = n.section || 'home';
    const href = n.path || SECTIONS[n.section].path;
    if (!n.dropdown) return `<a class="nav-link" data-section="${key}" href="#${href}">${n.label}</a>`;
    const items = SECTIONS[n.section].items.map(([label, path]) => `<a href="#${path}">${label}</a>`).join('');
    return `<div class="has-dd">
      <button class="nav-link" data-section="${key}" type="button" aria-haspopup="true" aria-expanded="false">${n.label} ${icon('chevron')}</button>
      <div class="dd">${items}</div>
    </div>`;
  }).join('');
}

function accountLinks() {
  const links = [['Dashboard', '/dashboard'], ['Wallet', '/wallet'], ['Notifications', '/notifications'], ['My Account', '/account']];
  if (isAdmin()) links.push(['Admin Panel', '/admin']);
  if (isSuper()) links.push(['Super Admin', '/super-admin']);
  return links;
}

function mobileNav() {
  const groups = HEADER_NAV.map((n) => {
    if (!n.section) return `<a href="#${n.path}">${n.label}</a>`;
    const s = SECTIONS[n.section];
    const items = s.items.map(([label, path]) => `<a href="#${path}">${label}</a>`).join('');
    return `<details><summary>${s.label} ${icon('chevron')}</summary><div class="sub">${items}</div></details>`;
  }).join('');
  const acct = isLoggedIn()
    ? `<details open><summary>${esc((state.profile?.full_name || 'My account').split(' ')[0])} ${icon('chevron')}</summary><div class="sub">${accountLinks().map(([l, p]) => `<a href="#${p}">${l}</a>`).join('')}<a href="#/logout" data-logout>Logout</a></div></details>`
    : `<div class="m-actions"><a class="btn btn-outline" href="#/login">Login</a><a class="btn btn-primary" href="#/register">Register</a></div>`;
  return groups + acct;
}

function desktopActions() {
  if (!isLoggedIn()) return `<a class="btn btn-outline btn-small" href="#/login">Login</a><a class="btn btn-primary btn-small" href="#/register">Register</a>`;
  const name = (state.profile?.full_name || state.user?.email || 'Account').split(' ')[0];
  return `<div class="has-dd acct"><button class="btn btn-outline btn-small" type="button" aria-haspopup="true" aria-expanded="false">${icon('user')} ${esc(name)} ${icon('chevron')}</button>
    <div class="dd dd-right">${accountLinks().map(([l, p]) => `<a href="#${p}">${l}</a>`).join('')}<a href="#/logout" data-logout>Logout</a></div></div>`;
}

export function renderHeader() {
  const t = CONFIG.testbar;
  const bar = t && t.enabled ? `<div class="testbar" role="note"><strong>TEST MODE</strong> – ${esc(t.text)}</div>` : '';
  return `${bar}
  <header class="site-header">
    <div class="container header-inner">
      ${logo()}
      <nav class="nav-desktop" aria-label="Main">${desktopNav()}</nav>
      <div class="header-actions">${desktopActions()}</div>
      <button class="menu-toggle" type="button" id="menuToggle" aria-expanded="false" aria-controls="navMobile" aria-label="Open menu">${icon('menu')}</button>
    </div>
    <nav class="nav-mobile" id="navMobile" aria-label="Mobile">${mobileNav()}</nav>
  </header>`;
}

// Listeners are attached ONCE on the root (event delegation), so the header can be re-drawn
// after login/logout without losing them.
export function mountHeader(root) {
  const closeAll = () => root.querySelectorAll('.has-dd.open').forEach((w) => { w.classList.remove('open'); w.querySelector('button')?.setAttribute('aria-expanded', 'false'); });
  const setMenu = (open) => {
    const panel = root.querySelector('#navMobile');
    const toggle = root.querySelector('#menuToggle');
    if (!panel || !toggle) return;
    panel.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    toggle.innerHTML = icon(open ? 'close' : 'menu');
  };

  root.addEventListener('click', async (e) => {
    if (e.target.closest('#menuToggle')) { setMenu(!root.querySelector('#navMobile').classList.contains('open')); return; }
    const logout = e.target.closest('[data-logout]');
    if (logout) { e.preventDefault(); setMenu(false); closeAll(); await auth.signOut(); go('/'); return; }
    const ddBtn = e.target.closest('.has-dd > button');
    if (ddBtn) {
      const wrap = ddBtn.parentElement;
      const open = !wrap.classList.contains('open');
      closeAll();
      wrap.classList.toggle('open', open);
      ddBtn.setAttribute('aria-expanded', String(open));
      return;
    }
    if (e.target.closest('.dd a')) { closeAll(); if (document.activeElement) document.activeElement.blur(); }
    if (e.target.closest('#navMobile a')) setMenu(false);
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.has-dd')) closeAll(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeAll(); setMenu(false); } });
}

export function updateHeader(root, ctx) {
  const current = sectionOf(ctx.path);
  root.querySelectorAll('.nav-link').forEach((el) => el.classList.toggle('active', el.dataset.section === current));
  const panel = root.querySelector('#navMobile');
  if (panel) panel.classList.remove('open');
}
