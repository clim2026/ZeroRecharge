import { startRouter } from './router.js';
import { registerAllRoutes } from './pages/index.js';
import { notFound } from './pages/content.js';
import { renderHeader, mountHeader, updateHeader } from './components/header.js';
import { renderFooter } from './components/footer.js';

registerAllRoutes();

const headerRoot = document.getElementById('site-header');
const footerRoot = document.getElementById('site-footer');
const outlet = document.getElementById('main');

headerRoot.innerHTML = renderHeader();
footerRoot.innerHTML = renderFooter();
mountHeader(headerRoot);

startRouter({
  outlet,
  notFound,
  onChange: (ctx) => updateHeader(headerRoot, ctx),
});
