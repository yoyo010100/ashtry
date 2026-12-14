/* =========================================================================
   Ashtry — Authentication views
   Customer sign up / log in / forgot password + staff login gates
   BACKEND: replace the bodies of the submit handlers with
     POST /auth/signup, POST /auth/login, POST /auth/password/forgot,
     POST /auth/password/reset, POST /auth/staff/login (role-scoped).
   ========================================================================= */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function authShell(title, sub, inner) {
  return `<div class="auth">
    <div class="auth-card">
      <a href="index.html" class="logo auth-logo" aria-label="Ashtry home"><img src="img/ashtry-logo-red.png" alt="ashtry.com" width="367" height="65"></a>
      <h1>${title}</h1><p class="muted">${sub}</p>
      ${inner}
    </div>
  </div>`;
}

/* ---------- Sign up ---------- */
function renderSignup(app, params, query) {
  const { allowSignup, minPasswordLength } = S().settings;
  if (!allowSignup) {
    app.innerHTML = authShell('Sign-ups are paused', 'New customer registration is temporarily disabled by the Ashtry team.',
      `<a href="login.html" class="btn btn-primary btn-block">Sign in instead</a>`);
    return;
  }
  app.innerHTML = authShell('Create your account', 'Shop thousands of products from trusted vendors.', `
    <form id="signupForm" novalidate>
      ${floatField({ name: 'name', label: 'Full name', attrs: 'autocomplete="name" required' })}
      ${floatField({ name: 'email', label: 'Email', type: 'email', attrs: 'autocomplete="email" required', hint: true })}
      ${floatField({ name: 'password', label: 'Password', type: 'password', attrs: 'autocomplete="new-password" required', hint: true, toggle: true })}
      <div class="meter" style="margin:-8px 0 14px"><span id="pwMeter"></span></div>
      ${floatField({ name: 'confirm', label: 'Confirm password', type: 'password', attrs: 'autocomplete="new-password" required', hint: true })}
      <label class="check"><input type="checkbox" name="cookies"><span>I accept the use of <a href="signup.html" data-action="showPolicy" data-p="cookies">cookies</a></span></label>
      <label class="check"><input type="checkbox" name="terms"><span>I agree to the <a href="signup.html" data-action="showPolicy" data-p="terms">terms and conditions</a></span></label>
      <button class="btn btn-primary btn-block btn-lg" id="signupBtn" disabled>Create account</button>
      <p class="center small muted">Already have an account? <a href="login.html${query.next ? '?next=' + encodeURIComponent(query.next) : ''}" class="link">Sign in</a></p>
    </form>`);

  const form = $('#signupForm');
  const hint = name => $(`.hint[data-for="${name}"]`, form);
  const validate = () => {
    const d = formData(form);
    const emailOk = EMAIL_RE.test(d.email || '');
    const exists = S().users.some(u => u.email.toLowerCase() === (d.email || '').toLowerCase());
    const pw = d.password || '';
    const pwOk = pw.length >= minPasswordLength && /\d/.test(pw);
    const match = pw && pw === d.confirm;

    const score = Math.min(4, [pw.length >= minPasswordLength, /\d/.test(pw), /[A-Z]/.test(pw), /[^A-Za-z0-9]/.test(pw)].filter(Boolean).length);
    const meter = $('#pwMeter');
    meter.style.width = (pw ? 25 * Math.max(1, score) : 0) + '%';
    meter.dataset.level = score;

    setHint(hint('email'), !d.email ? '' : exists ? 'An account with this email already exists.' : emailOk ? '' : 'Enter a valid email address.', emailOk && !exists);
    setFieldState(form.name, d.name?.trim() ? 'valid' : null);
    setHint(hint('password'), pw ? (pwOk ? 'Strong enough ✓' : `At least ${minPasswordLength} characters, with a number.`) : `At least ${minPasswordLength} characters, with a number.`, pwOk, !pw);
    setHint(hint('confirm'), !d.confirm ? '' : match ? 'Passwords match ✓' : 'Passwords don’t match.', match);

    const ok = d.name?.trim() && emailOk && !exists && pwOk && match && d.cookies && d.terms;
    $('#signupBtn').disabled = !ok;
    return ok;
  };
  form.addEventListener('input', validate);
  form.addEventListener('change', validate);
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!validate()) return;
    const d = formData(form);
    S().users.push({ name: d.name.trim(), email: d.email.trim(), password: d.password, phone: '', address: '', city: 'Cairo', acceptedCookies: true, acceptedTerms: true, createdAt: new Date().toISOString() });
    S().session.customer = d.email.trim();
    Store.save();
    toast(`Welcome to Ashtry, ${d.name.split(' ')[0]}!`, 'success');
    navigate(safeNext(query.next, 'index.html'));
  });
}

