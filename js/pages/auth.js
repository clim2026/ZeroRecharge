import { shell, notice } from './shared.js';
import { auth, isConfigured } from '../api.js';
import { loadMe } from '../store.js';
import { go } from '../router.js';
import { esc, friendlyError } from '../util.js';

const SITE_URL = () => location.origin + location.pathname; // where e-mail links bring people back

const show = (root, type, text) => {
  const out = root.querySelector('#formMsg');
  if (out) out.innerHTML = `<div class="notice notice-${type}" role="${type === 'err' ? 'alert' : 'status'}">${esc(text)}</div>`;
};

// Runs an async action while the submit button is disabled (prevents double submits).
async function busy(form, fn) {
  const btn = form.querySelector('button[type=submit]');
  const label = btn.textContent;
  btn.disabled = true; btn.textContent = 'Please wait…';
  try { await fn(); } finally { btn.disabled = false; btn.textContent = label; }
}

const safeNext = (n) => (n && /^\/[a-z0-9\-/]*$/i.test(n) && !n.startsWith('//') ? n : '/dashboard');

export const login = {
  title: 'Login',
  render: (ctx) => shell({
    title: 'Login', subtitle: 'Welcome back to ZERO RECHARGE.', crumb: 'Login',
    body: `<div class="auth-wrap panel">
      ${ctx.query.get('expired') ? notice('warn', 'That link has expired or was already used. Please request a new one.') : ''}
      ${ctx.query.get('reset') ? notice('ok', 'Password updated. Please log in with your new password.') : ''}
      ${ctx.query.get('next') ? notice('info', 'Please log in to continue.') : ''}
      <form id="loginForm" novalidate>
        <div class="field"><label for="lemail">Email</label><input id="lemail" name="email" type="email" autocomplete="email" required></div>
        <div class="field"><label for="lpass">Password</label><input id="lpass" name="password" type="password" autocomplete="current-password" required></div>
        <div id="formMsg" aria-live="polite"></div>
        <button class="btn btn-primary btn-block" type="submit">Login</button>
      </form>
      <p class="form-foot"><a href="#/forgot-password">Forgot password?</a> · New here? <a href="#/register">Create an account</a></p></div>`,
  }),
  mount(root, ctx) {
    const form = root.querySelector('#loginForm');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const f = new FormData(form);
      const email = String(f.get('email') || '').trim();
      const password = String(f.get('password') || '');
      if (!email || !password) return show(root, 'err', 'Please enter your email and password.');
      busy(form, async () => {
        try {
          await auth.signIn(email, password);
          await loadMe();
          go(safeNext(ctx.query.get('next')));
        } catch (err) { show(root, 'err', friendlyError(err)); }
      });
    });
  },
};

