/* =========================================================================
   Ashtry — state store + domain logic
   -------------------------------------------------------------------------
   One in-memory state object, mirrored to localStorage on every change.
   BACKEND: each function below that mutates state maps 1:1 to a future
   REST call (see the "API:" comments). Swap the body for fetch() later.
   ========================================================================= */

const STORAGE_KEY = 'ashtry.state.v2';   // v2: photographed catalog

const Store = {
  state: null,
  listeners: [],

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        this.state = JSON.parse(raw);
        // v8: swap the untouched old seed hero for the Red Friday campaign
        const h = this.state.promotions?.hero;
        if (h && h.eyebrow === 'The winter edit' && h.title === 'Everything you need. Nothing you don’t.') {
          Object.assign(h, { eyebrow: 'Red Friday', title: 'Biggest sale of the year', subtitle: '19 – 30 Nov · up to 50% off across every department', cta: 'Shop the sale' });
        }
        return;
      }
    } catch (e) { /* storage blocked or corrupt — fall back to seed */ }
    this.state = createSeedState();
    this.save();
  },

  save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state)); }
    catch (e) { if (e && e.name === 'QuotaExceededError' && typeof toast === 'function') toast('Browser storage is full — remove a photo or reset demo data', 'error'); }
    this.listeners.forEach(fn => fn());
  },

  reset() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* ignore */ }
    this.state = createSeedState();
    this.save();
  },

  onChange(fn) { this.listeners.push(fn); },
};

/* ---------- Lookups ---------- */
const S = () => Store.state;
const getProduct = id => S().products.find(p => p.id === id);
const getVendor = id => S().vendors.find(v => v.id === id);
const getCategory = id => CATEGORIES.find(c => c.id === id);
// Cover product for a category: curated pick, else its top-rated product
function categoryCover(catId) {
  const curated = getProduct(CATEGORY_COVERS[catId]);
  if (curated && curated.published) return curated;
  return visibleProducts().filter(p => p.category === catId).sort((a, b) => b.rating - a.rating)[0] || null;
}
const visibleProducts = () => S().products.filter(p => p.published && getVendor(p.vendorId)?.status === 'Active');

/* ---------- Pricing ---------- */
// Returns the active main-page offer for a product (flash sale beats deals).
function activeOffer(product) {
  const promo = S().promotions;
  if (promo.flash.enabled && promo.flash.endsAt > Date.now() && promo.flash.productIds.includes(product.id)) {
    return { percent: promo.flash.percent, label: 'Flash' };
  }
  const deal = promo.deals.find(d => d.productId === product.id && d.enabled);
  return deal ? { percent: deal.percent, label: 'Deal' } : null;
}

function effectivePrice(product) {
  const offer = activeOffer(product);
  return offer ? Math.round(product.price * (1 - offer.percent / 100)) : product.price;
}

// The "was" price shown struck through (offer base price or vendor's list price).
function referencePrice(product) {
  if (activeOffer(product)) return product.oldPrice && product.oldPrice > product.price ? product.oldPrice : product.price;
  return product.oldPrice && product.oldPrice > product.price ? product.oldPrice : null;
}

/* ---------- Cart ---------- */
function cartLines() {
  return S().cart
    .map(line => ({ ...line, product: getProduct(line.productId) }))
    .filter(line => line.product);
}
const cartCount = () => S().cart.reduce((n, l) => n + l.qty, 0);
const cartSubtotal = () => cartLines().reduce((s, l) => s + effectivePrice(l.product) * l.qty, 0);

function addToCart(productId, qty = 1) {             // API: POST /cart/items
  const line = S().cart.find(l => l.productId === productId);
  const stock = getProduct(productId).stock;
  if (line) line.qty = Math.min(stock, line.qty + qty);
  else S().cart.push({ productId, qty: Math.min(stock, qty) });
  Store.save();
}
function setCartQty(productId, qty) {                 // API: PATCH /cart/items/:id
  const line = S().cart.find(l => l.productId === productId);
  if (!line) return;
  if (qty <= 0) S().cart = S().cart.filter(l => l.productId !== productId);
  else line.qty = Math.min(getProduct(productId).stock, qty);
  Store.save();
}
function removeFromCart(productId) { setCartQty(productId, 0); }

