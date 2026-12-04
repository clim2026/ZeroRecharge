import { addRoute } from '../router.js';
import { home } from './home.js';
import { login, register, forgot, resetPassword } from './auth.js';
import { firstRecharge, referral, offers, coupons, campaigns, help, contact, comingServices } from './content.js';
import { appRoutes } from './app.js';
import { legalRoutes } from './legal.js';
import * as c from './customer.js';
import { adminRoutes } from './admin.js';
import { superRoutes } from './super.js';
import { rulesPage } from './rules.js';
import { surprise } from './surprise.js';
import { giftNew, giftMy, giftOpen } from './gifts.js';

export function registerAllRoutes() {
  // public
  addRoute('/', home);
  addRoute('/login', login);
  addRoute('/register', register);
  addRoute('/forgot-password', forgot);
  addRoute('/reset-password', resetPassword);
  addRoute('/first-recharge', firstRecharge);
  addRoute('/free-recharge-rules', rulesPage);
  addRoute('/surprise', surprise);
  addRoute('/g', giftOpen);
  addRoute('/gift/new', giftNew);
  addRoute('/gift/my', giftMy);
  addRoute('/referral', referral);
  addRoute('/offers', offers);
  addRoute('/coupons', coupons);
  addRoute('/offers/campaigns', campaigns);
  addRoute('/support', help);
  addRoute('/support/contact', contact);
  addRoute('/services/coming-soon', comingServices);
  for (const [path, def] of Object.entries(appRoutes)) addRoute(path, def);
  for (const [path, def] of Object.entries(legalRoutes)) addRoute(path, def);

  // customer (login required)
  addRoute('/dashboard', c.dashboard);
  addRoute('/account', c.account);
  addRoute('/recharge/mobile', c.rechargeMobile);
  addRoute('/recharge/dth', c.rechargeDth);
  addRoute('/recharge/history', c.rechargeHistory);
  addRoute('/wallet/add-money', c.addMoney);
  addRoute('/wallet/transactions', c.walletTransactions);
  addRoute('/wallet/payments', c.walletPayments);
  addRoute('/wallet/refunds', c.walletRefunds);
  addRoute('/wallet/withdraw', c.withdraw);
  addRoute('/wallet/rewards', c.walletRewards);
  addRoute('/referral/code', c.referralCode);
  addRoute('/referral/progress', c.referralProgress);
  addRoute('/referral/rewards', c.referralRewards);
  addRoute('/notifications', c.notifications);
  addRoute('/support/new-ticket', c.newTicket);
  addRoute('/support/tickets', c.myTickets);

  // staff (login + role required; the database enforces the same rules)
  for (const [path, def] of Object.entries(adminRoutes)) addRoute(path, def);
  for (const [path, def] of Object.entries(superRoutes)) addRoute(path, def);
}
