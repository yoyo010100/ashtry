/* =========================================================================
   Ashtry — extra customer pages
   categories.html · deals.html · cart.html · order.html · wishlist.html
   user.html · forgot-password.html · about.html · help.html · contact.html
   BACKEND: GET /categories, GET /deals, GET /cart, GET /orders/:id,
     GET/DELETE /me/wishlist, PATCH /me, POST /auth/password/forgot,
     POST /support/messages
   ========================================================================= */

const pageHead = (title, sub = '', crumb = '') => `
  ${crumb ? `<div class="crumbs"><a href="index.html">Home</a><span>/</span>${crumb}</div>` : ''}
  <div class="page-head"><div><h1 class="page-title">${title}</h1>${sub ? `<p class="muted">${sub}</p>` : ''}</div></div>`;

const signInGate = (iconName, title, text) => `<div class="narrow">${emptyState(iconName, title, text,
  `<a href="login.html?next=${encodeURIComponent(currentFile())}" class="btn btn-primary">Sign in</a> <a href="signup.html?next=${encodeURIComponent(currentFile())}" class="btn btn-ghost">Create account</a>`)}</div>`;

/* ---------- categories.html ---------- */
function renderCategories(app) {
  const products = visibleProducts();
  const cats = CATEGORIES.map(c => ({ ...c, count: products.filter(p => p.category === c.id).length })).filter(c => c.count);
  app.innerHTML = `
    ${pageHead('All categories', `${cats.length} departments · ${products.length} products`, 'Categories')}
    <div class="cat-tiles cat-index stagger">${cats.map(c => {
      const cover = categoryCover(c.id);
      return `<a href="shop.html?cat=${c.id}" class="cat-tile">
        ${cover ? productThumb(cover) : ''}
        <span class="cat-tile-label"><small>${c.count} products</small><span class="cat-tile-name">${esc(c.name)}</span><span class="u-link">Shop now</span></span>
      </a>`;
    }).join('')}</div>
    <section class="home-section reveal">
      <div class="section-head"><div><p class="eyebrow">Browse by brand</p><h2 class="section-title">Popular brands</h2></div></div>
      <div class="chip-cloud">${topBrands(18).map(b => `<a class="chip" href="${shopHref('all', b)}">${esc(b)}</a>`).join('')}</div>
    </section>`;
}
function topBrands(n) {
  const counts = {};
  visibleProducts().forEach(p => { if (p.brand) counts[p.brand] = (counts[p.brand] || 0) + p.reviews; });
  return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, n).map(([b]) => b);
}

/* ---------- deals.html ---------- */
function renderDeals(app) {
  const promo = S().promotions;
  const flash = flashItems();
  const products = visibleProducts();
  const deals = promo.deals.filter(d => d.enabled).map(d => getProduct(d.productId)).filter(p => p && products.includes(p) && !flash.includes(p));
  const marked = products.filter(p => referencePrice(p) && !flash.includes(p) && !deals.includes(p))
    .sort((a, b) => (1 - effectivePrice(b) / referencePrice(b)) - (1 - effectivePrice(a) / referencePrice(a))).slice(0, 16);
  const grid = list => `<div class="grid stagger">${list.map(p => productCard(p)).join('')}</div>`;
  app.innerHTML = `
    ${pageHead('Deals', 'Limited-time prices from vendors across Ashtry.', 'Deals')}
    ${flash.length ? `<section class="deal-band reveal" id="flash">
        <div><p class="eyebrow"><span class="dot"></span>${esc(promo.flash.title)}</p>
        <h2 class="section-title">${promo.flash.percent}% off — ends in</h2></div>
        <div class="cd-boxes" aria-label="Time left">
          <span><b data-cd="h" data-ends="${promo.flash.endsAt}">--</b><small>hrs</small></span>
          <span><b data-cd="m" data-ends="${promo.flash.endsAt}">--</b><small>min</small></span>
          <span><b data-cd="s" data-ends="${promo.flash.endsAt}">--</b><small>sec</small></span>
        </div>
      </section>${grid(flash)}` : ''}
    ${deals.length ? `<section class="home-section reveal"><div class="section-head"><div><p class="eyebrow">Hand-picked</p><h2 class="section-title">Deals of the day</h2></div></div>${grid(deals)}</section>` : ''}
    ${marked.length ? `<section class="home-section reveal"><div class="section-head"><div><p class="eyebrow">Price drops</p><h2 class="section-title">Biggest markdowns</h2></div><a href="shop.html?offers=1" class="u-link">See all offers</a></div>${grid(marked)}</section>` : ''}
    ${!flash.length && !deals.length && !marked.length ? emptyState('tag', 'No deals right now', 'Check back soon — new offers drop every week.', '<a href="shop.html" class="btn btn-primary">Browse the shop</a>') : ''}`;
  startCountdowns();
}

