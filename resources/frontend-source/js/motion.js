/* =========================================================================
   Ashtry — motion layer (vanilla, no libraries)
   Sits on top of effects.js. Every effect is progressive: it switches off for
   touch-only devices where it makes no sense, and entirely under
   prefers-reduced-motion.

   1. Inertia scroll (wheel, desktop)      5. Fly-to-bag on add to cart
   2. Headline word reveals                6. Text roll on buttons & links
   3. Inner image parallax + hero drift    7. Page leave transition (see app.js)
   4. Magnetic buttons + "View" cursor
   ========================================================================= */

const canHover = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const motionOK = () => !prefersReducedMotion();

/* ---------- 1. Inertia scroll ----------
   Wheel input eases toward its target instead of jumping. Nested scroll areas
   (drawer, modal, search results), horizontal gestures, pinch-zoom and locked
   pages are left to the browser. Keyboard, scrollbar and anchor scrolling stay
   native and simply re-sync the target. */
const SmoothScroll = {
  enabled: false, target: 0, current: 0, raf: 0, last: 0,
  init() {
    if (!canHover() || !motionOK()) return;
    this.enabled = true;
    this.sync();
    window.addEventListener('wheel', e => this.onWheel(e), { passive: false });
    window.addEventListener('scroll', () => { if (!this.raf) this.sync(); }, { passive: true });
  },
  sync() { this.target = this.current = window.scrollY; },
  maxScroll() { return document.documentElement.scrollHeight - window.innerHeight; },
  scrollsInside(el, dy) {
    for (let n = el; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
      if (n.nodeType !== 1) continue;
      const oy = getComputedStyle(n).overflowY;
      if ((oy === 'auto' || oy === 'scroll') && n.scrollHeight > n.clientHeight + 1) {
        if ((dy < 0 && n.scrollTop > 0) || (dy > 0 && n.scrollTop + n.clientHeight < n.scrollHeight - 1)) return true;
      }
    }
    return false;
  },
  onWheel(e) {
    if (e.ctrlKey || e.defaultPrevented || document.body.classList.contains('no-scroll')) return;
    const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1);
    if (Math.abs(e.deltaX) > Math.abs(dy) || this.scrollsInside(e.target, dy)) return;
    e.preventDefault();
    if (!this.raf) this.sync();
    this.target = Math.max(0, Math.min(this.maxScroll(), this.target + dy));
    this.start();
  },
  to(y) {
    if (!this.enabled) return window.scrollTo({ top: y, behavior: motionOK() ? 'smooth' : 'auto' });
    if (!this.raf) this.sync();
    this.target = Math.max(0, Math.min(this.maxScroll(), y));
    this.start();
  },
  start() {
    if (this.raf) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(t => this.tick(t));
  },
  tick(t) {
    const dt = Math.min(48, t - this.last); this.last = t;
    this.current += (this.target - this.current) * (1 - Math.exp(-dt / 95));   // frame-rate independent ease
    if (Math.abs(this.target - this.current) < 0.4) this.current = this.target;
    window.scrollTo({ top: this.current, behavior: 'instant' });
    this.raf = this.current === this.target ? 0 : requestAnimationFrame(tt => this.tick(tt));
  },
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; this.sync(); },
};

/* ---------- 2. Headline word reveals ----------
   Section titles split into masked words that rise in when scrolled into view. */
const HEADLINES = '.section-title, .section-head h2, .page-title, .footer-news h3, .pdp-info h1, .empty h3, .auth-card h1';
function splitWordsInPlace(el) {
  if (el.dataset.split) return;
  el.dataset.split = '1';
  let i = 0;
  const walk = node => [...node.childNodes].forEach(child => {
    if (child.nodeType === 3) {
      const frag = document.createDocumentFragment();
      child.textContent.split(/(\s+)/).forEach(part => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
        const w = document.createElement('span'); w.className = 'w';
        const inner = document.createElement('span'); inner.textContent = part; inner.style.setProperty('--i', Math.min(i++, 14));
        w.appendChild(inner); frag.appendChild(w);
      });
      child.replaceWith(frag);
    } else if (child.nodeType === 1 && child.tagName !== 'BR' && child.tagName !== 'svg' && !child.classList.contains('w')) {
      walk(child);
    }
  });
  walk(el);
  el.classList.add('split');
}
const headlineObserver = 'IntersectionObserver' in window
  ? new IntersectionObserver(entries => entries.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add('in'); headlineObserver.unobserve(en.target); }
    }), { rootMargin: '0px 0px -8% 0px' })
  : null;
