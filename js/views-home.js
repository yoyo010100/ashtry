/* =========================================================================
   Ashtry — Home page (v8 marketplace layout)
   Order, top to bottom:
     red stage → shortcut row · pay-later strip · hero carousel
     "The Drop" banner · deal cards · flash sale rail · recommended grid
     recently viewed · trust row
   Everything still reads from S().promotions, so the admin "Main page &
   sales" screen controls the campaign slide, the flash sale and the deals.
   Ashtry's signature: tilted, hard-shadow "stickers" in red, black and white.
   ========================================================================= */

const sticker = (text, tone = 'red', cls = '') => `<span class="sticker sticker-${tone} ${cls}">${esc(text)}</span>`;
const offPct = p => { const r = referencePrice(p); return r ? Math.round((1 - effectivePrice(p) / r) * 100) : 0; };

function renderHome(app) {
  const promo = S().promotions;
  app.innerHTML = `
    <div class="mk-stage">
      ${offerTicker()}
      ${homeShortcuts()}
      ${payStrip()}
      ${promo.hero.visible ? heroCarousel() : ''}
    </div>
    ${dropBanner()}
    ${dealCards()}
    ${flashRail()}
    ${featuredSection()}
    ${recentRail()}
    ${trustSection()}`;
  startCountdowns();
  initHeroCarousel();
}

/* ---------- 0. Offer ticker (endless marquee, pauses on hover) ---------- */
function offerTicker() {
  const promo = S().promotions;
  const items = [
    ['Red Friday', `${esc(promo.hero.subtitle || 'Up to 50% off everything')}`],
    ['Free delivery', `on orders over ${money(1000)}`],
    promo.flash.enabled ? ['Flash sale', `${promo.flash.percent}% off · ends in <b class="countdown" data-ends="${promo.flash.endsAt}">--:--:--</b>`] : null,
    ['New here?', 'Code <b>WELCOME10</b> takes 10% off your first order'],
    ['Cash on delivery', 'in every governorate'],
    ['The Drop', 'new deals every day at 12'],
  ].filter(Boolean);
  const run = items.map(([k, v]) => `<span class="tk-item"><i class="tk-tag">${esc(k)}</i>${v}</span><span class="tk-star" aria-hidden="true">✦</span>`).join('');
  return `<div class="ticker" aria-label="Current offers"><div class="ticker-track">${run}<span class="tk-dup" aria-hidden="true">${run}</span></div></div>`;
}

/* ---------- 1. Shortcut row (Amazon's "Deals · Now · Buy again · Home …") ---------- */
function homeShortcuts() {
  const user = currentCustomer();
  const bought = user ? S().orders.filter(o => o.customerEmail === user.email).flatMap(o => o.items.map(i => i.productId)) : [];
  const again = bought.map(getProduct).find(Boolean);
  const cats = CATEGORIES.filter(c => visibleProducts().some(p => p.category === c.id));
  let n = 0;
  const tile = (href, media, label, cls = '') => `<a href="${href}" class="sc-tile ${cls}" style="--i:${n++}"><span class="sc-media">${media}</span><span class="sc-label">${esc(label)}</span></a>`;
  return `<nav class="shortcuts" aria-label="Shortcuts">
    ${tile('deals.html', `<span class="sc-sticker"><b>Red</b><b>Friday</b><b class="inv">Sale</b></span>`, 'Deals', 'sc-deals')}
    ${tile('deals.html#flash', `<span class="sc-flash">${icon('bolt')}<b>${S().promotions.flash.percent}%</b></span>`, 'Flash sale', 'sc-flashy')}
    ${again ? tile(`product.html?id=${again.id}`, productThumb(again, 'sm'), 'Buy again') : ''}
    ${cats.map(c => { const cover = categoryCover(c.id); return tile(`shop.html?cat=${c.id}`, cover ? productThumb(cover, 'sm') : categoryIcon(c.id), c.name.split(' & ')[0]); }).join('')}
  </nav>`;
}