/* ---------- cart.html ----------
   Full-page cart. Quantity buttons reuse the drawer's actions; syncCartPage()
   patches numbers in place and only re-renders when lines come or go. */
function renderCartPage(app) {
  const lines = cartLines();
  if (!lines.length) {
    app.innerHTML = `${pageHead('Your cart')}<div class="narrow">${emptyState('cart', 'Your cart is empty', 'Add something you love — it’ll wait here for you.', '<a href="shop.html" class="btn btn-primary">Start shopping</a>')}</div>
      ${suggestRail()}`;
    return;
  }
  const t = cartTotals();
  app.innerHTML = `
    ${pageHead('Your cart', `${cartCount()} item${cartCount() === 1 ? '' : 's'}`)}
    <div class="checkout cart-page">
      <section class="panel checkout-main"><div id="cartPageLines">${lines.map(cartLineMarkup).join('')}</div></section>
      <aside class="panel checkout-summary" id="cartPageFoot" data-voucher="${esc(S().appliedVoucher || '')}">
        <h3>Summary</h3>
        <div id="cartPageShip">${freeShipMeter(t)}</div>
        <div id="cartPageVoucher">${voucherBox()}</div>
        <div id="cartPageTotals">${totalsTable(t)}</div>
        <a href="checkout.html" class="btn btn-primary btn-block btn-lg">Checkout ${icon('arrow-right')}</a>
        <a href="shop.html" class="btn btn-ghost btn-block">Continue shopping</a>
      </aside>
    </div>
    ${suggestRail()}`;
  bindVoucherForm($('#cartPageVoucher'));
}
function suggestRail() {
  const inCart = new Set(S().cart.map(l => l.productId));
  const picks = (suggestedProducts(8).length ? suggestedProducts(8) : featuredProducts()).filter(p => !inCart.has(p.id)).slice(0, 8);
  return picks.length ? rail('You might also like', picks, { eyebrow: 'Suggested based on recently visited products' }) : '';
}
function syncCartPage() {
  const box = $('#cartPageLines');
  const lines = cartLines();
  if (!box) { if (lines.length) route(); return; }
  const rows = $$('.cart-line', box);
  const ids = lines.map(l => l.productId);
  if (!lines.length || ids.length !== rows.length || rows.some(r => !ids.includes(r.dataset.id))) return route();
  lines.forEach(l => {
    const row = rows.find(r => r.dataset.id === l.productId);
    const q = $('.qty-val', row);
    if (+q.textContent !== l.qty) {
      q.classList.remove('flip-up', 'flip-down'); void q.offsetWidth;
      q.classList.add(l.qty > +q.textContent ? 'flip-up' : 'flip-down');
      q.textContent = l.qty;
      $('.cart-line-total', row).textContent = money(effectivePrice(l.product) * l.qty);
    }
  });
  $('.page-head .muted').textContent = `${cartCount()} item${cartCount() === 1 ? '' : 's'}`;
  const t = cartTotals();
  const foot = $('#cartPageFoot');
  if ((foot.dataset.voucher || '') !== (S().appliedVoucher || '')) {
    foot.dataset.voucher = S().appliedVoucher || '';
    $('#cartPageVoucher').innerHTML = voucherBox();
    bindVoucherForm($('#cartPageVoucher'));
  }
  $('#cartPageShip').innerHTML = freeShipMeter(t);
  $('#cartPageTotals').innerHTML = totalsTable(t);
}

