// Small shared helpers. Everything that prints user-controlled text MUST go through esc().

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// All money is stored as integer paise. Only format for display here.
export function rupees(paise) {
  const n = Number(paise || 0);
  const neg = n < 0;
  const abs = Math.abs(n);
  const r = Math.floor(abs / 100);
  const p = String(abs % 100).padStart(2, '0');
  return `${neg ? '-' : ''}₹${r.toLocaleString('en-IN')}.${p}`;
}

// "₹250" or "250.5" typed by a person -> integer paise, or null if invalid.
export function toPaise(input) {
  const s = String(input ?? '').trim().replace(/[₹,\s]/g, '');
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(s)) return null;
  const [r, p = ''] = s.split('.');
  return Number(r) * 100 + Number((p + '00').slice(0, 2));
}

export function fmtDate(iso) {
  if (!iso) return '–';
  const d = new Date(iso);
  return isNaN(d) ? '–' : d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

// Database error codes (raised by our SQL functions) -> plain words for people.
const ERRORS = {
  gifts_disabled: 'Surprise gifts are not switched on yet.',
  campaign_not_started: 'This gift campaign has not started yet.',
  campaign_ended: 'This gift campaign has ended.',
  invalid_slug: 'Choose a link name of 3–30 letters, numbers or single dashes.',
  slug_taken: 'That link name is already taken. Please choose another.',
  text_too_long: 'Your message or question is too long.',
  too_many_photos: 'You can add up to 2 photos.',
  photos_disabled: 'Photos are switched off right now.',
  invalid_photo: 'A photo could not be used. Please add it again.',
  plan_not_found: 'That recharge plan is not available any more.',
  amount_too_high: 'That gift amount is above the allowed limit.',
  daily_limit_reached: 'The daily gift limit has been reached. Please try again tomorrow.',
  gift_not_found: 'This gift link is not valid.',
  gift_not_claimable: 'This gift cannot be claimed any more.',
  gift_not_available: 'This gift is no longer available.',
  gift_world_mismatch: 'This test gift cannot be claimed now.',
  already_answered: 'You have already answered.',
  no_question: 'This gift has no question.',
  invalid_answer: 'Please write a short answer.',
  rewards_disabled: 'The free recharge reward is not switched on yet.',
  no_reward_available: 'No free recharge is ready yet. Your friends must each add the minimum amount first.',
  promo_not_withdrawable: 'Free recharge money cannot be withdrawn. You can withdraw only your own deposited money.',
  withdrawals_disabled: 'Withdrawals are not switched on yet.',
  not_open: 'This withdrawal is already finished.',
  invalid_ref: 'Enter the bank payment reference (UTR), at least 6 characters.',
  payments_not_available: 'Adding money is not switched on yet.',
  payment_not_available: 'Adding money is not switched on yet.',
  recharge_not_available: 'This recharge service is not switched on yet.',
  insufficient_balance: 'Not enough balance in your wallet.',
  invalid_amount: 'Please enter a valid amount.',
  order_not_found: 'Order not found.',
  provider_unavailable: 'The provider could not be reached. Please try again shortly.',
  rate_limited: 'Too many attempts. Please wait a minute and try again.',
  not_authenticated: 'Please log in first.',
  account_suspended: 'This account is suspended. Please contact support.',
  recharge_disabled: 'Recharge is switched off right now.',
  sandbox_disabled: 'The test wallet is switched off right now.',
  service_not_available: 'This service is not available yet.',
  invalid_mobile: 'Enter a valid 10-digit mobile number.',
  invalid_subscriber: 'Enter a valid subscriber ID (6–15 letters/numbers).',
  invalid_operator: 'Choose a valid operator.',
  invalid_amount: 'That amount is outside the allowed range.',
  invalid_key: 'Request could not be verified. Please try again.',
  insufficient_balance: 'Not enough wallet balance.',
  forbidden: 'You do not have permission to do this.',
  too_many_open_tickets: 'You already have 10 open tickets. Please wait for replies.',
  cannot_change_own_role: 'You cannot change your own role.',
  invalid_role: 'Invalid role.',
  only_sandbox_orders: 'Only sandbox orders can be resolved here.',
  order_not_found: 'Order not found.',
  ticket_not_found: 'Ticket not found.',
  coupon_not_found: 'Coupon not found.',
};

export function friendlyError(e) {
  const raw = String(e?.message || e || '');
  const code = Object.keys(ERRORS).find((k) => raw.includes(k));
  if (code) return ERRORS[code];
  if (/Failed to fetch|NetworkError|network/i.test(raw)) return 'Network problem. Please check your connection and try again.';
  if (/duplicate key|already exists|23505/i.test(raw)) return 'That already exists.';
  if (/Invalid login credentials/i.test(raw)) return 'Wrong email or password.';
  if (/Email not confirmed/i.test(raw)) return 'Please confirm your email first – check your inbox.';
  if (/already registered|already been registered|user_already_exists/i.test(raw)) return 'This email is already registered. Try logging in.';
  if (/rate limit|over_email_send_rate_limit|too many/i.test(raw)) return 'Too many attempts. Please wait a few minutes and try again.';
  if (/Password should be|weak_password/i.test(raw)) return 'Password is too weak. Use at least 8 characters.';
  if (/violates check constraint|profiles_mobile_check/i.test(raw)) return 'Some value is not valid. Please check the form.';
  return 'Something went wrong. Please try again.';
}