/* ---------- 2. Pay-later strip ---------- */
function payStrip() {
  return `<a href="help.html" class="pay-strip">
    <span class="pay-mark">${icon('card')}ashtry pay</span>
    <span class="pay-copy"><b>0% interest installments</b> over 12 months on orders above ${money(3000)}</span>
    <small>T&amp;Cs apply</small>
  </a>`;
}

/* ---------- 3. Hero carousel: peeking slides, autoplay with pause ---------- */
function heroCarousel() {
  const promo = S().promotions;
  const hero = promo.hero;
  const products = visibleProducts();
  const flash = flashItems();
  const lead = getProduct(hero.productId) || flash[0] || featuredProducts()[0];
  const collage = [...new Set([lead, ...flash, ...featuredProducts()])].filter(Boolean).slice(0, 5);
  const [w1, ...rest] = (hero.eyebrow || 'Red Friday').split(' ');
  const title = esc(hero.title).replace(/\b(sale|deals?|offers?)\b/i, '<mark>$1</mark>');
  const slides = [];

  // a) Campaign — every field comes from Admin › Main page & sales
  slides.push(`<a class="mk-slide slide-campaign" href="shop.html?cat=${esc(hero.ctaCategory)}">
    <div class="slide-copy">
      <span class="sticker-pair">${sticker(w1, 'white')}${rest.length ? sticker(rest.join(' '), 'black') : ''}</span>
      <h2 class="slide-title">${title}</h2>
      ${hero.subtitle ? `<p class="slide-sub">${esc(hero.subtitle)}</p>` : ''}
      <span class="btn btn-primary slide-cta">${esc(hero.cta)} ${icon('arrow-right')}</span>
    </div>
    <div class="slide-collage n${collage.length}">${collage.map((p, i) => `<span class="cl cl-${i}">${productThumb(p, i ? 'sm' : '')}${offPct(p) ? `<i class="cl-off">−${offPct(p)}%</i>` : ''}</span>`).join('')}</div>
  </a>`);

  // b) Flash sale with live countdown
  if (flash.length) slides.push(`<a class="mk-slide slide-flash" href="deals.html#flash">
    <div class="slide-copy">
      ${sticker(promo.flash.title, 'red')}
      <h2 class="slide-title"><span class="big">${promo.flash.percent}%</span> off for a few hours only</h2>
      <div class="cd-boxes" aria-label="Time left">
        <span><b data-cd="h" data-ends="${promo.flash.endsAt}">--</b><small>hrs</small></span>
        <span><b data-cd="m" data-ends="${promo.flash.endsAt}">--</b><small>min</small></span>
        <span><b data-cd="s" data-ends="${promo.flash.endsAt}">--</b><small>sec</small></span>
      </div>
    </div>
    <div class="slide-row">${flash.slice(0, 3).map(p => `<span class="sr-item">${productThumb(p, 'sm')}<b>${money(effectivePrice(p))}</b></span>`).join('')}</div>
  </a>`);

  // c) Spotlight category
  const spot = promo.spotlight.map(getCategory).filter(Boolean)[0];
  if (spot) {
    const items = products.filter(p => p.category === spot.id);
    const best = Math.max(0, ...items.map(offPct));
    const cover = categoryCover(spot.id);
    slides.push(`<a class="mk-slide slide-spot" href="shop.html?cat=${spot.id}">
      <div class="slide-copy">
        ${sticker(`${spot.name} week`, 'white')}
        <h2 class="slide-title">${best ? `Up to <span class="big">${best}%</span> off` : `${items.length} new arrivals`}</h2>
        <p class="slide-sub">${items.length} products from verified vendors</p>
        <span class="btn slide-cta btn-white">Shop ${esc(spot.name.split(' & ')[0])} ${icon('arrow-right')}</span>
      </div>
      <div class="slide-hero-img">${cover ? productThumb(cover, 'xl') : ''}</div>
    </a>`);
  }

  // d) The 7eta edit
  const seven = products.filter(p => p.category === '7eta').slice(0, 4);
  if (seven.length >= 4) slides.push(`<a class="mk-slide slide-7eta" href="shop.html?cat=7eta">
    <div class="slide-copy">
      ${sticker('The 7eta edit', 'black')}
      <h2 class="slide-title">Small pieces, chosen with care.</h2>
      <p class="slide-sub">A handful of everyday finds from independent Egyptian vendors, every week.</p>
      <span class="btn btn-dark slide-cta">Discover 7eta ${icon('arrow-right')}</span>
    </div>
    <div class="slide-quad">${seven.map(p => `<span>${productThumb(p, 'sm')}</span>`).join('')}</div>
  </a>`);

  return `<section class="mk-hero" aria-roledescription="carousel" aria-label="Offers">
    <div class="mk-slides" id="heroSlides" tabindex="0">${slides.join('')}</div>
    <div class="mk-hero-ui">
      <button class="mk-pause" id="heroPause" data-action="heroPause" aria-label="Pause slideshow">${icon('pause')}</button>
      <div class="mk-dots" role="tablist">${slides.map((_, i) => `<button role="tab" data-action="heroGo" data-i="${i}" aria-label="Slide ${i + 1}" class="${i ? '' : 'on'}"><i></i></button>`).join('')}</div>
    </div>
  </section>`;
}

