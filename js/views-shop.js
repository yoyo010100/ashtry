/* =========================================================================
   Ashtry — Customer storefront views
   Home (carousel, stats, spotlight, rails) · Shop (filter/sort with FLIP)
   Product (tabs, ratings, accordion) · Quick view · Cart · Checkout · Orders
   ========================================================================= */

/* ---------- Product card ----------
   Image, name, price (+ old price and a small sale tag). Rating and quick add
   reveal on hover (desktop); on touch only a subtle heart and "+" remain. */
function productCard(p, { compact = false } = {}) {
  const price = effectivePrice(p);
  const ref = referencePrice(p);
  const off = ref ? Math.round((1 - price / ref) * 100) : 0;
  const wished = S().wishlist.includes(p.id);
  return `
  <article class="pcard ${compact ? 'pcard-compact' : ''}" data-id="${p.id}">
    <div class="pcard-top">
      <a href="product.html?id=${p.id}" class="pcard-media" aria-label="${esc(p.title)}">
        ${productThumb(p, '', 1, { alt: true })}
        <div class="pcard-badges">${!p.stock ? '<span class="tag tag-quiet">Sold out</span>' : off ? `<span class="sticker sticker-red sticker-sm">−${off}%</span>` : ''}</div>
      </a>
      <div class="pcard-tools">
        <button class="wish ${wished ? 'on' : ''}" data-action="wish" data-id="${p.id}" aria-label="Save to wishlist" aria-pressed="${wished}">${heartIcon()}</button>
        <button class="tool-btn quick" data-action="quickView" data-id="${p.id}" aria-label="Quick view">${icon('eye')}</button>
      </div>
      ${compact ? '' : `<div class="pcard-overlay">
        <span class="pcard-rating" aria-label="Rated ${p.rating} out of 5">${icon('star')}${p.rating}</span>
        ${quickAddMarkup(p)}
      </div>`}
    </div>
    <div class="pcard-body">
      <a href="product.html?id=${p.id}" class="pcard-title">${esc(p.title)}</a>
      ${compact ? '' : `<span class="pc-rate" aria-label="Rated ${p.rating} out of 5 from ${p.reviews || 0} reviews">${icon('star')}<b>${p.rating}</b><small>(${(p.reviews || 0).toLocaleString("en")})</small></span>`}
      <div class="pcard-price ${off ? 'on-sale' : ''}"><strong>${money(price)}</strong>${ref ? `<s>${money(ref)}</s>` : ''}${off && !compact ? `<span class="pc-save">${off}% off</span>` : ''}</div>
      ${compact || !p.stock ? '' : `<span class="pc-ship">${icon('truck')}${price >= 1000 ? '<b>Free</b> delivery' : 'Get it in 1–2 days'}</span>`}
    </div>
  </article>`;
}

const heartIcon = () => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-9-8.8C1.6 8 3.6 4.5 7.1 4.5c2 0 3.4 1.1 4.9 2.8 1.5-1.7 2.9-2.8 4.9-2.8 3.5 0 5.5 3.5 4.1 6.7C19 15.6 12 20 12 20z"/></svg>`;

function rail(title, products, { link = '', id = '', sub = '', eyebrow = '' } = {}) {
  if (!products.length) return '';
  return `<section class="section reveal" ${id ? `id="${id}"` : ''}>
    <div class="section-head"><div>${eyebrow ? `<p class="eyebrow">${esc(eyebrow)}</p>` : ''}<h2>${esc(title)}</h2>${sub ? `<p class="muted">${sub}</p>` : ''}</div>${link ? `<a href="${link}" class="u-link">View all</a>` : ''}</div>
    <div class="rail stagger">${products.map(p => productCard(p)).join('')}</div>
  </section>`;
}

/* ---------- Home: six sections, one job and one CTA each ----------
   1 Hero · 2 Featured categories · 3 Featured products (+ picks from browsing)
   4 Editorial story · 5 Trust strip · 6 Footer & newsletter (index.html) */

// Wrap each word so the headline can rise in word by word.
function splitWords(text) {
  let i = 0;
  return esc(text).split('\n').map(line => line.split(' ').filter(Boolean)
    .map(w => `<span class="w"><span style="--i:${i++}">${w}</span></span>`).join(' ')).join('<br>');
}

function flashItems() {
  const promo = S().promotions;
  const products = visibleProducts();
  return promo.flash.enabled && promo.flash.endsAt > Date.now()
    ? promo.flash.productIds.map(getProduct).filter(p => p && products.includes(p)) : [];
}

function featuredProducts(n = 8) {
  const products = visibleProducts();
  const deals = S().promotions.deals.filter(d => d.enabled).map(d => getProduct(d.productId));
  const picks = [...flashItems(), ...deals, ...[...products].sort((a, b) => b.rating * Math.log(b.reviews) - a.rating * Math.log(a.reviews))];
  return [...new Set(picks.filter(p => p && products.includes(p) && p.stock))].slice(0, n);
}

/* Home page builders (shortcuts, hero carousel, deal cards …) live in views-home.js */

let featTab = 'featured';
function featuredSection() {
  const hasHistory = S().recent.length > 0 && suggestedProducts(8).length > 0;
  if (!hasHistory) featTab = 'featured';
  return `<section class="home-section reveal" id="featuredSection">
    <div class="section-head">
      <div><p class="eyebrow">Recommended</p>
        <div class="text-tabs" role="tablist">
          <button role="tab" class="${featTab === 'featured' ? 'active' : ''}" data-action="featTab" data-tab="featured">Featured</button>
          ${hasHistory ? `<button role="tab" class="${featTab === 'foryou' ? 'active' : ''}" data-action="featTab" data-tab="foryou">Picked for you</button>` : ''}
        </div>
        <p class="feat-note" id="featNote">${featTab === 'foryou' ? 'Suggested based on recently visited products' : ''}</p>
      </div>
      <a href="shop.html" class="u-link">Shop all</a>
    </div>
    <div class="grid stagger" id="featGrid">${featuredGridHtml()}</div>
  </section>`;
}
function featuredGridHtml() {
  const list = featTab === 'foryou' ? suggestedProducts(12) : featuredProducts(12);
  return list.map(p => productCard(p)).join('');
}

