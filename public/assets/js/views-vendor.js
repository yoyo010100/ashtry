/* =========================================================================
   Ashtry — Vendor Center
   Overview (sales analytics) · Products · Add / Edit product · Orders
   Also exports dashShell() and productForm(), shared with the admin views.
   ========================================================================= */

/* ---------- Shared dashboard shell ---------- */
function dashShell({ role, nav, user, title, actions = '', content }) {
  return `
  <div class="dash">
    <aside class="dash-side">
      <div class="dash-role">${esc(role)}</div>
      <nav class="dash-nav">${nav.map(n => `<a href="${n.href}" class="${n.active ? 'active' : ''}"><span class="nav-ic">${icon(n.icon)}</span>${esc(n.label)}</a>`).join('')}</nav>
      <div class="dash-user">
        <div class="avatar">${esc(user.name.split(' ').map(w => w[0]).slice(0, 2).join(''))}</div>
        <div><b>${esc(user.name)}</b><small>${esc(user.email)}</small></div>
        <button class="icon-btn" data-action="toggleTheme" title="Toggle dark mode" aria-label="Toggle dark mode">${icon('moon')}</button>
        <button class="icon-btn" data-action="staffLogout" title="Sign out" aria-label="Sign out">${icon('logout')}</button>
      </div>
    </aside>
    <section class="dash-main">
      <div class="page-head"><h1 class="page-title">${title}</h1><div class="page-actions">${actions}</div></div>
      ${content}
    </section>
  </div>`;
}

const PRODUCT_EMOJIS = ['📦', '🎧', '📱', '💻', '⌚', '🔊', '📷', '👕', '🧥', '👟', '👜', '👛', '🍳', '🫖', '🛋️', '🔪', '🧴', '💄', '💨', '🧘', '🏋️', '⚽', '📘', '📗', '🧱', '🏎️', '🥭', '🌴', '☕', '🪴', '🕯️', '🎮'];

/* ---------- Unified Add / Edit product form ----------
   mode 'vendor' → product belongs to the signed-in vendor
   mode 'admin'  → admin can reassign vendor + publish/unpublish any product */
