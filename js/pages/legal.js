import { shell, notice } from './shared.js';
import { LEGAL } from '../nav.js';
import { rulesBox } from './rules.js';
const WITH_RULES = new Set(['/terms', '/referral-terms', '/promotional-offer-terms']);

// DRAFT legal text. Must be reviewed by a qualified lawyer before the platform goes live
// with real money, real users or real providers.

const DOCS = {
  '/about': {
    title: 'About Us',
    intro: 'Who we are and what ZERO RECHARGE is building.',
    sections: [
      ['Our idea', 'ZERO RECHARGE is being built as an all-in-one digital services platform: mobile recharge first, followed by DTH, electricity and water bill payments, and movie, bus and train ticket booking.'],
      ['Where we are today', 'The platform is in test mode. Screens, balances and bookings shown during testing are for demonstration only. We will clearly announce when real services start and which authorised providers deliver them.'],
      ['Our promise', 'We will keep rules simple, publish conditions of every offer before you join, and never claim that a transaction succeeded unless an authorised provider has confirmed it.'],
    ],
  },
  '/privacy-policy': {
    title: 'Privacy Policy',
    intro: 'How personal information will be handled.',
    sections: [
      ['Information we collect', 'When accounts open, we expect to collect your name, mobile number, email address and the transaction details needed to deliver a service you request. We do not collect more than we need.'],
      ['How we use it', 'To create and secure your account, process your requests, prevent fraud and misuse of offers, provide support, and meet legal obligations.'],
      ['Sharing', 'Information is shared only with service providers needed to complete your request, and with authorities where the law requires. We do not sell personal information.'],
      ['Security', 'We use industry-standard protections such as encrypted connections and access controls. No online service can promise absolute security.'],
      ['Your choices', 'You may ask to view, correct or delete your information, subject to legal record-keeping duties. Contact us through the Contact Us page.'],
    ],
  },
  '/terms': {
    title: 'Terms & Conditions',
    intro: 'The rules for using ZERO RECHARGE.',
    sections: [
      ['Using the platform', 'You must provide accurate information, keep your login private and use the platform lawfully. One person may hold one account.'],
      ['Test mode', 'While test mode is shown on the website, no real money moves and no real recharge or ticket is issued.'],
      ['Services and providers', 'Recharges, bill payments and bookings are fulfilled by third-party providers. Availability, prices and timing depend on them.'],
      ['Misuse', 'Fake registrations, self-referrals, duplicate accounts, automation and other manipulation can lead to rewards being cancelled and accounts being suspended.'],
      ['Changes', 'We may update these terms. Material changes will be shown on this page with the date of change.'],
    ],
  },
  '/refund-policy': {
    title: 'Refund Policy',
    intro: 'When and how refunds will work.',
    sections: [
      ['Failed transactions', 'If a paid transaction fails and the provider does not deliver the service, the amount will be returned to the original payment method or account as supported by the payment provider.'],
      ['Status tracking', 'Every order will show one of: Pending, Successful, Failed, Refund Pending or Refunded.'],
      ['Timelines', 'Refund timelines depend on the payment provider and bank. Exact timelines will be published before real payments are enabled.'],
      ['Not refundable', 'Services already delivered successfully, and promotional rewards, are not refundable in cash unless the law requires.'],
    ],
  },
  '/cancellation-policy': {
    title: 'Cancellation Policy',
    intro: 'Cancelling orders and bookings.',
    sections: [
      ['Recharges and bill payments', 'These usually cannot be cancelled once submitted to the provider.'],
      ['Ticket bookings', 'Cancellation rules and charges for movie, bus and train tickets are set by the respective operator or authority and will be shown before you confirm a booking.'],
      ['Cancelled by us', 'If we or a provider cancel a service, the amount charged will be refunded as described in the Refund Policy.'],
    ],
  },
  '/referral-terms': {
    title: 'Referral Programme Terms',
    intro: 'The conditions of the Refer & Earn programme.',
    sections: [
      ['How it works', 'Share your referral code or link. When a friend registers and completes verification, the referral is counted. Counts and progress are shown on your referral page.'],
      ['Current rule set (subject to change)', 'For every set of verified friends who have each made the minimum deposit, you earn one promotional recharge, up to the maximum per account. Exact numbers are in the box above. The exact rules are configured by ZERO RECHARGE and shown to you before you join.'],
      ['Friends must deposit', 'A friend counts towards a free recharge only after they add at least the minimum amount (shown in the box above) to their own wallet with a real payment. Sharing alone does not earn a reward.'],
      ['Where the reward comes from', 'Free recharges are paid from ZERO RECHARGE’s own marketing budget, not from other users’ money. Your friends’ deposits stay in their own wallets.'],
      ['No cash', 'Free recharge amounts can be used only for recharges. They cannot be withdrawn or sold.'],
      ['Fair use', 'Self-referrals, fake or duplicate accounts, bots and any manipulation are not allowed. Such referrals will not count, and rewards may be withdrawn.'],
      ['Right to change', 'We may modify or end the programme. Rewards already earned under the published rules will be honoured.'],
    ],
  },
  '/promotional-offer-terms': {
    title: 'Promotional Offer Terms',
    intro: 'Conditions for the First Recharge Free offer and other promotions.',
    sections: [
      ['Free recharge (Refer & Earn)', 'A free recharge is earned when enough of your verified friends have each added the minimum amount to their wallet. See the rules box above. Sharing alone does not unlock it.'],
      ['First Recharge Free', 'Any other first-recharge promotion will have its eligibility, maximum value, supported operators and offer period published here before it opens.'],
      ['One per person', 'One offer per person, per verified mobile number and per device where permitted by law. Duplicate accounts are not eligible.'],
      ['No cash value', 'Promotional recharges and coupons have no cash value and cannot be transferred or sold.'],
      ['Changes and withdrawal', 'Offers may be changed or withdrawn. Terms in force when you qualified will apply to you.'],
    ],
  },
  '/disclaimer': {
    title: 'Disclaimer',
    intro: 'Important limits on what this website promises.',
    sections: [
      ['Test platform', 'ZERO RECHARGE is under development. Anything shown as demo or test data is not real.'],
      ['Third parties', 'Operator, utility, cinema, bus and railway services are provided by their respective owners. Names and logos belong to their owners. ZERO RECHARGE is not affiliated with them unless stated.'],
      ['Train tickets', 'Railway ticket booking will be offered only where permitted under applicable rules and through authorised channels.'],
      ['No guarantee', 'We work to keep the platform accurate and available but cannot guarantee uninterrupted or error-free service.'],
    ],
  },
};

export const legalRoutes = Object.fromEntries(
  Object.entries(DOCS).map(([path, d]) => [
    path,
    {
      title: d.title,
      render: async () => shell({
        title: d.title,
        subtitle: d.intro,
        crumb: d.title,
        path,
        body: `${WITH_RULES.has(path) ? await rulesBox() : ''}<article class="panel legal">
          <span class="draft-tag">Draft – pending legal review</span>
          ${d.sections.map(([h, t], i) => `<h2>${i + 1}. ${h}</h2><p>${t}</p>`).join('')}
          <hr style="border:0;border-top:1px solid var(--line);margin:22px 0 14px">
          <p style="font-size:.85rem;color:var(--muted)">Other documents: ${LEGAL.filter(([, p]) => p !== path).map(([l, p]) => `<a href="#${p}">${l}</a>`).join(' · ')}</p>
        </article>`,
      }),
    },
  ])
);

export { notice };