function trustSection() {
  const items = [
    ['truck', 'Free delivery', `On orders over ${money(1000)}`],
    ['rotate', '14-day returns', 'Unused items, no questions asked'],
    ['cash', 'Cash on delivery', 'Or pay by card at checkout'],
    ['shield', 'Verified vendors', 'Every seller is reviewed by Ashtry'],
  ];
  return `<section class="home-section reveal"><div class="trust">${items.map(([ic, t, d]) =>
    `<div class="trust-item">${icon(ic)}<div><b>${t}</b><small>${d}</small></div></div>`).join('')}</div></section>`;
}

// Called after a quick view closes: the "Picked for you" tab may now exist.
function refreshRecentBlock() {
  const section = $('#featuredSection');
  if (!section) return;
  const fresh = document.createElement('div');
  fresh.innerHTML = featuredSection();
  const next = fresh.firstElementChild;
  next.classList.add('revealed');
  section.querySelector('.section-head').replaceWith(next.querySelector('.section-head'));
  if (featTab === 'foryou') flipRender($('#featGrid'), featuredGridHtml());
}

let countdownTimer = null;
function startCountdowns() {
  clearInterval(countdownTimer);
  const tick = () => {
    const els = $$('.countdown, [data-cd]');
    if (!els.length) return clearInterval(countdownTimer);
    els.forEach(el => {
      const ms = Math.max(0, +el.dataset.ends - Date.now());
      const h = Math.floor(ms / 3.6e6), m = Math.floor(ms / 6e4) % 60, s = Math.floor(ms / 1000) % 60;
      const pad = n => String(n).padStart(2, '0');
      const v = el.dataset.cd ? pad({ h, m, s }[el.dataset.cd]) : [h, m, s].map(pad).join(':');
      if (el.textContent === v) return;
      el.textContent = v;
      if (el.dataset.cd) { el.classList.remove('tick'); void el.offsetWidth; el.classList.add('tick'); }   // flip-in on change
    });
  };
  tick();
  countdownTimer = setInterval(tick, 1000);
}

/* ---------- Shop / Category browse ---------- */
const PRICE_STEPS = [500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, Infinity];
const priceLabel = v => v === Infinity ? 'Any price' : 'Up to ' + money(v);
const PAGE_SIZE = 24;
let shopLimit = PAGE_SIZE;
const shopFilters = { category: 'all', q: '', sort: 'featured', maxPrice: Infinity, minRating: 0, offersOnly: false, inStock: false };

