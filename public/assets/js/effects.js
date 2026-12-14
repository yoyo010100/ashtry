/* =========================================================================
   Ashtry — motion & interaction layer (vanilla, no libraries)
   1. Theme (light / dark / system)          7. Mobile navigation drawer
   2. Button ripple                          8. Accordions (<details class="anim">)
   3. Product card: second photo on hover    9. FLIP grid reflow
   4. Scroll: header hide/reveal, progress,  10. Star-rating hover
      to-top, hero parallax                  11. Image blur-up
   5. Newsletter                             12. Page loader + afterRoute hook
   6. Search panel + suggestions, mega menu
   Everything respects prefers-reduced-motion.
   ========================================================================= */

const EASE_OUT = 'cubic-bezier(.22, 1, .36, 1)';
const finePointer = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const isDesktop = () => window.matchMedia('(min-width: 1024px)').matches;

/* ---------- 1. Theme ---------- */
const THEME_KEY = 'ashtry.theme';
function currentTheme() {
  return document.documentElement.dataset.theme || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
}
function setTheme(theme) {
  const html = document.documentElement;
  html.classList.add('theme-anim');
  html.dataset.theme = theme;
  try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* private mode */ }
  $('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0B0D10' : '#D71920');
  setTimeout(() => html.classList.remove('theme-anim'), 420);
}
Object.assign(Actions, {
  toggleTheme() {
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    setTheme(next);
    if (document.body.classList.contains('nav-open')) renderNavDrawer();
    toast(`${next === 'dark' ? 'Dark' : 'Light'} mode on`, 'info', 1600);
  },
  toTop() { SmoothScroll.to(0); },
});

/* ---------- 2. Ripple on primary / dark buttons ---------- */
document.addEventListener('pointerdown', e => {
  const btn = e.target.closest('.btn-primary, .btn-dark, .search-submit');
  if (!btn || btn.disabled || prefersReducedMotion()) return;
  const r = btn.getBoundingClientRect();
  const size = Math.max(r.width, r.height) * 2.2;
  const dot = document.createElement('span');
  dot.className = 'ripple';
  dot.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
  btn.appendChild(dot);
  dot.addEventListener('animationend', () => dot.remove());
});

/* ---------- 3. Product card: load the second photo on first hover ----------
   The alternate angle is only fetched when someone actually hovers a card,
   then CSS crossfades to it. */
document.addEventListener('pointerover', e => {
  if (e.pointerType !== 'mouse') return;
  const alt = e.target.closest('.pcard')?.querySelector('img.thumb-alt[data-src]');
  if (!alt) return;
  alt.src = alt.dataset.src;
  alt.removeAttribute('data-src');
});

/* ---------- 4. Scroll effects ---------- */
let lastScrollY = 0, scrollTicking = false;
function onScrollFrame() {
  const y = window.scrollY;
  const header = $('#siteHeader');
  if (y > 40) header.classList.add('is-scrolled');
  else if (y < 8) header.classList.remove('is-scrolled');
  if (Math.abs(y - lastScrollY) > 6) header.classList.toggle('is-down', y > lastScrollY && y > 320);   // hide on scroll down, reveal on scroll up
  lastScrollY = y;

  const max = document.documentElement.scrollHeight - window.innerHeight;
  $('#scrollProgress').style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
  $('#toTop').classList.toggle('show', y > 700);

  if (!prefersReducedMotion()) {
    $$('.hero .parallax').forEach(el => { el.style.transform = `translate3d(0, ${Math.min(y, 900) * 0.08}px, 0)`; });
  }
  scrollTicking = false;
}
window.addEventListener('scroll', () => {
  if (!scrollTicking) { scrollTicking = true; requestAnimationFrame(onScrollFrame); }
}, { passive: true });

/* ---------- 5. Newsletter (footer) ----------
   BACKEND: POST /newsletter { email }. The demo keeps the list in localStorage. */
