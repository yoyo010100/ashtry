# Ashtry — Web App (vanilla HTML / CSS / JS) · v9 marketplace + motion

No build step and no dependencies. You can open any `.html` file directly from disk or serve the folder with any static server, for example `npx serve .` or `python3 -m http.server`.

## v6 — every screen is its own page

The site used to be one `index.html` with a router. Each screen is now its own HTML file (37 in total). You can link to any of them, bookmark them, and open them in a new tab.

### Pages

| Area | Files |
|---|---|
| **Customer (17)** | `index.html` home · `shop.html` (`?cat=electronics&q=nike&sort=price-asc&offers=1`) · `categories.html` · `deals.html` · `product.html?id=p90` · `cart.html` · `checkout.html` · `orders.html` · `order.html?id=ASH-10045` · `wishlist.html` · `user.html` (account) · `login.html` · `signup.html` · `forgot-password.html` · `about.html` · `help.html` · `contact.html` |
| **Vendor (6)** | `vendor-login.html` · `vendor.html` dashboard · `vendor-products.html` · `vendor-add-product.html` · `vendor-edit-product.html?id=p78` · `vendor-orders.html` |
| **Admin (10)** | `admin-login.html` · `admin.html` overview · `admin-orders.html` · `admin-vendors.html` · `admin-vouchers.html` · `admin-promotions.html` · Management Hub: `admin-finances.html`, `admin-staff.html`, `admin-products.html`, `admin-edit-product.html?id=` |
| **Super Admin (4)** | `superadmin-login.html` · `superadmin.html` analytics · `superadmin-access.html` admins & permissions · `superadmin-settings.html` auth settings |

### How it works

- Every HTML file is a small page that loads the same CSS and scripts. Its `<body data-page="…">` tells `js/app.js` which view to render.
- `js/shell.js` adds the shared header, footer, cart drawer, modal and toasts to every page, so they're written only once.
- Page details are passed in the query string, for example `product.html?id=p90`.
- Your cart, sign-in and data are stored in `localStorage`, so they carry over from page to page and between tabs.
- **Protected pages send you to sign in, then bring you back.** For example, opening `admin-vouchers.html` while signed out goes to `admin-login.html?next=admin-vouchers.html`. `?next=` only accepts local page names.
- **Admins only see pages they're allowed to.** An admin who opens a page without permission gets a "No access" screen.
- **Customers only see their own orders.** `order.html` checks that the order belongs to the signed-in customer.
- **Old links still work.** Links from the single-page version (`index.html#/p/p90`) redirect to the new pages.
- The contact form saves messages under `ashtry.messages` in `localStorage`. With a backend, use `POST /support/messages` instead.

### Adding a page

1. Copy any `.html` file and change its `<title>`, its description and `data-page`.
2. Add an entry to the `PAGES` table in `js/app.js`.
3. Write its `render…(app)` function. Customer pages live in `js/views-pages.js`.

## Smooth page changes

Changing page inside the site **never loads a new document**, so neither a browser nor an app's web viewer has anything to blank out:

- **Pages swap in place.** Every page is still its own HTML file, so direct links, refresh, bookmarks and sharing all work. But when you click a link (or the tab bar, the role switcher, search …), `softNavigate()` in `js/app.js` does the following:
  - changes the address with `history.pushState`
  - updates `PAGE`, the query string and the title (from the generated `js/pages-meta.js`)
  - renders the new view into `#app`
  - crossfades the old and new content with `document.startViewTransition`, while the red header, demo bar and tab bar stay still
- **Back and forward work.** `popstate` switches the page in place too.
- **Fallbacks:**
  - If the history API isn't allowed (for example when opening the files straight from disk with `file://`), it falls back to a normal page load.
  - Those loads are smooth as well: the header, footer and tab bar are written into every HTML file, cross-document View Transitions are turned on, and the first paint waits until the page is drawn (`<link rel="expect" blocking="render">`).
  - The background colour is set before the CSS loads, so even a normal page load shows no black or white frame.

## v9 — category menus and motion

### Category menu
Every category in the red strip (7eta, Electronics, Fashion …) opens its own big panel:

- **Left:** the category name with its product and vendor counts, **Shop by brand** (top 10 brands with counts), **Shop by price** (`shop.html?cat=…&max=…`) and **Shop all**.
- **Middle:** tabs for **Best sellers · Top rated · Deals (with a count) · New in**, each showing 8 product cards with a sale sticker, price and rating.
- **Right (desktop):** a promo card with the category cover and its best discount.

How it opens:

- **Mouse:** hovering opens it after a short pause. Sliding along the strip swaps the panel, leaving the header closes it, and clicking the category goes to the shop.
- **Touch and keyboard:** the first tap (or Enter) opens it, and a second tap on the same category goes to the shop. Escape closes it and puts focus back on the link.
- A white underline slides along the strip to follow the pointer.
- On phones the panel shows a scrollable row of products.

The code lives in `js/catmenu.js`. In production, `GET /categories/:id/menu` would supply the brands, price bands and tabs.

### Motion
The motion styles are in section 18 of `css/styles.css`. Visitors who turn motion down in their system settings don't get any of these animations.

- **Offer ticker:** a strip at the top of the homepage scrolls the current offers, including a live flash-sale countdown. It pauses on hover.
- **Hero carousel:**
  - When a slide comes into view, its stickers drop in, the headline rises and the product collage pops in, then floats.
  - The SALE word pulses now and then, and the flash percentage beats.
  - The active dot fills like a progress bar, and the next slide comes in when it's full. Hovering or the pause button stops it.
- **Stickers:** they wiggle on hover. The Deals sticker in the strip and the Red Friday tab swing every few seconds, and section stickers drop in as you scroll.
- **Shortcut row:** tiles pop in one by one, the flash bolt flickers, and tiles bounce on hover.
- **The Drop banner:** the letters fall in, then jolt now and then, and the stickers stack in.
- **Deal cards and product rows:** cards come in one after another. Product cards lift on hover, the + button spins, and the photos zoom.
- **Countdowns:** each digit flips as it changes.
- **Cart:** the cart icon wiggles on hover, and the badges in the header and tab bar bounce when you add something.

## v8 — marketplace layout (noon / Amazon style)