function productForm(container, { product = null, mode = 'vendor', vendorId = null, onSaved }) {
  const p = product || { title: '', category: '7eta', price: '', oldPrice: '', cost: '', stock: 10, emoji: '📦', tone: 0, description: '', published: true, vendorId };
  container.innerHTML = `
  <div class="pform">
    <form id="productForm" class="panel" novalidate>
      <div class="form-section"><h3>Basics</h3>
        <label class="field"><span>Product title</span><input name="title" required maxlength="80" value="${esc(p.title)}" placeholder="e.g. Ceramic Pour-Over Mug"></label>
        <div class="form-grid">
          <label class="field"><span>Category</span><select name="category" class="select">${CATEGORIES.map(c => `<option value="${c.id}" ${c.id === p.category ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
          ${mode === 'admin' ? `<label class="field"><span>Vendor</span><select name="vendorId" class="select">${S().vendors.map(v => `<option value="${v.id}" ${v.id === p.vendorId ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select></label>` : ''}
        </div>
        <label class="field"><span>Description</span><textarea name="description" rows="3" placeholder="What makes it great?">${esc(p.description)}</textarea></label>
      </div>
      <div class="form-section"><h3>Pricing & inventory</h3>
        <div class="form-grid three">
          <label class="field"><span>Price (${CURRENCY})</span><input name="price" type="number" min="1" required value="${p.price}"></label>
          <label class="field"><span>Compare-at price</span><input name="oldPrice" type="number" min="0" value="${p.oldPrice || ''}" placeholder="optional"></label>
          <label class="field"><span>Unit cost</span><input name="cost" type="number" min="0" value="${p.cost}" placeholder="for margin"></label>
          <label class="field"><span>Stock</span><input name="stock" type="number" min="0" required value="${p.stock}"></label>
        </div>
        <p class="muted small" id="marginNote"></p>
      </div>
      <div class="form-section"><h3>Photo</h3>
        <label class="img-drop" id="imgDrop">
          <input type="file" accept="image/*" id="pfImage">
          <span id="imgPreview"></span>
          <span class="grow"><b>Upload a product photo</b><small class="muted block">JPG, PNG or WebP · resized in your browser · tap or drop a file</small></span>
          <button type="button" class="btn btn-sm btn-ghost" id="imgRemove" hidden>Remove</button>
        </label>
      </div>
      <div class="form-section"><h3>Fallback look <small class="muted" style="font-weight:500">— used when there’s no photo</small></h3>
        <div class="emoji-grid">${PRODUCT_EMOJIS.map(e => `<label><input type="radio" name="emoji" value="${e}" ${e === p.emoji ? 'checked' : ''}><span>${e}</span></label>`).join('')}</div>
        <label class="field"><span>Tile colour</span><input type="range" name="tone" min="0" max="359" value="${p.tone}" class="hue-range"></label>
      </div>
      <div class="form-section">
        <label class="switch-row"><span><b>Published</b><small class="muted"> — visible in the storefront</small></span><input type="checkbox" class="switch" name="published" ${p.published ? 'checked' : ''}></label>
      </div>
      <p class="form-error" id="pfError"></p>
      <div class="form-actions">
        ${product ? `<button type="button" class="btn btn-ghost danger" data-action="deleteProduct" data-id="${product.id}" data-mode="${mode}">Delete</button>` : '<span></span>'}
        <button class="btn btn-primary btn-lg">${product ? 'Save changes' : 'Add product'}</button>
      </div>
    </form>
    <aside class="pform-preview"><div class="muted small">Live storefront preview</div><div id="pfPreview"></div></aside>
  </div>`;

  const form = $('#productForm', container);
  const photo = { image: p.image || null, imageThumb: p.imageThumb || null };
  const drawPhoto = () => {
    $('#imgPreview', container).innerHTML = photo.image ? productThumb({ ...p, ...photo }, 'sm') : p.img ? productThumb(p, 'sm') : `<span class="img-drop-ic">${icon('image')}</span>`;
    $('#imgRemove', container).hidden = !photo.image;
  };
  const takeFile = async file => {
    if (!file || !file.type.startsWith('image/')) return toast('Please choose an image file', 'error');
    try {
      Object.assign(photo, await resizeImage(file));
      drawPhoto(); preview();
      toast('Photo ready — save to publish it', 'info', 2200);
    } catch (err) { toast('Couldn’t read that image', 'error'); }
  };
  const drop = $('#imgDrop', container);
  $('#pfImage', container).addEventListener('change', e => takeFile(e.target.files[0]));
  ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('drag'); }));
  ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('drag'); }));
  drop.addEventListener('drop', e => takeFile(e.dataTransfer.files[0]));
  $('#imgRemove', container).addEventListener('click', e => { e.preventDefault(); photo.image = photo.imageThumb = null; drawPhoto(); preview(); });

  const read = () => {
    const d = formData(form);
    return {
      ...p, title: d.title.trim(), category: d.category, description: d.description.trim() || PRODUCT_BLURBS[d.category],
      price: +d.price || 0, oldPrice: +d.oldPrice || null, cost: +d.cost || 0, stock: +d.stock || 0,
      emoji: d.emoji || '📦', tone: +d.tone, published: !!d.published, vendorId: d.vendorId || p.vendorId,
      rating: p.rating ?? 0, reviews: p.reviews ?? 0,
      image: photo.image, imageThumb: photo.imageThumb,
    };
  };
  const preview = () => {
    const draft = read();
    $('#pfPreview', container).innerHTML = productCard({ ...draft, id: draft.id || 'preview', title: draft.title || 'Your product title' });
    const margin = draft.price && draft.cost ? Math.round((1 - draft.cost / draft.price) * 100) : null;
    $('#marginNote', container).textContent = margin !== null ? `Gross margin per unit: ${money(draft.price - draft.cost)} (${margin}%)` : '';
  };
  form.addEventListener('input', preview);
  drawPhoto();
  preview();

  form.addEventListener('submit', e => {
    e.preventDefault();
    const draft = read();
    const err = !draft.title ? 'Add a product title.' : draft.price <= 0 ? 'Set a price above zero.' : draft.oldPrice && draft.oldPrice <= draft.price ? 'Compare-at price should be higher than the price.' : '';
    if (err) { $('#pfError', container).textContent = err; return; }
    if (product) {                                       // API: PUT /products/:id
      Object.assign(product, draft);
    } else {                                             // API: POST /products
      draft.id = 'p' + Date.now().toString(36);
      draft.createdAt = new Date().toISOString();
      S().products.unshift(draft);
    }
    Store.save();
    toast(product ? 'Product updated' : 'Product added to the storefront', 'success');
    onSaved?.(draft);
  });
}

/* Resize an uploaded photo in the browser → full image + tiny blur-up placeholder.
   BACKEND: upload the original to object storage (POST /uploads) and store the URL instead. */
function resizeImage(file, max = 900) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const draw = size => {
        const scale = Math.min(1, size / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        return c.toDataURL('image/jpeg', size > 100 ? 0.82 : 0.5);
      };
      const out = { image: draw(max), imageThumb: draw(24) };
      URL.revokeObjectURL(url);
      resolve(out);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad image')); };
    img.src = url;
  });
}