const NEWS_KEY = 'ashtry.newsletter';
function initNewsletter() {
  const form = $('#newsForm');
  if (!form) return;
  form.addEventListener('submit', e => {
    e.preventDefault();
    const email = form.email.value.trim();
    const msg = $('#newsMsg');
    if (!EMAIL_RE.test(email)) {
      msg.textContent = 'Please enter a valid email address.'; msg.className = 'news-msg error';
      form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake');
      return;
    }
    try {
      const list = JSON.parse(localStorage.getItem(NEWS_KEY) || '[]');
      if (!list.includes(email)) list.push(email);
      localStorage.setItem(NEWS_KEY, JSON.stringify(list));
    } catch (err) { /* storage unavailable */ }
    form.reset();
    msg.textContent = 'You’re on the list. Welcome to Ashtry.'; msg.className = 'news-msg';
  });
}

/* ---------- 6a. Search suggestions ---------- */
const SEARCH_KEY = 'ashtry.searches';
const getRecentSearches = () => { try { return JSON.parse(localStorage.getItem(SEARCH_KEY)) || []; } catch (e) { return []; } };
function rememberSearch(q) {
  if (!q) return;
  const list = [q, ...getRecentSearches().filter(x => x.toLowerCase() !== q.toLowerCase())].slice(0, 5);
  try { localStorage.setItem(SEARCH_KEY, JSON.stringify(list)); } catch (e) { /* ignore */ }
}
function highlight(text, q) {
  const i = text.toLowerCase().indexOf(q);
  if (!q || i < 0) return esc(text);
  return esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
}

const suggestState = { index: -1 };
function renderSuggest() {
  const input = $('#searchInput');
  const box = $('#searchSuggest');
  const q = input.value.trim().toLowerCase();
  const products = visibleProducts();
  const productItem = p => `<button type="button" class="sg-item" data-href="product.html?id=${p.id}" role="option">${productThumb(p, 'xs')}<span class="sg-main">${highlight(p.title, q)}</span><span class="sg-meta">${money(effectivePrice(p))}</span></button>`;
  let html = '';
  if (!q) {
    const recent = getRecentSearches();
    if (recent.length) html += `<div class="sg-label">Recent searches</div><div class="sg-chips">${recent.map(r => `<button type="button" class="chip" data-sg-q="${esc(r)}">${icon('clock')} ${esc(r)}</button>`).join('')}</div>`;
    html += `<div class="sg-label">Trending now</div>${[...products].sort((a, b) => b.reviews - a.reviews).slice(0, 5).map(productItem).join('')}`;
  } else {
    const cats = CATEGORIES.filter(c => c.name.toLowerCase().includes(q)).slice(0, 3);
    const matches = products.filter(p => p.title.toLowerCase().includes(q) || (p.brand || '').toLowerCase().includes(q) || getVendor(p.vendorId).name.toLowerCase().includes(q) || getCategory(p.category).name.toLowerCase().includes(q)).slice(0, 6);
    if (cats.length) html += `<div class="sg-label">Categories</div>${cats.map(c => `<button type="button" class="sg-item" data-href="shop.html?cat=${c.id}" role="option">${categoryIcon(c.id)}<span class="sg-main">${highlight(c.name, q)}</span><span class="sg-meta">${products.filter(p => p.category === c.id).length} items</span></button>`).join('')}`;
    if (matches.length) html += `<div class="sg-label">Products</div>${matches.map(productItem).join('')}`;
    if (!cats.length && !matches.length) html += `<div class="sg-empty">No matches for “${esc(input.value.trim())}”.</div>`;
    html += `<button type="button" class="sg-item" data-sg-q="${esc(input.value.trim())}" role="option">${icon('search')}<span class="sg-main">Search all of Ashtry for “${esc(input.value.trim())}”</span>${icon('arrow-right')}</button>`;
  }
  box.innerHTML = html;
  $$('.sg-item', box).forEach((el, i) => el.style.setProperty('--i', i));
  suggestState.index = -1;
  box.classList.add('open');
  input.setAttribute('aria-expanded', 'true');
}
function closeSuggest() {
  const box = $('#searchSuggest');
  if (!box?.classList.contains('open')) return;
  box.classList.remove('open');
  $('#searchInput').setAttribute('aria-expanded', 'false');
}
function moveSuggest(dir) {
  const items = $$('#searchSuggest .sg-item');
  if (!items.length) return;
  suggestState.index = (suggestState.index + dir + items.length) % items.length;
  items.forEach((el, i) => el.classList.toggle('active', i === suggestState.index));
  items[suggestState.index].scrollIntoView({ block: 'nearest' });
}
function pickSuggest(el) {
  closeSuggest();
  const input = $('#searchInput');
  if (el.dataset.href) { input.blur(); closeSearch(); navigate(el.dataset.href); return; }
  input.value = el.dataset.sgQ;
  $('#searchForm').requestSubmit();
}
function openSearch() {
  const header = $('#siteHeader');
  if (header.classList.contains('search-open')) return;
  setMega(false);
  header.classList.add('search-open');
  $('#searchToggle').setAttribute('aria-expanded', 'true');
  setTimeout(() => $('#searchInput').focus({ preventScroll: true }), 60);
}
function closeSearch() {
  const header = $('#siteHeader');
  if (!header.classList.contains('search-open')) return;
  header.classList.remove('search-open');
  $('#searchToggle').setAttribute('aria-expanded', 'false');
  closeSuggest();
}
Object.assign(Actions, {
  toggleSearch() { $('#siteHeader').classList.contains('search-open') ? closeSearch() : openSearch(); },
});

