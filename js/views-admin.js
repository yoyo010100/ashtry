/* =========================================================================
   Ashtry — Admin & Super Admin
   Admin:  Orders & Tracking · Vendors · Vouchers & Offers · Main Page Sales
           (solo layout) · Management Hub (finances/staff/vendors/products/edit)
   Super:  Sales & performance analytics · Access & auth control
   BACKEND: every admin route must be protected server-side by role +
   permission middleware (e.g. requirePermission('vouchers')). The checks
   here only shape the UI.
   ========================================================================= */

const ADMIN_PAGES = [
  { key: 'overview',   href: 'admin.html',            label: 'Overview',          icon: 'chart',     can: () => true },
  { key: 'orders',     href: 'admin-orders.html',     label: 'Orders & Tracking', icon: 'list',      can: () => adminCan('orders') },
  { key: 'vendors',    href: 'admin-vendors.html',    label: 'Vendors',           icon: 'store',     can: () => adminCan('vendors') },
  { key: 'vouchers',   href: 'admin-vouchers.html',   label: 'Vouchers & Offers', icon: 'percent',   can: () => adminCan('vouchers') },
  { key: 'promotions', href: 'admin-promotions.html', label: 'Main Page Sales',   icon: 'megaphone', can: () => adminCan('promotions') },
  // The hub link opens the first hub page this admin may see
  { key: 'hub', get href() { return HUB_TABS.find(t => t.can())?.href || 'admin.html'; }, label: 'Management Hub', icon: 'layers', can: () => HUB_TABS.some(t => t.can()) },
];
// Management Hub: each tab is its own page, linked by a shared tab bar
const HUB_TABS = [
  { key: 'finances', href: 'admin-finances.html',     label: 'Finances',       can: () => adminCan('finances') },
  { key: 'staff',    href: 'admin-staff.html',        label: 'People working', can: () => adminCan('staff') },
  { key: 'vendors',  href: 'admin-vendors.html',      label: 'Vendors',        can: () => adminCan('vendors') },
  { key: 'products', href: 'admin-products.html',     label: 'All products',   can: () => adminCan('products') },
  { key: 'edit',     href: 'admin-edit-product.html', label: 'Edit products',  can: () => adminCan('products') },
];

function renderAdmin(app, { page, tab, id }) {
  const admin = currentAdmin();
  if (!admin) return requireLogin('admin');
  const allowed = ADMIN_PAGES.filter(p => p.can());
  const pageDef = ADMIN_PAGES.find(p => p.key === page);
  const tabDef = page === 'hub' ? HUB_TABS.find(t => t.key === tab) : null;
  const shell = (title, content, actions) => dashShell({
    role: admin.role === 'super' ? 'Admin · Super' : 'Admin',
    nav: allowed.map(p => ({ ...p, active: p.key === page })),
    user: admin, title, content, actions,
  });
  if (!pageDef || !pageDef.can() || (tabDef && !tabDef.can())) {
    app.innerHTML = shell('No access', emptyState('lock', 'You don’t have access to this page', 'Ask a Super Admin to grant this permission to your account.'));
    return;
  }
  const views = { overview: adminOverview, orders: adminOrders, vendors: adminVendors, vouchers: adminVouchers, promotions: adminPromotions, hub: adminHub };
  views[page](app, shell, { tab, id });
}


/* ---------- Admin overview (admin.html) ---------- */
function adminOverview(app, shell) {
  const admin = currentAdmin();
  const orders = S().orders;
  const month = monthlySeries(lastMonths(1))[0];
  const cards = ADMIN_PAGES.filter(p => p.key !== 'overview' && p.can());
  const blurbs = { orders: 'Update tracking and manage every order.', vendors: 'Approve, suspend and add vendors.', vouchers: 'Create codes and discount offers.', promotions: 'Control the homepage hero, flash sale and deals.', hub: 'Finances, staff and the full product catalog.' };
  app.innerHTML = shell(`Welcome, ${esc(admin.name.split(' ')[0])}`, `
    <div class="kpis">
      ${kpi('Orders to process', orders.filter(o => o.status === 'Processing').length, 'num')}
      ${kpi('Out for delivery', orders.filter(o => o.status === 'Out for delivery').length, 'num')}
      ${kpi('Vendors pending', S().vendors.filter(v => v.status === 'Pending').length, 'num')}
      ${adminCan('finances') ? kpi('Sales this month', month.revenue, 'money') : kpi('Active vouchers', S().vouchers.filter(v => v.active).length, 'num')}
    </div>
    <div class="grid-2">${cards.map(p => `
      <a href="${p.href}" class="panel overview-card"><span class="nav-ic">${icon(p.icon)}</span><div><h3>${esc(p.label)}</h3><p class="muted small">${blurbs[p.key]}</p></div>${icon('arrow-right')}</a>`).join('') || '<p class="muted">You don’t have access to any admin sections yet.</p>'}</div>`);
  animateCounts(app);
}