function renderShop(app, { cat = 'all' }, query) {
  Object.assign(shopFilters, { category: cat, q: query.q || '', sort: query.sort || shopFilters.sort, offersOnly: query.offers === '1' });
  // ?max=2500 from the category menu's price links (snapped to a slider step)
  if (query.max) shopFilters.maxPrice = PRICE_STEPS.find(v => v >= +query.max) ?? Infinity;
  const cats = [{ id: 'all', name: 'All categories' }, ...CATEGORIES];
  const title = query.q ? `Results for “${esc(query.q)}”` : (getCategory(cat)?.name || 'All products');

  app.innerHTML = `
    <div class="crumbs"><a href="index.html">Home</a><span>/</span>${esc(getCategory(cat)?.name || 'Shop')}</div>
    <div class="shop">
      <aside class="filters" id="filters" aria-label="Filters">
        <div class="filters-head"><h3>Filters</h3><button class="icon-btn only-mobile" data-action="toggleFilters" aria-label="Close filters">${icon('x')}</button></div>
        <div class="filter-group"><h4>Category</h4>
          ${cats.map(c => `<a href="${shopHref(c.id, query.q)}" class="filter-link ${c.id === cat ? 'active' : ''}">${esc(c.name)}<span>${c.id === 'all' ? visibleProducts().length : visibleProducts().filter(p => p.category === c.id).length}</span></a>`).join('')}
        </div>
        <div class="filter-group"><h4>Price <output id="priceOut">${priceLabel(shopFilters.maxPrice)}</output></h4>
          <input type="range" id="fPrice" min="0" max="${PRICE_STEPS.length - 1}" step="1" value="${PRICE_STEPS.indexOf(shopFilters.maxPrice)}" aria-label="Maximum price">
        </div>
        <div class="filter-group"><h4>Customer rating</h4>
          <div class="chips">${[0, 4, 4.5].map(r => `<button class="chip ${shopFilters.minRating === r ? 'active' : ''}" data-action="setRating" data-r="${r}">${r ? r + '★ & up' : 'Any'}</button>`).join('')}</div>
        </div>
        <div class="filter-group">
          <label class="switch-row"><span>On offer only</span><input type="checkbox" class="switch" id="fOffers" ${shopFilters.offersOnly ? 'checked' : ''}></label>
          <label class="switch-row"><span>In stock</span><input type="checkbox" class="switch" id="fStock" ${shopFilters.inStock ? 'checked' : ''}></label>
        </div>
        <button class="btn btn-ghost btn-block" data-action="resetFilters">Reset filters</button>
      </aside>
      <div class="shop-main">
        <div class="shop-bar">
          <div><h1 class="page-title">${title}</h1><p class="muted" id="resultCount" aria-live="polite"></p></div>
          <div class="shop-bar-actions">
            <button class="btn btn-ghost btn-sm only-mobile" data-action="toggleFilters">${icon('filter')} Filters</button>
            <select id="fSort" class="select" aria-label="Sort by">
              ${[['featured', 'Featured'], ['price-asc', 'Price: low to high'], ['price-desc', 'Price: high to low'], ['rating', 'Top rated'], ['popular', 'Most reviewed']]
                .map(([v, l]) => `<option value="${v}" ${shopFilters.sort === v ? 'selected' : ''}>${l}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="grid" id="shopGrid">${skeletonCards(8)}</div>
        <div class="shop-more" id="shopMore"></div>
      </div>
    </div>`;

  let priceTimer;
  $('#fPrice').addEventListener('input', e => {
    shopFilters.maxPrice = PRICE_STEPS[+e.target.value]; $('#priceOut').textContent = priceLabel(shopFilters.maxPrice);
    clearTimeout(priceTimer); priceTimer = setTimeout(updateShopGrid, 90);   // debounce for smooth reflow
  });
  $('#fSort').addEventListener('change', e => { shopFilters.sort = e.target.value; updateShopGrid(); });
  $('#fOffers').addEventListener('change', e => { shopFilters.offersOnly = e.target.checked; updateShopGrid(); });
  $('#fStock').addEventListener('change', e => { shopFilters.inStock = e.target.checked; updateShopGrid(); });
  setTimeout(updateShopGrid, 380); // brief skeleton → content (mimics network latency)
}

function updateShopGrid({ more = false } = {}) {
  const grid = $('#shopGrid');
  if (!grid) return;
  if (!more) shopLimit = PAGE_SIZE;
  const f = shopFilters, q = f.q.toLowerCase();
  let list = visibleProducts().filter(p =>
    (f.category === 'all' || p.category === f.category) &&
    (!q || p.title.toLowerCase().includes(q) || (p.brand || '').toLowerCase().includes(q) || (p.department || '').toLowerCase().includes(q) || getCategory(p.category).name.toLowerCase().includes(q) || getVendor(p.vendorId).name.toLowerCase().includes(q)) &&
    effectivePrice(p) <= f.maxPrice && p.rating >= f.minRating &&
    (!f.offersOnly || referencePrice(p)) && (!f.inStock || p.stock > 0));
  const sorters = {
    'price-asc': (a, b) => effectivePrice(a) - effectivePrice(b),
    'price-desc': (a, b) => effectivePrice(b) - effectivePrice(a),
    rating: (a, b) => b.rating - a.rating,
    popular: (a, b) => b.reviews - a.reviews,
    featured: (a, b) => (activeOffer(b) ? 1 : 0) - (activeOffer(a) ? 1 : 0) || b.reviews * b.rating - a.reviews * a.rating,
  };
  list.sort(sorters[f.sort]);
  $('#resultCount').textContent = `${list.length} product${list.length === 1 ? '' : 's'}`;

  const html = list.length ? list.slice(0, shopLimit).map(p => productCard(p)).join('')
    : emptyState('search', 'No products match', 'Try widening the price range or removing a filter.', '<button class="btn btn-ghost" data-action="resetFilters">Reset filters</button>');
  flipRender(grid, html);
  const shown = Math.min(shopLimit, list.length);
  $('#shopMore').innerHTML = list.length > shopLimit ? `
    <p class="muted small">Showing ${shown} of ${list.length}</p>
    <div class="more-track"><span style="width:${(shown / list.length) * 100}%"></span></div>
    <button class="btn btn-ghost" data-action="shopMore">Show more products ${icon('chevron-down')}</button>` : '';
}

/* ---------- Product page ---------- */
const CATEGORY_HIGHLIGHTS = {
  '7eta': ['Curated by the Ashtry team', 'Gift-ready packaging', 'Small-batch quality'],
  electronics: ['1-year local warranty', 'Original sealed box', 'Free setup support by phone'],
  gadgets: ['Original accessory', 'Tested for compatibility', '1-year local warranty'],
  fashion: ['Breathable, durable fabric', 'True-to-size fit', 'Free size exchange'],
  'shoes-bags': ['Quality materials', 'Free size exchange', 'Gift-ready packaging'],
  watches: ['Authentic, with warranty card', 'Original box & papers', 'Free sizing at delivery'],
  home: ['Built for daily use', 'Easy-clean finish', 'Assembly guide included where needed'],
  beauty: ['Authentic & sealed', 'Dermatologically tested', 'Stored away from heat'],
  sports: ['Training-grade materials', 'Club-quality build', 'Easy to store'],
  grocery: ['Fresh stock', 'Sealed packaging', 'Delivered cool where needed'],
};

function renderProduct(app, { id }) {
  const p = getProduct(id);
  if (!p) { app.innerHTML = emptyState('compass', 'Product not found', 'It may have been removed by the vendor.', '<a href="index.html" class="btn btn-primary">Back to store</a>'); return; }
  trackVisit(p.id);
  pdpQty = 1;
  const price = effectivePrice(p), ref = referencePrice(p), offer = activeOffer(p);
  const vendor = getVendor(p.vendorId);
  const related = visibleProducts().filter(x => x.category === p.category && x.id !== p.id).slice(0, 8);
  const delivery = new Date(Date.now() + 3 * DAY).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });
  const stock = p.stock > 10 ? ['', 'In stock'] : p.stock > 0 ? ['low', `Only ${p.stock} left`] : ['out', 'Out of stock'];

  app.innerHTML = `
    <div class="crumbs"><a href="index.html">Home</a><span>/</span><a href="shop.html?cat=${p.category}">${esc(getCategory(p.category).name)}</a><span>/</span>${esc(p.title)}</div>
    <div class="pdp">
      <div class="pdp-media">
        <div class="gallery-main" id="galleryMain">${productThumb(p, 'xl')}</div>
        ${!p.image && p.photos > 1 ? `<div class="gallery-thumbs" role="tablist" aria-label="Product photos">${Array.from({ length: p.photos }, (_, i) => `
          <button class="gthumb ${i ? '' : 'active'}" data-action="galleryPick" data-n="${i + 1}" aria-label="Photo ${i + 1}"><img src="${esc(photoUrl(p, i + 1))}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}
        ${offer ? `<span class="sticker sticker-red pdp-badge">${offer.label === 'Flash' ? 'Flash sale' : 'Deal'} · −${offer.percent}%</span>` : ''}
      </div>
      <div class="pdp-info">
        <p class="eyebrow">${esc(p.brand || getCategory(p.category).name)} · <a href="shop.html?q=${encodeURIComponent(vendor.name)}">${esc(vendor.name)}</a></p>
        <h1>${esc(p.title)}</h1>
        <div class="pcard-rating">${stars(p.rating)}<button class="rating-link" data-action="pdpReviews">${p.rating} · ${moneyFmt.format(p.reviews)} ratings</button></div>
        <div class="pdp-price ${ref ? 'on-sale' : ''}"><strong>${money(price)}</strong>${ref ? `<s>${money(ref)}</s><span class="save">Save ${money(ref - price)}</span>` : ''}</div>
        <p class="lead">${esc(p.description)}</p>
        <div class="pdp-buy">
          <div class="stepper" id="pdpQty"><button data-action="pdpQty" data-d="-1" aria-label="Decrease">${icon('minus')}</button><span>1</span><button data-action="pdpQty" data-d="1" aria-label="Increase">${icon('plus')}</button></div>
          ${addBtnMarkup(p, 'btn-primary btn-lg', 'Add to cart').replace('data-action="add"', 'data-action="pdpAdd"')}
          <button class="btn btn-outline btn-lg" data-action="buyNow" data-id="${p.id}" ${p.stock ? '' : 'disabled'}>Buy now</button>
          <button class="wish wish-lg ${S().wishlist.includes(p.id) ? 'on' : ''}" data-action="wish" data-id="${p.id}" aria-label="Save">${heartIcon()}</button>
        </div>
        <ul class="pdp-perks">
          <li><span class="stock-dot ${stock[0]}"></span>${stock[1]}</li>
          <li>${icon('truck')} Free delivery over ${money(1000)} · arrives ${delivery}</li>
          <li>${icon('rotate')} 14-day returns · Cash on delivery available</li>
        </ul>
      </div>
    </div>

    <section class="pdp-tabs reveal" id="pdpTabs">
      <div class="tabs" id="pdpTabBar" role="tablist">
        ${[['desc', 'Description'], ['specs', 'Specifications'], ['reviews', 'Ratings'], ['delivery', 'Delivery & returns']]
          .map(([k, l], i) => `<button class="tab ${i ? '' : 'active'}" role="tab" data-action="pdpTab" data-tab="${k}">${l}</button>`).join('')}
        <span class="tab-indicator"></span>
      </div>
      <div class="tab-panel in" id="pdpPanel" role="tabpanel">${pdpPanel(p, 'desc')}</div>
    </section>

    ${rail('You may also like', suggestedProducts(8), { eyebrow: 'Suggested based on recently visited products' })}
    ${rail('More in ' + getCategory(p.category).name, related, { link: 'shop.html?cat=' + p.category, eyebrow: 'Keep exploring' })}`;
  requestAnimationFrame(() => syncTabIndicator($('#pdpTabBar')));
  bindGallerySwipe(p);
}

/* Product photo gallery: thumbnails, swipe, arrow keys */
let galleryIndex = 1;
function showGalleryPhoto(n) {
  const p = getProduct(pageParam('id'));
  if (!p || !p.photos || n < 1 || n > p.photos || n === galleryIndex) return;
  const dir = n > galleryIndex ? 1 : -1;
  galleryIndex = n;
  const main = $('#galleryMain');
  main.innerHTML = productThumb(p, 'xl', n);
  main.firstElementChild.animate?.([{ opacity: 0, transform: `translateX(${dir * 24}px)` }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.22,1,.36,1)' });
  $$('.gthumb').forEach(b => b.classList.toggle('active', +b.dataset.n === n));
}
function bindGallerySwipe(p) {
  galleryIndex = 1;
  const main = $('#galleryMain');
  if (!main || p.image || !(p.photos > 1)) return;
  let x0 = null;
  main.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  main.addEventListener('touchend', e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 40) showGalleryPhoto(galleryIndex + (dx < 0 ? 1 : -1));
  }, { passive: true });
  main.tabIndex = 0;
  main.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') showGalleryPhoto(galleryIndex + 1);
    if (e.key === 'ArrowLeft') showGalleryPhoto(galleryIndex - 1);
  });
}

function ratingDistribution(r) {
  const raw = [0.25 + (r - 4) * 0.45, 0.3, 0.12 - (r - 4) * 0.08, 0.05 - (r - 4) * 0.03, 0.04 - (r - 4) * 0.02].map(v => Math.max(0.01, v));
  const sum = raw.reduce((a, b) => a + b, 0);
  return raw.map(v => Math.round(v / sum * 100));
}

function pdpPanel(p, tab) {
  const vendor = getVendor(p.vendorId);
  if (tab === 'desc') {
    return `<div class="acc-body" style="padding:0;max-width:720px"><p>${esc(p.description)}</p>
      <ul class="pdp-perks" style="border:0;padding:0">${(CATEGORY_HIGHLIGHTS[p.category] || []).map(h => `<li>${icon('check')}${esc(h)}</li>`).join('')}</ul></div>`;
  }
  if (tab === 'specs') {
    const rows = [...(p.brand ? [['Brand', p.brand]] : []), ['Department', p.department || getCategory(p.category).name], ['Category', getCategory(p.category).name], ['Sold by', vendor.name], ['Ships from', vendor.city], ['SKU', 'ASH-' + p.id.toUpperCase()],
      ['Availability', p.stock ? `${p.stock} in stock` : 'Out of stock'], ['Warranty', ['electronics', 'gadgets', 'watches'].includes(p.category) ? '1 year, local' : '14-day returns']];
    return `<dl class="spec-list">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
  }
  if (tab === 'reviews') {
    const dist = ratingDistribution(p.rating);
    const mine = (S().ratings || {})[p.id] || 0;
    return `<div class="reviews">
      <div><div class="rating-big">${p.rating}</div>${stars(p.rating)}<p class="muted small">${moneyFmt.format(p.reviews)} verified ratings</p>
        <div class="rbars">${dist.map((pct, i) => `<div class="rbar"><span>${5 - i}★</span><div class="rbar-track"><span style="--w:${pct}%;--i:${i}"></span></div><span>${pct}%</span></div>`).join('')}</div></div>
      <div class="rate-box"><h3>Rate this product</h3><p class="muted small">Bought it? Tell other shoppers how it went.</p>
        <div class="rate" id="rateStars" data-id="${p.id}" data-value="${mine}" role="radiogroup" aria-label="Your rating">
          ${[1, 2, 3, 4, 5].map(n => `<button data-action="rateProduct" data-n="${n}" class="${n <= mine ? 'lit' : ''}" aria-label="${n} star${n > 1 ? 's' : ''}">${icon('star')}</button>`).join('')}
        </div>
        <div class="rate-label" id="rateLabel">${mine ? `You rated this ${mine}/5` : 'Tap a star'}</div></div>
    </div>`;
  }
  return `<div class="acc">
    ${[['Delivery times', `Cairo & Giza: 1–2 business days. Other governorates: 2–4 business days. Orders over ${money(1000)} ship free; otherwise delivery is ${money(45)}.`],
       ['Returns & exchanges', 'Return unused items within 14 days in their original packaging. Refunds go back to your original payment method within 5 business days.'],
       ['Payment options', 'Pay cash on delivery, or by Visa, Mastercard or Meeza at checkout. Vouchers are applied before payment.']]
      .map(([q, a], i) => `<details class="anim" ${i ? '' : 'open'}><summary>${q}${icon('chevron-down')}</summary><div class="acc-body"><p>${a}</p></div></details>`).join('')}
  </div>`;
}

