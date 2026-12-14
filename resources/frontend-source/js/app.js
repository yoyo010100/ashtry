/* =========================================================================
   Ashtry — page boot (multi-page)
   -------------------------------------------------------------------------
   Every page is its own HTML file. Each file sets <body data-page="…">;
   this script renders the shared shell (js/shell.js does the markup), then
   renders that page's view into #app using the PAGES table below.
   Query strings carry page parameters, e.g. product.html?id=p90,
   shop.html?cat=electronics&q=nike, order.html?id=ASH-10004.
   ========================================================================= */

// These change when a link switches the page in place (see softNavigate)
let PAGE = document.body.dataset.page || 'home';
let QUERY = new URLSearchParams(location.search);
const pageParam = key => QUERY.get(key);
const queryObject = () => Object.fromEntries(QUERY);

/* ---------- Page table ----------
   area  → which role the page belongs to (drives the role switcher + layout)
   title → used for the document title when the HTML file doesn't set one */
const PAGES = {
  // Customer
  home:        { area: 'customer', render: app => renderHome(app) },
  shop:        { area: 'customer', render: app => renderShop(app, { cat: pageParam('cat') || 'all' }, queryObject()) },
  categories:  { area: 'customer', render: app => renderCategories(app) },
  deals:       { area: 'customer', render: app => renderDeals(app) },
  product:     { area: 'customer', render: app => renderProduct(app, { id: pageParam('id') }) },
  cart:        { area: 'customer', render: app => renderCartPage(app) },
  checkout:    { area: 'customer', render: app => renderCheckout(app) },
  orders:      { area: 'customer', render: app => renderOrders(app, {}, queryObject()) },
  order:       { area: 'customer', render: app => renderOrderPage(app, pageParam('id')) },
  wishlist:    { area: 'customer', render: app => renderWishlist(app) },
  user:        { area: 'customer', render: app => renderAccount(app) },
  login:       { area: 'customer', render: app => renderLogin(app, {}, queryObject()) },
  signup:      { area: 'customer', render: app => renderSignup(app, {}, queryObject()) },
  forgot:      { area: 'customer', render: app => renderForgotPage(app) },
  about:       { area: 'customer', render: app => renderAbout(app) },
  help:        { area: 'customer', render: app => renderHelp(app) },
  contact:     { area: 'customer', render: app => renderContact(app) },
  // Vendor
  'vendor-login':    { area: 'vendor', render: app => renderStaffLogin(app, 'vendor') },
  vendor:            { area: 'vendor', render: app => renderVendor(app, { page: 'overview' }) },
  'vendor-products': { area: 'vendor', render: app => renderVendor(app, { page: 'products' }) },
  'vendor-add':      { area: 'vendor', render: app => renderVendor(app, { page: 'add' }) },
  'vendor-edit':     { area: 'vendor', render: app => renderVendor(app, { page: 'edit', id: pageParam('id') }) },
  'vendor-orders':   { area: 'vendor', render: app => renderVendor(app, { page: 'orders' }) },
  // Admin
  'admin-login':      { area: 'admin', render: app => renderStaffLogin(app, 'admin') },
  admin:              { area: 'admin', render: app => renderAdmin(app, { page: 'overview' }) },
  'admin-orders':     { area: 'admin', render: app => renderAdmin(app, { page: 'orders' }) },
  'admin-vendors':    { area: 'admin', render: app => renderAdmin(app, { page: 'vendors' }) },
  'admin-vouchers':   { area: 'admin', render: app => renderAdmin(app, { page: 'vouchers' }) },
  'admin-promotions': { area: 'admin', render: app => renderAdmin(app, { page: 'promotions' }) },
  'admin-finances':   { area: 'admin', render: app => renderAdmin(app, { page: 'hub', tab: 'finances' }) },
  'admin-staff':      { area: 'admin', render: app => renderAdmin(app, { page: 'hub', tab: 'staff' }) },
  'admin-products':   { area: 'admin', render: app => renderAdmin(app, { page: 'hub', tab: 'products' }) },
  'admin-edit':       { area: 'admin', render: app => renderAdmin(app, { page: 'hub', tab: 'edit', id: pageParam('id') }) },
  // Super admin
  'superadmin-login':    { area: 'super', render: app => renderStaffLogin(app, 'super') },
  superadmin:            { area: 'super', render: app => renderSuper(app, { page: 'analytics' }) },
  'superadmin-access':   { area: 'super', render: app => renderSuper(app, { page: 'access' }) },
  'superadmin-settings': { area: 'super', render: app => renderSuper(app, { page: 'settings' }) },
};
let PAGE_AREA = (PAGES[PAGE] || PAGES.home).area;
const ROLE_HOME = { customer: 'index.html', vendor: 'vendor.html', admin: 'admin.html', super: 'superadmin.html' };
const ROLE_LOGIN = { vendor: 'vendor-login.html', admin: 'admin-login.html', super: 'superadmin-login.html' };
const currentFile = () => (location.pathname.split('/').pop() || 'index.html') + location.search;

