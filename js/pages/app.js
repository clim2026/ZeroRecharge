import { icon } from '../icons.js';
import { shell, notice, statePage } from './shared.js';

// Pages for features that are designed in the site map but not switched on in Phase 1.
// kind 'soon'   = public feature, interface arrives in a later release
// kind 'locked' = private area; needs login (accounts arrive in Phase 2)
// Nothing here shows invented balances, orders or statistics.

const LOGIN_ACTIONS = [{ label: 'Login', to: '/login' }, { label: 'Create account', to: '/register', kind: 'btn-outline' }];

const SOON = {
  '/recharge/mobile': ['Mobile Recharge', 'phone', 'Enter a mobile number, choose operator and circle, view plans and pay. Launching in test mode first, with real recharges only through an authorised provider.'],
  '/recharge/dth': ['DTH Recharge', 'dish', 'Recharge your DTH connection by choosing the operator and subscriber ID.'],
  '/recharge/electricity': ['Electricity Bill Payment', 'bolt', 'Pay electricity bills by selecting your board and consumer number.'],
  '/recharge/water': ['Water Bill Payment', 'drop', 'Pay water bills by selecting your provider and customer number.'],
  '/booking/movie': ['Movie Tickets', 'film', 'Choose city, movie, theatre, date, show and seats. Launches with demo data in test mode.'],
  '/booking/bus': ['Bus Tickets', 'bus', 'Search buses by route and date, view details and pick your seats.'],
  '/booking/train': ['Train Tickets', 'train', 'Search trains, check availability and book. Will follow railway rules and authorised-agent requirements.'],
  '/wallet/add-money': ['Add Money', 'wallet', 'Adding real money is not available. A simulated test wallet comes first; real deposits need proper authorisation or an authorised provider.'],
};

const LOCKED = {
  '/recharge/history': ['Recharge History', 'Your own recharge orders and their status.'],
  '/booking/history': ['Booking History', 'Your own ticket bookings.'],
  '/wallet/transactions': ['Transaction History', 'Your own wallet transactions.'],
  '/wallet/payments': ['Payment History', 'Your own payment records.'],
  '/wallet/refunds': ['Refund History', 'Status of your refunds.'],
  '/wallet/rewards': ['Promotional Rewards', 'Rewards credited to your account.'],
  '/referral/code': ['My Referral Code & Link', 'Your unique code and share link.'],
  '/referral/progress': ['Referral Progress', 'Verified and pending referrals, and your progress.'],
  '/referral/rewards': ['Referral Rewards', 'Rewards earned through referrals.'],
  '/support/new-ticket': ['Raise Support Ticket', 'Create a ticket for an order or account issue.'],
  '/support/tickets': ['My Support Tickets', 'Follow your tickets and replies.'],
  '/account': ['My Account', 'Your profile and settings.'],
  '/dashboard': ['User Dashboard', 'Wallet balance, recharge count, referrals, rewards and recent activity – all taken from your own records.'],
};

const ADMIN = {
  '/admin': 'Admin Dashboard', '/admin/users': 'Users', '/admin/transactions': 'Transactions', '/admin/recharges': 'Recharges',
  '/admin/referrals': 'Referrals', '/admin/rewards': 'Rewards', '/admin/offers': 'Offers', '/admin/settings': 'Settings', '/admin/support': 'Support',
  '/super-admin': 'Super Admin Control', '/super-admin/admin-management': 'Manage Admins', '/super-admin/permissions': 'Permissions',
  '/super-admin/system-settings': 'System Settings', '/super-admin/security': 'Security Monitoring', '/super-admin/audit-logs': 'Audit Logs',
  '/super-admin/backups': 'Backup Management',
};

const routes = {};

for (const [path, [title, ic, text]] of Object.entries(SOON)) {
  routes[path] = {
    title,
    render: () => shell({
      title, subtitle: 'Coming in an upcoming release.', crumb: title, path,
      body: `${notice('warn', '<strong>Not available yet.</strong> This service is not switched on, so nothing can be ordered here.')}
        ${statePage({ ico: ic, heading: `${title} is on its way`, text, actions: [{ label: 'Back to Home', to: '/' }, { label: 'See First Recharge Free', to: '/first-recharge', kind: 'btn-outline' }] })}`,
    }),
  };
}