export const register = {
  title: 'Register',
  render: (ctx) => shell({
    title: 'Create your account', subtitle: 'Join ZERO RECHARGE and check your First Recharge Free eligibility.', crumb: 'Register',
    body: `<div class="auth-wrap panel">
      <form id="regForm" novalidate>
        <div class="field"><label for="rname">Full name</label><input id="rname" name="name" autocomplete="name" maxlength="100" required></div>
        <div class="field"><label for="remail">Email</label><input id="remail" name="email" type="email" autocomplete="email" required></div>
        <div class="field"><label for="rmobile">Mobile number</label><input id="rmobile" name="mobile" inputmode="numeric" maxlength="10" autocomplete="tel-national" required><span class="hint">10-digit Indian mobile number</span></div>
        <div class="field"><label for="rpass">Password</label><input id="rpass" name="password" type="password" minlength="8" autocomplete="new-password" required><span class="hint">At least 8 characters</span></div>
        <div class="field"><label for="rref">Referral code (optional)</label><input id="rref" name="ref" maxlength="20" autocomplete="off" value="${esc((ctx.query.get('ref') || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 20))}"></div>
        <label class="check"><input type="checkbox" name="agree" required><span>I agree to the <a href="#/terms">Terms &amp; Conditions</a>, <a href="#/privacy-policy">Privacy Policy</a> and <a href="#/promotional-offer-terms">Promotional Offer Terms</a>.</span></label>
        <div id="formMsg" aria-live="polite"></div>
        <button class="btn btn-primary btn-block" type="submit">Register</button>
      </form>
      <p class="form-foot">Already registered? <a href="#/login">Login</a></p></div>`,
  }),
  mount(root) {
    const form = root.querySelector('#regForm');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const f = new FormData(form);
      const name = String(f.get('name') || '').trim();
      const email = String(f.get('email') || '').trim();
      const mobile = String(f.get('mobile') || '').trim();
      const password = String(f.get('password') || '');
      const ref = String(f.get('ref') || '').trim().replace(/[^A-Za-z0-9]/g, '');
      if (!name || !email) return show(root, 'err', 'Please fill in your name and email.');
      if (!/^[6-9]\d{9}$/.test(mobile)) return show(root, 'err', 'Enter a valid 10-digit mobile number.');
      if (password.length < 8) return show(root, 'err', 'Password must be at least 8 characters.');
      if (!f.get('agree')) return show(root, 'err', 'Please accept the terms to continue.');
      if (!isConfigured()) return show(root, 'err', 'Accounts are not connected yet.');
      busy(form, async () => {
        try {
          const r = await auth.signUp({ email, password, redirectTo: SITE_URL(), data: { full_name: name, mobile, ref } });
          if (r.needsConfirmation) {
            form.outerHTML = `<div class="notice notice-ok" role="status"><strong>Almost done!</strong> We sent a confirmation link to <strong>${esc(email)}</strong>. Open it to activate your account, then <a href="#/login">log in</a>. Check your spam folder if you do not see it.</div>`;
          } else { await loadMe(); go('/dashboard'); }
        } catch (err) { show(root, 'err', friendlyError(err)); }
      });
    });
  },
};

export const forgot = {
  title: 'Forgot Password',
  render: () => shell({
    title: 'Forgot password', subtitle: 'We will email you a link to set a new password.', crumb: 'Forgot Password',
    body: `<div class="auth-wrap panel">
      <form id="fpForm" novalidate>
        <div class="field"><label for="femail">Email</label><input id="femail" name="email" type="email" autocomplete="email" required></div>
        <div id="formMsg" aria-live="polite"></div>
        <button class="btn btn-primary btn-block" type="submit">Send reset link</button>
      </form>
      <p class="form-foot"><a href="#/login">Back to login</a></p></div>`,
  }),
  mount(root) {
    const form = root.querySelector('#fpForm');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = String(new FormData(form).get('email') || '').trim();
      if (!email) return show(root, 'err', 'Please enter your email.');
      busy(form, async () => {
        try {
          await auth.recover(email, SITE_URL());
          // Same message whether or not the email exists, so nobody can probe for accounts.
          show(root, 'ok', 'If that email is registered, a reset link is on its way.');
        } catch (err) { show(root, 'err', friendlyError(err)); }
      });
    });
  },
};

export const resetPassword = {
  title: 'Set new password',
  guard: 'auth',
  render: () => shell({
    title: 'Set a new password', subtitle: 'Choose a strong password you do not use elsewhere.', crumb: 'Reset Password',
    body: `<div class="auth-wrap panel">
      <form id="rpForm" novalidate>
        <div class="field"><label for="np">New password</label><input id="np" name="password" type="password" minlength="8" autocomplete="new-password" required><span class="hint">At least 8 characters</span></div>
        <div class="field"><label for="np2">Repeat new password</label><input id="np2" name="password2" type="password" autocomplete="new-password" required></div>
        <div id="formMsg" aria-live="polite"></div>
        <button class="btn btn-primary btn-block" type="submit">Update password</button>
      </form></div>`,
  }),
  mount(root) {
    const form = root.querySelector('#rpForm');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const f = new FormData(form);
      const p = String(f.get('password') || '');
      if (p.length < 8) return show(root, 'err', 'Password must be at least 8 characters.');
      if (p !== f.get('password2')) return show(root, 'err', 'The two passwords do not match.');
      busy(form, async () => {
        try { await auth.updatePassword(p); show(root, 'ok', 'Password updated.'); setTimeout(() => go('/dashboard'), 900); }
        catch (err) { show(root, 'err', friendlyError(err)); }
      });
    });
  },
};