/* ---------- order.html?id=… ---------- */
function renderOrderPage(app, id) {
  const user = currentCustomer();
  if (!user) { app.innerHTML = signInGate('package', 'Sign in to see this order', 'Orders are private to the account that placed them.'); return; }
  const o = S().orders.find(x => x.id === id);
  // Only the customer who placed the order may view it
  if (!o || o.customerEmail !== user.email) {
    app.innerHTML = `<div class="narrow">${emptyState('search', 'Order not found', 'We couldn’t find that order on your account.', '<a href="orders.html" class="btn btn-primary">All orders</a>')}</div>`;
    return;
  }
  app.innerHTML = `
    <div class="crumbs"><a href="index.html">Home</a><span>/</span><a href="orders.html">Orders</a><span>/</span>#${esc(o.id)}</div>
    <div class="page-head"><div><h1 class="page-title">Order #${esc(o.id)}</h1><p class="muted">Placed ${fmtDateTime(o.date)}</p></div>${statusBadge(o.status)}</div>
    <section class="panel">${orderProgress(o)}</section>
    <div class="checkout">
      <div class="checkout-main">
        <section class="panel"><h3>Items</h3>
          <div class="order-items">${o.items.map(it => {
            const p = getProduct(it.productId) || { emoji: it.emoji, tone: 0 };
            return `<div class="order-item">${productThumb(p, 'sm')}<div><a href="product.html?id=${it.productId}">${esc(it.title)}</a><div class="muted small">Qty ${it.qty} · ${money(it.price)} · sold by ${esc(getVendor(it.vendorId)?.name || 'Ashtry')}</div></div>
              <button class="btn btn-sm btn-ghost" data-action="buyAgain" data-id="${it.productId}">Buy again</button></div>`;
          }).join('')}</div>
        </section>
        <section class="panel"><h3>Tracking history</h3>
          <ul class="timeline">${[...o.tracking].reverse().map(t => `<li><b>${esc(t.status)}</b><span class="muted small">${fmtDateTime(t.at)}</span></li>`).join('')}</ul>
        </section>
      </div>
      <aside class="checkout-summary">
        <section class="panel"><h3>Delivery</h3>
          <p><b>${esc(o.customerName)}</b><br>${esc([o.address, o.city].filter(Boolean).join(', '))}${o.phone ? `<br><span class="muted">${esc(o.phone)}</span>` : ''}</p>
        </section>
        <section class="panel"><h3>Payment</h3>
          <p>${esc(o.payment)}${o.voucher ? `<br><span class="muted small">Voucher ${esc(o.voucher)}</span>` : ''}</p>
          <dl class="totals"><div><dt>Items</dt><dd>${money(o.subtotal)}</dd></div>${o.discount ? `<div class="discount"><dt>Discount</dt><dd>−${money(o.discount)}</dd></div>` : ''}<div><dt>Shipping</dt><dd>${o.shipping ? money(o.shipping) : 'Free'}</dd></div><div class="grand"><dt>Total</dt><dd>${money(o.total)}</dd></div></dl>
        </section>
        <a href="help.html" class="btn btn-ghost btn-block">Need help with this order?</a>
      </aside>
    </div>`;
}

