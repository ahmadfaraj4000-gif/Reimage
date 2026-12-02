(() => {
  const initializePublicShell = () => {
  const menuIcon = '<svg aria-hidden="true" fill="none" height="24" viewBox="0 0 24 24" width="24"><rect fill="currentColor" height="2" rx="1" width="24" y="4"></rect><rect fill="currentColor" height="2" rx="1" width="24" y="11"></rect><rect fill="currentColor" height="2" rx="1" width="24" y="18"></rect></svg>';
  function installMobileMenu(header, button, sources, socialSources = []) {
    const logo = header.querySelector('.nav-logo');
    const dialog = document.createElement('dialog');
    dialog.id = 'mobile-navigation';
    dialog.setAttribute('aria-label', 'Main navigation');
    dialog.innerHTML = '<div class="mobile-menu-bar"><button type="button" aria-label="Close navigation"><svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24"><path d="m4 4 16 16M20 4 4 20" fill="none" stroke="currentColor" stroke-width="2"/></svg></button></div><div class="mobile-menu-scroll"><nav aria-label="Main navigation"></nav></div>';
    const bar = dialog.firstElementChild;
    const closeButton = bar.querySelector('button');
    const brand = logo.cloneNode(true);
    brand.className = 'mobile-menu-brand';
    bar.prepend(brand);
    const column = dialog.querySelector('nav');

    function copyLink(source) {
      const link = source.cloneNode(false);
      link.removeAttribute('class');
      link.removeAttribute('style');
      link.removeAttribute('id');
      link.textContent = source.textContent.trim();
      return link;
    }

    let moreDisclosure;
    for (const item of sources) {
      const group = item.querySelector('summary, .services-toggle');
      if (group) {
        const details = document.createElement('details');
        const summary = document.createElement('summary');
        summary.textContent = group.firstChild.textContent.trim();
        details.append(summary, ...Array.from(item.querySelectorAll('a'), copyLink));
        if (group.closest('.nav-more')) moreDisclosure = details;
        else column.append(details);
      } else if (item.matches('button')) {
        const action = document.createElement('button');
        action.type = 'button';
        action.textContent = item.textContent.trim();
        action.addEventListener('click', () => { dismiss(); item.click(); });
        column.append(action);
      } else {
        const link = item.matches('a') ? item : item.querySelector('a');
        if (link) column.append(copyLink(link));
      }
    }
    if (moreDisclosure) column.append(moreDisclosure);
    if (socialSources.length) {
      const row = document.createElement('div');
      row.className = 'mobile-menu-social';
      for (const source of socialSources) {
        const link = copyLink(source);
        link.setAttribute('aria-label', source.getAttribute('aria-label') || link.textContent);
        link.replaceChildren(source.querySelector('svg, img').cloneNode(true));
        row.append(link);
      }
      dialog.lastElementChild.append(row);
    }
    document.body.append(dialog);
    button.type = 'button';
    button.innerHTML = menuIcon;
    button.setAttribute('aria-controls', dialog.id);
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-expanded', 'false');
    const root = document.documentElement;
    let x, y;
    function dismiss() {
      if (!dialog.open) return;
      dialog.close();
      root.classList.remove('public-menu-open');
      button.setAttribute('aria-expanded', 'false');
      button.focus({preventScroll: true});
      window.scrollTo({left: x, top: y, behavior: 'instant'});
    }
    button.addEventListener('click', () => {
      x = window.scrollX;
      y = window.scrollY;
      root.classList.add('public-menu-open');
      for (const details of column.querySelectorAll('details')) details.open = false;
      dialog.showModal();
      button.setAttribute('aria-expanded', 'true');
      closeButton.focus({preventScroll: true});
      column.parentElement.scrollTop = 0;
    });
    closeButton.addEventListener('click', dismiss);
    dialog.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });
    dialog.addEventListener('click', event => {
      const link = event.target.closest('a');
      if (!link) return;
      dismiss();
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target || link.hasAttribute('download')) return;
      const url = new URL(link.href);
      if (!url.hash || url.origin !== location.origin || url.pathname !== location.pathname || url.search !== location.search) return;
      const section = document.getElementById(decodeURIComponent(url.hash.slice(1)));
      if (!section) return;
      event.preventDefault();
      if (url.hash !== location.hash) history.pushState(null, '', url);
      window.scrollTo({top: window.scrollY + section.getBoundingClientRect().top - header.offsetHeight, behavior: 'instant'});
    });
    dialog.addEventListener('keydown', event => {
      if (event.key !== 'Tab') return;
      const controls = [...dialog.querySelectorAll('a[href], button, summary')].filter(el => el.getClientRects().length && !el.closest('details:not([open]) a'));
      const index = controls.indexOf(document.activeElement);
      const next = (index + (event.shiftKey ? -1 : 1) + controls.length) % controls.length;
      event.preventDefault();
      controls[next].focus();
    });
    window.matchMedia('(max-width: 980px)').addEventListener('change', event => { if (!event.matches) dismiss(); });
    window.addEventListener('pagehide', dismiss);
  }

  if (document.body.hasAttribute('data-contact-menu')) {
    const header = document.createElement('nav');
    header.hidden = true;
    header.id = 'navbar';
    header.className = 'contact-mobile-header';
    header.setAttribute('aria-label', 'Main navigation');
    header.innerHTML = '<a class="nav-logo" href="/index.html" aria-label="RE IMAGE homepage"><img src="/assets/reimage-logo-2026-transparent.png" alt="RE IMAGE"></a><button class="menu-btn" aria-label="Open navigation"></button>';
    document.body.prepend(header);
    const items = [...document.querySelectorAll('.quick-frame > nav .quick-link, .linktree > a.link-btn, .terminal-info main a:not(:has(img))')];
    const social = items.filter(item => item.matches('a[href*="linkedin.com"]') && item.querySelector('svg'));
    installMobileMenu(header, header.querySelector('button'), items, social);
    return;
  }
  const navigation = document.querySelector('.navbar');
  if (navigation) {
    navigation.classList.remove('scrolled');
  }

  const currentMenuButton = document.getElementById('menuBtn');
  const navLinks = document.getElementById('navLinks');
  const moreMenu = navLinks?.querySelector('.nav-more');
  const moreToggle = moreMenu?.querySelector('summary');
  const closeMore = () => { if (moreMenu) moreMenu.open = false; };

  if (moreMenu) {
    let keyboardNavigation = false;
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Tab') keyboardNavigation = true;
    });
    document.addEventListener('pointerdown', () => { keyboardNavigation = false; }, { capture: true });
    moreMenu.addEventListener('toggle', () => {
      moreToggle.setAttribute('aria-expanded', String(moreMenu.open));
    });
    moreMenu.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && moreMenu.open) {
        event.preventDefault();
        event.stopPropagation();
        closeMore();
        moreToggle.focus();
      }
    });
    moreMenu.addEventListener('focusout', (event) => {
      // A pointer press can blur summary with no next focused element (notably
      // in Safari). Hiding the links here would swallow the following click.
      // Only keyboard focus moving outside should dismiss this menu; outside
      // pointer clicks are handled by the document listener below.
      if (keyboardNavigation && event.relatedTarget && !moreMenu.contains(event.relatedTarget)) closeMore();
    });
    document.addEventListener('click', (event) => {
      if (!moreMenu.contains(event.target)) closeMore();
    });
  }

  if (navLinks && !navLinks.querySelector('a[href$="marketplace.html"]')) {
    const marketplaceItem = document.createElement('li');
    marketplaceItem.innerHTML = '<a href="marketplace.html">Discover</a>';
    const portfolioLink = navLinks.querySelector('a[href$="our-work.html"]');
    navLinks.insertBefore(marketplaceItem, portfolioLink?.closest('li') || navLinks.lastElementChild);
  }

  if (navigation) {
    const currentPath = window.location.pathname.replace(/\/index\.html$/, '/');
    navigation.querySelectorAll('.nav-links a').forEach((link) => {
      const linkPath = new URL(link.href, window.location.href).pathname.replace(/\/index\.html$/, '/');
      const isCurrent = linkPath === currentPath || (currentPath === '/' && linkPath === '/');
      link.classList.toggle('active', isCurrent);
      if (isCurrent) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    moreMenu?.classList.toggle('active', Boolean(moreMenu.querySelector('[aria-current="page"]')));
  }

  if (currentMenuButton && navLinks) {
    const button = currentMenuButton.cloneNode(true);
    currentMenuButton.replaceWith(button);
    installMobileMenu(navigation, button, navLinks.children);
  }

  if (document.querySelector('footer[data-built-footer]')) return;
  let footer = document.querySelector('footer');
  if (!footer) {
    footer = document.createElement('footer');
    document.body.appendChild(footer);
  }

  const directory = footer.querySelector('.footer-directory');
  footer.className = 'minimal-footer public-site-footer';
  footer.innerHTML = `
    <a class="new-brand" href="/index.html#home" aria-label="RE IMAGE homepage">
      <img src="/assets/reimage-logo-2026-transparent.png" alt="RE IMAGE">
    </a>
    <p>Custom business operating systems, built around you.</p>
    <nav class="footer-navigation" aria-label="Footer navigation">
      <a href="/website-development.html">Systems</a>
      <a href="/products.html">Products</a>
      <a href="/marketplace.html">Discover</a>
      <a href="/our-work.html">Portfolio</a>
      <a href="/start-with-us.html">Contact</a>
      <a href="https://login.reimagebs.com">Client Login</a>
      <a href="/accessibility.html">Accessibility</a><a href="/privacy.html">Privacy</a>
      <a href="/terms.html">Terms &amp; Billing</a><a href="/cookie-settings.html">Cookie Settings</a>
    </nav>
    <nav class="footer-guides" aria-label="Service guides"><h2>Service guides</h2>
      <a href="/restaurant-menu-screens.html">Restaurant menu screens</a>
      <a href="/food-truck-websites.html">Food truck websites</a>
      <a href="/auto-shop-estimate-systems.html">Auto shop estimate systems</a>
      <a href="/rental-fleet-portals.html">Rental fleet portals</a>
      <a href="/restaurant-social-media.html">Restaurant social media</a>
      <a href="/local-service-websites.html">Local service websites</a>
      <a href="/car-craft-website.html">Car Craft case study</a>
      <a href="/rentmect-booking-website.html">RentMeCT case study</a>
    </nav>
    ${directory?.outerHTML || `<details class="footer-directory"><summary>Discover categories</summary><nav class="footer-guides" aria-label="Discover categories"><a href="/marketplace/categories/restaurants-drinks/">Restaurants &amp; drinks</a>
        <a href="/marketplace/categories/automobile-services/">Automobile services</a>
        <a href="/marketplace/categories/skincare-esthetics/">Beauty &amp; skincare</a>
        <a href="/marketplace/categories/printing-apparel/">Printing &amp; apparel</a></nav></details>`}
    <small>© <span data-public-year></span> RE IMAGE Business Solutions. All rights reserved.</small>
  `;

  const year = footer.querySelector('[data-public-year]');
  if (year) year.textContent = new Date().getFullYear();
  };

  // Some older pages attach their own menu handlers during DOMContentLoaded or
  // from deferred scripts. Initialize last, then replace the button once so
  // those handlers cannot double-toggle the shared menu.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializePublicShell, { once: true });
  } else {
    initializePublicShell();
  }
})();
