// Single source of truth for menus, sub-menus and footer links.
// Every [label, path] pair here has a matching route in js/pages/index.js.

export const SECTIONS = {
  recharge: {
    label: 'Recharge', path: '/recharge',
    items: [
      ['Mobile Recharge', '/recharge/mobile'],
      ['DTH Recharge', '/recharge/dth'],
      ['Electricity Bill Payment', '/recharge/electricity'],
      ['Water Bill Payment', '/recharge/water'],
      ['Recharge History', '/recharge/history'],
    ],
  },
  booking: {
    label: 'Booking', path: '/booking',
    items: [
      ['Movie Tickets', '/booking/movie'],
      ['Bus Tickets', '/booking/bus'],
      ['Train Tickets', '/booking/train'],
      ['Booking History', '/booking/history'],
    ],
  },
  wallet: {
    label: 'Wallet', path: '/wallet',
    items: [
      ['Wallet Overview', '/wallet'],
      ['Add Money', '/wallet/add-money'],
      ['Transaction History', '/wallet/transactions'],
      ['Payment History', '/wallet/payments'],
      ['Refund History', '/wallet/refunds'],
      ['Promotional Rewards', '/wallet/rewards'],
    ],
  },
  referral: {
    label: 'Referral', path: '/referral',
    items: [
      ['Refer & Earn', '/referral'],
      ['Free Recharge Rules', '/free-recharge-rules'],
      ['New Year Surprise', '/surprise'],
      ['My Referral Code & Link', '/referral/code'],
      ['Referral Progress', '/referral/progress'],
      ['Promotional Rewards', '/referral/rewards'],
    ],
  },
  offers: {
    label: 'Offers', path: '/offers',
    items: [
      ['Special Offers', '/offers'],
      ['Coupons', '/coupons'],
      ['Promotional Campaigns', '/offers/campaigns'],
    ],
  },
  support: {
    label: 'Support', path: '/support',
    items: [
      ['Help Center', '/support'],
      ['Contact Us', '/support/contact'],
      ['Raise Support Ticket', '/support/new-ticket'],
      ['My Support Tickets', '/support/tickets'],
    ],
  },
};

// Order and look of the top bar (matches the approved design).
export const HEADER_NAV = [
  { label: 'Home', path: '/' },
  { label: 'Recharge', section: 'recharge', dropdown: true },
  { label: 'Booking', section: 'booking', dropdown: true },
  { label: 'Wallet', section: 'wallet' },
  { label: 'Referral', section: 'referral' },
  { label: 'Offers', section: 'offers' },
  { label: 'Support', section: 'support', dropdown: true },
];

export const LEGAL = [
  ['About Us', '/about'],
  ['Privacy Policy', '/privacy-policy'],
  ['Terms & Conditions', '/terms'],
  ['Refund Policy', '/refund-policy'],
  ['Cancellation Policy', '/cancellation-policy'],
  ['Referral Programme Terms', '/referral-terms'],
  ['Promotional Offer Terms', '/promotional-offer-terms'],
  ['Disclaimer', '/disclaimer'],
];

export const ACCOUNT = [
  ['My Account', '/account'],
  ['User Dashboard', '/dashboard'],
];

// Which section does a path belong to? Used for highlighting and sub-menus.
export function sectionOf(path) {
  if (path === '/') return 'home';
  if (path === '/coupons') return 'offers';
  for (const [key, s] of Object.entries(SECTIONS)) {
    if (path === s.path || path.startsWith(s.path + '/')) return key;
  }
  return null;
}