/* ---------- Vouchers ----------
   evaluateVoucher() is the single place voucher/offer rules live.
   ────────────────────────────────────────────────────────────────
   HOOK (Youssef): add new voucher/offer rules inside `customVoucherRules`
   below — e.g. first-order-only, per-user limits, BOGO, vendor-funded
   offers, stacking rules. Each rule receives (voucher, lines, context) and
   returns null (pass) or an error message string (block).
   ──────────────────────────────────────────────────────────────── */
const customVoucherRules = [
  // (voucher, lines, ctx) => voucher.firstOrderOnly && ctx.previousOrders > 0 ? 'Only valid on your first order' : null,
];

function evaluateVoucher(code, lines = cartLines()) {
  const voucher = S().vouchers.find(v => v.code.toUpperCase() === String(code || '').trim().toUpperCase());
  if (!voucher) return { ok: false, message: 'That code doesn’t exist.' };
  if (!voucher.active) return { ok: false, message: 'This code is no longer active.' };
  if (new Date(voucher.expires + 'T23:59:59') < new Date()) return { ok: false, message: 'This code has expired.' };
  if (voucher.used >= voucher.limit) return { ok: false, message: 'This code has reached its usage limit.' };

  const eligible = lines.filter(l => voucher.scope === 'all' || l.product.category === voucher.scope);
  const base = eligible.reduce((s, l) => s + effectivePrice(l.product) * l.qty, 0);
  if (!eligible.length) return { ok: false, message: `Only valid on ${getCategory(voucher.scope)?.name || voucher.scope} items.` };
  if (base < voucher.minSpend) return { ok: false, message: `Spend ${money(voucher.minSpend)} on eligible items to use this code.` };

  const ctx = { customer: S().session.customer, previousOrders: S().orders.filter(o => o.customerEmail === S().session.customer).length };
  for (const rule of customVoucherRules) {
    const err = rule(voucher, lines, ctx);
    if (err) return { ok: false, message: err };
  }

  let discount = voucher.type === 'percent' ? Math.round(base * voucher.value / 100) : voucher.value;
  if (voucher.maxDiscount) discount = Math.min(discount, voucher.maxDiscount);
  discount = Math.min(discount, base);
  return { ok: true, voucher, discount, message: `${voucher.code} applied — you save ${money(discount)}.` };
}

function cartTotals() {
  const subtotal = cartSubtotal();
  let discount = 0;
  if (S().appliedVoucher) {
    const res = evaluateVoucher(S().appliedVoucher);
    if (res.ok) discount = res.discount;
  }
  const shipping = subtotal === 0 || subtotal - discount >= 1000 ? 0 : 45;
  return { subtotal, discount, shipping, total: subtotal - discount + shipping };
}

/* ---------- Orders ---------- */
function placeOrder(details) {                         // API: POST /orders
  const lines = cartLines();
  const totals = cartTotals();
  const user = S().users.find(u => u.email === S().session.customer);
  const now = new Date();
  const order = {
    id: 'ASH-' + (10000 + S().orders.length + Math.floor(Math.random() * 90 + 10)),
    customerEmail: user.email,
    customerName: details.name || user.name,
    city: details.city,
    address: details.address,
    phone: details.phone,
    date: now.toISOString(),
    items: lines.map(l => ({ productId: l.productId, title: l.product.title, emoji: l.product.emoji, vendorId: l.product.vendorId, qty: l.qty, price: effectivePrice(l.product), cost: l.product.cost })),
    subtotal: totals.subtotal, discount: totals.discount, shipping: totals.shipping, total: totals.total,
    voucher: totals.discount ? S().appliedVoucher : null,
    payment: details.payment,
    status: 'Processing',
    tracking: [{ status: 'Processing', at: now.toISOString() }],
  };
  lines.forEach(l => { l.product.stock = Math.max(0, l.product.stock - l.qty); });
  if (order.voucher) { const v = S().vouchers.find(v => v.code === order.voucher); if (v) v.used++; }
  S().orders.unshift(order);
  S().cart = [];
  S().appliedVoucher = null;
  Store.save();
  return order;
}

function setOrderStatus(orderId, status) {             // API: PATCH /orders/:id/status
  const order = S().orders.find(o => o.id === orderId);
  if (!order || order.status === status) return;
  order.status = status;
  order.tracking.push({ status, at: new Date().toISOString() });
  Store.save();
}

/* ---------- Recently visited + suggestions ---------- */
function trackVisit(productId) {                       // API: POST /me/recently-viewed
  const recent = S().recent.filter(id => id !== productId);
  recent.unshift(productId);
  S().recent = recent.slice(0, 12);
  Store.save();
}