/* ---------- Vendor routes ---------- */
function vendorNav(active) {
  return [
    { href: 'vendor.html', label: 'Overview', icon: 'chart', active: active === 'overview' },
    { href: 'vendor-products.html', label: 'My products', icon: 'grid', active: active === 'products' },
    { href: 'vendor-add-product.html', label: 'Add product', icon: 'plus', active: active === 'add' },
    { href: 'vendor-orders.html', label: 'Orders', icon: 'list', active: active === 'orders' },
  ];
}

function renderVendor(app, { page = 'overview', id }) {
  const vendor = currentVendor();
  if (!vendor) return requireLogin('vendor');
  const shell = (title, content, actions) => dashShell({ role: 'Vendor Center', nav: vendorNav(page === 'edit' ? 'products' : page), user: vendor, title, content, actions });
  const mine = S().products.filter(p => p.vendorId === vendor.id);
  const isMine = it => it.vendorId === vendor.id;

  if (page === 'overview') {
    const months = lastMonths(12);
    const series = monthlySeries(months, isMine);
    const sales = productSales(isMine);
    const revenue = series.reduce((s, m) => s + m.revenue, 0);
    const units = series.reduce((s, m) => s + m.units, 0);
    const orders = S().orders.filter(o => o.items.some(isMine));
    const lowStock = mine.filter(p => p.stock < 20).sort((a, b) => a.stock - b.stock).slice(0, 6);
    app.innerHTML = shell(`Hi, ${esc(vendor.name)}`, `
      <div class="kpis">
        ${kpi('Revenue · 12 months', revenue, 'money')}
        ${kpi('Units sold', units, 'num')}
        ${kpi('Orders', orders.length, 'num', `${orders.filter(o => o.status === 'Processing').length} need action`)}
        ${kpi('Live products', mine.filter(p => p.published).length, 'num')}
      </div>
      <div class="grid-2">
        <div class="panel span-2"><div class="panel-head"><h3>Product sales revenue</h3><span class="muted small">Monthly · ${CURRENCY}</span></div><div class="chart" id="vRevenue"></div></div>
        <div class="panel"><div class="panel-head"><h3>Units sold by product</h3></div><div class="chart" id="vUnits"></div></div>
        <div class="panel"><div class="panel-head"><h3>Low stock</h3><a href="vendor-products.html" class="link small">Manage →</a></div>
          ${lowStock.length ? `<ul class="mini-list">${lowStock.map(p => `<li>${productThumb(p, 'xs')}<span>${esc(p.title)}</span><b class="${p.stock < 10 ? 'text-red' : ''}">${p.stock} left</b></li>`).join('')}</ul>` : '<p class="muted">All products are well stocked.</p>'}
        </div>
      </div>`, `<a href="vendor-add-product.html" class="btn btn-primary">${icon('plus')} Add product</a>`);
    lineChart($('#vRevenue'), { labels: series.map(m => m.label), series: [{ name: 'Revenue', values: series.map(m => m.revenue), color: CHART_COLORS.primary }], format: (v, axis) => axis ? compactMoney(v) : money(v) });
    hBarChart($('#vUnits'), { items: sales.slice(0, 6).map(s => ({ label: s.title, value: s.units, icon: s.emoji, revenue: s.revenue })), format: v => `${v} units`, sub: it => money(it.revenue) + ' revenue' });
    animateCounts(app);
  }

  if (page === 'products') {
    app.innerHTML = shell('My products', `
      <div class="toolbar"><input class="search-input" id="vSearch" placeholder="Search your products…"></div>
      <div class="table-wrap"><table class="table" id="vTable">
        <thead><tr><th>Product</th><th>Price</th><th>Stock</th><th>Sold</th><th>Status</th><th></th></tr></thead>
        <tbody></tbody></table></div>`, `<a href="vendor-add-product.html" class="btn btn-primary">${icon('plus')} Add product</a>`);
    const sold = Object.fromEntries(productSales(isMine).map(s => [s.productId, s.units]));
    const draw = q => {
      const rows = mine.filter(p => p.title.toLowerCase().includes(q.toLowerCase()));
      $('#vTable tbody').innerHTML = rows.map(p => `
        <tr><td><div class="cell-product">${productThumb(p, 'xs')}<div><b>${esc(p.title)}</b><small class="muted">${esc(getCategory(p.category).name)}</small></div></div></td>
        <td>${money(p.price)}</td><td class="${p.stock < 10 ? 'text-red' : ''}">${p.stock}</td><td>${sold[p.id] || 0}</td>
        <td>${p.published ? statusBadge('Active') : '<span class="badge badge-gray">Hidden</span>'}</td>
        <td class="right"><a href="vendor-edit-product.html?id=${p.id}" class="btn btn-sm btn-ghost">Edit</a></td></tr>`).join('') || `<tr><td colspan="6" class="muted center">No products found.</td></tr>`;
    };
    $('#vSearch').addEventListener('input', e => draw(e.target.value));
    draw('');
  }

  if (page === 'add' || page === 'edit') {
    const product = page === 'edit' ? mine.find(p => p.id === id) : null;
    if (page === 'edit' && !product) { app.innerHTML = shell('Edit product', emptyState('lock', 'Not your product', 'You can only edit products in your own catalog.')); return; }
    app.innerHTML = shell(product ? 'Edit product' : 'Add a product', '<div id="pfMount"></div>', product ? `<a href="product.html?id=${product.id}" class="btn btn-ghost">View in store ${icon('external')}</a>` : '');
    productForm($('#pfMount'), { product, mode: 'vendor', vendorId: vendor.id, onSaved: () => navigate('vendor-products.html') });
  }

  if (page === 'orders') {
    const orders = S().orders.filter(o => o.items.some(isMine));
    const filter = vendorOrderFilter;
    const list = filter === 'all' ? orders : orders.filter(o => o.status === filter);
    app.innerHTML = shell('Orders', `
      <div class="chips toolbar">${['all', ...ORDER_FLOW, 'Cancelled'].map(s => `<button class="chip ${filter === s ? 'active' : ''}" data-action="vendorOrderFilter" data-s="${s}">${s === 'all' ? 'All' : s} <span>${s === 'all' ? orders.length : orders.filter(o => o.status === s).length}</span></button>`).join('')}</div>
      <div class="table-wrap"><table class="table">
        <thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Your items</th><th>Your total</th><th>Status</th><th></th></tr></thead>
        <tbody>${list.slice(0, 60).map(o => {
          const items = o.items.filter(isMine);
          return `<tr><td><b>#${o.id}</b></td><td>${fmtDate(o.date)}</td><td>${esc(o.customerName)}<small class="muted block">${esc(o.city)}</small></td>
            <td>${items.map(i => `${i.emoji} ${esc(i.title)} ×${i.qty}`).join('<br>')}</td>
            <td>${money(items.reduce((s, i) => s + i.price * i.qty, 0))}</td><td>${statusBadge(o.status)}</td>
            <td class="right">${o.status === 'Processing' ? `<button class="btn btn-sm btn-dark" data-action="vendorShip" data-id="${o.id}">Mark shipped</button>` : ''}</td></tr>`;
        }).join('') || `<tr><td colspan="7" class="muted center">No orders with this status.</td></tr>`}</tbody>
      </table></div>
      ${list.length > 60 ? `<p class="muted small">Showing latest 60 of ${list.length}.</p>` : ''}`);
  }
}