The layout follows big marketplace apps, but the colours are only flat Ashtry red (#D71920), white, black and greys, with no gradients. Ashtry's own touch is the **sticker**: a bold, condensed, slightly tilted label with a hard offset shadow. Stickers appear on sale badges, the Red Friday campaign, the Deals tab and section titles.

- **Header:** a solid red bar holding the logo, "Deliver to {name} – {city}", an always-visible search box with live suggestions and a rotating hint ("Search smart watch…"), plus Account, Returns & Orders and Cart. Under it is a darker red strip with **All** (mega menu on desktop, menu drawer on phones), **Deals** and every category.
- **Bottom tab bar (phones and tablets):** Home · Categories · a round red **Red Friday** button for deals · Account · Cart with a count badge.
- **Homepage, top to bottom:**
  1. The red band continues into a **shortcut row**: Deals, Flash sale, Buy again, then every category.
  2. An **ashtry pay** strip for 0% installments.
  3. A **banner carousel**. Slides peek in from the side, autoplay every 5 seconds, and have a pause/play button and dots. The slides are:
     - the campaign (edited in Admin › Main page & sales)
     - the flash sale with a live countdown
     - the spotlight category
     - the 7eta edit
  4. **"The Drop"** split banner.
  5. **Deal cards**: Today's top deals or Deals inspired by your history, Deal for you, Under EGP 1,000, and Top picks in a category.
  6. The **Flash Sale** row with a countdown, then **Featured / Picked for you** (12 products), then Recently viewed, then a delivery and returns row.
- **Product cards:** a white card on a light grey page, square photo, tilted −% sticker, star rating with review count, a red sale price, the old price, "% off" in green, a delivery line and a round red + button to add to cart.
- **Product page:** the price is large and red on sale, and the offer badge is a sticker.
- **Dark mode:** the red bar stays red, the page goes near-black, and the white campaign slides stay light.

The look lives in section 17 of `css/styles.css`. The homepage code lives in `js/views-home.js`.

## File tree

```
ashtry/
├── index.html … wishlist.html      37 page files (see the table above), all sharing the files below
├── img/                ashtry.com logo (red for white surfaces, white for the red header and black footer), favicon, app icon
├── css/
│   └── styles.css        Design system (tokens, light + dark), components, motion, mobile-first breakpoints
└── js/
    ├── icons.js          Line-icon set used across the UI (icon('cart'), categoryIcon(id))
    ├── data.js           Mock seed data + generator for 12 months of order history
    ├── store.js          State + localStorage, pricing, cart, vouchers, orders, analytics, sessions
    ├── ui.js             Helpers: money/date format, toasts, modal, drawer, action delegation
    ├── charts.js         Tiny SVG/HTML chart kit (line, bar, horizontal bar) with hover tooltips
    ├── views-shop.js     Product card, shop/filter/sort, product page, quick view, cart drawer, checkout, orders
    ├── views-home.js     Marketplace homepage: shortcuts, banner carousel, Drop banner, deal cards, flash sale row
    ├── views-auth.js     Sign up, log in, forgot-password modal, staff login pages
    ├── views-vendor.js   Vendor Center + shared dashboard shell + unified product form
    ├── views-admin.js    Admin (overview, orders, vendors, vouchers, main-page sales, hub) + Super Admin
    ├── views-pages.js    Categories, deals, cart page, order details, wishlist, account, forgot password, about, help, contact
    ├── shell.js          Shared header / footer / drawers / modal markup added to every page
    ├── catmenu.js        Per-category menu panel (brands, prices, product tabs, promo)
    ├── effects.js        Interaction layer (search, mega menu, drawer, accordions, FLIP …)
    ├── motion.js         Motion layer (inertia scroll, reveals, parallax, magnetic, cursor, fly-to-bag)
    ├── pages-meta.js     Generated: file name → page id and title (for in-place page changes)
    └── app.js            Page table, sign-in guards, header state, page transitions, boot
```

Scripts are plain `<script>` tags rather than ES modules, so `file://` works. Browsers block module imports from disk.

## v2 — design & motion upgrade

**Design system** (top of `styles.css`):
- **Brand and semantic colours:** primary, accent, success, warning, error and info, plus a light and a dark neutral ramp.
- **Type:** a scale from `--fs-1` to `--fs-8`, using Plus Jakarta Sans for display and Inter for text (Google Fonts, with system fallbacks).
- **Spacing:** a 4px-based scale.
- **Radii:** a fixed set from extra-small to pill.
- **Shadows:** three elevation levels.
- **Motion:** easing curves and duration tokens.

**Dark mode** follows the OS by default. The sun/moon toggle in the header stores a manual choice in `localStorage` (`ashtry.theme`).

**Layout** is mobile-first, with breakpoints at 360, 768, 1024 and 1440px.

**`effects.js`** contains:
- Ripple on primary buttons.
- Product-card tilt and shine (mouse only).
- Header that shrinks on scroll; the category bar hides when you scroll down.
- Scroll progress bar, back-to-top button and hero parallax.
- Hero carousel: native swipe/snap, dots, arrows and keyboard control, autoplay that pauses on hover, focus or touch.
- Search suggestions with highlighting, keyboard navigation and recent searches.
- Mega menu (desktop) and slide-in navigation drawer (mobile).
- Animated `<details class="anim">` accordions.
- FLIP reflow when filters or sort change.
- Star-rating hover preview.
- Blur-up loading for product photos.
- Page loader.

**Changes in the views:**
- **Add to cart:** the button morphs into a checkmark when the item is added.
- **Cart drawer:** updates in place, so quantities flip, rows collapse when removed, and a free-delivery meter shows progress.
- **Toasts:** success, error and info styles, with a close button and a progress bar that pauses on hover.
- **Forms:** floating labels with valid/invalid animations.
- **Product page:** tabs (description, specs, ratings, delivery) and an accordion.

**Photos:** vendors can upload a product photo in the product form. It's resized in the browser and stored with a tiny blur-up placeholder. Seed products have no photos, so they fall back to a soft "studio" tile.

**Reduced motion:** with `prefers-reduced-motion`, animations, autoplay, tilt and parallax are disabled.

## v5 — motion layer

`js/motion.js` adds motion on top of the v4 design. The layout, palette and sections are unchanged, and no libraries are used.

**Effects:**
- **Inertia scroll:** a wheel-only easing scroll, like Lenis but vanilla. Scrolling inside the drawer, modal or search panel stays native, as do keyboard, scrollbar and anchor scrolling.
- **Headline reveals:** headlines rise in word by word as they enter the viewport.
- **Photo reveals:** product, category and editorial photos wipe in from a mask and settle from a slight zoom. The hero photo wipes in from the side.
- **Parallax:** a subtle inner parallax on category and editorial photos, and the hero copy drifts as you scroll away.
- **Magnetic controls:** large buttons and header icons lean slightly toward the pointer.
- **Contextual cursor:** a small "View / Shop / Explore" label follows the pointer over photography. The normal cursor stays.
- **Fly-to-bag:** adding an item sends a copy of its photo arcing into the bag icon, which then bounces.
- **Text roll:** buttons and links roll their label on hover.
- **Page transitions:** the current page fades out briefly before the next one rises in.
- **Drawers and menus:** cart lines and account-menu items cascade in.

**Where effects are off:**
- Hover-only effects (cursor, magnetic controls, inertia scroll, text roll) are desktop-only.
- With `prefers-reduced-motion`, every effect is turned off.

## v4 — refined minimalism

The design direction draws on award-winning Shopify stores: richness from typography, space, photography and motion rather than extra elements.

- **Homepage:** six sections, each with one job:
  1. Full-bleed hero with one headline and one CTA. The headline, CTA and hero photo are set by the admin in *Main Page Sales*.
  2. 2–4 large category tiles (the admin's spotlight list).
  3. Featured products, with a "Picked for you" tab built from recently viewed products.
  4. An editorial split block.
  5. A quiet trust strip.
  6. Footer with a newsletter sign-up.
- **Product cards:** only the photo, name and price, plus the old price and a small sale tag. On desktop, hovering crossfades to the second photo and reveals the rating, quick add, wishlist and quick view. On touch screens only a subtle heart and "+" remain.
- **Header:** a short nav (Shop ▾, Deals, 7eta, Sell), a centred logo, and search, account and bag icons. Search opens as a panel with live suggestions. The header hides as you scroll down and comes back when you scroll up.
- **Palette:** off-white and near-black. Red appears only on primary CTAs, sale tags and small accents. There are no gradients, glows or glass effects on large surfaces.
- **Type:** Archivo for display (fluid `clamp()` sizes, tight tracking) and Inter for body. Eyebrows and labels are small uppercase with wide tracking.
- **Spacing:** sections are spaced at `clamp(64px, 10vw, 140px)` (`--section-y`), with fluid gutters (`--gutter`).

## Product catalog & photos (v3)

- **184 real products across 10 departments:** 7eta, Electronics, Audio & Gadgets, Fashion, Shoes & Bags, Watches, Beauty & Fragrance, Home & Kitchen, Grocery and Sports. Each product has real photos, and many have 3–4 angles.
- **Where the data comes from:** names, brands, stock and photos come from [DummyJSON](https://dummyjson.com/products), a free placeholder API built for prototyping stores.
  - Photos load from its CDN: `https://cdn.dummyjson.com/product-images/<folder>/<n>.webp`.
  - Prices are converted to EGP at a mock rate (`USD_TO_EGP` in `js/data.js`).
  - Ratings are rescaled to a store-like range.
- **How the catalog is defined:** it's a compact table at the top of `js/data.js` (`CATALOG`). `DEPARTMENTS` maps each source category to an Ashtry department, vendor and margin.
- **How photos display:**
  - Cards use the small `thumbnail.webp`; product pages use the full-size photos.
  - The product page has a gallery with thumbnails, swipe and arrow keys.
  - Every photo lazy-loads with a blur-up effect.
  - If a photo can't load (offline, or a host that blocks remote images), the tile falls back to the product glyph.
- **Before going live:** replace these placeholder photos with your vendors' own images, or images you have rights to. Point `product.img`, or the upload flow (`POST /uploads`), at your own storage or CDN.
- **Saved data:** the storage key moved to `ashtry.state.v2`, so a fresh catalog seeds automatically.

## Demo accounts

| Role        | Email                  | Password    |
|-------------|------------------------|-------------|
| Customer    | demo@ashtry.com        | demo1234    |
| Vendor      | niletech@ashtry.com (electronics) · zamalek@ashtry.com (watches) | vendor123   |
| Admin (all) | admin@ashtry.com       | admin123    |
| Admin (ops) | ops@ashtry.com         | ops123      |
| Super Admin | super@ashtry.com       | super123    |

Voucher codes: `WELCOME10`, `ASHTRY50` (min. EGP 500), `ELEC15` (Electronics only), `SUMMER25` (expired).
The footer has a **Reset demo data** button that restores everything.

## How the pieces connect

- **Every chart is computed from the orders list.** When a customer places an order, it shows up immediately in vendor analytics, finances and super-admin charts.
- **Admin promotions drive storefront prices.** Flash sales and deals set in *Main Page Sales* change `effectivePrice()`, which the whole store uses.
- **Super-admin permissions shape the Admin nav.** Each toggle controls whether that admin sees the page. Use **Preview** to open the Admin panel as that admin.
- **Auth settings take effect live.** Disabling sign-ups or changing the minimum password length changes the sign-up form right away.

## Voucher / offer rules hook (Youssef)

`js/store.js` → `evaluateVoucher()` is the single place codes are validated.
Add custom rules to the `customVoucherRules` array. Each rule has the form `(voucher, cartLines, ctx) => null | 'error message'`.
An example (first-order-only) is included as a comment.

## Wiring a real backend later

Every function that changes state in `store.js` / the views carries an `// API:` comment. Suggested endpoints:

| Area | Replace | With |
|------|---------|------|
| Catalog | `S().products`, `visibleProducts()` | `GET /products?category=&q=&sort=` |
| Product CRUD | `productForm()` submit, `confirmDelete` | `POST/PUT/DELETE /products/:id` (vendor-scoped or admin) |
| Cart | `addToCart`, `setCartQty` | `GET/POST/PATCH /cart/items` |
| Vouchers | `evaluateVoucher()` | `POST /cart/voucher` (**always re-validate server-side**) |
| Orders | `placeOrder()`, `setOrderStatus()` | `POST /orders`, `PATCH /orders/:id/status` |
| Recently viewed | `trackVisit()`, `suggestedProducts()` | `POST /me/recently-viewed`, `GET /me/recommendations` |
| Product photos | `resizeImage()` in `views-vendor.js` | `POST /uploads` → store the returned URL in `product.image` |
| Ratings | `rateProduct` action (`S().ratings`) | `POST /products/:id/ratings` |
| Search suggestions | `renderSuggest()` in `effects.js` | `GET /search/suggest?q=` |
| Auth | sign-up / login / forgot handlers in `views-auth.js` | `POST /auth/signup`, `/auth/login`, `/auth/password/forgot`, `/auth/password/reset` |
| Staff auth | `renderStaffLogin()` | `POST /auth/staff/login` → role + permissions in the session |
| Admin | vendors, vouchers, promotions, staff | `/admin/vendors`, `/admin/vouchers`, `/admin/promotions`, `/admin/staff` |
| Super | auth settings, admins, permissions | `/super/auth-settings`, `/super/admins/:id/permissions` |
| Analytics | `monthlySeries()`, `productSales()`, `categorySales()` | `GET /analytics/...` (aggregate on the server) |

**Security notes:**
- The mock stores passwords in plain text inside `localStorage`. This is only for the demo. A real backend hashes passwords (bcrypt/argon2) and keeps sessions in httpOnly cookies.
- The route checks in `renderVendor`, `renderAdmin` and `renderSuper` (`currentVendor()`, `adminCan()`, `currentSuper()`) only shape the UI. Each API route needs matching server-side middleware, for example `requireRole('vendor')` or `requirePermission('vouchers')`.
- Remove the black demo role switcher bar in production. The user's role should come from their session.
