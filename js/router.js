// Tiny hash router: "#/recharge/mobile" -> route "/recharge/mobile".
// Hash routing is used because GitHub Pages is static hosting: a refresh on any page
// always works and never shows a 404.
//
// A route is { title, render(ctx) -> html | Promise<html>, mount?(outlet, ctx), guard? }.
// `guard` is just a label ('auth' | 'admin' | 'super'); main.js decides what it means.

const routes = new Map();

export function addRoute(path, def) { routes.set(path, def); }
export function hasRoute(path) { return routes.has(path); }
export function allRoutePaths() { return [...routes.keys()]; }

export function parseLocation() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [p, q] = raw.split('?');
  let path = p.startsWith('/') ? p : '/' + p;
  if (path.length > 1) path = path.replace(/\/+$/, '');
  // short gift links: #/g/<name>.<code>
  if (/^\/g\/[^/]+$/.test(path)) return { path: '/g', param: path.slice(3), query: new URLSearchParams(q || '') };
  return { path, query: new URLSearchParams(q || '') };
}

export function go(path) { location.hash = '#' + path; }
// Re-draw the current page (e.g. after saving something).
export function refresh() { window.dispatchEvent(new Event('hashchange')); }

const LOADING = '<div class="container page-body"><div class="panel state"><div class="spinner" aria-hidden="true"></div><p>Loading…</p></div></div>';
const FAILED = '<div class="container page-body"><div class="panel state"><h2>Could not load this page</h2><p>Please check your connection and try again.</p><div class="actions"><a class="btn btn-primary" href="#/">Back to Home</a></div></div></div>';

export function startRouter({ outlet, notFound, onChange, guard }) {
  let nav = 0;
  async function render() {
    const me = ++nav;
    const ctx = parseLocation();
    let def = routes.get(ctx.path) || notFound;
    if (guard && def.guard) {
      const replacement = await guard(def, ctx);
      if (me !== nav) return;
      if (replacement) def = replacement;
    }
    document.title = (def.title ? def.title + ' | ' : '') + 'ZERO RECHARGE';
    let html;
    try {
      const out = def.render(ctx);
      if (out && typeof out.then === 'function') {
        outlet.innerHTML = LOADING;
        html = await out;
        if (me !== nav) return;
      } else { html = out; }
    } catch (e) {
      console.error(e);
      outlet.innerHTML = FAILED;
      return;
    }
    outlet.innerHTML = html;
    outlet.classList.remove('page-in'); void outlet.offsetWidth; outlet.classList.add('page-in');
    try { if (def.mount) await def.mount(outlet, ctx); } catch (e) { console.error(e); }
    onChange(ctx);
    window.scrollTo(0, 0);
    outlet.focus({ preventScroll: true });
  }
  window.addEventListener('hashchange', render);
  render();
  return render;
}