let vendorOrderFilter = 'all';
Object.assign(Actions, {
  vendorOrderFilter(el) { vendorOrderFilter = el.dataset.s; route(); },
  vendorShip(el) { setOrderStatus(el.dataset.id, 'Shipped'); toast(`Order #${el.dataset.id} marked as shipped`, 'success'); route(); },
  deleteProduct(el) {
    const p = getProduct(el.dataset.id);
    openModal(`<h2>Delete product?</h2><p class="muted">“${esc(p.title)}” will be removed from the storefront. Past orders keep their records.</p>
      <div class="modal-actions"><button class="btn btn-ghost" data-action="closeModal">Cancel</button>
      <button class="btn btn-primary" data-action="confirmDelete" data-id="${p.id}" data-mode="${el.dataset.mode}">Delete</button></div>`, { size: 'sm' });
  },
  confirmDelete(el) {                                    // API: DELETE /products/:id
    S().products = S().products.filter(p => p.id !== el.dataset.id);
    S().cart = S().cart.filter(l => l.productId !== el.dataset.id);
    Store.save(); closeModal(); toast('Product deleted');
    navigate(el.dataset.mode === 'admin' ? 'admin-products.html' : 'vendor-products.html');
  },
  staffLogout() {
    if (PAGE_AREA === 'vendor') S().session.vendor = null;
    else if (PAGE_AREA === 'super') S().session.superAdmin = null;
    else S().session.admin = null;
    Store.save(); toast('Signed out');
    navigate(ROLE_LOGIN[PAGE_AREA]);
  },
});
