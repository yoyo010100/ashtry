/* =========================================================================
   Ashtry — category menu
   Every category in the red strip opens its own big panel:
     left   · name, counts, shop by brand, shop by price, "Shop all"
     middle · product tabs (Best sellers · Top rated · Deals · New) with 8 picks
     right  · promo card with the category's cover and best discount
   Mouse: hover opens (with a short intent delay), moving across categories
   swaps the panel, leaving the header closes it, clicking goes to the shop.
   Touch & keyboard: the first tap/Enter opens the panel, a second one on the
   same category opens the shop. Escape closes and returns focus.
   BACKEND: GET /categories/:id/menu → { brands, priceBands, tabs: { best, top, deals, new } }
   ========================================================================= */

const catMenu = { open: null, tab: 'best', timer: null };
const CM_TABS = [['best', 'Best sellers'], ['top', 'Top rated'], ['deals', 'Deals'], ['new', 'New in']];
const CM_PRICE_STEPS = [500, 1000, 2500, 5000, 10000, 25000, 50000];

function cmProducts(catId, tab) {
  const list = visibleProducts().filter(p => p.category === catId && p.stock);
  if (tab === 'deals') return list.filter(p => offPct(p) > 0).sort((a, b) => offPct(b) - offPct(a));
  if (tab === 'top') return [...list].sort((a, b) => b.rating - a.rating || b.reviews - a.reviews);
  if (tab === 'new') return [...list].sort((a, b) => (+b.id.replace(/\D/g, '') || 0) - (+a.id.replace(/\D/g, '') || 0));
  return [...list].sort((a, b) => (b.reviews || 0) - (a.reviews || 0));
}

function cmCard(p, i) {
  const off = offPct(p);
  return `<a href="product.html?id=${p.id}" class="cm-card" style="--i:${i}">
    <span class="cm-thumb">${productThumb(p, 'sm')}${off ? `<i class="cm-off">−${off}%</i>` : ''}</span>
    <span class="cm-name">${esc(p.title)}</span>
    <span class="cm-meta"><b class="${off ? 'sale' : ''}">${money(effectivePrice(p))}</b><small>${icon('star')}${p.rating}</small></span>
  </a>`;
}

function cmGridHtml(catId, tab) {
  const items = cmProducts(catId, tab).slice(0, 8);
  return items.length
    ? items.map(cmCard).join('')
    : `<p class="cm-empty">${tab === 'deals' ? 'No deals in this category right now — check back soon.' : 'Nothing here yet.'}</p>`;
}

function renderCatMenu(catId) {
  const cat = getCategory(catId);
  const all = visibleProducts().filter(p => p.category === catId);
  const vendors = new Set(all.map(p => p.vendorId)).size;
  const brandCounts = {};
  all.forEach(p => { if (p.brand) brandCounts[p.brand] = (brandCounts[p.brand] || 0) + 1; });
  const brands = Object.entries(brandCounts).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const prices = all.map(effectivePrice);
  const lo = Math.min(...prices), hi = Math.max(...prices);
  const bands = CM_PRICE_STEPS.filter(v => v > lo && v < hi).slice(0, 4);
  const best = Math.max(0, ...all.map(offPct));
  const dealsCount = all.filter(p => offPct(p) > 0).length;
  const cover = categoryCover(catId) || all[0];
  if (catMenu.tab === 'deals' && !dealsCount) catMenu.tab = 'best';

  $('#catMenu').innerHTML = `<div class="cm-inner" data-cat="${catId}">
    <aside class="cm-side">
      <div class="cm-title"><span class="cm-ic">${categoryIcon(catId)}</span><div><h3>${esc(cat.name)}</h3><p>${all.length} products · ${vendors} vendor${vendors === 1 ? '' : 's'}</p></div></div>
      ${brands.length ? `<h4>Shop by brand</h4><div class="cm-brands">${brands.map(([b, n], i) => `<a href="${shopHref(catId, b)}" style="--i:${i}">${esc(b)}<small>${n}</small></a>`).join('')}</div>` : ''}
      ${bands.length ? `<h4>Shop by price</h4><div class="cm-prices">${bands.map((v, i) => `<a href="shop.html?cat=${catId}&max=${v}" style="--i:${i}">Under ${money(v)}</a>`).join('')}<a href="shop.html?cat=${catId}&sort=price-desc" style="--i:${bands.length}">Premium picks</a></div>` : ''}
      <a href="shop.html?cat=${catId}" class="btn btn-primary cm-all">Shop all ${esc(cat.name)} ${icon('arrow-right')}</a>
    </aside>
    <section class="cm-main" aria-label="${esc(cat.name)} products">
      <div class="cm-tabs" role="tablist">
        ${CM_TABS.map(([k, l]) => `<button role="tab" data-action="cmTab" data-tab="${k}" class="${catMenu.tab === k ? 'active' : ''}" aria-selected="${catMenu.tab === k}" ${k === 'deals' && !dealsCount ? 'disabled' : ''}>${l}${k === 'deals' && dealsCount ? `<i>${dealsCount}</i>` : ''}</button>`).join('')}
        <span class="tab-indicator"></span>
      </div>
      <div class="cm-grid" id="cmGrid">${cmGridHtml(catId, catMenu.tab)}</div>
    </section>
    <a href="shop.html?cat=${catId}${best ? '&offers=1' : ''}" class="cm-promo">
      <span class="cm-promo-img">${cover ? productThumb(cover, 'xl') : ''}</span>
      <span class="cm-promo-copy">
        ${sticker(best ? `Up to ${best}% off` : 'New arrivals', best ? 'red' : 'black')}
        <b>${esc(cat.name)} week</b>
        <span class="u-link">${best ? 'Shop the offers' : 'Shop now'}</span>
      </span>
    </a>
  </div>`;
  requestAnimationFrame(() => syncTabIndicator($('#catMenu .cm-tabs')));
}