/* ---------- Quick view (modal) ---------- */
function quickView(id) {
  const p = getProduct(id);
  trackVisit(id);
  const price = effectivePrice(p), ref = referencePrice(p);
  openModal(`
    <div class="qv">
      ${productThumb(p, 'lg')}
      <div class="qv-info">
        <div class="pcard-vendor">${esc(getVendor(p.vendorId).name)}</div>
        <h2>${esc(p.title)}</h2>
        <div class="pcard-rating">${stars(p.rating)}<span>${p.rating} (${moneyFmt.format(p.reviews)})</span></div>
        <div class="pdp-price"><strong>${money(price)}</strong>${ref ? `<s>${money(ref)}</s>` : ''}</div>
        <p class="muted">${esc(p.description)}</p>
        <div class="qv-actions">
          ${addBtnMarkup(p, 'btn-primary')}
          <a href="product.html?id=${p.id}" class="btn btn-ghost" data-action="closeModalNav">Full details ${icon('arrow-right')}</a>
        </div>
      </div>
    </div>`, { size: 'lg', onClose: refreshRecentBlock });
}

/* ---------- Cart drawer ----------
   renderCartDrawer() draws it; syncCartDrawer() patches numbers in place so
   quantity changes and removals can animate instead of re-rendering. */
function cartLineMarkup(l) {
  return `<div class="cart-line" data-id="${l.productId}">
      ${productThumb(l.product, 'sm')}
      <div class="cart-line-info">
        <a href="product.html?id=${l.productId}" data-action="closeDrawerNav">${esc(l.product.title)}</a>
        <div class="muted small">${money(effectivePrice(l.product))} each</div>
        <div class="cart-line-row">
          <div class="stepper stepper-sm"><button data-action="qty" data-id="${l.productId}" data-d="-1" aria-label="Decrease">${icon('minus')}</button><span class="qty-val">${l.qty}</span><button data-action="qty" data-id="${l.productId}" data-d="1" aria-label="Increase">${icon('plus')}</button></div>
          <button class="link small" data-action="removeLine" data-id="${l.productId}">Remove</button>
        </div>
      </div>
      <strong class="cart-line-total">${money(effectivePrice(l.product) * l.qty)}</strong>
    </div>`;
}

