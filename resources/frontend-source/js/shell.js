/* =========================================================================
   Ashtry — shared page shell
   Every HTML page contains only <main id="app">. This file injects the parts
   all pages share — role bar, header, search panel, mega menu, footer, cart
   drawer, menu drawer, modal, toasts — so they're defined once.
   It runs synchronously, before effects.js / app.js look for these elements.
   ========================================================================= */

const SHELL_TOP = `


  <!-- Scroll progress -->
  <div class="scroll-progress" aria-hidden="true"><span id="scrollProgress"></span></div>

  <!-- Demo role switcher (remove in production; roles come from the auth token) -->
  <div class="rolebar">
    <span class="rolebar-label">Demo · view as</span>
    <div class="seg seg-role" id="roleSwitch" role="tablist">
      <button data-action="switchRole" data-role="customer">Customer</button>
      <button data-action="switchRole" data-role="vendor">Vendor</button>
      <button data-action="switchRole" data-role="admin">Admin</button>
      <button data-action="switchRole" data-role="super">Super Admin</button>
      <span class="tab-indicator"></span>
    </div>
  </div>

  <header class="header" id="siteHeader">
    <!-- Red band: logo, delivery address, search, account, cart -->
    <div class="mk-band">
      <div class="mk-top">
        <button class="hamburger" data-action="toggleNav" aria-label="Open menu" aria-controls="navDrawer" aria-expanded="false"><span></span><span></span><span></span></button>
        <a href="index.html" class="logo" aria-label="Ashtry home"><img src="img/ashtry-logo-white.png" alt="ashtry.com" width="367" height="65"></a>
        <a href="user.html" class="mk-deliver" id="deliverChip">${icon('pin')}<span><small>Deliver to</small><b id="deliverText">Cairo</b></span></a>

        <div class="search-panel mk-search" id="searchPanel">
          <form class="search" id="searchForm" role="search" autocomplete="off">
            <div class="search-row">
              ${icon('search')}
              <input id="searchInput" type="search" placeholder="Search Ashtry" aria-label="Search Ashtry" aria-autocomplete="list" aria-controls="searchSuggest">
              <button type="submit" class="mk-search-go" id="searchToggle" aria-label="Search" aria-expanded="false">${icon('arrow-right')}</button>
            </div>
            <div class="search-suggest" id="searchSuggest" role="listbox"></div>
          </form>
        </div>

        <div class="header-actions">
          <div class="account">
            <button class="header-link" id="accountLabel" data-action="toggleAccount" aria-haspopup="true" aria-label="Account"></button>
            <div class="account-menu" id="accountMenu"></div>
          </div>
          <a href="orders.html" class="mk-orders"><small>Returns</small><b>&amp; Orders</b></a>
          <button class="cart-btn" data-action="openCart" aria-label="Open cart">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h2l2.2 11.2a1.5 1.5 0 0 0 1.5 1.3h8.6a1.5 1.5 0 0 0 1.5-1.2L20 8H6.2"/><circle cx="9.5" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/></svg>
            <span class="cart-badge" id="cartBadge">0</span>
            <span class="mk-cart-label">Cart</span>
          </button>
        </div>
      </div>
    </div>
    <!-- White strip: All menu, deals, categories -->
    <nav class="catnav" id="catnav" aria-label="Primary"></nav>
    <!-- Category panel: filled by js/catmenu.js for whichever category is open -->
    <div class="catmenu" id="catMenu" role="region" aria-label="Category menu" aria-hidden="true"></div>
    <div class="mega" id="megaMenu" aria-hidden="true"></div>
  </header>

`;