function revealHeadlines(root = document) {
  if (!motionOK() || !headlineObserver) return;
  $$(HEADLINES, root).forEach(el => {
    if (el.closest('.hero') || el.dataset.split) return;
    splitWordsInPlace(el);
    headlineObserver.observe(el);
  });
}

/* ---------- 3. Inner image parallax + hero drift ----------
   Photos inside framed tiles move a little slower than the page. */
let parallaxEls = [];
function collectParallax() {
  parallaxEls = canHover() && motionOK() && window.innerWidth >= 768
    ? $$('.editorial-media .thumb, .cat-tile .thumb') : [];
}
function updateParallax() {
  if (!motionOK()) return;
  const vh = window.innerHeight;
  parallaxEls.forEach(el => {
    const r = el.parentElement.getBoundingClientRect();
    if (r.bottom < -100 || r.top > vh + 100) return;
    const p = (r.top + r.height / 2 - vh / 2) / vh;            // -1 … 1 across the viewport
    el.style.transform = `translate3d(0, ${(p * -34).toFixed(1)}px, 0) scale(1.08)`;
  });
  const copy = $('.hero-copy');
  if (copy) {
    const y = Math.min(window.scrollY, 700);
    copy.style.transform = `translate3d(0, ${(y * -0.06).toFixed(1)}px, 0)`;
    copy.style.opacity = String(Math.max(0, 1 - y / 650));
  }
}

/* ---------- 4a. Magnetic buttons ---------- */
const MAGNETIC = '.btn-lg, .header-actions .icon-btn, .header-actions .header-link, .cart-btn, .to-top, .theme-switch';
let magnetEl = null;
function releaseMagnet(el) {
  if (!el) return;
  const from = el.style.translate || '0px 0px';
  el.style.translate = '';
  el.animate?.([{ translate: from }, { translate: '0px 0px' }], { duration: 600, easing: 'cubic-bezier(.34,1.56,.64,1)' });
}
function initMagnetic() {
  if (!canHover() || !motionOK()) return;
  document.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const el = e.target.closest(MAGNETIC);
    if (el !== magnetEl) { releaseMagnet(magnetEl); magnetEl = el; }
    if (!el || el.disabled) return;
    const r = el.getBoundingClientRect();
    const x = Math.max(-10, Math.min(10, (e.clientX - (r.left + r.width / 2)) * 0.22));
    const y = Math.max(-8, Math.min(8, (e.clientY - (r.top + r.height / 2)) * 0.32));
    el.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
  }, { passive: true });
  document.addEventListener('pointerout', e => { if (!e.relatedTarget) { releaseMagnet(magnetEl); magnetEl = null; } });
}

/* ---------- 4b. Contextual cursor ----------
   A small label follows the pointer over photography ("View", "Shop").
   The system cursor stays visible; buttons inside photos hide the label. */
const CURSOR_TARGETS = [['.pcard-media', 'View'], ['.cat-tile', 'Shop'], ['.hero-media', 'View'], ['.editorial-media', 'Explore'], ['.mega-tile', 'Shop'], ['.gallery-main', 'Zoom']];
const Cursor = {
  el: null, x: 0, y: 0, tx: 0, ty: 0, raf: 0, visible: false,
  init() {
    if (!canHover() || !motionOK()) return;
    this.el = document.createElement('div');
    this.el.className = 'cursor';
    this.el.setAttribute('aria-hidden', 'true');
    this.el.innerHTML = '<span></span>';
    document.body.appendChild(this.el);
    document.addEventListener('pointermove', e => this.move(e), { passive: true });
    document.addEventListener('pointerdown', () => this.el.classList.add('press'));
    document.addEventListener('pointerup', () => this.el.classList.remove('press'));
    document.addEventListener('pointerout', e => { if (!e.relatedTarget) this.hide(); });
    window.addEventListener('scroll', () => this.hide(), { passive: true });
  },
  move(e) {
    if (e.pointerType !== 'mouse') return;
    this.tx = e.clientX; this.ty = e.clientY;
    const overButton = e.target.closest('button, .btn, input, select');
    const hit = !overButton && CURSOR_TARGETS.find(([sel]) => e.target.closest(sel));
    if (hit) {
      this.el.firstChild.textContent = hit[1];
      if (!this.visible) { this.x = this.tx; this.y = this.ty; }
      this.visible = true;
      this.el.classList.add('show');
    } else this.hide();
    if (!this.raf) this.raf = requestAnimationFrame(() => this.tick());
  },
  hide() { if (!this.el) return; this.visible = false; this.el.classList.remove('show'); },
  tick() {
    this.x += (this.tx - this.x) * 0.22;
    this.y += (this.ty - this.y) * 0.22;
    this.el.style.transform = `translate3d(${this.x.toFixed(1)}px, ${this.y.toFixed(1)}px, 0)`;
    const moving = Math.abs(this.tx - this.x) + Math.abs(this.ty - this.y) > 0.3;
    this.raf = (moving || this.visible) ? requestAnimationFrame(() => this.tick()) : 0;
  },
};

