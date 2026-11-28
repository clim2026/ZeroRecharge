import { addRoute } from '../router.js';
import { home } from './home.js';
import { login, register, forgot } from './auth.js';
import { firstRecharge, referral, offers, coupons, campaigns, help, contact, comingServices } from './content.js';
import { appRoutes } from './app.js';
import { legalRoutes } from './legal.js';

export function registerAllRoutes() {
  addRoute('/', home);
  addRoute('/login', login);
  addRoute('/register', register);
  addRoute('/forgot-password', forgot);
  addRoute('/first-recharge', firstRecharge);
  addRoute('/referral', referral);
  addRoute('/offers', offers);
  addRoute('/coupons', coupons);
  addRoute('/offers/campaigns', campaigns);
  addRoute('/support', help);
  addRoute('/support/contact', contact);
  addRoute('/services/coming-soon', comingServices);
  for (const [path, def] of Object.entries(appRoutes)) addRoute(path, def);
  for (const [path, def] of Object.entries(legalRoutes)) addRoute(path, def);
}