function freeShipMeter(t) {
  const left = 1000 - (t.subtotal - t.discount);
  const pct = Math.min(100, ((t.subtotal - t.discount) / 1000) * 100);
  return `<div class="free-ship">${left > 0 ? `Add <b>${money(left)}</b> more for free delivery` : `${icon('truck')} You’ve unlocked <b>free delivery</b>`}
    <div class="free-ship-track"><span style="width:${pct}%"></span></div></div>`;
}

function renderCartDrawer() {
  const lines = cartLines();
  const t = cartTotals();
  const body = $('#cartDrawer .drawer-body');
  const foot = $('#cartDrawer .drawer-foot');
  $('#cartDrawer .drawer-title').textContent = `Your cart (${cartCount()})`;
  if (!lines.length) {
    body.innerHTML = emptyState('cart', 'Your cart is empty', 'Add something you love — it’ll wait here for you.', '<a href="shop.html" class="btn btn-primary" data-action="closeDrawerNav">Start shopping</a>');
    foot.innerHTML = '';
    return;
  }
  body.innerHTML = lines.map(cartLineMarkup).join('');
  renderCartFoot(foot, t);
}

function renderCartFoot(foot, t) {
  foot.dataset.voucher = S().appliedVoucher || '';
  foot.innerHTML = `
    <div id="freeShip">${freeShipMeter(t)}</div>
    ${voucherBox()}
    <div id="drawerTotals">${totalsTable(t)}</div>
    <a href="checkout.html" class="btn btn-primary btn-block btn-lg" data-action="closeDrawerNav">Checkout ${icon('arrow-right')}</a>`;
  bindVoucherForm(foot);
}