/* ---------- 5. Fly-to-bag ----------
   A copy of the product photo arcs into the bag icon, then the icon bounces. */
function flyToCart(fromEl) {
  const bag = $('.cart-btn');
  if (!fromEl || !bag || !motionOK()) return;
  $('#siteHeader').classList.remove('is-down');
  const src = fromEl.getBoundingClientRect();
  const dst = bag.getBoundingClientRect();
  if (!src.width || !dst.width || src.bottom < 0 || src.top > window.innerHeight) return;
  const ghost = fromEl.cloneNode(true);
  ghost.classList.add('fly-ghost');
  Object.assign(ghost.style, { left: src.left + 'px', top: src.top + 'px', right: 'auto', bottom: 'auto', width: src.width + 'px', height: src.height + 'px' });
  document.body.appendChild(ghost);
  const dx = dst.left + dst.width / 2 - (src.left + src.width / 2);
  const dy = dst.top + dst.height / 2 - (src.top + src.height / 2);
  const end = 22 / src.width;
  const anim = ghost.animate([
    { transform: 'translate(0, 0) scale(1)', opacity: 1, borderRadius: '8px' },
    { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 90}px) scale(${Math.max(end, 0.32)})`, opacity: 1, borderRadius: '24px', offset: 0.55 },
    { transform: `translate(${dx}px, ${dy}px) scale(${end})`, opacity: 0.25, borderRadius: '50%' },
  ], { duration: 780, easing: 'cubic-bezier(.55,0,.2,1)' });
  anim.onfinish = () => {
    ghost.remove();
    bag.animate([{ scale: 1 }, { scale: 1.22 }, { scale: 0.94 }, { scale: 1 }], { duration: 480, easing: 'ease-out' });
  };
}
// Finds the photo that belongs to an "add" button wherever it sits
function sourcePhotoFor(el) {
  return el.closest('.pcard')?.querySelector('.pcard-media .thumb')
    || el.closest('.qv')?.querySelector('.thumb')
    || el.closest('.order-item')?.querySelector('.thumb')
    || (el.closest('.pdp') ? $('#galleryMain .thumb') : null);
}

/* ---------- 6. Text roll on buttons & links ----------
   On hover the label slides up and an identical copy rolls in from below. */
function enhanceRoll(root = document) {
  $$('.btn-lg, .u-link, .catnav a', root).forEach(el => {
    if (el.dataset.roll || el.children.length || !el.textContent.trim()) return;
    const text = el.textContent.trim();
    el.dataset.roll = '1';
    el.classList.add('has-roll');
    el.innerHTML = `<span class="roll" data-text="${esc(text)}"><span>${esc(text)}</span></span>`;
  });
}

/* ---------- Wiring ---------- */
function motionAfterRoute() {
  SmoothScroll.stop();
  Cursor.hide();
  const app = $('#app');
  revealHeadlines(app);
  enhanceRoll(app);
  collectParallax();
  updateParallax();
}
function initMotion() {
  SmoothScroll.init();
  initMagnetic();
  Cursor.init();
  revealHeadlines($('.footer'));
  enhanceRoll(document);
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { updateParallax(); ticking = false; });
  }, { passive: true });
  window.addEventListener('resize', collectParallax);
  // Content rendered later inside the modal and cart drawer gets text rolls too
  let queued = false;
  const mo = new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; enhanceRoll($('#modal')); enhanceRoll($('#cartDrawer')); });
  });
  mo.observe($('#modal .modal-body'), { childList: true, subtree: true });
  mo.observe($('#cartDrawer'), { childList: true, subtree: true });
}