let heroPaused = false;
/* Autoplay is driven by the active dot's progress bar: when its fill
   animation ends, the next slide comes in. Hover and the pause button
   pause the fill; with reduced motion there is no fill, so no autoplay. */
function initHeroCarousel() {
  const track = $('#heroSlides');
  if (!track) return;
  const hero = track.closest('.mk-hero');
  const slides = $$('.mk-slide', track);
  const dots = $$('.mk-dots button', hero);
  const current = () => {
    const mid = track.scrollLeft + track.clientWidth / 2;
    let best = 0, dist = Infinity;
    slides.forEach((sl, i) => { const d = Math.abs(sl.offsetLeft + sl.offsetWidth / 2 - mid); if (d < dist) { dist = d; best = i; } });
    return best;
  };
  const mark = i => {
    dots.forEach((d, j) => { d.classList.toggle('on', i === j); d.setAttribute('aria-selected', String(i === j)); });
    slides.forEach((sl, j) => sl.classList.toggle('is-current', i === j));
  };
  let raf, last = 0;
  track.addEventListener('scroll', () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => { const i = current(); if (i !== last) { last = i; mark(i); } });
  }, { passive: true });
  hero.addEventListener('animationend', e => {
    if (e.target.matches('.mk-dots button.on > i')) heroGoTo((current() + 1) % slides.length);
  });
  mark(0);
  hero.classList.toggle('is-paused', heroPaused);
  syncPause();
}
function heroGoTo(i) {
  const track = $('#heroSlides');
  const s = $$('.mk-slide', track)[i];
  if (!s) return;
  track.scrollTo({ left: s.offsetLeft - (track.clientWidth - s.offsetWidth) / 2, behavior: 'smooth' });
}
function syncPause() {
  const b = $('#heroPause');
  if (!b) return;
  b.closest('.mk-hero')?.classList.toggle('is-paused', heroPaused);
  b.innerHTML = icon(heroPaused ? 'play' : 'pause');
  b.setAttribute('aria-label', heroPaused ? 'Play slideshow' : 'Pause slideshow');
}
Object.assign(Actions, {
  heroPause() { heroPaused = !heroPaused; syncPause(); },
  heroGo(el) { heroGoTo(+el.dataset.i); },
});

/* ---------- 4. "The Drop" split banner (noon-style) ---------- */
function dropBanner() {
  return `<a href="deals.html" class="drop-banner reveal" aria-label="Red Friday drop — shop now">
    <span class="drop-left"><span class="sticker-stack">${sticker('Red', 'white')}${sticker('Friday', 'black')}${sticker('Sale', 'red')}</span></span>
    <span class="drop-right"><b class="drop-word" aria-label="Drop">${[...'DROP'].map((c, i) => `<span style="--i:${i}" aria-hidden="true">${c}</span>`).join('')}</b><span class="drop-sub">New deals every day at 12</span><span class="btn btn-white btn-sm">Shop now</span></span>
  </a>`;
}