/* ---------- wishlist.html ---------- */
function renderWishlist(app) {
  const items = S().wishlist.map(getProduct).filter(Boolean);
  app.innerHTML = `
    ${pageHead('Your wishlist', items.length ? `${items.length} saved item${items.length === 1 ? '' : 's'}` : '', 'Wishlist')}
    ${items.length
      ? `<div class="grid stagger">${items.map(p => productCard(p)).join('')}</div>`
      : `<div class="narrow">${emptyState('heart', 'Nothing saved yet', 'Tap the heart on any product to keep it here.', '<a href="shop.html" class="btn btn-primary">Discover products</a>')}</div>`}`;
}

/* ---------- user.html (account) ---------- */
function renderAccount(app) {
  const user = currentCustomer();
  if (!user) { app.innerHTML = signInGate('user', 'Sign in to your account', 'Manage your details, orders and wishlist in one place.'); return; }
  const mine = S().orders.filter(o => o.customerEmail === user.email);
  const spent = mine.filter(o => o.status !== 'Cancelled').reduce((s, o) => s + o.total, 0);
  const recent = S().recent.map(getProduct).filter(Boolean).slice(0, 8);
  app.innerHTML = `
    ${pageHead(`Hi, ${esc(user.name.split(' ')[0])}`, esc(user.email), 'Your account')}
    <div class="kpis">
      ${kpi('Orders', mine.length, 'num')}
      ${kpi('On the way', mine.filter(o => !['Delivered', 'Cancelled'].includes(o.status)).length, 'num')}
      ${kpi('Total spent', spent, 'money')}
      ${kpi('Wishlist', S().wishlist.length, 'num')}
    </div>
    <div class="account-links">
      <a href="orders.html" class="overview-card">${icon('package')}<b>Your orders</b><span class="muted small">Track, return or buy again</span></a>
      <a href="wishlist.html" class="overview-card">${icon('heart')}<b>Wishlist</b><span class="muted small">Things you saved for later</span></a>
      <a href="cart.html" class="overview-card">${icon('cart')}<b>Cart</b><span class="muted small">${cartCount()} item${cartCount() === 1 ? '' : 's'} waiting</span></a>
      <a href="help.html" class="overview-card">${icon('shield')}<b>Help centre</b><span class="muted small">Delivery, returns & payments</span></a>
    </div>
    <div class="checkout">
      <form id="profileForm" class="panel checkout-main" novalidate>
        <h3>Personal details</h3>
        <div class="form-grid">
          ${floatField({ name: 'name', label: 'Full name', value: user.name, attrs: 'required autocomplete="name"' })}
          ${floatField({ name: 'phone', label: 'Phone (+20 …)', type: 'tel', value: user.phone || '', attrs: 'autocomplete="tel"' })}
          ${floatField({ name: 'address', label: 'Street address', value: user.address || '', attrs: 'autocomplete="street-address"', cls: 'span-2' })}
          ${floatSelect({ name: 'city', label: 'City', options: CITIES, value: user.city })}
        </div>
        <p class="form-error" id="profileErr"></p>
        <button class="btn btn-primary">Save changes</button>
      </form>
      <aside class="panel checkout-summary">
        <h3>Password</h3>
        <form id="pwForm" novalidate>
          ${floatField({ name: 'current', label: 'Current password', type: 'password', attrs: 'required autocomplete="current-password"' })}
          ${floatField({ name: 'password', label: 'New password', type: 'password', attrs: 'required autocomplete="new-password"', toggle: true })}
          ${floatField({ name: 'confirm', label: 'Confirm new password', type: 'password', attrs: 'required autocomplete="new-password"' })}
          <p class="form-error" id="pwErr"></p>
          <button class="btn btn-dark btn-block">Update password</button>
        </form>
        <button class="btn btn-ghost btn-block" data-action="customerLogout" style="margin-top:12px">${icon('logout')} Sign out</button>
      </aside>
    </div>
    ${recent.length ? rail('Recently viewed', recent, { eyebrow: 'Pick up where you left off' }) : ''}`;
  animateCounts(app);

  $('#profileForm').addEventListener('submit', e => {
    e.preventDefault();
    const d = formData(e.target);
    if (!d.name.trim()) { $('#profileErr').textContent = 'Your name can’t be empty.'; setFieldState(e.target.name, 'invalid'); return; }
    Object.assign(user, { name: d.name.trim(), phone: d.phone.trim(), address: d.address.trim(), city: d.city });
    Store.save();
    $('#profileErr').textContent = '';
    toast('Your details were saved', 'success');
    $('.page-title').textContent = `Hi, ${user.name.split(' ')[0]}`;
  });
  $('#pwForm').addEventListener('submit', e => {
    e.preventDefault();
    const d = formData(e.target), err = $('#pwErr'), min = S().settings.minPasswordLength;
    if (d.current !== user.password) { err.textContent = 'Your current password is incorrect.'; return; }
    if (d.password.length < min || !/\d/.test(d.password)) { err.textContent = `Use at least ${min} characters, with a number.`; return; }
    if (d.password !== d.confirm) { err.textContent = 'Passwords don’t match.'; return; }
    user.password = d.password; Store.save();
    e.target.reset(); err.textContent = '';
    toast('Password updated', 'success');
  });
}

