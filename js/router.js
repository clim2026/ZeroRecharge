// Tiny hash router: "#/recharge/mobile" -> route "/recharge/mobile".
// Hash routing is used because GitHub Pages is static hosting: a refresh on any page
// always works and never shows a 404.

const routes = new Map();

export function addRoute(path, def) {
  routes.set(path, def);
}

export function hasRoute(path) {
  return routes.has(path);
}

export function allRoutePaths() {
  return [...routes.keys()];
}

export function parseLocation() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [p, q] = raw.split('?');
  let path = p.startsWith('/') ? p : '/' + p;
  if (path.length > 1) path = path.replace(/\/+$/, '');
  return { path, query: new URLSearchParams(q || '') };
}

export function startRouter({ outlet, notFound, onChange }) {
  function render() {
    const ctx = parseLocation();
    const def = routes.get(ctx.path) || notFound;
    document.title = (def.title ? def.title + ' | ' : '') + 'ZERO RECHARGE';
    outlet.innerHTML = def.render(ctx);
    if (def.mount) def.mount(outlet, ctx);
    onChange(ctx);
    window.scrollTo(0, 0);
    outlet.focus({ preventScroll: true });
  }
  window.addEventListener('hashchange', render);
  render();
}