/* ---------- Orders & tracking ---------- */
const adminOrderState = { q: '', status: 'all' };
function adminOrders(app, shell) {
  const orders = S().orders;
  app.innerHTML = shell('Orders & Tracking', `
    <div class="kpis">
      ${['Processing', 'Shipped', 'Out for delivery', 'Delivered'].map(s => kpi(s, orders.filter(o => o.status === s).length, 'num')).join('')}
    </div>
    <div class="toolbar">
      <input class="search-input" id="aoSearch" placeholder="Search order # or customer…" value="${esc(adminOrderState.q)}">
      <div class="chips">${['all', ...ORDER_FLOW, 'Cancelled'].map(s => `<button class="chip ${adminOrderState.status === s ? 'active' : ''}" data-action="aoStatus" data-s="${s}">${s === 'all' ? 'All' : s}</button>`).join('')}</div>
    </div>
    <div class="table-wrap"><table class="table table-hover">
      <thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th><th></th></tr></thead>
      <tbody id="aoBody"></tbody></table></div>
    <p class="muted small" id="aoCount"></p>`);
  animateCounts(app);
  const draw = () => {
    const q = adminOrderState.q.toLowerCase();
    const list = orders.filter(o => (adminOrderState.status === 'all' || o.status === adminOrderState.status) &&
      (!q || o.id.toLowerCase().includes(q) || o.customerName.toLowerCase().includes(q) || o.customerEmail.includes(q)));
    $('#aoBody').innerHTML = list.slice(0, 80).map(o => `
      <tr data-action="manageOrder" data-id="${o.id}"><td><b>#${o.id}</b></td><td>${fmtDate(o.date)}</td>
      <td>${esc(o.customerName)}<small class="muted block">${esc(o.city)}</small></td>
      <td>${o.items.map(i => i.emoji).join(' ')} <span class="muted small">${o.items.reduce((s, i) => s + i.qty, 0)} items</span></td>
      <td>${money(o.total)}</td><td class="small">${esc(o.payment)}</td><td>${statusBadge(o.status)}</td>
      <td class="right"><button class="btn btn-sm btn-ghost" data-action="manageOrder" data-id="${o.id}">Manage</button></td></tr>`).join('')
      || '<tr><td colspan="8" class="muted center">No orders found.</td></tr>';
    $('#aoCount').textContent = list.length > 80 ? `Showing 80 of ${list.length} orders` : `${list.length} orders`;
  };
  $('#aoSearch').addEventListener('input', e => { adminOrderState.q = e.target.value; draw(); });
  draw();
}

function orderManageModal(id) {
  const o = S().orders.find(x => x.id === id);
  openModal(`
    <div class="modal-head"><div><h2>Order #${o.id}</h2><p class="muted small">${fmtDateTime(o.date)} · ${esc(o.customerName)} · ${esc(o.customerEmail)}</p></div>${statusBadge(o.status)}</div>
    ${orderProgress(o)}
    <div class="order-items compact">${o.items.map(it => `<div class="order-item"><span class="emoji-sm">${it.emoji}</span><div><b>${esc(it.title)}</b><div class="muted small">${esc(getVendor(it.vendorId)?.name || '')} · Qty ${it.qty}</div></div><b>${money(it.price * it.qty)}</b></div>`).join('')}</div>
    <div class="grid-2 gap-sm">
      <div><h4>Update tracking status</h4>
        <div class="status-buttons">${[...ORDER_FLOW, 'Cancelled'].map(s => `<button class="btn btn-sm ${o.status === s ? 'btn-dark' : 'btn-ghost'}" data-action="setOrderStatus" data-id="${o.id}" data-s="${s}" ${o.status === s ? 'disabled' : ''}>${s}</button>`).join('')}</div>
        <dl class="totals small">${o.discount ? `<div class="discount"><dt>Discount ${o.voucher ? '(' + esc(o.voucher) + ')' : ''}</dt><dd>−${money(o.discount)}</dd></div>` : ''}<div><dt>Shipping</dt><dd>${o.shipping ? money(o.shipping) : 'Free'}</dd></div><div class="grand"><dt>Total</dt><dd>${money(o.total)}</dd></div></dl>
      </div>
      <div><h4>Tracking history</h4><ul class="timeline">${[...o.tracking].reverse().map(t => `<li><b>${esc(t.status)}</b><span class="muted small">${fmtDateTime(t.at)}</span></li>`).join('')}</ul></div>
    </div>`, { size: 'lg' });
}

/* ---------- Vendors (directory + hub tab share this) ---------- */
function vendorsTable() {
  const counts = {};
  S().products.forEach(p => { counts[p.vendorId] = (counts[p.vendorId] || 0) + 1; });
  return `<div class="table-wrap"><table class="table">
    <thead><tr><th>Vendor</th><th>City</th><th>Products</th><th>Revenue</th><th>Joined</th><th>Status</th><th></th></tr></thead>
    <tbody>${S().vendors.map(v => `
      <tr><td><div class="cell-product"><div class="avatar sm">${esc(v.name[0])}</div><div><b>${esc(v.name)}</b><small class="muted">${esc(v.email)}</small></div></div></td>
      <td>${esc(v.city)}</td><td>${counts[v.id] || 0}</td><td>${money(vendorRevenue(v.id))}</td><td>${fmtDate(v.joined)}</td><td>${statusBadge(v.status)}</td>
      <td class="right nowrap">
        ${v.status === 'Pending' ? `<button class="btn btn-sm btn-primary" data-action="vendorStatus" data-id="${v.id}" data-s="Active">Approve</button>` : ''}
        ${v.status === 'Active' ? `<button class="btn btn-sm btn-ghost" data-action="vendorStatus" data-id="${v.id}" data-s="Suspended">Suspend</button>` : ''}
        ${v.status === 'Suspended' ? `<button class="btn btn-sm btn-ghost" data-action="vendorStatus" data-id="${v.id}" data-s="Active">Reactivate</button>` : ''}
      </td></tr>`).join('')}</tbody></table></div>`;
}
function adminVendors(app, shell) {
  const v = S().vendors;
  app.innerHTML = shell('Vendors', `
    <div class="kpis">${kpi('Vendors', v.length, 'num')}${kpi('Active', v.filter(x => x.status === 'Active').length, 'num')}${kpi('Pending approval', v.filter(x => x.status === 'Pending').length, 'num')}${kpi('Suspended', v.filter(x => x.status === 'Suspended').length, 'num')}</div>
    ${vendorsTable()}`, `<button class="btn btn-primary" data-action="addVendor">${icon('plus')} Add vendor</button>`);
  animateCounts(app);
}

