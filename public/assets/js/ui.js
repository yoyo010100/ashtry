/* =========================================================================
   Ashtry — UI helpers
   Formatting · action delegation · toasts · modal · drawers · shared markup
   ========================================================================= */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const moneyFmt = new Intl.NumberFormat('en-EG', { maximumFractionDigits: 0 });
const money = n => `${CURRENCY} ${moneyFmt.format(Math.round(n))}`;
const compactMoney = n => n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(n >= 1e5 ? 0 : 1)}K` : String(Math.round(n));
const fmtDate = iso => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const fmtDateTime = iso => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* ---------- Click actions (event delegation) ----------
   Any element with data-action="name" calls Actions.name(el, event).
   Views register their actions with Object.assign(Actions, {...}). */
const Actions = {};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-action]');
  if (!el || !Actions[el.dataset.action]) return;
  e.preventDefault();
  Actions[el.dataset.action](el, e);
});

/* ---------- Toasts (success / error / info) ---------- */
const TOAST_ICONS = { success: 'check', error: 'alert', info: 'info', default: 'info' };
function toast(message, type = 'default', ms = 3200) {
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.setAttribute('role', type === 'error' ? 'alert' : 'status');
  el.style.setProperty('--toast-ms', ms + 'ms');
  el.innerHTML = `<span class="toast-icon">${icon(TOAST_ICONS[type] || 'info')}</span>
    <span class="toast-msg">${esc(message)}</span>
    <button class="toast-close" aria-label="Dismiss">${icon('x')}</button>
    <span class="toast-bar"></span>`;
  const stack = $('#toasts');
  stack.appendChild(el);
  while (stack.children.length > 4) stack.firstElementChild.remove();
  const dismiss = () => {
    if (el.classList.contains('leaving')) return;
    el.classList.add('leaving');
    setTimeout(() => el.remove(), 280);
  };
  el.querySelector('.toast-close').addEventListener('click', dismiss);
  el.querySelector('.toast-bar').addEventListener('animationend', dismiss); // pauses on hover via CSS
}

/* ---------- Modal ---------- */
let modalCloseHandler = null;
let modalReturnFocus = null;
function openModal(html, { size = 'md', onClose = null } = {}) {
  const wrap = $('#modal');
  if (!wrap.classList.contains('open')) modalReturnFocus = document.activeElement;
  wrap.querySelector('.modal').className = `modal modal-${size}`;
  wrap.querySelector('.modal-body').innerHTML = html;
  wrap.classList.add('open');
  document.body.classList.add('no-scroll');
  modalCloseHandler = onClose;
  setTimeout(() => wrap.querySelector('.modal-body input, .modal-body button, .modal-body a')?.focus({ preventScroll: true }), 80);
}
function closeModal() {
  const wrap = $('#modal');
  if (!wrap.classList.contains('open')) return;
  wrap.classList.remove('open');
  if (!$('#cartDrawer').classList.contains('open') && !document.body.classList.contains('nav-open')) document.body.classList.remove('no-scroll');
  const fn = modalCloseHandler; modalCloseHandler = null;
  if (fn) fn();
  modalReturnFocus?.focus?.({ preventScroll: true });
}

/* ---------- Drawers (cart right, menu left) share one overlay ---------- */
function openDrawer() {
  closeNav();
  renderCartDrawer();
  $('#cartDrawer').classList.add('open');
  $('#overlay').classList.add('open');
  document.body.classList.add('no-scroll');
}
function closeDrawer() {
  $('#cartDrawer').classList.remove('open');
  closeNav();
  $('#overlay').classList.remove('open');
  document.body.classList.remove('no-scroll');
}
function openNav() {
  renderNavDrawer();
  document.body.classList.add('nav-open', 'no-scroll');
  $('#overlay').classList.add('open');
  $('#navDrawer').setAttribute('aria-hidden', 'false');
  $('.hamburger')?.setAttribute('aria-expanded', 'true');
}
function closeNav() {
  if (!document.body.classList.contains('nav-open')) return;
  document.body.classList.remove('nav-open');
  $('#navDrawer').setAttribute('aria-hidden', 'true');
  $('.hamburger')?.setAttribute('aria-expanded', 'false');
  if (!$('#cartDrawer').classList.contains('open')) { $('#overlay').classList.remove('open'); document.body.classList.remove('no-scroll'); }
}

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeModal(); closeDrawer(); }
});

Object.assign(Actions, {
  closeModal: () => closeModal(),
  closeDrawer: () => closeDrawer(),
  openCart: () => openDrawer(),
  toggleNav: () => document.body.classList.contains('nav-open') ? closeNav() : openNav(),
});

/* ---------- Shared markup ---------- */
function stars(rating) {
  const pct = Math.round((rating / 5) * 100);
  return `<span class="stars" aria-label="${rating} out of 5"><span class="stars-fill" style="width:${pct}%"></span></span>`;
}

// Catalog photo URL on the CDN: n = 1, 2, 3 … or 'thumbnail'
const photoUrl = (p, n = 1) => PHOTO_CDN + encodeURI(p.img) + '/' + n + '.webp';

// Product visual:
//  1. a photo the vendor uploaded (p.image, blur-up from a tiny placeholder)
//  2. a catalog photo from the CDN (p.img), lazy-loaded with blur-up; if it
//     can't load, effects.js marks the tile .failed and the glyph shows instead
//  3. otherwise a soft "studio" backdrop with the product glyph
// opts.alt → also prepare the 2nd photo for the card hover crossfade (loaded on first hover)
function productThumb(p, size = '', n = 1, opts = {}) {
  if (!p.image && p.img) {
    const small = size === 'xs' || size === 'sm';
    return `<div class="thumb has-img photo ${size}" style="--tone:${p.tone ?? 0}">
      <span class="thumb-fallback" aria-hidden="true">${p.emoji || '📦'}</span>
      <img class="thumb-full" src="${esc(photoUrl(p, small ? 'thumbnail' : n))}" alt="${esc(p.title || '')}" loading="lazy" decoding="async">
      ${opts.alt && p.photos > 1 ? `<img class="thumb-alt" data-src="${esc(photoUrl(p, 2))}" alt="" aria-hidden="true" decoding="async">` : ''}
    </div>`;
  }
  if (p.image) {
    return `<div class="thumb has-img ${size}" style="--tone:${p.tone ?? 0}">
      ${p.imageThumb ? `<img class="thumb-ph" src="${esc(p.imageThumb)}" alt="" aria-hidden="true">` : ''}
      <img class="thumb-full" src="${esc(p.image)}" alt="${esc(p.title || '')}" loading="lazy" decoding="async">
    </div>`;
  }
  return `<div class="thumb ${size}" style="--tone:${p.tone ?? 0}"><span aria-hidden="true">${p.emoji || '📦'}</span></div>`;
}

const STATUS_CLASS = {
  'Processing': 'badge-amber', 'Shipped': 'badge-blue', 'Out for delivery': 'badge-violet',
  'Delivered': 'badge-green', 'Cancelled': 'badge-gray',
  'Active': 'badge-green', 'Pending': 'badge-amber', 'Suspended': 'badge-gray', 'On leave': 'badge-amber',
};
const statusBadge = s => `<span class="badge ${STATUS_CLASS[s] || 'badge-gray'}">${esc(s)}</span>`;

function emptyState(iconName, title, text, cta = '') {
  const visual = ICON_PATHS[iconName] ? icon(iconName) : esc(iconName);
  return `<div class="empty"><div class="empty-icon">${visual}</div><h3>${esc(title)}</h3><p>${esc(text)}</p>${cta}</div>`;
}

function skeletonCards(n = 8) {
  return Array.from({ length: n }, () => `
    <div class="card-skel" aria-hidden="true"><div class="skel skel-img"></div><div class="skel skel-line short"></div><div class="skel skel-line"></div><div class="skel skel-line short"></div><div class="skel skel-line btn"></div></div>`).join('');
}

// Buttons that confirm an action: label slides out, checkmark draws in, then resets.
function btnSuccess(el, ms = 1400) {
  if (!el.querySelector('.btn-label')) {
    el.innerHTML = `<span class="btn-label">${el.innerHTML}</span><span class="btn-done" aria-hidden="true">${icon('check')}</span>`;
  }
  clearTimeout(el._successTimer);
  el.classList.remove('is-success'); void el.offsetWidth;
  el.classList.add('is-success');
  el._successTimer = setTimeout(() => el.classList.remove('is-success'), ms);
}

// Compact quick-add used on product cards (icon on touch, "+ Quick add" pill on hover)
function quickAddMarkup(p) {
  if (!p.stock) return '';
  return `<button class="btn btn-quick add-btn" data-action="add" data-id="${p.id}" aria-label="Add ${esc(p.title)} to cart">
    <span class="btn-label">${icon('plus')}<span class="ql">Quick add</span></span><span class="btn-done" aria-hidden="true">${icon('check')} Added</span></button>`;
}

function addBtnMarkup(p, extraClass = 'btn-sm btn-outline add-btn', label = 'Add to cart') {
  return `<button class="btn ${extraClass}" data-action="add" data-id="${p.id}" ${p.stock ? '' : 'disabled'}>
    <span class="btn-label">${p.stock ? label : 'Out of stock'}</span><span class="btn-done" aria-hidden="true">${icon('check')} Added</span></button>`;
}

/* Floating-label field.
   floatField({ name, label, type, value, attrs, hint, toggle }) */
function floatField({ name, label, type = 'text', value = '', attrs = '', hint = false, toggle = false, cls = '' }) {
  return `<label class="field float ${toggle ? 'has-toggle-field' : ''} ${cls}">
    <div class="control">
      <input name="${name}" type="${type}" value="${esc(value)}" placeholder=" " ${attrs} ${toggle ? 'class="has-toggle"' : ''}>
      <span class="fl">${esc(label)}</span>
      <span class="field-ic">${icon('check')}</span>
      ${toggle ? '<button type="button" class="pw-toggle" data-action="togglePw">Show</button>' : ''}
    </div>
    ${hint ? `<small class="hint" data-for="${name}"></small>` : ''}
  </label>`;
}
function floatSelect({ name, label, options, value = '' }) {
  return `<label class="field float"><div class="control">
      <select name="${name}" class="select">${options.map(o => `<option ${o === value ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>
      <span class="fl">${esc(label)}</span></div></label>`;
}
// Mark a field valid / invalid (drives the check icon + shake)
function setFieldState(input, state) {
  const field = input?.closest('.field');
  if (!field) return;
  field.classList.toggle('is-valid', state === 'valid');
  if (state === 'invalid' && !field.classList.contains('is-invalid')) field.classList.add('is-invalid');
  if (state !== 'invalid') field.classList.remove('is-invalid');
}

/* ---------- Animated numbers ---------- */
// <span data-count="1234" data-format="money|pct|num|dec">
function animateCounts(root = document) {
  $$('[data-count]', root).forEach(countUp);
}
function countUp(el) {
  const target = parseFloat(el.dataset.count);
  const format = el.dataset.format;
  const suffix = el.dataset.suffix || '';
  const render = v => (format === 'money' ? money(v) : format === 'pct' ? v.toFixed(1) + '%' : format === 'dec' ? v.toFixed(1) : moneyFmt.format(Math.round(v))) + suffix;
  if (prefersReducedMotion()) { el.textContent = render(target); return; }
  const start = performance.now(), dur = 900;
  const tick = now => {
    const t = Math.min(1, (now - start) / dur);
    el.textContent = render(target * (1 - Math.pow(1 - t, 4)));
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
// Count up only once the number scrolls into view
const countObserver = 'IntersectionObserver' in window
  ? new IntersectionObserver(entries => entries.forEach(en => {
      if (en.isIntersecting) { countUp(en.target); countObserver.unobserve(en.target); }
    }), { threshold: .4 })
  : null;
function observeCounts(root = document) {
  $$('[data-count-view]', root).forEach(el => countObserver ? countObserver.observe(el) : countUp(el));
}

function kpi(label, value, format, note = '') {
  return `<div class="kpi"><div class="kpi-label">${esc(label)}</div>
    <div class="kpi-value" data-count="${value}" data-format="${format}">0</div>
    ${note ? `<div class="kpi-note">${note}</div>` : ''}</div>`;
}

// Reads a <form> into a plain object.
const formData = form => Object.fromEntries(new FormData(form).entries());

/* ---------- Reveal on scroll (with staggered children) ---------- */
const revealObserver = 'IntersectionObserver' in window
  ? new IntersectionObserver(entries => entries.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add('revealed'); revealObserver.unobserve(en.target); }
    }), { rootMargin: '0px 0px -60px 0px', threshold: .08 })
  : null;
function observeReveals(root = document) {
  $$('.stagger', root).forEach(group => [...group.children].forEach((c, i) => c.style.setProperty('--i', Math.min(i, 10))));
  $$('.reveal:not(.revealed)', root).forEach(el => revealObserver ? revealObserver.observe(el) : el.classList.add('revealed'));
}

// Moves the sliding underline of a tab group to its active tab.
function syncTabIndicator(group) {
  if (!group) return;
  const active = $('.active', group);
  const ind = $('.tab-indicator', group);
  if (!active || !ind) return;
  ind.style.width = active.offsetWidth + 'px';
  ind.style.transform = `translateX(${active.offsetLeft}px)`;
}