const SHELL_BOTTOM = `

  <footer class="footer">
    <div class="footer-inner">
      <div class="footer-news">
        <h3>Join the list.</h3>
        <p>New arrivals, the weekly 7eta edit and early access to sales. No spam, ever.</p>
        <form class="news-form" id="newsForm" novalidate>
          <input type="email" name="email" placeholder="Email address" aria-label="Email address" autocomplete="email">
          <button class="u-link">Subscribe</button>
        </form>
        <p class="news-msg" id="newsMsg" aria-live="polite"></p>
      </div>
      <div class="footer-col"><h4>Shop</h4><a href="shop.html">All products</a><a href="categories.html">Categories</a><a href="deals.html">Deals</a><a href="shop.html?cat=7eta">7eta</a></div>
      <div class="footer-col"><h4>Help</h4><a href="help.html">Help &amp; FAQ</a><a href="orders.html">Track an order</a><a href="contact.html">Contact us</a><a href="about.html">About Ashtry</a></div>
      <div class="footer-col"><h4>Account</h4><a href="user.html">Your account</a><a href="wishlist.html">Wishlist</a><a href="vendor.html">Sell on Ashtry</a><button class="link-quiet" data-action="resetDemo">Reset demo data</button></div>
    </div>
    <div class="footer-bottom">
      <a href="index.html" class="logo" aria-label="Ashtry home"><img src="img/ashtry-logo-white.png" alt="ashtry.com" width="367" height="65"></a>
      <div class="footer-tools">
        <button class="theme-switch" id="themeToggle" data-action="toggleTheme" aria-label="Toggle dark mode">
          <span class="ti theme-toggle">
            <svg class="ic ic-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
            <svg class="ic ic-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>
          </span>Theme
        </button>
        <span>© 2026 Ashtry · Prices in EGP</span>
      </div>
    </div>
  </footer>

  <!-- Shared overlay for drawers -->
  <div class="overlay" id="overlay" data-action="closeDrawer"></div>

  <!-- Mobile navigation drawer -->
  <aside class="nav-drawer" id="navDrawer" aria-label="Menu" aria-hidden="true"></aside>

  <!-- Cart slide-over -->
  <aside class="drawer" id="cartDrawer" aria-label="Shopping cart">
    <div class="drawer-head"><h2 class="drawer-title">Your cart</h2><button class="icon-btn" data-action="closeDrawer" aria-label="Close cart"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="drawer-body"></div>
    <div class="drawer-foot"></div>
  </aside>

  <!-- Modal -->
  <div class="modal-wrap" id="modal">
    <div class="modal-backdrop" data-action="closeModal"></div>
    <div class="modal" role="dialog" aria-modal="true">
      <button class="icon-btn modal-x" data-action="closeModal" aria-label="Close"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      <div class="modal-body"></div>
    </div>
  </div>

  <div class="toasts" id="toasts" aria-live="polite"></div>

  <!-- Bottom tab bar (phones and tablets, customer pages only) -->
  <nav class="tabbar" id="tabbar" aria-label="Quick navigation">
    <a href="index.html" data-tab="home">${icon('home')}<span>Home</span></a>
    <a href="categories.html" data-tab="categories">${icon('grid')}<span>Categories</span></a>
    <a href="deals.html" data-tab="deals" class="tabbar-deals" aria-label="Red Friday deals"><span class="tabbar-sticker"><b>Red</b><b>Friday</b></span></a>
    <a href="user.html" data-tab="user">${icon('user')}<span>Account</span></a>
    <button type="button" data-action="openCart" data-tab="cart">${icon('cart')}<span>Cart</span><i class="tab-badge" id="tabCartBadge">0</i></button>
  </nav>

  <button class="to-top" id="toTop" data-action="toTop" aria-label="Back to top"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button>

`;

// The branded loader only plays on the first page of a visit; later pages
// just fade in, so moving between pages feels instant.
/* The header and footer markup is also written straight into every HTML
   page (tools/gen_pages.py), so it paints with the very first frame and
   page changes never show an empty screen. This injection is only a
   fallback for a page that lacks it. */
function renderShell() {
  if (document.getElementById('siteHeader')) return;
  const app = document.getElementById('app');
  app.insertAdjacentHTML('beforebegin', SHELL_TOP);
  app.insertAdjacentHTML('afterend', SHELL_BOTTOM);
}
renderShell();