/* ---------- 5. Amazon-style deal cards ---------- */
function dealCards() {
  const products = visibleProducts().filter(p => p.stock);
  const onSale = products.filter(p => offPct(p) > 0).sort((a, b) => offPct(b) - offPct(a));
  const hist = suggestedProducts(4);
  const flash = flashItems();
  const forYou = flash[0] || onSale[0] || products[0];
  const under = products.filter(p => effectivePrice(p) < 1000).sort((a, b) => b.rating * Math.log(b.reviews) - a.rating * Math.log(a.reviews)).slice(0, 4);
  const spot = getCategory(S().promotions.spotlight[1] || 'fashion');
  const spotItems = spot ? products.filter(p => p.category === spot.id).sort((a, b) => b.reviews - a.reviews).slice(0, 4) : [];
  const quad = list => `<div class="dc-quad">${list.map(p => `<a href="product.html?id=${p.id}" class="dc-q">${productThumb(p, 'sm')}${offPct(p) ? `<i class="dc-off">−${offPct(p)}%</i>` : ''}<span>${money(effectivePrice(p))}</span></a>`).join('')}</div>`;
  const cards = [];
  cards.push(`<div class="deal-card"><h3>${hist.length >= 4 ? 'Deals inspired by your history' : 'Today’s top deals'}</h3>${quad(hist.length >= 4 ? hist : onSale.slice(0, 4))}<a href="deals.html" class="dc-more">See all deals</a></div>`);
  if (forYou) cards.push(`<div class="deal-card dc-single"><h3>Deal for you</h3>
    <a href="product.html?id=${forYou.id}" class="dc-big">${productThumb(forYou)}${offPct(forYou) ? sticker(`−${offPct(forYou)}%`, 'red', 'dc-stk') : ''}</a>
    <div class="dc-price"><b>${money(effectivePrice(forYou))}</b>${referencePrice(forYou) ? `<s>${money(referencePrice(forYou))}</s>` : ''}</div>
    <a href="product.html?id=${forYou.id}" class="dc-name">${esc(forYou.title)}</a></div>`);
  if (under.length === 4) cards.push(`<div class="deal-card"><h3>Under ${money(1000)}</h3>${quad(under)}<a href="shop.html?sort=price-asc" class="dc-more">Shop under ${money(1000)}</a></div>`);
  if (spotItems.length === 4) cards.push(`<div class="deal-card"><h3>Top picks in ${esc(spot.name)}</h3>${quad(spotItems)}<a href="shop.html?cat=${spot.id}" class="dc-more">See more</a></div>`);
  return `<section class="deal-cards reveal" aria-label="Deals">${cards.map((c, i) => c.replace('<div class="deal-card', `<div style="--i:${i}" class="deal-card`)).join('')}</section>`;
}

/* ---------- 6. Flash sale rail ---------- */
function flashRail() {
  const promo = S().promotions;
  const flash = flashItems();
  if (!flash.length) return '';
  return `<section class="mk-section reveal" id="flash">
    <div class="mk-head">
      <h2>${sticker(promo.flash.title, 'red')} <span class="mk-cd">Ends in <b class="countdown" data-ends="${promo.flash.endsAt}">--:--:--</b></span></h2>
      <a href="deals.html" class="mk-all">View all ${icon('chevron-right')}</a>
    </div>
    <div class="rail mk-rail stagger">${flash.map(p => productCard(p)).join('')}</div>
  </section>`;
}

/* ---------- 7. Recently viewed ---------- */
function recentRail() {
  const recent = S().recent.map(getProduct).filter(p => p && visibleProducts().includes(p)).slice(0, 10);
  if (recent.length < 2) return '';
  return `<section class="mk-section reveal">
    <div class="mk-head"><h2>Recently viewed</h2><a href="shop.html" class="mk-all">Keep shopping ${icon('chevron-right')}</a></div>
    <div class="rail mk-rail stagger">${recent.map(p => productCard(p)).join('')}</div>
  </section>`;
}