/* ---------- Vouchers & offers ---------- */
function adminVouchers(app, shell) {
  app.innerHTML = shell('Vouchers & Offers', `
    <div class="note">${icon('hook')}<span><b>Rules hook:</b> checkout validates every code through <code>evaluateVoucher()</code> in <code>js/store.js</code>. Custom offer rules (Youssef) plug into <code>customVoucherRules</code> there.</span></div>
    <div class="table-wrap"><table class="table">
      <thead><tr><th>Code</th><th>Discount</th><th>Applies to</th><th>Min spend</th><th>Usage</th><th>Expires</th><th>Active</th><th></th></tr></thead>
      <tbody>${S().vouchers.map((v, i) => {
        const expired = new Date(v.expires + 'T23:59:59') < new Date();
        return `<tr><td><span class="code-tag">${esc(v.code)}</span></td>
        <td>${v.type === 'percent' ? v.value + '%' : money(v.value)}${v.maxDiscount ? `<small class="muted block">max ${money(v.maxDiscount)}</small>` : ''}</td>
        <td>${v.scope === 'all' ? 'All products' : esc(getCategory(v.scope)?.name || v.scope)}</td><td>${v.minSpend ? money(v.minSpend) : '—'}</td>
        <td><div class="usage"><span style="width:${Math.min(100, v.used / v.limit * 100)}%"></span></div><small class="muted">${v.used} / ${v.limit}</small></td>
        <td class="${expired ? 'text-red' : ''}">${fmtDate(v.expires)}${expired ? '<small class="block">Expired</small>' : ''}</td>
        <td><input type="checkbox" class="switch" data-voucher-toggle="${i}" ${v.active ? 'checked' : ''} aria-label="Active"></td>
        <td class="right"><button class="btn btn-sm btn-ghost" data-action="deleteVoucher" data-i="${i}">Delete</button></td></tr>`;
      }).join('')}</tbody></table></div>`, `<button class="btn btn-primary" data-action="newVoucher">${icon('plus')} New voucher</button>`);
  $$('[data-voucher-toggle]').forEach(sw => sw.addEventListener('change', () => {
    S().vouchers[sw.dataset.voucherToggle].active = sw.checked; Store.save();
    toast(`Voucher ${sw.checked ? 'activated' : 'paused'}`);
  }));
}

function voucherModal() {
  const in30 = new Date(Date.now() + 30 * DAY).toISOString().slice(0, 10);
  openModal(`<h2>New voucher</h2>
    <form id="voucherForm" novalidate>
      <div class="form-grid">
        <label class="field"><span>Code</span><input name="code" required placeholder="e.g. RAMADAN20" style="text-transform:uppercase"></label>
        <label class="field"><span>Type</span><select name="type" class="select"><option value="percent">Percentage off</option><option value="fixed">Fixed amount off</option></select></label>
        <label class="field"><span>Value</span><input name="value" type="number" min="1" required placeholder="20"></label>
        <label class="field"><span>Max discount (${CURRENCY})</span><input name="maxDiscount" type="number" min="0" placeholder="optional"></label>
        <label class="field"><span>Applies to</span><select name="scope" class="select"><option value="all">All products</option>${CATEGORIES.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></label>
        <label class="field"><span>Minimum spend</span><input name="minSpend" type="number" min="0" value="0"></label>
        <label class="field"><span>Usage limit</span><input name="limit" type="number" min="1" value="500"></label>
        <label class="field"><span>Expires</span><input name="expires" type="date" value="${in30}" required></label>
      </div>
      <p class="form-error" id="vfErr"></p>
      <div class="modal-actions"><button type="button" class="btn btn-ghost" data-action="closeModal">Cancel</button><button class="btn btn-primary">Create voucher</button></div>
    </form>`, { size: 'lg' });
  $('#voucherForm').addEventListener('submit', e => {
    e.preventDefault();
    const d = formData(e.target);
    const code = d.code.trim().toUpperCase().replace(/\s+/g, '');
    const err = !/^[A-Z0-9]{3,20}$/.test(code) ? 'Use 3–20 letters or numbers for the code.'
      : S().vouchers.some(v => v.code === code) ? 'That code already exists.'
      : !(+d.value > 0) ? 'Enter a discount value.' : d.type === 'percent' && +d.value > 90 ? 'Percentage can’t exceed 90%.' : '';
    if (err) { $('#vfErr').textContent = err; return; }
    S().vouchers.unshift({ code, type: d.type, value: +d.value, minSpend: +d.minSpend || 0, scope: d.scope, maxDiscount: +d.maxDiscount || null, limit: +d.limit || 100, used: 0, expires: d.expires, active: true });
    Store.save(); closeModal(); toast(`Voucher ${code} created`, 'success'); route();     // API: POST /admin/vouchers
  });
}