function openCatMenu(catId, { focus = false } = {}) {
  const header = $('#siteHeader');
  if (typeof setMega === 'function') setMega(false);
  closeSearch?.();
  const swapping = catMenu.open && catMenu.open !== catId;
  if (catMenu.open !== catId) { catMenu.tab = 'best'; renderCatMenu(catId); }
  catMenu.open = catId;
  header.classList.add('cat-open');
  header.classList.remove('is-down');
  const menu = $('#catMenu');
  menu.classList.toggle('swap', !!swapping);
  if (swapping) { void menu.offsetWidth; }
  menu.setAttribute('aria-hidden', 'false');
  $$('#catnav a[data-cat]').forEach(a => {
    const on = a.dataset.cat === catId;
    a.classList.toggle('menu-on', on);
    a.setAttribute('aria-expanded', String(on));
  });
  moveCatInd($(`#catnav a[data-cat="${catId}"]`));
  if (focus) setTimeout(() => $('#catMenu .cm-tabs button.active')?.focus({ preventScroll: true }), 60);
}

function closeCatMenu({ returnFocus = false } = {}) {
  if (!catMenu.open) return;
  const link = $(`#catnav a[data-cat="${catMenu.open}"]`);
  catMenu.open = null;
  $('#siteHeader').classList.remove('cat-open');
  $('#catMenu').setAttribute('aria-hidden', 'true');
  $$('#catnav a[data-cat]').forEach(a => { a.classList.remove('menu-on'); a.setAttribute('aria-expanded', 'false'); });
  moveCatInd($('#catnav a.active'));
  if (returnFocus) link?.focus();
}

/* Sliding underline that follows the pointer along the strip */
function moveCatInd(el) {
  const ind = $('#catnav .catnav-ind');
  if (!ind) return;
  if (!el) { ind.style.opacity = '0'; return; }
  ind.style.opacity = '1';
  ind.style.width = `${el.offsetWidth - 20}px`;
  ind.style.transform = `translateX(${el.offsetLeft + 10}px)`;
}

function initCatMenu() {
  const header = $('#siteHeader');
  const nav = $('#catnav');
  if (!nav || !$('#catMenu')) return;
  const hoverable = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
  const schedule = (fn, ms) => { clearTimeout(catMenu.timer); catMenu.timer = setTimeout(fn, ms); };

  nav.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse') return;
    const a = e.target.closest('a, .mega-trigger');
    if (a) moveCatInd(a);
    const link = e.target.closest('a[data-cat]');
    if (link && hoverable()) schedule(() => openCatMenu(link.dataset.cat), catMenu.open ? 60 : 140);
    else if (!link && catMenu.open) schedule(closeCatMenu, 220);
  });
  nav.addEventListener('pointerleave', e => {
    if (e.pointerType !== 'mouse') return;
    if (!catMenu.open) moveCatInd($('#catnav a.active'));
  });
  $('#catMenu').addEventListener('pointerover', () => clearTimeout(catMenu.timer));
  header.addEventListener('pointerover', e => {
    if (e.pointerType === 'mouse' && catMenu.open && !e.target.closest('#catnav, #catMenu')) schedule(closeCatMenu, 220);
  });
  header.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && catMenu.open) schedule(closeCatMenu, 260); });

  // Click / tap / Enter: first one opens, a second one on the same category goes to the shop
  nav.addEventListener('click', e => {
    const link = e.target.closest('a[data-cat]');
    if (!link || e.metaKey || e.ctrlKey || e.shiftKey) return;
    if (catMenu.open === link.dataset.cat) return;   // already showing → follow the link to the shop
    e.preventDefault();
    clearTimeout(catMenu.timer);
    openCatMenu(link.dataset.cat, { focus: e.detail === 0 });
  });

  document.addEventListener('keydown', e => { if (e.key === 'Escape' && catMenu.open) closeCatMenu({ returnFocus: true }); });
  document.addEventListener('click', e => { if (catMenu.open && !e.target.closest('#catnav, #catMenu')) closeCatMenu(); });
  nav.querySelector('.catnav-inner')?.addEventListener('scroll', () => moveCatInd(catMenu.open ? $(`#catnav a[data-cat="${catMenu.open}"]`) : $('#catnav a.active')), { passive: true });
  window.addEventListener('resize', () => { if (catMenu.open) syncTabIndicator($('#catMenu .cm-tabs')); moveCatInd(catMenu.open ? $(`#catnav a[data-cat="${catMenu.open}"]`) : $('#catnav a.active')); });
  requestAnimationFrame(() => moveCatInd($('#catnav a.active')));
}

Object.assign(Actions, {
  cmTab(el) {
    if (el.disabled || el.classList.contains('active')) return;
    catMenu.tab = el.dataset.tab;
    $$('#catMenu .cm-tabs button').forEach(b => { const on = b === el; b.classList.toggle('active', on); b.setAttribute('aria-selected', String(on)); });
    syncTabIndicator($('#catMenu .cm-tabs'));
    const grid = $('#cmGrid');
    grid.classList.add('out');
    setTimeout(() => { grid.innerHTML = cmGridHtml(catMenu.open, catMenu.tab); grid.classList.remove('out'); }, 140);
  },
});