for (const [path, [title, text]] of Object.entries(LOCKED)) {
  routes[path] = {
    title,
    render: () => shell({
      title, subtitle: text, crumb: title, path,
      body: statePage({ ico: 'lock', heading: 'Login required', text: `${text} Accounts open in the next release, and you will only ever see your own records here.`, actions: LOGIN_ACTIONS }),
    }),
  };
}

for (const [path, title] of Object.entries(ADMIN)) {
  const isSuper = path.startsWith('/super-admin');
  routes[path] = {
    title,
    render: () => shell({
      title, subtitle: isSuper ? 'Super Admin area' : 'Admin area', crumb: title,
      body: statePage({
        ico: isSuper ? 'shield' : 'settings',
        heading: 'Staff access only',
        text: 'This area is not open yet. When it launches, access is granted only to authorised staff and every permission is checked on the server – changing the web address will not grant access.',
        actions: [{ label: 'Back to Home', to: '/' }],
      }),
    }),
  };
}

// Public landing pages for the service groups.
const landing = (path, title, subtitle, items, extra = '') => ({
  title,
  render: () => shell({
    title, subtitle, crumb: title, path,
    body: `${extra}<div class="cards-2">${items.map(([ic, t, d, to]) => `<a class="mini-card" href="#${to}"><span class="ico">${icon(ic)}</span><span><h3>${t}</h3><p>${d}</p></span></a>`).join('')}</div>`,
  }),
});

routes['/recharge'] = landing('/recharge', 'Recharge & Bill Payments', 'Mobile, DTH, electricity and water – one place.', [
  ['phone', 'Mobile Recharge', 'Recharge any operator.', '/recharge/mobile'],
  ['dish', 'DTH Recharge', 'Keep your TV connection active.', '/recharge/dth'],
  ['bolt', 'Electricity Bill Payment', 'Pay your power bill.', '/recharge/electricity'],
  ['drop', 'Water Bill Payment', 'Pay your water bill.', '/recharge/water'],
  ['list', 'Recharge History', 'Your past recharges (login required).', '/recharge/history'],
], notice('warn', 'Services are in <strong>test mode</strong> – nothing real is processed yet.'));

routes['/booking'] = landing('/booking', 'Ticket Booking', 'Movies, buses and trains.', [
  ['film', 'Movie Tickets', 'City, theatre, show and seats.', '/booking/movie'],
  ['bus', 'Bus Tickets', 'Search routes and pick seats.', '/booking/bus'],
  ['train', 'Train Tickets', 'Search trains and availability.', '/booking/train'],
  ['list', 'Booking History', 'Your bookings (login required).', '/booking/history'],
], notice('warn', 'Bookings are in <strong>test mode</strong> – no real ticket is issued yet.'));

routes['/wallet'] = {
  title: 'Wallet',
  render: () => shell({
    title: 'Your Wallet, Our Priority', subtitle: 'Secure, Fast & Reliable Transactions.', crumb: 'Wallet', path: '/wallet',
    body: `${notice('warn', '<strong>Test wallet only.</strong> Real deposits are not accepted. A real stored-value wallet needs the applicable regulatory authorisation or an authorised provider, and we will not launch it without that.')}
      <div class="cards-2">
        <div class="mini-card"><span class="ico">${icon('shield')}</span><span><h3>Protected balances</h3><p>Balances will only ever be changed by trusted server logic – never by your browser.</p></span></div>
        <div class="mini-card"><span class="ico">${icon('list')}</span><span><h3>Full history</h3><p>Transactions, payments, refunds and rewards, all in one place.</p></span></div>
      </div>
      <div class="panel" style="margin-top:18px"><h2>See your wallet</h2><p>Your balance and history appear after you log in. Accounts open in the next release.</p><div style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn btn-primary" href="#/login">Login</a><a class="btn btn-outline" href="#/register">Create account</a></div></div>`,
  }),
};

export const appRoutes = routes;