function setHint(el, text, ok, neutral = false) {
  el.textContent = text;
  el.className = 'hint' + (neutral || !text ? '' : ok ? ' ok' : ' error');
  const input = el.closest('.field')?.querySelector('input');
  setFieldState(input, neutral || (!text && !ok) ? null : ok ? 'valid' : 'invalid');
}

/* ---------- Log in ---------- */
function renderLogin(app, params, query) {
  app.innerHTML = authShell('Welcome back', 'Sign in to track orders and check out faster.', `
    <form id="loginForm" novalidate>
      ${floatField({ name: 'email', label: 'Email', type: 'email', attrs: 'autocomplete="email" required' })}
      ${floatField({ name: 'password', label: 'Password', type: 'password', attrs: 'autocomplete="current-password" required', toggle: true })}
      <div style="display:flex;justify-content:flex-end;margin:-6px 0 12px"><a href="forgot-password.html" class="link small">Forgot password?</a></div>
      <p class="form-error" id="loginError"></p>
      <button class="btn btn-primary btn-block btn-lg">Sign in</button>
      <div class="demo-creds"><span>Demo customer</span><button type="button" class="chip" data-action="fillDemo" data-email="demo@ashtry.com" data-pw="demo1234">demo@ashtry.com · demo1234</button></div>
      <p class="center small muted">New to Ashtry? <a href="signup.html${query.next ? '?next=' + encodeURIComponent(query.next) : ''}" class="link">Create an account</a></p>
    </form>`);
  $('#loginForm').addEventListener('submit', e => {
    e.preventDefault();
    const d = formData(e.target);
    const user = S().users.find(u => u.email.toLowerCase() === d.email.trim().toLowerCase() && u.password === d.password);
    if (!user) {
      $('#loginError').textContent = 'Email or password is incorrect.';
      setFieldState(e.target.email, 'invalid'); setFieldState(e.target.password, 'invalid');
      return;
    }
    S().session.customer = user.email; Store.save();
    toast(`Signed in as ${user.name}`, 'success');
    navigate(safeNext(query.next, 'index.html'));
  });
}

/* ---------- Forgot password (3-step modal) ---------- */
let resetFlow = { email: '', code: '' };
function forgotStep(step) {
  if (step === 1) {
    openModal(`<h2>Reset your password</h2><p class="muted">Enter your account email and we’ll send a 6-digit code.</p>
      <form id="fp1">${floatField({ name: 'email', label: 'Email', type: 'email', value: resetFlow.email, attrs: 'required' })}
      <p class="form-error" id="fpErr"></p><button class="btn btn-primary btn-block">Send code</button></form>`, { size: 'sm' });
    $('#fp1').addEventListener('submit', e => {
      e.preventDefault();
      const email = e.target.email.value.trim();
      if (!EMAIL_RE.test(email)) { $('#fpErr').textContent = 'Enter a valid email.'; return; }
      // Security: real backend responds the same whether or not the email exists.
      resetFlow = { email, code: String(Math.floor(100000 + Math.random() * 900000)) };
      forgotStep(2);
    });
  }
  if (step === 2) {
    openModal(`<h2>Check your inbox</h2><p class="muted">We sent a code to <b>${esc(resetFlow.email)}</b>.</p>
      <div class="demo-note">Demo mode — your code is <b>${resetFlow.code}</b></div>
      <form id="fp2"><label class="field"><input name="code" inputmode="numeric" maxlength="6" class="code-input" required aria-label="6-digit code" placeholder="••••••"></label>
      <p class="form-error" id="fpErr"></p><button class="btn btn-primary btn-block">Verify</button>
      <button type="button" class="link small center-block" data-action="forgotBack">Use a different email</button></form>`, { size: 'sm' });
    $('#fp2').addEventListener('submit', e => {
      e.preventDefault();
      if (e.target.code.value.trim() !== resetFlow.code) { $('#fpErr').textContent = 'That code isn’t right.'; return; }
      forgotStep(3);
    });
  }
  if (step === 3) {
    const min = S().settings.minPasswordLength;
    openModal(`<h2>Choose a new password</h2>
      <form id="fp3">${floatField({ name: 'password', label: 'New password', type: 'password', attrs: 'required', toggle: true })}
      ${floatField({ name: 'confirm', label: 'Confirm password', type: 'password', attrs: 'required' })}
      <p class="form-error" id="fpErr"></p><button class="btn btn-primary btn-block">Update password</button></form>`, { size: 'sm' });
    $('#fp3').addEventListener('submit', e => {
      e.preventDefault();
      const { password, confirm } = formData(e.target);
      if (password.length < min) { $('#fpErr').textContent = `Use at least ${min} characters.`; return; }
      if (password !== confirm) { $('#fpErr').textContent = 'Passwords don’t match.'; return; }
      const user = S().users.find(u => u.email.toLowerCase() === resetFlow.email.toLowerCase());
      if (user) { user.password = password; Store.save(); }
      openModal(`<div class="success"><div class="success-check"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-15"/></svg></div>
        <h2>Password updated</h2><p class="muted">You can now sign in with your new password.</p>
        <button class="btn btn-primary" data-action="closeModal">Back to sign in</button></div>`, { size: 'sm' });
    });
  }
}