// Score products by how often their category / vendor appears in recent views.
function suggestedProducts(limit = 8) {
  const recent = S().recent.map(getProduct).filter(Boolean);
  if (!recent.length) return [];
  const catWeight = {}, vendorWeight = {};
  recent.forEach((p, i) => {
    const w = 1 / (i + 1) + 0.5;           // newer views count more
    catWeight[p.category] = (catWeight[p.category] || 0) + w;
    vendorWeight[p.vendorId] = (vendorWeight[p.vendorId] || 0) + w * 0.4;
  });
  return visibleProducts()
    .filter(p => !S().recent.includes(p.id))
    .map(p => ({ p, score: (catWeight[p.category] || 0) * 3 + (vendorWeight[p.vendorId] || 0) + p.rating * 0.2 }))
    .filter(x => x.score > 1)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(x => x.p);
}

function toggleWishlist(productId) {
  const list = S().wishlist;
  S().wishlist = list.includes(productId) ? list.filter(id => id !== productId) : [productId, ...list];
  Store.save();
  return S().wishlist.includes(productId);
}

/* ---------- Analytics (all computed from the orders list) ---------- */
function lastMonths(n) {
  const out = [];
  const d = new Date(); d.setDate(1);
  for (let i = n - 1; i >= 0; i--) {
    const m = new Date(d.getFullYear(), d.getMonth() - i, 1);
    out.push({ key: m.getFullYear() + '-' + m.getMonth(), label: m.toLocaleString('en', { month: 'short' }) });
  }
  return out;
}
const monthKey = iso => { const d = new Date(iso); return d.getFullYear() + '-' + d.getMonth(); };
const countedOrders = () => S().orders.filter(o => o.status !== 'Cancelled');

// Monthly totals. itemFilter lets vendor views count only their own lines.
function monthlySeries(months, itemFilter = () => true) {
  const map = {};
  months.forEach(m => { map[m.key] = { revenue: 0, cost: 0, units: 0, orders: 0 }; });
  countedOrders().forEach(o => {
    const bucket = map[monthKey(o.date)];
    if (!bucket) return;
    const items = o.items.filter(itemFilter);
    if (!items.length) return;
    bucket.orders++;
    items.forEach(it => {
      bucket.revenue += it.price * it.qty;
      bucket.cost += it.cost * it.qty;
      bucket.units += it.qty;
    });
  });
  return months.map(m => ({ label: m.label, ...map[m.key] }));
}

function productSales(itemFilter = () => true) {
  const map = {};
  countedOrders().forEach(o => o.items.filter(itemFilter).forEach(it => {
    map[it.productId] = map[it.productId] || { productId: it.productId, title: it.title, emoji: it.emoji, units: 0, revenue: 0 };
    map[it.productId].units += it.qty;
    map[it.productId].revenue += it.qty * it.price;
  }));
  return Object.values(map).sort((a, b) => b.units - a.units);
}

function categorySales() {
  const map = {};
  countedOrders().forEach(o => o.items.forEach(it => {
    const cat = getProduct(it.productId)?.category || 'other';
    map[cat] = (map[cat] || 0) + it.qty * it.price;
  }));
  return CATEGORIES.map(c => ({ label: c.name, value: map[c.id] || 0 })).sort((a, b) => b.value - a.value);
}

function vendorRevenue(vendorId) {
  return countedOrders().reduce((s, o) => s + o.items.filter(i => i.vendorId === vendorId).reduce((a, i) => a + i.price * i.qty, 0), 0);
}

/* ---------- Sessions (mock auth) ----------
   BACKEND: replace with POST /auth/login → httpOnly session cookie / JWT.
   Every dashboard route must ALSO be guarded server-side; these checks are UX only. */
const currentCustomer = () => S().users.find(u => u.email === S().session.customer) || null;
const currentVendor = () => getVendor(S().session.vendor) || null;
const currentAdmin = () => {
  const a = S().admins.find(a => a.id === S().session.admin);
  return a && a.active ? a : null;
};
const currentSuper = () => {
  const a = S().admins.find(a => a.id === S().session.superAdmin);
  return a && a.active && a.role === 'super' ? a : null;
};
function adminCan(perm) {
  const a = currentAdmin();
  return !!a && (a.role === 'super' || !!a.perms[perm]);
}