/* ---------- URL helpers ---------- */
function shopHref(cat = 'all', q = '') {
  const params = new URLSearchParams();
  if (cat && cat !== 'all') params.set('cat', cat);
  if (q) params.set('q', q);
  const s = params.toString();
  return 'shop.html' + (s ? '?' + s : '');
}
// Only allow redirects to our own pages (prevents open redirects via ?next=)
function safeNext(next, fallback) {
  return next && /^[a-z0-9-]+\.html(\?[\w=&%.-]*)?$/i.test(next) ? next : fallback;
}
// Sends a signed-out visitor to the right login page and brings them back after
function requireLogin(role) {
  const to = `${ROLE_LOGIN[role]}?next=${encodeURIComponent(currentFile())}`;
  setTimeout(() => softNavigate(to, { replace: true }));   // after the current render returns
}

/* Old single-page links (#/p/p90, #/shop/electronics …) still work */
function legacyRedirect() {
  const h = location.hash;
  if (!h.startsWith('#/')) return false;
  const [path, qs = ''] = h.slice(2).split('?');
  const [a, b, c, d] = path.split('/');
  const q = new URLSearchParams(qs);
  const map = {
    '': 'index.html', p: `product.html?id=${b}`, checkout: 'checkout.html', orders: 'orders.html', login: 'login.html', signup: 'signup.html',
    shop: q.get('offers') ? 'deals.html' : shopHref(b || 'all', q.get('q') || ''),
    vendor: { products: 'vendor-products.html', add: 'vendor-add-product.html', orders: 'vendor-orders.html', edit: `vendor-edit-product.html?id=${c}` }[b] || 'vendor.html',
    admin: b === 'hub' ? (c === 'edit' ? `admin-edit-product.html${d && d !== 'new' ? '?id=' + d : ''}` : `admin-${c || 'finances'}.html`) : b ? `admin-${b}.html` : 'admin.html',
    super: b === 'access' ? 'superadmin-access.html' : 'superadmin.html',
  };
  location.replace(map[a] || 'index.html');
  return true;
}

/* ---------- Navigation between pages ----------
   Every page is still its own HTML file (direct links, refresh and sharing
   all work), but moving between them inside the site never loads a new
   document: the URL changes with history.pushState, the view is rendered in
   place and the old and new content crossfade. With no document load there
   is nothing for the browser — or an app's web viewer — to blank out.
   If pushState isn't allowed (e.g. some file:// setups), it falls back to a
   normal page load. */
const CROSS_DOC_VT = 'PageRevealEvent' in window;
function navigate(href, opts) {
  if (!href) return;
  softNavigate(href, opts);
}
function softNavigate(href, { replace = false, pop = false } = {}) {
  let url;
  try { url = new URL(href, location.href); } catch (e) { location.href = href; return; }
  const file = url.pathname.split('/').pop() || 'index.html';
  const meta = typeof PAGE_META !== 'undefined' && PAGE_META[file];
  if (!meta || url.origin !== location.origin) { location.href = url.href; return; }
  const samePage = !pop && url.pathname === location.pathname && url.search === location.search;
  if (samePage && !url.hash) { route(); return; }
  if (!pop) {
    try { history[replace ? 'replaceState' : 'pushState']({ ashtry: true }, '', url.href); }
    catch (e) { location.href = url.href; return; }
  }
  const swap = () => {
    PAGE = meta[0];
    QUERY = new URLSearchParams(url.search);
    PAGE_AREA = (PAGES[PAGE] || PAGES.home).area;
    document.body.dataset.page = PAGE;
    document.title = meta[1];
    if (typeof closeCatMenu === 'function') closeCatMenu();
    if (typeof closeNav === 'function') closeNav();
    $('#accountMenu')?.classList.remove('open');
    if (!samePage) {
      SmoothScroll.stop?.();
      window.scrollTo({ top: 0, behavior: 'instant' });
      SmoothScroll.sync?.();
    }
    route();
    if (url.hash) document.getElementById(url.hash.slice(1))?.scrollIntoView({ block: 'start' });
    $('#app')?.focus({ preventScroll: true });
  };
  if (document.startViewTransition && !prefersReducedMotion()) document.startViewTransition(swap);
  else { swap(); const app = $('#app'); app.classList.remove('route-enter'); void app.offsetWidth; app.classList.add('route-enter'); }
}
// Back / forward between pages switched in place
window.addEventListener('popstate', () => softNavigate(location.href, { pop: true }));