/* ---------- Staff login gate (Vendor / Admin / Super Admin) ---------- */
const STAFF_ROLES = {
  vendor: { title: 'Vendor Center', sub: 'Sign in to manage your products, orders and sales.', demo: [['niletech@ashtry.com', 'vendor123'], ['threads@ashtry.com', 'vendor123']] },
  admin:  { title: 'Admin login', sub: 'Restricted area. Your access depends on permissions set by the Super Admin.', demo: [['admin@ashtry.com', 'admin123'], ['ops@ashtry.com', 'ops123'], ['finance@ashtry.com', 'finance123']] },
  super:  { title: 'Super Admin', sub: 'Full control over authentication, admins and analytics.', demo: [['super@ashtry.com', 'super123']] },
};

function renderStaffLogin(app, role) {
  const cfg = STAFF_ROLES[role];
  const done = () => navigate(safeNext(pageParam('next'), ROLE_HOME[role]));
  const signedIn = role === 'vendor' ? currentVendor() : role === 'super' ? currentSuper() : currentAdmin();
  if (signedIn) { const to = safeNext(pageParam('next'), ROLE_HOME[role]); setTimeout(() => softNavigate(to, { replace: true })); return; }
  app.innerHTML = authShell(cfg.title, cfg.sub, `
    <div class="role-pill role-${role}">${icon(role === 'vendor' ? 'store' : 'lock')}${role === 'super' ? 'Super Admin' : role[0].toUpperCase() + role.slice(1)} access</div>
    <form id="staffForm" novalidate>
      ${floatField({ name: 'email', label: 'Work email', type: 'email', attrs: 'required autocomplete="username"' })}
      ${floatField({ name: 'password', label: 'Password', type: 'password', attrs: 'required autocomplete="current-password"', toggle: true })}
      <p class="form-error" id="staffError"></p>
      <button class="btn btn-dark btn-block btn-lg">Sign in</button>
      <div class="demo-creds"><span>Demo accounts</span>${cfg.demo.map(([e, p]) => `<button type="button" class="chip" data-action="fillDemo" data-email="${e}" data-pw="${p}">${e}</button>`).join('')}</div>
      <p class="center small muted"><a href="index.html" class="link">← Back to the store</a></p>
    </form>`);

  $('#staffForm').addEventListener('submit', e => {
    e.preventDefault();
    const { email, password } = formData(e.target);
    const fail = msg => { $('#staffError').textContent = msg; setFieldState(e.target.email, 'invalid'); setFieldState(e.target.password, 'invalid'); };
    const match = x => x.email.toLowerCase() === email.trim().toLowerCase() && x.password === password;

    if (role === 'vendor') {
      if (!S().settings.allowVendorLogin) return fail('Vendor sign-in is temporarily disabled.');
      const v = S().vendors.find(match);
      if (!v) return fail('Email or password is incorrect.');
      if (v.status !== 'Active') return fail(`This vendor account is ${v.status.toLowerCase()}. Contact Ashtry support.`);
      S().session.vendor = v.id;
    } else {
      const a = S().admins.find(match);
      if (!a) return fail('Email or password is incorrect.');
      if (!a.active) return fail('This admin account has been deactivated.');
      if (role === 'super' && a.role !== 'super') return fail('This account doesn’t have Super Admin rights.');
      if (role === 'super') S().session.superAdmin = a.id; else S().session.admin = a.id;
    }
    Store.save();
    toast('Signed in', 'success');
    done();
  });
}

Object.assign(Actions, {
  togglePw(el) {
    const input = el.closest('.control, .pw-wrap').querySelector('input');
    input.type = input.type === 'password' ? 'text' : 'password';
    el.textContent = input.type === 'password' ? 'Show' : 'Hide';
  },
  fillDemo(el) {
    const form = el.closest('form');
    form.email.value = el.dataset.email;
    form.password.value = el.dataset.pw;
    form.requestSubmit();
  },
  forgot: () => { resetFlow = { email: $('#loginForm')?.email.value || '', code: '' }; forgotStep(1); },
  forgotBack: () => forgotStep(1),
  showPolicy(el) {
    const isCookies = el.dataset.p === 'cookies';
    openModal(`<h2>${isCookies ? 'Cookie policy' : 'Terms & conditions'}</h2>
      <p class="muted">${isCookies
        ? 'Ashtry uses essential cookies to keep you signed in and remember your cart, and optional analytics cookies to improve the store.'
        : 'By creating an account you agree to Ashtry’s marketplace terms, including vendor return policies, delivery terms and fair-use of vouchers.'}</p>
      <p class="muted small">Placeholder copy — replace with the legal team’s final text.</p>
      <button class="btn btn-primary" data-action="closeModal">Got it</button>`, { size: 'sm' });
  },
});