function syncCartDrawer() {
  const drawer = $('#cartDrawer');
  const body = $('.drawer-body', drawer), foot = $('.drawer-foot', drawer);
  const lines = cartLines();
  const rows = $$('.cart-line', body);
  const ids = lines.map(l => l.productId);
  const needsFull = !lines.length || !rows.length || ids.some(id => !rows.find(r => r.dataset.id === id));
  if (needsFull) return renderCartDrawer();

  rows.forEach(r => { if (!ids.includes(r.dataset.id) && !r.classList.contains('collapsing')) r.remove(); });
  lines.forEach(l => {
    const row = rows.find(r => r.dataset.id === l.productId);
    const q = $('.qty-val', row);
    const old = +q.textContent;
    if (old !== l.qty) {
      q.textContent = l.qty;
      q.classList.remove('flip-up', 'flip-down'); void q.offsetWidth;
      q.classList.add(l.qty > old ? 'flip-up' : 'flip-down');
      const total = $('.cart-line-total', row);
      total.textContent = money(effectivePrice(l.product) * l.qty);
      total.classList.remove('pulse'); void total.offsetWidth; total.classList.add('pulse');
    }
  });
  $('.drawer-title', drawer).textContent = `Your cart (${cartCount()})`;
  const t = cartTotals();
  if ((foot.dataset.voucher || '') !== (S().appliedVoucher || '')) return renderCartFoot(foot, t);
  $('#freeShip').innerHTML = freeShipMeter(t);
  $('#drawerTotals').innerHTML = totalsTable(t);
  $('#drawerTotals .grand dd')?.classList.add('pulse');
}

// Collapse a cart row smoothly, then remove it from state.
function collapseCartLine(productId) {
  const row = $(`#cartDrawer .cart-line[data-id="${productId}"]`);
  if (!row || prefersReducedMotion()) { removeFromCart(productId); return; }
  if (row.classList.contains('collapsing')) return;
  row.style.height = row.offsetHeight + 'px';
  void row.offsetHeight;
  row.classList.add('collapsing');
  row.style.height = '0px';
  let done = false;
  const finish = () => { if (done) return; done = true; row.remove(); removeFromCart(productId); };
  row.addEventListener('transitionend', e => { if (e.propertyName === 'height') finish(); });
  setTimeout(finish, 450);
}