// Same-site page links go through navigate() (new-tab clicks stay native)
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]');
  if (!a || a.dataset.action || a.target || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
  const href = a.getAttribute('href');
  if (!/^[a-z0-9-]+\.html(\?[^#]*)?(#[\w-]*)?$/i.test(href)) return;
  e.preventDefault();
  navigate(href);
});

/* ---------- Render the current page ----------
   Called once on load, and again by actions that change what's on screen. */
let firstRender = true;
function route() {
  const app = $('#app');
  const page = PAGES[PAGE];
  document.body.classList.toggle('is-dash', PAGE_AREA !== 'customer');
  syncRoleSwitcher(PAGE_AREA);
  updateHeader();
  closeDrawer();
  if (page) page.render(app);
  else app.innerHTML = emptyState('compass', 'Page not found', 'That link doesn’t lead anywhere.', '<a href="index.html" class="btn btn-primary">Go home</a>');
  syncCatNav();
  // Entrance for the content area, unless a view transition already animates the page in
  if (firstRender) { if (!CROSS_DOC_VT || prefersReducedMotion()) app.classList.add('route-enter'); firstRender = false; }
  observeReveals(app);
  afterRoute();
}

/* ---------- Header / chrome ---------- */
let lastCartCount = null;
function updateHeader() {
  const count = cartCount();
  const badge = $('#cartBadge');
  badge.textContent = count;
  badge.classList.toggle('show', count > 0);
  if (lastCartCount !== null && count !== lastCartCount && count > 0) {   // bump whenever the count changes
    badge.classList.remove('bump'); void badge.offsetWidth; badge.classList.add('bump');
  }
  const tabBadge = $('#tabCartBadge');
  if (tabBadge) {
    const changed = tabBadge.textContent !== String(count);
    tabBadge.textContent = count; tabBadge.classList.toggle('show', count > 0);
    if (changed && count > 0 && lastCartCount !== null) { tabBadge.classList.remove('bump'); void tabBadge.offsetWidth; tabBadge.classList.add('bump'); }
  }
  lastCartCount = count;
  const user = currentCustomer();
  const first = user ? esc(user.name.split(' ')[0]) : '';
  $('#accountLabel').innerHTML = `<span class="account-trigger-ic">${icon('user')}</span><span class="mk-two"><small>${user ? `Hello, ${first}` : 'Hello, sign in'}</small><b>Account ${icon('chevron-down')}</b></span>`;
  const deliver = $('#deliverText');
  if (deliver) deliver.textContent = user ? `${user.name.split(' ')[0]} – ${user.city || 'Cairo'}` : 'Cairo · update';
  $('#accountLabel').setAttribute('aria-label', user ? `Account — ${user.name}` : 'Sign in');
  $('#accountMenu').innerHTML = user
    ? `<div class="menu-head"><b>${esc(user.name)}</b><small>${esc(user.email)}</small></div>
       <a href="user.html">${icon('user')}Your account</a>
       <a href="orders.html">${icon('package')}Your orders</a>
       <a href="wishlist.html">${icon('heart')}Your wishlist (${S().wishlist.length})</a>
       <button data-action="customerLogout">${icon('logout')}Sign out</button>`
    : `<a href="login.html?next=${encodeURIComponent(currentFile())}" class="btn btn-primary btn-block">Sign in</a><p class="small muted center">New here? <a href="signup.html" class="link">Create account</a></p>`;
}

function syncRoleSwitcher(area) {
  const group = $('#roleSwitch');
  $$('button', group).forEach(b => b.classList.toggle('active', b.dataset.role === area));
  syncTabIndicator(group);
}

// White strip under the red band: "All" opens the mega menu (desktop) or
// the menu drawer (phones); then deals and every category, scrollable.
const CATNAV_CATS = ['7eta', 'electronics', 'fashion', 'home', 'beauty', 'gadgets', 'shoes-bags', 'watches', 'grocery', 'sports'];
function renderCatNav() {
  const cats = CATNAV_CATS.map(getCategory).filter(Boolean);
  $('#catnav').innerHTML = `<div class="catnav-inner">
    <button class="mega-trigger" data-action="megaToggle" aria-expanded="false" aria-controls="megaMenu">${icon('menu')}All</button>
    <a href="deals.html" data-nav="deals" class="deals-link"><span class="sticker sticker-xs">Red Friday</span>Deals</a>
    ${cats.map(c => `<a href="shop.html?cat=${c.id}" data-nav="${c.id}" data-cat="${c.id}" aria-haspopup="true" aria-expanded="false" aria-controls="catMenu">${esc(c.name)}</a>`).join('')}
    <a href="vendor-login.html" data-nav="sell" class="catnav-sell">Sell on Ashtry</a>
    <span class="catnav-ind" aria-hidden="true"></span>
  </div>`;
}
function syncCatNav() {
  const active = PAGE === 'deals' ? 'deals' : PAGE === 'shop' ? pageParam('cat') : null;
  $$('#catnav a').forEach(a => a.classList.toggle('active', !!active && a.dataset.nav === active));
  const tab = { home: 'home', categories: 'categories', deals: 'deals', user: 'user', cart: 'cart', orders: 'user', order: 'user', wishlist: 'user' }[PAGE];
  $$('#tabbar [data-tab]').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
}

/* ---------- Global actions ---------- */
Object.assign(Actions, {
  switchRole(el) { navigate(ROLE_HOME[el.dataset.role]); },
  toggleAccount(el, e) { e.stopPropagation(); $('#accountMenu').classList.toggle('open'); },
  customerLogout() {
    S().session.customer = null; Store.save();
    $('#accountMenu').classList.remove('open');
    toast('Signed out');
    if (['user', 'orders', 'order', 'checkout'].includes(PAGE)) navigate('index.html'); else route();
  },
  showWishlist() { navigate('wishlist.html'); },
  resetDemo() {
    openModal(`<h2>Reset demo data?</h2><p class="muted">This restores all products, orders, users and settings to the original mock data and signs everyone out.</p>
      <div class="modal-actions"><button class="btn btn-ghost" data-action="closeModal">Cancel</button><button class="btn btn-primary" data-action="confirmReset">Reset</button></div>`, { size: 'sm' });
  },
  confirmReset() { Store.reset(); promoDraft = null; closeModal(); toast('Demo data restored', 'success'); setTimeout(() => navigate('index.html'), 500); },
});

document.addEventListener('click', e => {
  if (!e.target.closest('.account')) $('#accountMenu')?.classList.remove('open');
});

/* ---------- Live updates when state changes ---------- */
Store.onChange(() => {
  updateHeader();
  if ($('#cartDrawer').classList.contains('open')) syncCartDrawer();
  if (PAGE === 'cart') syncCartPage();
  if ($('#checkoutTotals')) {
    $('#checkoutTotals').innerHTML = totalsTable(cartTotals());
    $('#checkoutVoucher').innerHTML = voucherBox();
    bindVoucherForm($('#checkoutVoucher'));
  }
});
// Another tab changed the cart, login or catalog → refresh this page's data
window.addEventListener('storage', e => {
  if (e.key !== STORAGE_KEY) return;
  Store.load();
  route();
});

/* ---------- Boot ---------- */
function init() {
  if (legacyRedirect()) return;
  Store.load();
  renderCatNav();
  $('#searchForm').addEventListener('submit', e => {
    e.preventDefault();
    const q = $('#searchInput').value.trim();
    rememberSearch(q);
    closeSuggest();
    $('#searchInput').blur();
    closeSearch();
    navigate(shopHref('all', q));
  });
  window.addEventListener('resize', () => { syncTabIndicator($('#roleSwitch')); $$('.tabs').forEach(syncTabIndicator); });
  initEffects();
  initCatMenu();
  route();
}
init();
