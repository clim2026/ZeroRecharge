import { icon } from '../icons.js';
import { SECTIONS, sectionOf } from '../nav.js';

export function pageHero(title, subtitle = '', crumb = '') {
  return `<section class="page-hero"><div class="container">
    ${crumb ? `<div class="crumbs"><a href="#/">Home</a> / ${crumb}</div>` : ''}
    <h1>${title}</h1>${subtitle ? `<p>${subtitle}</p>` : ''}
  </div></section>`;
}

// Tab row showing the sibling pages of a section (Recharge, Wallet, ...).
export function subnav(path) {
  const key = sectionOf(path);
  const s = SECTIONS[key];
  if (!s) return '';
  const links = s.items
    .map(([label, p]) => `<a href="#${p}" ${p === path ? 'class="active" aria-current="page"' : ''}>${label}</a>`)
    .join('');
  return `<nav class="subnav" aria-label="${s.label} pages"><div class="container">${links}</div></nav>`;
}

export function notice(type, html) {
  return `<div class="notice notice-${type}" role="note">${html}</div>`;
}

export function shell({ title, subtitle, crumb, path, body }) {
  return `${pageHero(title, subtitle, crumb)}${subnav(path || '')}<div class="page-body"><div class="container">${body}</div></div>`;
}

// A page for something that is designed but not switched on yet. Never pretends to work.
export function statePage({ ico = 'clock', heading, text, actions = [] }) {
  const btns = actions
    .map((a) => `<a class="btn ${a.kind || 'btn-primary'}" href="#${a.to}">${a.label}</a>`)
    .join('');
  return `<div class="panel state">
    <div class="big">${icon(ico)}</div>
    <h2>${heading}</h2><p>${text}</p>
    <div class="actions">${btns}</div>
  </div>`;
}

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