function voucherBox() {
  const applied = S().appliedVoucher;
  if (applied) {
    const res = evaluateVoucher(applied);
    return `<div class="voucher-applied ${res.ok ? '' : 'invalid'}"><span>${icon('tag')} <b>${esc(applied)}</b> ${res.ok ? 'applied' : '— ' + esc(res.message)}</span><button class="link small" data-action="removeVoucher">Remove</button></div>`;
  }
  return `<form class="voucher-form"><input name="code" placeholder="Voucher or offer code" autocomplete="off" aria-label="Voucher code"><button class="btn btn-dark btn-sm">Apply</button></form>
    <p class="voucher-msg small"></p>`;
}
function bindVoucherForm(root) {
  const form = $('.voucher-form', root);
  if (!form) return;
  form.addEventListener('submit', e => {
    e.preventDefault();
    const res = evaluateVoucher(form.code.value);
    const msg = $('.voucher-msg', root);
    if (!res.ok) { msg.textContent = res.message; msg.className = 'voucher-msg small error'; form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake'); return; }
    S().appliedVoucher = res.voucher.code; Store.save();
    toast(res.message, 'success');
  });
}
function totalsTable(t) {
  return `<dl class="totals">
    <div><dt>Subtotal</dt><dd>${money(t.subtotal)}</dd></div>
    ${t.discount ? `<div class="discount"><dt>Voucher discount</dt><dd>−${money(t.discount)}</dd></div>` : ''}
    <div><dt>Shipping</dt><dd>${t.shipping ? money(t.shipping) : 'Free'}</dd></div>
    <div class="grand"><dt>Total</dt><dd>${money(t.total)}</dd></div>
  </dl>`;
}

/* ---------- Checkout ---------- */
function renderCheckout(app) {
  const user = currentCustomer();
  if (!user) {
    app.innerHTML = `<div class="narrow">${emptyState('lock', 'Sign in to check out', 'Your orders are saved to your account so you can track them later.',
      `<a href="login.html?next=checkout.html" class="btn btn-primary">Sign in</a> <a href="signup.html?next=checkout.html" class="btn btn-ghost">Create account</a>`)}</div>`;
    return;
  }
  const lines = cartLines();
  if (!lines.length) { app.innerHTML = `<div class="narrow">${emptyState('cart', 'Nothing to check out', 'Your cart is empty.', '<a href="index.html" class="btn btn-primary">Continue shopping</a>')}</div>`; return; }

  app.innerHTML = `
    <h1 class="page-title">Checkout</h1>
    <div class="checkout">
      <form id="checkoutForm" class="checkout-main" novalidate>
        <section class="panel">
          <h3><span class="step-num">1</span> Shipping details</h3>
          <div class="form-grid">
            ${floatField({ name: 'name', label: 'Full name', value: user.name, attrs: 'required autocomplete="name"' })}
            ${floatField({ name: 'phone', label: 'Phone (+20 …)', type: 'tel', value: user.phone || '', attrs: 'required autocomplete="tel"' })}
            ${floatField({ name: 'address', label: 'Street address', value: user.address || '', attrs: 'required autocomplete="street-address"', cls: 'span-2' })}
            ${floatSelect({ name: 'city', label: 'City', options: CITIES, value: user.city })}
            ${floatField({ name: 'notes', label: 'Delivery notes (optional)' })}
          </div>
        </section>
        <section class="panel">
          <h3><span class="step-num">2</span> Payment</h3>
          <div class="radio-cards">
            <label class="radio-card"><input type="radio" name="payment" value="Cash on delivery" checked>${icon('cash')}<span><b>Cash on delivery</b><small>Pay when your order arrives</small></span></label>
            <label class="radio-card"><input type="radio" name="payment" value="Card">${icon('card')}<span><b>Credit / debit card</b><small>Visa, Mastercard, Meeza (demo — no charge)</small></span></label>
          </div>
        </section>
      </form>
      <aside class="panel checkout-summary">
        <h3><span class="step-num">3</span> Review</h3>
        <div class="summary-lines">${lines.map(l => `<div class="summary-line">${productThumb(l.product, 'xs')}<span>${esc(l.product.title)} <em>× ${l.qty}</em></span><b>${money(effectivePrice(l.product) * l.qty)}</b></div>`).join('')}</div>
        <div id="checkoutVoucher">${voucherBox()}</div>
        <div id="checkoutTotals">${totalsTable(cartTotals())}</div>
        <button class="btn btn-primary btn-block btn-lg" data-action="placeOrder">Place order</button>
        <p class="muted small center">${icon('shield', 'inline-ic')} By placing your order you agree to Ashtry’s terms.</p>
      </aside>
    </div>`;
  bindVoucherForm($('#checkoutVoucher'));
  // live validation feedback once a field has been touched
  $$('#checkoutForm input[required]').forEach(inp => inp.addEventListener('blur', () => setFieldState(inp, inp.value.trim() ? 'valid' : 'invalid')));
}

/* ---------- Order history ---------- */
let ordersTab = 'all';
function renderOrders(app, params, query) {
  const user = currentCustomer();
  if (!user) {
    app.innerHTML = `<div class="narrow">${emptyState('package', 'Sign in to see your orders', 'Track deliveries and reorder favourites.', '<a href="login.html?next=orders.html" class="btn btn-primary">Sign in</a>')}</div>`;
    return;
  }
  const mine = S().orders.filter(o => o.customerEmail === user.email);
  const active = o => !['Delivered', 'Cancelled'].includes(o.status);
  const list = ordersTab === 'active' ? mine.filter(active) : ordersTab === 'past' ? mine.filter(o => !active(o)) : mine;

  app.innerHTML = `
    <div class="page-head"><div><h1 class="page-title">Orders ordered before</h1><p class="muted">${mine.length} orders · ${mine.filter(active).length} on the way</p></div></div>
    <div class="tabs" id="orderTabs">
      ${[['all', 'All orders'], ['active', 'Active'], ['past', 'Past']].map(([k, l]) => `<button class="tab ${ordersTab === k ? 'active' : ''}" data-action="ordersTab" data-tab="${k}">${l}</button>`).join('')}
      <span class="tab-indicator"></span>
    </div>
    <div class="order-list stagger-in">
      ${list.length ? list.map(o => orderCard(o, o.id === query.new)).join('') : emptyState('inbox', 'No orders here', 'When you place an order it shows up here.', '<a href="index.html" class="btn btn-primary">Shop now</a>')}
    </div>`;
  $$('.order-list > *').forEach((c, i) => c.style.setProperty('--i', Math.min(i, 8)));
  requestAnimationFrame(() => syncTabIndicator($('#orderTabs')));
}

function orderProgress(o) {
  if (o.status === 'Cancelled') return `<div class="progress cancelled">This order was cancelled.</div>`;
  const idx = ORDER_FLOW.indexOf(o.status);
  return `<div class="progress" style="--p:${idx / (ORDER_FLOW.length - 1)}">
    <div class="progress-bar"><span></span></div>
    <ol>${ORDER_FLOW.map((s, i) => `<li class="${i <= idx ? 'done' : ''}">${s}</li>`).join('')}</ol>
  </div>`;
}

function orderCard(o, highlight) {
  return `
  <article class="order-card ${highlight ? 'highlight' : ''}">
    <header>
      <div><div class="muted small">Order placed</div><b>${fmtDate(o.date)}</b></div>
      <div><div class="muted small">Total</div><b>${money(o.total)}</b></div>
      <div class="hide-sm" style="flex-direction:column"><div class="muted small">Ship to</div><b>${esc(o.customerName)}</b></div>
      <div class="order-id"><div class="muted small">#${o.id}</div>${statusBadge(o.status)}</div>
    </header>
    ${orderProgress(o)}
    <div class="order-items">${o.items.map(it => {
      const p = getProduct(it.productId) || { emoji: it.emoji, tone: 0 };
      return `<div class="order-item">${productThumb(p, 'sm')}<div><a href="product.html?id=${it.productId}">${esc(it.title)}</a><div class="muted small">Qty ${it.qty} · ${money(it.price)}</div></div>
        <button class="btn btn-sm btn-ghost" data-action="buyAgain" data-id="${it.productId}">Buy again</button></div>`;
    }).join('')}</div>
    <div class="order-card-foot"><a href="order.html?id=${encodeURIComponent(o.id)}" class="u-link">View order & tracking</a></div>
    <details class="order-details anim">
      <summary>Quick details ${icon('chevron-down')}</summary>
      <div class="acc-body"><div class="order-details-grid">
        <div><h4>Payment</h4><p>${esc(o.payment)}</p>${o.voucher ? `<p class="muted small">Voucher ${esc(o.voucher)} · −${money(o.discount)}</p>` : ''}
          <dl class="totals small"><div><dt>Items</dt><dd>${money(o.subtotal)}</dd></div>${o.discount ? `<div class="discount"><dt>Discount</dt><dd>−${money(o.discount)}</dd></div>` : ''}<div><dt>Shipping</dt><dd>${o.shipping ? money(o.shipping) : 'Free'}</dd></div><div class="grand"><dt>Total</dt><dd>${money(o.total)}</dd></div></dl></div>
        <div><h4>Tracking</h4><ul class="timeline">${[...o.tracking].reverse().map(t => `<li><b>${esc(t.status)}</b><span class="muted small">${fmtDateTime(t.at)}</span></li>`).join('')}</ul></div>
      </div></div>
    </details>
  </article>`;
}

/* ---------- Actions ---------- */
let pdpQty = 1;
Object.assign(Actions, {
  add(el) {
    addToCart(el.dataset.id);
    flyToCart(sourcePhotoFor(el));
    btnSuccess(el);
    toast(`Added “${getProduct(el.dataset.id).title}” to your cart`, 'success', 2400);
  },
  wish(el) {
    const on = toggleWishlist(el.dataset.id);
    $$(`.wish[data-id="${el.dataset.id}"]`).forEach(w => { w.classList.toggle('on', on); w.setAttribute('aria-pressed', on); });
    if (PAGE === 'wishlist' && !on) setTimeout(route, 350);
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    setTimeout(() => el.classList.remove('pop'), 500);
    toast(on ? 'Saved to your wishlist' : 'Removed from wishlist', on ? 'success' : 'info', 2200);
  },
  quickView: el => quickView(el.dataset.id),
  closeModalNav(el) { closeModal(); navigate(el.getAttribute('href')); },
  closeDrawerNav(el) { closeDrawer(); navigate(el.getAttribute('href')); },
  clearRecent() { S().recent = []; Store.save(); refreshRecentBlock(); },
  qty(el) {
    const line = S().cart.find(l => l.productId === el.dataset.id);
    if (!line) return;
    const next = line.qty + +el.dataset.d;
    if (next <= 0) return collapseCartLine(el.dataset.id);
    if (next > getProduct(line.productId).stock) return toast('That’s all the stock we have', 'info');
    setCartQty(el.dataset.id, next);
  },
  removeLine: el => { collapseCartLine(el.dataset.id); toast('Removed from cart', 'info', 2000); },
  removeVoucher() { S().appliedVoucher = null; Store.save(); },
  pdpQty(el) {
    const p = getProduct(pageParam('id'));
    const next = Math.max(1, Math.min(p.stock, pdpQty + +el.dataset.d));
    if (next === pdpQty) return;
    const span = $('#pdpQty span');
    span.textContent = next;
    span.classList.remove('flip-up', 'flip-down'); void span.offsetWidth;
    span.classList.add(next > pdpQty ? 'flip-up' : 'flip-down');
    pdpQty = next;
  },
  pdpAdd(el) { addToCart(el.dataset.id, pdpQty); flyToCart(sourcePhotoFor(el)); btnSuccess(el); toast(`Added ${pdpQty} to cart`, 'success'); },
  buyNow(el) { addToCart(el.dataset.id, pdpQty); navigate('checkout.html'); },
  buyAgain(el) { addToCart(el.dataset.id); flyToCart(sourcePhotoFor(el)); btnSuccess(el); toast('Added to cart', 'success'); },
  pdpTab(el, e, silentScroll) {
    const p = getProduct(pageParam('id'));
    $$('#pdpTabBar .tab').forEach(t => { t.classList.toggle('active', t === el); t.setAttribute('aria-selected', t === el); });
    syncTabIndicator($('#pdpTabBar'));
    const panel = $('#pdpPanel');
    panel.classList.remove('tab-panel', 'in'); void panel.offsetWidth;
    panel.innerHTML = pdpPanel(p, el.dataset.tab);
    panel.classList.add('tab-panel');
    requestAnimationFrame(() => requestAnimationFrame(() => panel.classList.add('in')));
  },
  pdpReviews() {
    const tab = $('#pdpTabBar .tab[data-tab="reviews"]');
    Actions.pdpTab(tab);
    $('#pdpTabs').scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
  },
  rateProduct(el) {
    const box = $('#rateStars');
    const n = +el.dataset.n;
    S().ratings = { ...(S().ratings || {}), [box.dataset.id]: n }; Store.save();   // API: POST /products/:id/ratings
    box.dataset.value = n;
    $$('button', box).forEach((b, i) => { b.classList.toggle('lit', i < n); });
    $('#rateLabel').textContent = `You rated this ${n}/5 — thank you!`;
    toast('Thanks for rating!', 'success', 2200);
  },
  toggleFilters: () => $('#filters')?.classList.toggle('open'),
  setRating(el) {
    shopFilters.minRating = +el.dataset.r;
    $$('.chip[data-action="setRating"]').forEach(c => c.classList.toggle('active', c === el));
    updateShopGrid();
  },
  resetFilters() {
    Object.assign(shopFilters, { maxPrice: Infinity, minRating: 0, offersOnly: false, inStock: false, sort: 'featured' });
    navigate('shop.html');
  },
  ordersTab(el) { ordersTab = el.dataset.tab; route(); },
  shopMore() { shopLimit += PAGE_SIZE; updateShopGrid({ more: true }); },
  featTab(el) {
    if (featTab === el.dataset.tab) return;
    featTab = el.dataset.tab;
    $$('#featuredSection .text-tabs button').forEach(b => b.classList.toggle('active', b === el));
    $('#featNote').textContent = featTab === 'foryou' ? 'Suggested based on recently visited products' : '';
    flipRender($('#featGrid'), featuredGridHtml());
  },
  galleryPick(el) { showGalleryPhoto(+el.dataset.n); },
  placeOrder() {
    const form = $('#checkoutForm');
    const data = formData(form);
    const missing = ['name', 'phone', 'address'].filter(k => !data[k]?.trim());
    ['name', 'phone', 'address'].forEach(k => setFieldState(form[k], missing.includes(k) ? 'invalid' : 'valid'));
    if (missing.length) { toast('Please complete your shipping details', 'error'); form[missing[0]].focus(); return; }
    const order = placeOrder(data);
    openModal(`<div class="success">
      <div class="success-check"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-15"/></svg></div>
      <h2>Order placed!</h2><p class="muted">Order <b>#${order.id}</b> · ${money(order.total)}<br>We’ll notify you as it moves.</p>
      <a href="order.html?id=${order.id}" class="btn btn-primary" data-action="closeModalNav">Track my order</a>
    </div>`, { size: 'sm' });
  },
});