function initSearch() {
  const input = $('#searchInput');
  const box = $('#searchSuggest');
  let t;
  input.addEventListener('focus', () => { openSearch(); renderSuggest(); });
  // Rotating hint, like "Search smart watch" in marketplace apps
  const hints = ['smart watch', 'air fryer', 'sneakers', 'perfume', 'headphones', 'iPhone', 'sunglasses', 'coffee'];
  let hi = 0;
  setInterval(() => {
    if (document.activeElement === input || input.value || document.hidden) return;
    hi = (hi + 1) % hints.length;
    input.placeholder = `Search ${hints[hi]}`;
  }, 2600);
  input.placeholder = `Search ${hints[0]}`;
  input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(renderSuggest, 70); });
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (!box.classList.contains('open')) renderSuggest(); moveSuggest(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); moveSuggest(-1); }
    else if (e.key === 'Enter' && suggestState.index >= 0) { e.preventDefault(); pickSuggest($$('#searchSuggest .sg-item')[suggestState.index]); }
    else if (e.key === 'Escape') { closeSearch(); input.blur(); }
  });
  box.addEventListener('mousedown', e => e.preventDefault()); // keep focus while clicking
  box.addEventListener('click', e => { const el = e.target.closest('[data-href], [data-sg-q]'); if (el) pickSuggest(el); });
  document.addEventListener('click', e => { if (!e.target.closest('#searchPanel')) closeSearch(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSearch(); });
}

/* ---------- 6b. Mega menu (≥1024px) ---------- */
let megaTimer;
function renderMega() {
  const products = visibleProducts();
  const tiles = S().promotions.spotlight.slice(0, 2).map(getCategory).filter(Boolean);
  $('#megaMenu').innerHTML = `<div class="mega-inner">
    <div><p class="eyebrow">Shop by category</p>
      <div class="mega-cats">
        <a href="shop.html" class="mega-cat" style="--i:0"><b>Shop all</b><small>${products.length}</small></a>
        ${CATEGORIES.map((c, i) => `<a href="shop.html?cat=${c.id}" class="mega-cat" style="--i:${i + 1}"><b>${esc(c.name)}</b><small>${products.filter(p => p.category === c.id).length}</small></a>`).join('')}
      </div></div>
    <div class="mega-tiles">${tiles.map(c => {
      const cover = categoryCover(c.id);
      return cover ? `<a href="shop.html?cat=${c.id}" class="mega-tile">${productThumb(cover)}<b>${esc(c.name)}</b></a>` : '';
    }).join('')}</div>
  </div>`;
}
function setMega(open) {
  const header = $('#siteHeader');
  if (open === header.classList.contains('mega-open')) return;
  if (open) { if (typeof closeCatMenu === 'function') closeCatMenu(); renderMega(); closeSearch(); header.classList.remove('is-down'); }
  header.classList.toggle('mega-open', open);
  $('#megaMenu').setAttribute('aria-hidden', String(!open));
  $('.mega-trigger')?.setAttribute('aria-expanded', String(open));
}
function initMega() {
  const header = $('#siteHeader');
  header.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse' || !isDesktop()) return;
    if (e.target.closest('.mega-trigger')) { clearTimeout(megaTimer); megaTimer = setTimeout(() => setMega(true), 90); }
    else if (e.target.closest('#megaMenu')) clearTimeout(megaTimer);
    else if (header.classList.contains('mega-open') && !e.target.closest('.catnav')) { clearTimeout(megaTimer); megaTimer = setTimeout(() => setMega(false), 160); }
  });
  header.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { clearTimeout(megaTimer); megaTimer = setTimeout(() => setMega(false), 180); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setMega(false); });
  document.addEventListener('click', e => { if (!e.target.closest('#siteHeader')) setMega(false); });
}
Object.assign(Actions, {
  megaToggle() {
    if (!isDesktop()) return openNav();
    setMega(!$('#siteHeader').classList.contains('mega-open'));
  },
});

