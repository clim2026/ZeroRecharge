import { db } from '../api.js';
import { rupees } from '../util.js';
import { shell } from './shared.js';

// The Free Recharge rules, written in short simple words. Numbers come live from the database,
// so when the owner changes a rule in Super Admin, every page showing it updates by itself.
const FALLBACK = { enabled: false, friends_per_reward: 10, min_deposit_paise: 10000, reward_paise: 10000, max_rewards: 10 };
export const getRules = async () => { try { return await db.rpc('public_reward_rules'); } catch { return FALLBACK; } };

export function rulesHtml(r) {
  const N = r.friends_per_reward; const M = rupees(r.min_deposit_paise).replace('.00', ''); const R = rupees(r.reward_paise).replace('.00', '');
  return `<section class="panel rules-box" aria-labelledby="rulesTitle">
    <h2 id="rulesTitle">🎁 Free Recharge rules – in simple words</h2>
    ${r.enabled ? '' : '<p class="notice notice-warn" role="note"><strong>Not started yet.</strong> The free recharge reward is not switched on yet. These are the rules it will follow.</p>'}
    <ol class="rules-list">
      <li><strong>Share</strong> your link. Your friend joins and verifies their email.</li>
      <li><strong>Sharing alone is not enough.</strong> Your friend must also add at least <strong>${M}</strong> to their own wallet with a real payment.</li>
      <li>Every <strong>${N} friends</strong> who did this = <strong>1 free recharge of ${R}</strong>.<br><span class="eg">${N} friends → 1 free recharge · ${N * 2} friends → 2 · ${N * 3} friends → 3 (and so on).</span></li>
      <li>You can get at most <strong>${r.max_rewards} free recharges</strong> per account.</li>
      <li>The free amount is added to <strong>your wallet</strong>. It can be used <strong>only for recharges</strong>. It <strong>cannot be taken out as cash</strong>.</li>
      <li>Your friend’s money stays <strong>your friend’s money</strong>. They can use it for recharges any time.</li>
      <li>Fake, duplicate or your own extra accounts do not count. A friend who takes their deposit back (withdraws) stops counting.</li>
      <li>We may change or stop this offer. Free recharges you already received are yours.</li>
    </ol>
    <p class="rules-bn" lang="bn"><strong>সহজ কথায়:</strong> শুধু শেয়ার করলে হবে না। প্রতি ${N} জন বন্ধু নিজের wallet-এ অন্তত ${M} জমা করলে আপনি ${R}-এর ১টি ফ্রি রিচার্জ পাবেন (${N * 2} জনে ২টি, ${N * 3} জনে ৩টি)। সর্বোচ্চ ${r.max_rewards}টি। ফ্রি টাকা শুধু রিচার্জে খরচ হবে, নগদ তোলা যাবে না।</p>
  </section>`;
}
export const rulesBox = async () => rulesHtml(await getRules());

export const rulesPage = {
  title: 'Free Recharge Rules',
  async render() {
    return shell({ title: 'Free Recharge Rules', subtitle: 'Read this before you share. It takes one minute.', crumb: 'Free Recharge Rules', path: '/free-recharge-rules',
      body: `${await rulesBox()}<div class="actions" style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn btn-primary" href="#/referral/code">Get my link</a><a class="btn btn-outline" href="#/terms">Full Terms &amp; Conditions</a></div>` });
  },
};
