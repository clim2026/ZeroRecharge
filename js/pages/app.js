import { icon } from '../icons.js';
import { ready, isLoggedIn } from '../store.js';
import { shell, notice, statePage } from './shared.js';
import { walletHome } from './customer.js';

// Services whose screens are designed but are NOT connected to any provider yet.
// They never pretend to work: no fake orders, balances or bookings.

const SOON = {
  '/recharge/electricity': ['Electricity Bill Payment', 'bolt', 'Pay electricity bills by selecting your board and consumer number. Needs an authorised BBPS provider, which is not connected yet.'],
  '/recharge/water': ['Water Bill Payment', 'drop', 'Pay water bills by selecting your provider and customer number. Needs an authorised BBPS provider, which is not connected yet.'],
  '/booking/movie': ['Movie Tickets', 'film', 'Choose city, movie, theatre, date, show and seats. Needs an authorised ticketing partner, which is not connected yet.'],
  '/booking/bus': ['Bus Tickets', 'bus', 'Search buses by route and date, view details and pick your seats. Needs an authorised ticketing partner, which is not connected yet.'],
  '/booking/train': ['Train Tickets', 'train', 'Search trains and check availability. Railway booking is possible only through authorised channels and is not connected yet.'],
  '/booking/history': ['Booking History', 'list', 'Your ticket bookings will be listed here once booking services are live.'],
};

const routes = {};

for (const [path, [title, ic, text]] of Object.entries(SOON)) {
  routes[path] = {
    title,
    render: () => shell({
      title, subtitle: 'Coming in an upcoming release.', crumb: title, path,
      body: `${notice('warn', '<strong>Not available yet.</strong> This service is not switched on, so nothing can be ordered here.')}
        ${statePage({ ico: ic, heading: `${title} is on its way`, text, actions: [{ label: 'Mobile Recharge', to: '/recharge/mobile' }, { label: 'Back to Home', to: '/', kind: 'btn-outline' }] })}`,
    }),
  };
}

const landing = (path, title, subtitle, items, extra = '') => ({
  title,
  render: () => shell({
    title, subtitle, crumb: title, path,
    body: `${extra}<div class="cards-2">${items.map(([ic, t, d, to]) => `<a class="mini-card tilt" href="#${to}"><span class="ico">${icon(ic)}</span><span><h3>${t}</h3><p>${d}</p></span></a>`).join('')}</div>`,
  }),
});

routes['/recharge'] = landing('/recharge', 'Recharge & Bill Payments', 'Mobile and DTH today – more bills soon.', [
  ['phone', 'Mobile Recharge', 'Recharge Jio, Airtel, Vi or BSNL from your wallet.', '/recharge/mobile'],
  ['dish', 'DTH Recharge', 'Keep your TV connection active.', '/recharge/dth'],
  ['bolt', 'Electricity Bill Payment', 'Coming soon.', '/recharge/electricity'],
  ['drop', 'Water Bill Payment', 'Coming soon.', '/recharge/water'],
  ['list', 'Recharge History', 'Your orders and their real status.', '/recharge/history'],
], notice('warn', 'Recharges run in <strong>test mode</strong> – nothing real is sent to an operator yet.'));

routes['/booking'] = landing('/booking', 'Ticket Booking', 'Movies, buses and trains.', [
  ['film', 'Movie Tickets', 'Coming soon.', '/booking/movie'],
  ['bus', 'Bus Tickets', 'Coming soon.', '/booking/bus'],
  ['train', 'Train Tickets', 'Coming soon.', '/booking/train'],
  ['list', 'Booking History', 'Your bookings.', '/booking/history'],
], notice('warn', 'Booking services are <strong>not live</strong> – no ticket can be issued yet.'));

const publicWallet = {
  render: () => shell({
    title: 'Your Wallet, Our Priority', subtitle: 'Secure, Fast & Reliable Transactions.', crumb: 'Wallet', path: '/wallet',
    body: `${notice('warn', '<strong>Test wallet only.</strong> Real deposits are not accepted yet. A real stored-value wallet needs the applicable regulatory authorisation or an authorised provider, and it will not be switched on without that.')}
      <div class="cards-2">
        <div class="mini-card tilt"><span class="ico">${icon('shield')}</span><span><h3>Protected balances</h3><p>Balances are changed only by trusted server logic – never by your browser.</p></span></div>
        <div class="mini-card tilt"><span class="ico">${icon('list')}</span><span><h3>Full history</h3><p>Transactions, payments, refunds and rewards in one place.</p></span></div>
      </div>
      <div class="panel" style="margin-top:18px"><h2>See your wallet</h2><p>Log in to see your balance and history.</p><div style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn btn-primary" href="#/login?next=/wallet">Login</a><a class="btn btn-outline" href="#/register">Create account</a></div></div>`,
  }),
};

// /wallet shows the personal wallet to logged-in people and the public explainer to everyone else.
routes['/wallet'] = {
  title: 'Wallet',
  async render(ctx) { await ready; return isLoggedIn() ? walletHome.render(ctx) : publicWallet.render(ctx); },
};

export const appRoutes = routes;