/* ---------- 7. Mobile navigation drawer ---------- */
function renderNavDrawer() {
  const user = currentCustomer();
  const products = visibleProducts();
  const dark = currentTheme() === 'dark';
  let i = 0;
  const link = (href, ic, label, extra = '', cls = '') => `<a href="${href}" class="nd-link ${cls}" style="--i:${i++}">${icon(ic)}${label}${extra}</a>`;
  $('#navDrawer').innerHTML = `
    <div class="nd-head"><a href="index.html" class="logo" aria-label="Ashtry home"><img src="img/ashtry-logo-red.png" alt="ashtry.com" width="367" height="65"></a><button class="icon-btn" data-action="closeDrawer" aria-label="Close menu">${icon('x')}</button></div>
    <div class="nd-user">${user
      ? `<div class="avatar">${esc(user.name.split(' ').map(w => w[0]).slice(0, 2).join(''))}</div><div><b>Hello, ${esc(user.name.split(' ')[0])}</b><small>${esc(user.email)}</small></div>`
      : `<div class="avatar">${icon('user')}</div><div><b>Welcome to Ashtry</b><small><a href="login.html" class="link">Sign in</a> or <a href="signup.html" class="link">create an account</a></small></div>`}</div>
    <div class="nd-section"><h4>Shop</h4>
      ${link('deals.html', 'tag', 'Today’s deals', '', 'accent')}
      ${link('shop.html', 'grid', 'All products', `<small>${products.length}</small>`)}
      ${link('categories.html', 'grid', 'All categories')}
      ${link('cart.html', 'cart', 'Cart', `<small>${cartCount()}</small>`)}
    </div>
    <div class="nd-section"><h4>You</h4>
      ${link('user.html', 'user', 'Your account')}
      ${link('orders.html', 'package', 'Your orders')}
      ${link('wishlist.html', 'heart', 'Wishlist', `<small>${S().wishlist.length}</small>`)}
      ${link('help.html', 'shield', 'Help centre')}
    </div>
    <div class="nd-section"><h4>Categories</h4>
      ${CATEGORIES.map(c => link(`shop.html?cat=${c.id}`, CATEGORY_ICONS[c.id] || 'tag', esc(c.name), `<small>${products.filter(p => p.category === c.id).length}</small>`)).join('')}
    </div>
    <div class="nd-section"><h4>More</h4>
      <button class="nd-link" style="--i:${i++}" data-action="toggleTheme">${icon(dark ? 'sun' : 'moon')}${dark ? 'Light mode' : 'Dark mode'}</button>
      ${link('vendor.html', 'store', 'Sell on Ashtry')}
      ${user ? `<button class="nd-link" style="--i:${i++}" data-action="customerLogout">${icon('logout')}Sign out</button>` : ''}
    </div>`;
}