/* ---------- Main page sales control (solo layout) ---------- */
let promoDraft = null;
function adminPromotions(app, shell) {
  promoDraft = promoDraft || JSON.parse(JSON.stringify(S().promotions));
  const d = promoDraft;
  const hoursLeft = Math.max(0, Math.round((d.flash.endsAt - Date.now()) / 3.6e6));
  const products = S().products;
  app.innerHTML = shell('Main Page Sales', `
    <div class="solo">
      <div class="solo-controls">
        <section class="panel"><div class="panel-head"><h3>Hero banner</h3><input type="checkbox" class="switch" data-p="hero.visible" ${d.hero.visible ? 'checked' : ''} aria-label="Show hero"></div>
          <label class="field"><span>Eyebrow</span><input data-p="hero.eyebrow" value="${esc(d.hero.eyebrow)}"></label>
          <label class="field"><span>Headline</span><textarea data-p="hero.title" rows="2">${esc(d.hero.title)}</textarea></label>
          <label class="field"><span>Subtitle</span><input data-p="hero.subtitle" value="${esc(d.hero.subtitle)}"></label>
          <div class="form-grid"><label class="field"><span>Button text</span><input data-p="hero.cta" value="${esc(d.hero.cta)}"></label>
          <label class="field"><span>Button opens</span><select class="select" data-p="hero.ctaCategory"><option value="all">All products</option>${CATEGORIES.map(c => `<option value="${c.id}" ${d.hero.ctaCategory === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label></div>
          <label class="field"><span>Hero photo</span><select class="select" data-p="hero.productId">${S().products.filter(p => p.img || p.image).map(p => `<option value="${p.id}" ${d.hero.productId === p.id ? 'selected' : ''}>${esc(p.title)}</option>`).join('')}</select></label>
        </section>

        <section class="panel"><div class="panel-head"><h3>${icon('bolt')} Flash sale</h3><input type="checkbox" class="switch" data-p="flash.enabled" ${d.flash.enabled ? 'checked' : ''} aria-label="Enable flash sale"></div>
          <div class="form-grid"><label class="field"><span>Title</span><input data-p="flash.title" value="${esc(d.flash.title)}"></label>
          <label class="field"><span>Runs for</span><select class="select" id="flashHours">${[3, 6, 9, 12, 24, 48].map(h => `<option value="${h}" ${Math.abs(h - hoursLeft) < 1 ? 'selected' : ''}>${h} hours from now</option>`).join('')}${[3, 6, 9, 12, 24, 48].some(h => Math.abs(h - hoursLeft) < 1) ? '' : `<option selected value="">${hoursLeft}h left (current)</option>`}</select></label></div>
          <label class="field"><span>Discount <output id="flashPctOut">${d.flash.percent}%</output></span><input type="range" min="5" max="70" step="5" data-p="flash.percent" value="${d.flash.percent}"></label>
          <div class="field"><span>Products in the flash sale</span>
            <div class="pick-chips">${products.map(p => `<button type="button" class="pick ${d.flash.productIds.includes(p.id) ? 'on' : ''}" data-action="toggleFlashProduct" data-id="${p.id}">${p.emoji} ${esc(p.title)}</button>`).join('')}</div></div>
        </section>

        <section class="panel"><div class="panel-head"><h3>Today’s deals</h3></div>
          <div class="deal-rows">${d.deals.map((deal, i) => {
            const p = getProduct(deal.productId); if (!p) return '';
            return `<div class="deal-row">${productThumb(p, 'xs')}<span class="grow">${esc(p.title)}<small class="muted block">${money(p.price)} → ${money(Math.round(p.price * (1 - deal.percent / 100)))}</small></span>
              <label class="pct-input"><input type="number" min="1" max="80" value="${deal.percent}" data-deal-pct="${i}">%</label>
              <input type="checkbox" class="switch" data-deal-on="${i}" ${deal.enabled ? 'checked' : ''} aria-label="Enabled">
              <button class="icon-btn" data-action="removeDeal" data-i="${i}" aria-label="Remove">${icon('x')}</button></div>`;
          }).join('')}</div>
          <div class="add-deal"><select class="select" id="newDealProduct"><option value="">Add a product to deals…</option>${products.filter(p => !d.deals.some(x => x.productId === p.id)).map(p => `<option value="${p.id}">${p.emoji} ${esc(p.title)}</option>`).join('')}</select><button class="btn btn-ghost" data-action="addDeal">Add</button></div>
        </section>

        <section class="panel"><div class="panel-head"><h3>Category spotlight</h3><span class="muted small">Pick up to 4</span></div>
          <div class="chips">${CATEGORIES.map(c => `<button type="button" class="chip ${d.spotlight.includes(c.id) ? 'active' : ''}" data-action="toggleSpotlight" data-id="${c.id}">${esc(c.name)}</button>`).join('')}</div>
        </section>
      </div>

      <aside class="solo-preview">
        <div class="preview-frame">
          <div class="preview-bar"><i></i><i></i><i></i><span>ashtry.com</span></div>
          <div id="promoPreview"></div>
        </div>
        <div class="solo-actions">
          <button class="btn btn-ghost" data-action="discardPromo">Discard</button>
          <button class="btn btn-primary" data-action="publishPromo">Publish to storefront</button>
        </div>
      </aside>
    </div>`);

  const setPath = (path, value) => { const [a, b] = path.split('.'); d[a][b] = value; };
  $$('[data-p]').forEach(input => input.addEventListener(input.type === 'checkbox' || input.tagName === 'SELECT' ? 'change' : 'input', () => {
    const v = input.type === 'checkbox' ? input.checked : input.type === 'range' ? +input.value : input.value;
    setPath(input.dataset.p, v);
    if (input.dataset.p === 'flash.percent') $('#flashPctOut').textContent = v + '%';
    drawPromoPreview();
  }));
  $('#flashHours').addEventListener('change', e => { if (e.target.value) { d.flash.endsAt = Date.now() + +e.target.value * 3.6e6; drawPromoPreview(); } });
  $$('[data-deal-pct]').forEach(inp => inp.addEventListener('input', () => { d.deals[inp.dataset.dealPct].percent = Math.max(1, Math.min(80, +inp.value || 1)); drawPromoPreview(); }));
  $$('[data-deal-on]').forEach(sw => sw.addEventListener('change', () => { d.deals[sw.dataset.dealOn].enabled = sw.checked; drawPromoPreview(); }));
  drawPromoPreview();
}

function drawPromoPreview() {
  const d = promoDraft, el = $('#promoPreview');
  if (!el) return;
  const flash = d.flash.productIds.map(getProduct).filter(Boolean);
  el.innerHTML = `
    ${d.hero.visible ? `<div class="pv-hero">${getProduct(d.hero.productId) ? `<div style="max-width:120px;margin-bottom:10px">${productThumb(getProduct(d.hero.productId), 'sm')}</div>` : ''}<span class="eyebrow">${esc(d.hero.eyebrow)}</span><h4>${esc(d.hero.title).replace(/\n/g, '<br>')}</h4><p>${esc(d.hero.subtitle)}</p><span class="btn btn-primary btn-sm">${esc(d.hero.cta)}</span></div>` : '<div class="pv-off">Hero hidden</div>'}
    <div class="pv-row">${d.spotlight.map(id => `<span>${esc(getCategory(id).name)}</span>`).join('')}</div>
    ${d.flash.enabled ? `<div class="pv-section"><b>${icon('bolt')} ${esc(d.flash.title)} · −${d.flash.percent}%</b><div class="pv-tiles">${flash.slice(0, 5).map(p => productThumb(p, 'xs')).join('')}</div></div>` : '<div class="pv-off">Flash sale off</div>'}
    <div class="pv-section"><b>Today’s deals</b><div class="pv-tiles">${d.deals.filter(x => x.enabled).map(x => { const p = getProduct(x.productId); return p ? `<div class="pv-deal">${productThumb(p, 'xs')}<small>−${x.percent}%</small></div>` : ''; }).join('') || '<span class="muted small">No active deals</span>'}</div></div>`;
}

/* ---------- Management hub ---------- */
function adminHub(app, shell, { tab, id }) {
  const tabs = HUB_TABS.filter(t => t.can());
  const active = tabs.find(t => t.key === tab) ? tab : tabs[0].key;
  const tabBar = `<div class="tabs" id="hubTabs">${tabs.map(t => `<a href="${t.href}" class="tab ${t.key === active ? 'active' : ''}">${t.label}</a>`).join('')}<span class="tab-indicator"></span></div>`;
  const content = { finances: hubFinances, staff: hubStaff, vendors: () => vendorsTable(), products: hubProducts, edit: () => '<div id="hubEdit"></div>' }[active](id);
  const actions = active === 'staff' ? `<button class="btn btn-primary" data-action="addStaff">${icon('plus')} Add person</button>`
    : active === 'vendors' ? `<button class="btn btn-primary" data-action="addVendor">${icon('plus')} Add vendor</button>`
    : active === 'products' ? `<a href="admin-edit-product.html" class="btn btn-primary">${icon('plus')} New product</a>` : '';
  const titles = { finances: 'Finances', staff: 'People working', vendors: 'Vendors', products: 'All products', edit: id && id !== 'new' ? 'Edit product' : 'New product' };
  app.innerHTML = shell(titles[active], `${tabBar}<div class="tab-panel fade-in">${content}</div>`, actions);
  requestAnimationFrame(() => syncTabIndicator($('#hubTabs')));
  if (active === 'finances') drawFinanceCharts();
  if (active === 'products') bindHubProducts();
  if (active === 'edit') hubEdit(id);
  animateCounts(app);
}

function financeData() {
  const months = lastMonths(12);
  const series = monthlySeries(months);
  const payrollMonthly = S().staff.reduce((s, p) => s + p.salary, 0);
  const revenue = series.reduce((s, m) => s + m.revenue, 0);
  const cost = series.reduce((s, m) => s + m.cost, 0);
  return { series, payrollMonthly, revenue, cost, gross: revenue - cost, net: revenue - cost - payrollMonthly * 12 };
}
function hubFinances() {
  const f = financeData();
  return `
    <div class="kpis">
      ${kpi('Revenue · 12 months', f.revenue, 'money')}
      ${kpi('Cost of goods', f.cost, 'money')}
      ${kpi('Gross profit', f.gross, 'money', `${(f.gross / f.revenue * 100).toFixed(1)}% margin`)}
      ${kpi('Payroll / month', f.payrollMonthly, 'money', `${S().staff.length} people`)}
    </div>
    <div class="panel"><div class="panel-head"><h3>Revenue vs cost of goods</h3><span class="muted small">Monthly · ${CURRENCY}</span></div><div class="chart" id="finChart"></div></div>
    <div class="table-wrap"><table class="table">
      <thead><tr><th>Month</th><th>Orders</th><th>Revenue</th><th>Cost</th><th>Gross profit</th><th>Margin</th></tr></thead>
      <tbody>${[...f.series].reverse().map(m => `<tr><td>${m.label}</td><td>${m.orders}</td><td>${money(m.revenue)}</td><td>${money(m.cost)}</td><td>${money(m.revenue - m.cost)}</td><td>${m.revenue ? ((1 - m.cost / m.revenue) * 100).toFixed(1) + '%' : '—'}</td></tr>`).join('')}</tbody>
    </table></div>`;
}
function drawFinanceCharts() {
  const f = financeData();
  lineChart($('#finChart'), {
    labels: f.series.map(m => m.label),
    series: [
      { name: 'Revenue', values: f.series.map(m => m.revenue), color: CHART_COLORS.primary },
      { name: 'Cost of goods', values: f.series.map(m => m.cost), color: CHART_COLORS.secondary, dashed: true },
    ],
    format: (v, axis) => axis ? compactMoney(v) : money(v),
  });
}

function hubStaff() {
  return `<div class="table-wrap"><table class="table">
    <thead><tr><th>Name</th><th>Role</th><th>Department</th><th>Monthly salary</th><th>Status</th><th></th></tr></thead>
    <tbody>${S().staff.map(s => `<tr>
      <td><div class="cell-product"><div class="avatar sm">${esc(s.name.split(' ').map(w => w[0]).join('').slice(0, 2))}</div><b>${esc(s.name)}</b></div></td>
      <td>${esc(s.role)}</td><td>${esc(s.dept)}</td><td>${money(s.salary)}</td><td>${statusBadge(s.status)}</td>
      <td class="right nowrap"><button class="btn btn-sm btn-ghost" data-action="staffStatus" data-id="${s.id}">${s.status === 'Active' ? 'Set on leave' : 'Set active'}</button>
      <button class="btn btn-sm btn-ghost" data-action="removeStaff" data-id="${s.id}">Remove</button></td></tr>`).join('')}</tbody></table></div>`;
}

function hubProducts() {
  return `<div class="toolbar"><input class="search-input" id="hpSearch" placeholder="Search all products…">
    <select class="select" id="hpCat"><option value="all">All categories</option>${CATEGORIES.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></div>
    <div class="table-wrap"><table class="table"><thead><tr><th>Product</th><th>Vendor</th><th>Price</th><th>Stock</th><th>Visible</th><th></th></tr></thead><tbody id="hpBody"></tbody></table></div>`;
}
function bindHubProducts() {
  const draw = () => {
    const q = $('#hpSearch').value.toLowerCase(), cat = $('#hpCat').value;
    $('#hpBody').innerHTML = S().products.filter(p => (cat === 'all' || p.category === cat) && p.title.toLowerCase().includes(q)).map(p => `
      <tr><td><div class="cell-product">${productThumb(p, 'xs')}<div><b>${esc(p.title)}</b><small class="muted">${esc(getCategory(p.category).name)}</small></div></div></td>
      <td>${esc(getVendor(p.vendorId)?.name || '—')}</td><td>${money(p.price)}</td><td class="${p.stock < 10 ? 'text-red' : ''}">${p.stock}</td>
      <td><input type="checkbox" class="switch" data-pub="${p.id}" ${p.published ? 'checked' : ''} aria-label="Visible"></td>
      <td class="right"><a href="admin-edit-product.html?id=${p.id}" class="btn btn-sm btn-ghost">Edit</a></td></tr>`).join('') || '<tr><td colspan="6" class="muted center">No products.</td></tr>';
    $$('[data-pub]').forEach(sw => sw.addEventListener('change', () => { getProduct(sw.dataset.pub).published = sw.checked; Store.save(); toast(sw.checked ? 'Product visible' : 'Product hidden'); }));
  };
  $('#hpSearch').addEventListener('input', draw);
  $('#hpCat').addEventListener('change', draw);
  draw();
}

function hubEdit(id) {
  const mount = $('#hubEdit');
  const product = id && id !== 'new' ? getProduct(id) : null;
  mount.innerHTML = `<div class="toolbar"><select class="select grow" id="hubEditPick">
      <option value="new" ${!product ? 'selected' : ''}>+ Create a new product</option>
      ${S().products.map(p => `<option value="${p.id}" ${product?.id === p.id ? 'selected' : ''}>${p.emoji} ${esc(p.title)} — ${esc(getVendor(p.vendorId)?.name || '')}</option>`).join('')}
    </select></div><div id="hubForm"></div>`;
  $('#hubEditPick').addEventListener('change', e => navigate('admin-edit-product.html?id=' + e.target.value));
  productForm($('#hubForm'), { product, mode: 'admin', vendorId: S().vendors[0].id, onSaved: p => navigate('admin-edit-product.html?id=' + p.id) });
}

/* =========================================================================
   SUPER ADMIN
   ========================================================================= */
let superRange = 12;
function renderSuper(app, { page = 'analytics' }) {
  const sup = currentSuper();
  if (!sup) return requireLogin('super');
  const nav = [
    { href: 'superadmin.html', label: 'Sales & performance', icon: 'chart', active: page === 'analytics' },
    { href: 'superadmin-access.html', label: 'Admins & permissions', icon: 'users', active: page === 'access' },
    { href: 'superadmin-settings.html', label: 'Auth settings', icon: 'key', active: page === 'settings' },
    { href: 'admin.html', label: 'Open admin panel', icon: 'external', active: false },
  ];
  const shell = (title, content, actions) => dashShell({ role: 'Super Admin', nav, user: sup, title, content, actions });
  if (page === 'access') return superAccess(app, shell);
  if (page === 'settings') return superSettings(app, shell);

  const months = lastMonths(superRange);
  const series = monthlySeries(months);
  const revenue = series.reduce((s, m) => s + m.revenue, 0);
  const cost = series.reduce((s, m) => s + m.cost, 0);
  const orderCount = series.reduce((s, m) => s + m.orders, 0);
  const top = productSales()[0];
  const topProduct = getProduct(top.productId) || { emoji: top.emoji, tone: 0, title: top.title };
  const vendorsRank = S().vendors.map(v => ({ label: v.name, value: vendorRevenue(v.id) })).filter(v => v.value).sort((a, b) => b.value - a.value);

  app.innerHTML = shell('Sales & performance', `
    <div class="kpis">
      ${kpi(`Total sales · ${superRange}M`, revenue, 'money')}
      ${kpi('Gross profit', revenue - cost, 'money')}
      ${kpi('Profit margin', revenue ? (1 - cost / revenue) * 100 : 0, 'pct')}
      ${kpi('Orders', orderCount, 'num', `Avg. ${money(orderCount ? revenue / orderCount : 0)} / order`)}
    </div>
    <div class="grid-2">
      <div class="panel span-2"><div class="panel-head"><h3>Total sales</h3><span class="muted small">Monthly · ${CURRENCY}</span></div><div class="chart" id="sSales"></div></div>
      <div class="panel"><div class="panel-head"><h3>Profit margin</h3><span class="muted small">Gross, % of sales</span></div><div class="chart" id="sMargin"></div></div>
      <div class="panel most-bought">
        <div class="panel-head"><h3>Most bought product</h3><span class="badge badge-red">#1</span></div>
        <div class="mb-body">${productThumb(topProduct, 'lg')}
          <div><h4>${esc(top.title)}</h4><p class="muted small">${esc(getVendor(topProduct.vendorId)?.name || '')}</p>
          <div class="mb-stats"><div><b data-count="${top.units}" data-format="num">0</b><small>units sold</small></div><div><b data-count="${top.revenue}" data-format="money">0</b><small>revenue</small></div></div></div>
        </div>
        <div class="mb-runners">${productSales().slice(1, 4).map((s, i) => `<div><span>#${i + 2}</span>${s.emoji} ${esc(s.title)}<b>${s.units}</b></div>`).join('')}</div>
      </div>
      <div class="panel"><div class="panel-head"><h3>Sales by category</h3></div><div class="chart" id="sCats"></div></div>
      <div class="panel"><div class="panel-head"><h3>Top vendors</h3></div><div class="chart" id="sVendors"></div></div>
    </div>`,
    `<div class="seg" id="rangeSeg">${[3, 6, 12].map(r => `<button class="${superRange === r ? 'active' : ''}" data-action="superRange" data-r="${r}">${r}M</button>`).join('')}</div>`);

  const moneyFmtAxis = (v, axis) => axis ? compactMoney(v) : money(v);
  barChart($('#sSales'), { labels: series.map(m => m.label), values: series.map(m => m.revenue), format: moneyFmtAxis });
  const margins = series.map(m => m.revenue ? +((1 - m.cost / m.revenue) * 100).toFixed(1) : 0);
  lineChart($('#sMargin'), { labels: series.map(m => m.label), series: [{ name: 'Profit margin', values: margins, color: CHART_COLORS.primary }], format: v => v.toFixed(axisSafe(v)) + '%', yMax: Math.min(100, Math.ceil(Math.max(...margins) / 10) * 10 + 10) });
  hBarChart($('#sCats'), { items: categorySales().slice(0, 6), format: v => compactMoney(v) });
  hBarChart($('#sVendors'), { items: vendorsRank.slice(0, 6), format: v => compactMoney(v), color: CHART_COLORS.primary });
  animateCounts(app);
}
const axisSafe = v => (Number.isInteger(v) ? 0 : 1);

function superAccess(app, shell) {
  app.innerHTML = shell('Admins & permissions', `
    <div class="note">${icon('info')}<span>Each switch controls whether that admin sees the page in their Admin navigation. Changes apply instantly — use <b>Preview</b> to open the Admin panel as that person.</span></div>
    <div class="panel"><div class="panel-head"><h3>Managers & admins</h3></div>

      <div class="table-wrap"><table class="table perm-table">
        <thead><tr><th>Admin</th><th>Active</th>${ADMIN_PERMISSIONS.map(p => `<th class="center">${esc(p.label)}</th>`).join('')}<th></th></tr></thead>
        <tbody>${S().admins.map(a => `<tr>
          <td><div class="cell-product"><div class="avatar sm">${esc(a.name[0])}</div><div><b>${esc(a.name)}</b><small class="muted">${esc(a.email)}</small></div></div>${a.role === 'super' ? '<span class="badge badge-red">Super</span>' : ''}</td>
          <td>${a.role === 'super' ? '—' : `<input type="checkbox" class="switch" data-admin-active="${a.id}" ${a.active ? 'checked' : ''} aria-label="Active">`}</td>
          ${ADMIN_PERMISSIONS.map(p => `<td class="center">${a.role === 'super' ? '<span class="muted">✓</span>' : `<input type="checkbox" class="switch sm" data-perm="${a.id}:${p.key}" ${a.perms[p.key] ? 'checked' : ''} ${a.active ? '' : 'disabled'} aria-label="${esc(p.label)}">`}</td>`).join('')}
          <td class="right nowrap">${a.role === 'super' ? '' : `<button class="btn btn-sm btn-ghost" data-action="previewAdmin" data-id="${a.id}" ${a.active ? '' : 'disabled'}>Preview</button>`}</td></tr>`).join('')}</tbody>
      </table></div>
    </div>`, `<button class="btn btn-primary" data-action="addAdmin">${icon('plus')} Add admin</button>`);

  $$('[data-perm]').forEach(el => el.addEventListener('change', () => {
    const [id, key] = el.dataset.perm.split(':');
    S().admins.find(a => a.id === id).perms[key] = el.checked;
    Store.save(); toast('Permission updated');                                   // API: PUT /super/admins/:id/permissions
  }));
  $$('[data-admin-active]').forEach(el => el.addEventListener('change', () => {
    S().admins.find(a => a.id === el.dataset.adminActive).active = el.checked;
    Store.save(); route();
  }));
}


function superSettings(app, shell) {
  const st = S().settings;
  app.innerHTML = shell('Auth settings', `
    <section class="panel" style="max-width:720px"><div class="panel-head"><h3>Authentication</h3></div>
        <label class="switch-row"><span><b>Customer sign-ups</b><small class="muted block">Allow new customer accounts</small></span><input type="checkbox" class="switch" data-setting="allowSignup" ${st.allowSignup ? 'checked' : ''}></label>
        <label class="switch-row"><span><b>Vendor sign-in</b><small class="muted block">Let vendors access the Vendor Center</small></span><input type="checkbox" class="switch" data-setting="allowVendorLogin" ${st.allowVendorLogin ? 'checked' : ''}></label>
        <div class="form-grid">
          <label class="field"><span>Min. password length</span><select class="select" data-setting="minPasswordLength">${[6, 8, 10, 12].map(n => `<option ${st.minPasswordLength === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
          <label class="field"><span>Admin session length</span><select class="select" data-setting="adminSessionHours">${[1, 4, 8, 24].map(n => `<option value="${n}" ${st.adminSessionHours === n ? 'selected' : ''}>${n} hour${n > 1 ? 's' : ''}</option>`).join('')}</select></label>
        </div>
        <button class="btn btn-ghost danger" data-action="signOutAdmins">Sign out all admins now</button>
    </section>
    <section class="panel" style="max-width:720px"><div class="panel-head"><h3>Role sign-in pages</h3></div>
      <ul class="mini-list plain">
        <li><span>Customers</span><a class="link small" href="login.html">login.html</a></li>
        <li><span>Vendors</span><a class="link small" href="vendor-login.html">vendor-login.html</a></li>
        <li><span>Admins</span><a class="link small" href="admin-login.html">admin-login.html</a></li>
        <li><span>Super Admin</span><a class="link small" href="superadmin-login.html">superadmin-login.html</a></li>
      </ul>
    </section>`);
  $$('[data-setting]').forEach(el => el.addEventListener('change', () => {
    st[el.dataset.setting] = el.type === 'checkbox' ? el.checked : +el.value;
    Store.save(); toast('Auth settings saved', 'success');                       // API: PUT /super/auth-settings
  }));
}

/* ---------- Admin / Super actions ---------- */
Object.assign(Actions, {
  aoStatus(el) { adminOrderState.status = el.dataset.s; route(); },
  manageOrder(el) { orderManageModal(el.dataset.id); },
  setOrderStatus(el) {
    setOrderStatus(el.dataset.id, el.dataset.s);
    toast(`#${el.dataset.id} → ${el.dataset.s}`, 'success');
    orderManageModal(el.dataset.id);
    route();
  },
  vendorStatus(el) {                                                           // API: PATCH /admin/vendors/:id
    getVendor(el.dataset.id).status = el.dataset.s; Store.save();
    toast(`${getVendor(el.dataset.id).name} is now ${el.dataset.s.toLowerCase()}`, 'success'); route();
  },
  addVendor() {
    openModal(`<h2>Add vendor</h2><form id="vendorForm" novalidate>
      <label class="field"><span>Store name</span><input name="name" required></label>
      <div class="form-grid"><label class="field"><span>Email</span><input name="email" type="email" required></label>
      <label class="field"><span>City</span><select name="city" class="select">${CITIES.map(c => `<option>${c}</option>`).join('')}</select></label></div>
      <p class="muted small">The vendor signs in with password <b>vendor123</b> (demo). They start as <b>Pending</b> until approved.</p>
      <p class="form-error" id="vErr"></p>
      <div class="modal-actions"><button type="button" class="btn btn-ghost" data-action="closeModal">Cancel</button><button class="btn btn-primary">Add vendor</button></div></form>`, { size: 'sm' });
    $('#vendorForm').addEventListener('submit', e => {
      e.preventDefault();
      const d = formData(e.target);
      if (!d.name.trim() || !EMAIL_RE.test(d.email)) { $('#vErr').textContent = 'Add a name and a valid email.'; return; }
      S().vendors.push({ id: 'v' + Date.now().toString(36), name: d.name.trim(), email: d.email.trim(), password: 'vendor123', status: 'Pending', joined: new Date().toISOString().slice(0, 10), city: d.city });
      Store.save(); closeModal(); toast('Vendor added — pending approval', 'success'); route();
    });
  },
  newVoucher: () => voucherModal(),
  deleteVoucher(el) { const v = S().vouchers.splice(+el.dataset.i, 1)[0]; Store.save(); toast(`${v.code} deleted`); route(); },
  toggleFlashProduct(el) {
    const ids = promoDraft.flash.productIds;
    promoDraft.flash.productIds = ids.includes(el.dataset.id) ? ids.filter(i => i !== el.dataset.id) : [...ids, el.dataset.id];
    el.classList.toggle('on'); drawPromoPreview();
  },
  addDeal() {
    const id = $('#newDealProduct').value;
    if (!id) return;
    promoDraft.deals.push({ productId: id, percent: 10, enabled: true }); route();
  },
  removeDeal(el) { promoDraft.deals.splice(+el.dataset.i, 1); route(); },
  toggleSpotlight(el) {
    const s = promoDraft.spotlight, id = el.dataset.id;
    if (s.includes(id)) promoDraft.spotlight = s.filter(x => x !== id);
    else if (s.length >= 4) return toast('Spotlight holds up to 4 categories', 'error');
    else s.push(id);
    el.classList.toggle('active'); drawPromoPreview();
  },
  publishPromo() {                                                            // API: PUT /admin/promotions
    S().promotions = JSON.parse(JSON.stringify(promoDraft)); Store.save();
    toast('Published — the storefront is updated', 'success');
  },
  discardPromo() { promoDraft = null; route(); toast('Changes discarded'); },
  addStaff() {
    openModal(`<h2>Add a team member</h2><form id="staffAdd" novalidate>
      <label class="field"><span>Full name</span><input name="name" required></label>
      <div class="form-grid"><label class="field"><span>Role</span><input name="role" required placeholder="e.g. Support Agent"></label>
      <label class="field"><span>Department</span><select name="dept" class="select">${['Operations', 'Marketplace', 'Finance', 'Marketing', 'Support', 'Tech'].map(d => `<option>${d}</option>`).join('')}</select></label>
      <label class="field"><span>Monthly salary (${CURRENCY})</span><input name="salary" type="number" min="0" required></label></div>
      <p class="form-error" id="sErr"></p>
      <div class="modal-actions"><button type="button" class="btn btn-ghost" data-action="closeModal">Cancel</button><button class="btn btn-primary">Add</button></div></form>`, { size: 'sm' });
    $('#staffAdd').addEventListener('submit', e => {
      e.preventDefault();
      const d = formData(e.target);
      if (!d.name.trim() || !d.role.trim() || !(+d.salary > 0)) { $('#sErr').textContent = 'Fill in name, role and salary.'; return; }
      S().staff.push({ id: 's' + Date.now().toString(36), name: d.name.trim(), role: d.role.trim(), dept: d.dept, salary: +d.salary, status: 'Active' });
      Store.save(); closeModal(); toast('Team member added', 'success'); route();
    });
  },
  staffStatus(el) { const s = S().staff.find(x => x.id === el.dataset.id); s.status = s.status === 'Active' ? 'On leave' : 'Active'; Store.save(); route(); },
  removeStaff(el) { S().staff = S().staff.filter(x => x.id !== el.dataset.id); Store.save(); toast('Removed'); route(); },
  superRange(el) { superRange = +el.dataset.r; route(); },
  signOutAdmins() { S().session.admin = null; Store.save(); toast('All admin sessions ended', 'success'); },
  previewAdmin(el) { S().session.admin = el.dataset.id; Store.save(); navigate('admin.html'); },
  addAdmin() {
    openModal(`<h2>Add admin / manager</h2><form id="adminAdd" novalidate>
      <label class="field"><span>Full name</span><input name="name" required></label>
      <div class="form-grid"><label class="field"><span>Email</span><input name="email" type="email" required></label>
      <label class="field"><span>Temporary password</span><input name="password" required value="changeme1"></label></div>
      <div class="field"><span>Can access</span><div class="perm-checks">${ADMIN_PERMISSIONS.map(p => `<label class="check"><input type="checkbox" name="perm_${p.key}" ${p.key === 'orders' ? 'checked' : ''}><span>${esc(p.label)}</span></label>`).join('')}</div></div>
      <p class="form-error" id="aErr"></p>
      <div class="modal-actions"><button type="button" class="btn btn-ghost" data-action="closeModal">Cancel</button><button class="btn btn-primary">Create admin</button></div></form>`, { size: 'md' });
    $('#adminAdd').addEventListener('submit', e => {
      e.preventDefault();
      const d = formData(e.target);
      if (!d.name.trim() || !EMAIL_RE.test(d.email)) { $('#aErr').textContent = 'Add a name and a valid email.'; return; }
      if (S().admins.some(a => a.email.toLowerCase() === d.email.toLowerCase())) { $('#aErr').textContent = 'That email is already an admin.'; return; }
      const perms = Object.fromEntries(ADMIN_PERMISSIONS.map(p => [p.key, !!d['perm_' + p.key]]));
      S().admins.push({ id: 'a' + Date.now().toString(36), name: d.name.trim(), email: d.email.trim(), password: d.password, role: 'admin', active: true, perms });
      Store.save(); closeModal(); toast('Admin created', 'success'); route();     // API: POST /super/admins
    });
  },
});