/* ---------- forgot-password.html ---------- */
let forgotPage = { step: 1, email: '', code: '' };
function renderForgotPage(app) {
  const step = forgotPage.step;
  const body = {
    1: `<form id="fpForm" novalidate>${floatField({ name: 'email', label: 'Email', type: 'email', value: forgotPage.email || pageParam('email') || '', attrs: 'required autocomplete="email"' })}
        <p class="form-error" id="fpErr"></p><button class="btn btn-primary btn-block btn-lg">Send code</button>
        <p class="center small muted"><a href="login.html" class="link">← Back to sign in</a></p></form>`,
    2: `<div class="demo-note">Demo mode — your code is <b>${forgotPage.code}</b></div>
        <form id="fpForm"><label class="field"><input name="code" inputmode="numeric" maxlength="6" class="code-input" required aria-label="6-digit code" placeholder="••••••"></label>
        <p class="form-error" id="fpErr"></p><button class="btn btn-primary btn-block btn-lg">Verify</button>
        <button type="button" class="link small center-block" data-action="forgotRestart">Use a different email</button></form>`,
    3: `<form id="fpForm" novalidate>${floatField({ name: 'password', label: 'New password', type: 'password', attrs: 'required autocomplete="new-password"', toggle: true })}
        ${floatField({ name: 'confirm', label: 'Confirm password', type: 'password', attrs: 'required autocomplete="new-password"' })}
        <p class="form-error" id="fpErr"></p><button class="btn btn-primary btn-block btn-lg">Update password</button></form>`,
    4: `<div class="success"><div class="success-check"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-15"/></svg></div>
        <a href="login.html" class="btn btn-primary btn-block">Back to sign in</a></div>`,
  }[step];
  const titles = {
    1: ['Reset your password', 'Enter your account email and we’ll send a 6-digit code.'],
    2: ['Check your inbox', `We sent a code to <b>${esc(forgotPage.email)}</b>.`],
    3: ['Choose a new password', 'Make it at least ' + S().settings.minPasswordLength + ' characters, with a number.'],
    4: ['Password updated', 'You can now sign in with your new password.'],
  }[step];
  app.innerHTML = authShell(titles[0], titles[1], `<ol class="fp-steps">${[1, 2, 3].map(n => `<li class="${n <= step ? 'done' : ''}"></li>`).join('')}</ol>${body}`);
  const form = $('#fpForm');
  if (!form) return;
  const fail = msg => { $('#fpErr').textContent = msg; form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake'); };
  form.addEventListener('submit', e => {
    e.preventDefault();
    const d = formData(form);
    if (step === 1) {
      if (!EMAIL_RE.test(d.email.trim())) return fail('Enter a valid email.');
      // A real backend answers the same whether or not the email exists
      forgotPage = { step: 2, email: d.email.trim(), code: String(Math.floor(100000 + Math.random() * 900000)) };
    } else if (step === 2) {
      if (d.code.trim() !== forgotPage.code) return fail('That code isn’t right.');
      forgotPage.step = 3;
    } else if (step === 3) {
      const min = S().settings.minPasswordLength;
      if (d.password.length < min || !/\d/.test(d.password)) return fail(`Use at least ${min} characters, with a number.`);
      if (d.password !== d.confirm) return fail('Passwords don’t match.');
      const user = S().users.find(u => u.email.toLowerCase() === forgotPage.email.toLowerCase());
      if (user) { user.password = d.password; Store.save(); }
      forgotPage = { step: 4, email: '', code: '' };
    }
    renderForgotPage(app);
    $('#fpForm input')?.focus();
  });
}

/* ---------- about.html ---------- */
function renderAbout(app) {
  const products = visibleProducts();
  const vendors = S().vendors.filter(v => v.status === 'Active');
  const cover = getProduct(S().promotions.hero.productId) || products[0];
  app.innerHTML = `
    <section class="about-hero">
      <div><p class="eyebrow">About Ashtry</p>
      <h1 class="hero-title">${splitWords('One marketplace.\nHundreds of good things.')}</h1>
      <p class="hero-sub">Ashtry brings Egypt’s best independent vendors together in one place — with fair prices, honest reviews and delivery to every governorate.</p>
      <a href="shop.html" class="btn btn-primary btn-lg">Start shopping</a></div>
      <div class="about-media">${cover ? productThumb(cover, 'xl') : ''}</div>
    </section>
    <div class="kpis about-stats">
      ${kpi('Products', products.length, 'num')}
      ${kpi('Active vendors', vendors.length, 'num')}
      ${kpi('Categories', CATEGORIES.length, 'num')}
      ${kpi('Orders delivered', S().orders.filter(o => o.status === 'Delivered').length, 'num')}
    </div>
    ${trustSection()}
    <section class="home-section reveal">
      <div class="section-head"><div><p class="eyebrow">Our vendors</p><h2 class="section-title">The people behind the products</h2></div><a href="vendor-login.html" class="u-link">Sell on Ashtry</a></div>
      <div class="vendor-cards stagger">${vendors.map(v => `<div class="overview-card"><b>${esc(v.name)}</b><span class="muted small">${products.filter(p => p.vendorId === v.id).length} products</span></div>`).join('')}</div>
    </section>`;
  animateCounts(app);
}

/* ---------- help.html ---------- */
const FAQ = [
  ['Orders & delivery', [
    ['How long does delivery take?', 'Cairo and Giza orders usually arrive in 1–2 working days. Other governorates take 2–5 working days.'],
    ['How much is shipping?', 'Shipping is EGP 45, and free on orders of EGP 1,000 or more after vouchers.'],
    ['How do I track my order?', 'Open <a class="link" href="orders.html">Your orders</a> and choose “View order & tracking” for the full timeline.'],
  ]],
  ['Payments & vouchers', [
    ['Which payment methods do you accept?', 'Cash on delivery and Visa, Mastercard or Meeza cards.'],
    ['Why was my voucher rejected?', 'Vouchers can have a minimum spend, an expiry date, a usage limit or a category restriction. The message under the voucher box explains which one applies.'],
  ]],
  ['Returns', [
    ['Can I return an item?', 'Most items can be returned within 14 days in their original packaging. Contact us with your order number to start a return.'],
    ['When will I get my refund?', 'Refunds are issued within 5 working days of the vendor receiving the item.'],
  ]],
  ['Your account', [
    ['I forgot my password', 'Use <a class="link" href="forgot-password.html">Reset password</a> — we’ll send a 6-digit code to your email.'],
    ['How do I sell on Ashtry?', 'Apply through the <a class="link" href="vendor-login.html">Vendor Center</a>; our team reviews every new vendor.'],
  ]],
];
function renderHelp(app) {
  app.innerHTML = `
    ${pageHead('Help centre', 'Answers to the questions we hear most.', 'Help')}
    <div class="help-layout">
      <div>${FAQ.map(([group, qs]) => `<section class="panel faq-group reveal"><h3>${group}</h3>
        ${qs.map(([q, a]) => `<details class="anim"><summary>${q} ${icon('chevron-down')}</summary><div class="acc-body"><p>${a}</p></div></details>`).join('')}
      </section>`).join('')}</div>
      <aside class="panel help-aside"><h3>Still stuck?</h3><p class="muted">Our support team replies within one working day.</p>
        <a href="contact.html" class="btn btn-primary btn-block">Contact us</a>
        <a href="orders.html" class="btn btn-ghost btn-block">Your orders</a></aside>
    </div>`;
}

/* ---------- contact.html ---------- */
const CONTACT_KEY = 'ashtry.messages';
function renderContact(app) {
  const user = currentCustomer();
  app.innerHTML = `
    ${pageHead('Contact us', 'Questions about an order, a product or selling on Ashtry? Send us a note.', 'Contact')}
    <div class="checkout">
      <form id="contactForm" class="panel checkout-main" novalidate>
        <div class="form-grid">
          ${floatField({ name: 'name', label: 'Your name', value: user?.name || '', attrs: 'required autocomplete="name"' })}
          ${floatField({ name: 'email', label: 'Email', type: 'email', value: user?.email || '', attrs: 'required autocomplete="email"' })}
          ${floatSelect({ name: 'topic', label: 'Topic', options: ['An order', 'A product', 'Payments & vouchers', 'Returns', 'Selling on Ashtry', 'Something else'] })}
          ${floatField({ name: 'order', label: 'Order number (optional)' })}
        </div>
        <label class="field"><textarea name="message" rows="5" required placeholder="How can we help?" aria-label="Message" maxlength="2000"></textarea></label>
        <p class="form-error" id="contactErr"></p>
        <button class="btn btn-primary btn-lg">Send message</button>
      </form>
      <aside class="panel checkout-summary">
        <h3>Other ways to reach us</h3>
        <p>${icon('shield', 'inline-ic')} support@ashtry.com</p>
        <p>${icon('truck', 'inline-ic')} Sat–Thu, 9am–9pm</p>
        <p class="muted small">Many answers are already in the <a href="help.html" class="link">Help centre</a>.</p>
      </aside>
    </div>`;
  $('#contactForm').addEventListener('submit', e => {
    e.preventDefault();
    const d = formData(e.target);
    if (!d.name.trim() || !EMAIL_RE.test(d.email.trim()) || !d.message.trim()) { $('#contactErr').textContent = 'Please add your name, a valid email and a message.'; return; }
    try {                                     // API: POST /support/messages
      const all = JSON.parse(localStorage.getItem(CONTACT_KEY) || '[]');
      all.unshift({ ...d, at: new Date().toISOString() });
      localStorage.setItem(CONTACT_KEY, JSON.stringify(all.slice(0, 50)));
    } catch { /* storage unavailable — the demo still confirms */ }
    app.querySelector('#contactForm').outerHTML = `<div class="panel checkout-main"><div class="success"><div class="success-check"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-15"/></svg></div>
      <h2>Message sent</h2><p class="muted">Thanks, ${esc(d.name.split(' ')[0])} — we’ll reply to ${esc(d.email)} within one working day.</p>
      <a href="index.html" class="btn btn-primary">Back to the store</a></div></div>`;
  });
}

Object.assign(Actions, {
  forgotRestart() { forgotPage = { step: 1, email: forgotPage.email, code: '' }; renderForgotPage($('#app')); },
});