/* ---------- 8. Accordions: animate <details class="anim"> open/close ---------- */
document.addEventListener('click', e => {
  const summary = e.target.closest('details.anim > summary');
  if (!summary) return;
  const details = summary.parentElement;
  const body = details.querySelector(':scope > .acc-body');
  if (!body || prefersReducedMotion()) return;
  e.preventDefault();
  if (details.dataset.animating) return;
  details.dataset.animating = '1';
  if (details.open) {
    const anim = body.animate([{ height: body.offsetHeight + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 260, easing: EASE_OUT });
    anim.onfinish = () => { details.open = false; delete details.dataset.animating; };
  } else {
    details.open = true;
    const anim = body.animate([{ height: '0px', opacity: 0 }, { height: body.offsetHeight + 'px', opacity: 1 }], { duration: 320, easing: EASE_OUT });
    anim.onfinish = () => { delete details.dataset.animating; };
  }
});

/* ---------- 9. FLIP grid reflow (filters & sort) ---------- */
function flipRender(container, html) {
  const before = new Map($$('.pcard', container).map(el => [el.dataset.id, el.getBoundingClientRect()]));
  const fromSkeleton = !!container.querySelector('.card-skel');
  container.innerHTML = html;
  if (prefersReducedMotion()) return;
  const cards = $$('.pcard', container);
  if (fromSkeleton || !before.size) {
    cards.forEach((c, i) => c.animate([{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }],
      { duration: 520, delay: Math.min(i, 10) * 45, easing: EASE_OUT, fill: 'backwards' }));
    return;
  }
  cards.forEach(c => {
    const r0 = before.get(c.dataset.id);
    const r1 = c.getBoundingClientRect();
    if (r0) {
      const dx = r0.left - r1.left, dy = r0.top - r1.top;
      if (Math.abs(dx) + Math.abs(dy) > 1) c.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 480, easing: EASE_OUT });
    } else {
      c.animate([{ opacity: 0, transform: 'scale(.92)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 140, easing: EASE_OUT, fill: 'backwards' });
    }
  });
}

/* ---------- 10. Star-rating hover preview ---------- */
const RATE_WORDS = ['Poor', 'Fair', 'Good', 'Very good', 'Excellent'];
function paintRate(box, n, hovered = 0) {
  $$('button', box).forEach((b, i) => { b.classList.toggle('lit', i < n); b.classList.toggle('hovered', i === hovered - 1); });
}
document.addEventListener('pointerover', e => {
  const b = e.target.closest('.rate button');
  if (!b) return;
  const n = +b.dataset.n;
  paintRate(b.parentElement, n, n);
  const label = $('#rateLabel'); if (label) label.textContent = RATE_WORDS[n - 1];
});
document.addEventListener('pointerout', e => {
  const box = e.target.closest('.rate');
  if (!box || box.contains(e.relatedTarget)) return;
  const v = +box.dataset.value;
  paintRate(box, v);
  const label = $('#rateLabel'); if (label) label.textContent = v ? `You rated this ${v}/5` : 'Tap a star';
});

/* ---------- 11. Image blur-up: mark thumbs loaded (or failed → glyph fallback) ---------- */
document.addEventListener('load', e => {
  const img = e.target;
  if (img.tagName !== 'IMG') return;
  if (img.classList.contains('thumb-full')) img.closest('.thumb')?.classList.add('loaded');
  if (img.classList.contains('thumb-alt')) img.closest('.thumb')?.classList.add('has-alt');
}, true);
document.addEventListener('error', e => {
  const img = e.target;
  if (img.tagName !== 'IMG') return;
  if (img.classList.contains('thumb-alt')) { img.remove(); return; }
  if (img.classList.contains('thumb-full')) img.closest('.thumb')?.classList.add('failed');
  if (img.closest('.gthumb')) img.closest('.gthumb').hidden = true;
}, true);
let imgCheckQueued = false;
new MutationObserver(() => {
  if (imgCheckQueued) return;
  imgCheckQueued = true;
  requestAnimationFrame(() => {
    imgCheckQueued = false;
    $$('.thumb.has-img:not(.loaded):not(.failed) img.thumb-full').forEach(img => {
      if (img.complete) img.closest('.thumb').classList.add(img.naturalWidth ? 'loaded' : 'failed');
    });
  });
}).observe(document.body, { childList: true, subtree: true });

/* ---------- 12. Page loader + per-route hook ---------- */
function hidePageLoader() { document.body.classList.add('ready'); }

// Called by the router after every render
function afterRoute() {
  setMega(false);
  closeSearch();
  observeCounts($('#app'));
  onScrollFrame();
  motionAfterRoute();
}

function initEffects() {
  initSearch();
  initMega();
  initNewsletter();
  initMotion();
  hidePageLoader();
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
    if (!document.documentElement.dataset.theme && document.body.classList.contains('nav-open')) renderNavDrawer();
  });
}
