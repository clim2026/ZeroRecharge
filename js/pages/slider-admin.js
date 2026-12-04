import { db } from '../api.js';
import { refresh } from '../router.js';
import { CONFIG } from '../config.js';
import { esc, friendlyError } from '../util.js';
import { adminShell, msg } from './layout.js';
import { DEFAULT_SLIDES } from './home.js';
import { DEFAULT_BANNERS } from './content.js';

// Admin → Home Slider. Saved as the public setting "site.home_slides"; the server checks the "content" permission.
const THEMES = [['blue', 'Blue'], ['gold', 'Gold / orange'], ['green', 'Green'], ['purple', 'Purple'], ['night', 'Dark night']];
const ARTS = [['person', 'Person with phone (big picture)'], ['refer', 'Friends / referral'], ['gift', 'Gift box'], ['wallet', 'Wallet shield'], ['none', 'No picture']];
const MAX = 8;

const field = (n, label, v, max, hint = '') => `<div class="field"><label>${label}</label><input data-f="${n}" value="${esc(v || '')}" maxlength="${max}">${hint ? `<span class="hint">${hint}</span>` : ''}</div>`;
const select = (n, label, opts, v) => `<div class="field"><label>${label}</label><select data-f="${n}">${opts.map(([k, l]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>`;
const card = (s, i, banners) => `<div class="panel slide-edit" data-i="${i}"><h3>${banners ? 'Banner' : 'Slide'} ${i + 1}</h3>
  ${banners ? field('category', 'Category (Friends, Wife, Mother…)', s.category, 30) + field('start', 'Show from date (YYYY-MM-DD, optional)', s.start, 10) + field('end', 'Show until date (YYYY-MM-DD, optional)', s.end, 10) : ''}
  ${select('theme', 'Colour', THEMES, s.theme || 'blue')}${select('art', 'Picture', ARTS, s.art || 'gift')}
  ${field('pill', 'Small label (top)', s.pill, 30)}${field('title', 'Heading', s.title, 40)}${field('highlight', 'Big highlighted word', s.highlight, 20, 'Short word like Free! Win! Gift!')}
  ${field('text', 'Sub-heading', s.text, 120)}${field('cta', 'Button text', s.cta, 40)}${field('link', 'Button goes to', s.link, 80, 'Inside the site, for example /free-recharge-rules, /wallet, /surprise, /offers')}
  ${field('note', 'Small note under button', s.note, 80)}${field('image', 'Own picture web address (optional)', s.image, 300, 'Must start with https://. Leave empty to use the picture chosen above.')}
  <div class="quick"><button type="button" class="btn btn-outline btn-small" data-act="up">↑ Move up</button><button type="button" class="btn btn-outline btn-small" data-act="down">↓ Move down</button><button type="button" class="btn btn-outline btn-small" data-act="del">Delete slide</button></div></div>`;

const makeEditor = ({ key, label, path, banners, current, defaults, max }) => ({
  title: label, guard: 'admin', perm: 'content',
  render() {
    const slides = (current() && current().length ? current() : defaults());
    return adminShell({
      title: label, subtitle: banners ? 'The slideshow on the Offers page. Add banners for any occasion and set campaign dates.' : 'Change the banners on the home page. No code needed.', active: path,
      body: `<div id="formMsg" aria-live="polite"></div>
      <div class="panel"><p>Up to ${max} ${banners ? 'banners' : 'slides'}. The first slide is the main one. Changes appear after you save and reload the public site.</p>
        <div class="quick"><button class="btn btn-outline btn-small" id="addSlide" type="button">+ Add slide</button><button class="btn btn-outline btn-small" id="resetSlides" type="button">Back to default slides</button><button class="btn btn-primary btn-small" id="saveSlides" type="button">Save slider</button></div></div>
      <div id="slideList">${slides.map((x, i) => card(x, i, banners)).join('')}</div>`,
    });
  },
  mount(root) {
    const list = root.querySelector('#slideList'); const out = root.querySelector('#formMsg');
    const read = () => [...list.querySelectorAll('.slide-edit')].map((c) => Object.fromEntries([...c.querySelectorAll('[data-f]')].map((i) => [i.dataset.f, i.value.trim()])));
    const draw = (arr) => { list.innerHTML = arr.map((x, i) => card(x, i, banners)).join(''); };
    root.querySelector('#addSlide').addEventListener('click', () => { const a = read(); if (a.length >= max) return void (out.innerHTML = msg('err', `Maximum ${max}.`)); a.push({ theme: 'blue', art: 'gift', title: 'New slide', highlight: '', text: '', cta: '', link: '/' }); draw(a); });
    root.querySelector('#resetSlides').addEventListener('click', async () => {
      if (!confirm('Go back to the default slides? Your own slides will be removed.')) return;
      try { await db.rpc('admin_update_setting', { p_key: key, p_value: [] }); out.innerHTML = msg('ok', 'Default slides restored. Reload the public site.'); setTimeout(refresh, 700); } catch (e) { out.innerHTML = msg('err', friendlyError(e)); }
    });
    list.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]'); if (!b) return; const i = Number(b.closest('.slide-edit').dataset.i); const a = read();
      if (b.dataset.act === 'del') { if (a.length <= 1) return void (out.innerHTML = msg('err', 'Keep at least one slide.')); a.splice(i, 1); }
      if (b.dataset.act === 'up' && i > 0) [a[i - 1], a[i]] = [a[i], a[i - 1]];
      if (b.dataset.act === 'down' && i < a.length - 1) [a[i + 1], a[i]] = [a[i], a[i + 1]];
      draw(a);
    });
    root.querySelector('#saveSlides').addEventListener('click', async () => {
      const a = read();
      for (const [n, s] of a.entries()) {
        if (banners && s.start && !/^\d{4}-\d{2}-\d{2}$/.test(s.start)) return void (out.innerHTML = msg('err', `Banner ${n + 1}: dates must look like 2027-01-01.`));
        if (banners && s.end && !/^\d{4}-\d{2}-\d{2}$/.test(s.end)) return void (out.innerHTML = msg('err', `Banner ${n + 1}: dates must look like 2027-01-01.`));
        if (!s.title) return void (out.innerHTML = msg('err', `Slide ${n + 1}: please write a heading.`));
        if (s.link && !/^\/[A-Za-z0-9\-_/?=&%.]*$/.test(s.link)) return void (out.innerHTML = msg('err', `Slide ${n + 1}: the button link must start with / (for example /offers).`));
        if (s.image && !/^https:\/\/[^\s"'<>]+$/.test(s.image)) return void (out.innerHTML = msg('err', `Slide ${n + 1}: the picture address must start with https://`));
      }
      try { await db.rpc('admin_update_setting', { p_key: key, p_value: a }); out.innerHTML = msg('ok', 'Slider saved. Reload the public site to see it.'); window.scrollTo(0, 0); }
      catch (e) { out.innerHTML = msg('err', friendlyError(e)); }
    });
  },
});

export const adminSlider = makeEditor({ key: 'site.home_slides', label: 'Home Slider', path: '/admin/slider', banners: false, current: () => CONFIG.slides, defaults: DEFAULT_SLIDES, max: 8 });
export const adminOfferBanners = makeEditor({ key: 'site.offer_banners', label: 'Offer Banners', path: '/admin/offer-banners', banners: true, current: () => CONFIG.offerBanners, defaults: DEFAULT_BANNERS, max: 12 });
