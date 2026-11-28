import { shell, notice } from './shared.js';

// Phase 1: forms are designed and validated in the browser, but accounts are not live yet.
// Submitting shows an honest message and NEVER pretends that an account was created.

const NOT_LIVE = notice('info', '<strong>Accounts open in the next release.</strong> This form is ready but not connected yet, so nothing is saved or sent.');

function wire(root, formId, doneText, validate) {
  const form = root.querySelector('#' + formId);
  const out = root.querySelector('#formMsg');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const err = validate ? validate(new FormData(form)) : '';
    out.innerHTML = err
      ? `<div class="notice notice-err" role="alert">${err}</div>`
      : `<div class="notice notice-warn" role="status">${doneText}</div>`;
  });
}

export const login = {
  title: 'Login',
  render: () => shell({
    title: 'Login', subtitle: 'Welcome back to ZERO RECHARGE.', crumb: 'Login',
    body: `<div class="auth-wrap panel">${NOT_LIVE}
      <form id="loginForm" novalidate>
        <div class="field"><label for="lemail">Email</label><input id="lemail" name="email" type="email" autocomplete="email" required></div>
        <div class="field"><label for="lpass">Password</label><input id="lpass" name="password" type="password" autocomplete="current-password" required></div>
        <div id="formMsg" aria-live="polite"></div>
        <button class="btn btn-primary btn-block" type="submit">Login</button>
      </form>
      <p class="form-foot"><a href="#/forgot-password">Forgot password?</a> · New here? <a href="#/register">Create an account</a></p></div>`,
  }),
  mount: (root) => wire(root, 'loginForm', 'Login is not switched on yet. Please check back after the next release.', (f) =>
    !f.get('email') || !f.get('password') ? 'Please enter your email and password.' : ''),
};

export const register = {
  title: 'Register',
  render: (ctx) => shell({
    title: 'Create your account', subtitle: 'Join ZERO RECHARGE and check your First Recharge Free eligibility.', crumb: 'Register',
    body: `<div class="auth-wrap panel">${NOT_LIVE}
      <form id="regForm" novalidate>
        <div class="field"><label for="rname">Full name</label><input id="rname" name="name" autocomplete="name" required></div>
        <div class="field"><label for="remail">Email</label><input id="remail" name="email" type="email" autocomplete="email" required></div>
        <div class="field"><label for="rmobile">Mobile number</label><input id="rmobile" name="mobile" inputmode="numeric" maxlength="10" autocomplete="tel-national" required><span class="hint">10-digit Indian mobile number</span></div>
        <div class="field"><label for="rpass">Password</label><input id="rpass" name="password" type="password" minlength="8" autocomplete="new-password" required><span class="hint">At least 8 characters</span></div>
        <div class="field"><label for="rref">Referral code (optional)</label><input id="rref" name="ref" maxlength="20" autocomplete="off" value="${(ctx.query.get('ref') || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 20)}"></div>
        <label class="check"><input type="checkbox" name="agree" required><span>I agree to the <a href="#/terms">Terms &amp; Conditions</a>, <a href="#/privacy-policy">Privacy Policy</a> and <a href="#/promotional-offer-terms">Promotional Offer Terms</a>.</span></label>
        <div id="formMsg" aria-live="polite"></div>
        <button class="btn btn-primary btn-block" type="submit">Register</button>
      </form>
      <p class="form-foot">Already registered? <a href="#/login">Login</a></p></div>`,
  }),
  mount: (root) => wire(root, 'regForm', 'Registration is not switched on yet, so no account was created. It opens in the next release.', (f) => {
    if (!f.get('name') || !f.get('email')) return 'Please fill in your name and email.';
    if (!/^[6-9]\d{9}$/.test(f.get('mobile') || '')) return 'Enter a valid 10-digit mobile number.';
    if ((f.get('password') || '').length < 8) return 'Password must be at least 8 characters.';
    if (!f.get('agree')) return 'Please accept the terms to continue.';
    return '';
  }),
};

export const forgot = {
  title: 'Forgot Password',
  render: () => shell({
    title: 'Forgot password', subtitle: 'We will email you a reset link once accounts are live.', crumb: 'Forgot Password',
    body: `<div class="auth-wrap panel">${NOT_LIVE}
      <form id="fpForm" novalidate>
        <div class="field"><label for="femail">Email</label><input id="femail" name="email" type="email" autocomplete="email" required></div>
        <div id="formMsg" aria-live="polite"></div>
        <button class="btn btn-primary btn-block" type="submit">Send reset link</button>
      </form>
      <p class="form-foot"><a href="#/login">Back to login</a></p></div>`,
  }),
  mount: (root) => wire(root, 'fpForm', 'Password reset is not switched on yet, so no email was sent.', (f) =>
    !f.get('email') ? 'Please enter your email.' : ''),
};
