import { startRouter, go, addRoute } from './router.js';
import { registerAllRoutes } from './pages/index.js';
import { notFound } from './pages/content.js';
import { shell, statePage } from './pages/shared.js';
import { renderHeader, mountHeader, updateHeader } from './components/header.js';
import { renderFooter } from './components/footer.js';
import { applySettings } from './config.js';
import { fetchPublicSettings, auth, isConfigured } from './api.js';
import { ready, loadMe, isLoggedIn, isAdmin, isSuper, hasPerm } from './store.js';
import { initTilt } from './tilt.js';

registerAllRoutes();

const headerRoot = document.getElementById('site-header');
const footerRoot = document.getElementById('site-footer');
const outlet = document.getElementById('main');

// E-mail links (confirm signup / reset password) return tokens in the URL hash.
// Take them in, then remove them from the address bar straight away.
async function takeEmailLinkTokens() {
  const h = location.hash;
  if (!/^#(access_token|error)=/.test(h)) return;
  const p = new URLSearchParams(h.slice(1));
  history.replaceState(null, '', location.pathname + location.search);
  if (p.get('access_token')) {
    try {
      await auth.adoptTokens({ access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expires_in: p.get('expires_in') });
      location.hash = p.get('type') === 'recovery' ? '#/reset-password' : '#/dashboard';
    } catch { location.hash = '#/login?expired=1'; }
  } else { location.hash = '#/login?expired=1'; }
}

async function boot() {
  await takeEmailLinkTokens();
  const loadSettings = isConfigured()
    ? Promise.race([fetchPublicSettings().then(applySettings).catch(() => {}), new Promise((r) => setTimeout(r, 2500))])
    : Promise.resolve();
  loadMe(); // resolves `ready`
  await loadSettings;

  const draw = () => { headerRoot.innerHTML = renderHeader(); };
  draw();
  footerRoot.innerHTML = renderFooter();
  mountHeader(headerRoot);
  document.addEventListener('zr:auth', draw);

  addRoute('/logout', { title: 'Logout', render: () => { auth.signOut().then(() => go('/')); return ''; } });

  const blank = { render: () => '' };
  const denied = {
    title: 'No access',
    render: () => shell({ title: 'No access', subtitle: 'You do not have permission to open this page.', body: statePage({ ico: 'lock', heading: 'Access denied', text: 'This area is only for staff with the right permission. If you think this is a mistake, ask a Super Admin.', actions: [{ label: 'Back to Home', to: '/' }] }) }),
  };

  startRouter({
    outlet, notFound,
    onChange: (ctx) => updateHeader(headerRoot, ctx),
    // Interface-level checks only. The database re-checks everything.
    guard: async (def, ctx) => {
      await ready;
      if (!isLoggedIn()) { go('/login?next=' + encodeURIComponent(ctx.path)); return blank; }
      if (def.guard === 'admin' && (!isAdmin() || (def.perm && !hasPerm(def.perm)))) return denied;
      if (def.guard === 'super' && !isSuper()) return denied;
      return null;
    },
  });
}

initTilt();
boot();
