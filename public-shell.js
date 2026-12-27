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

    const moreLinks = [];
    for (const item of sources) {
      if (item.matches('button')) {
        const action = document.createElement('button');
        action.type = 'button';
        action.textContent = item.textContent.trim();
        action.addEventListener('click', () => { dismiss(); item.click(); });
        column.append(action);
      } else {
        const links = item.matches('a') ? [copyLink(item)] : Array.from(item.querySelectorAll('a'), copyLink);
        if (item.querySelector('.nav-more')) moreLinks.push(...links);
        else column.append(...links);
      }
    }
    column.append(...moreLinks);
    if (!document.body.hasAttribute('data-contact-menu')) {
      dialog.classList.add('directory-menu');
      const secondary = document.createElement('div');
      secondary.className = 'menu-secondary';
      secondary.append(...moreLinks);
      const login = column.querySelector('a[href*="login.reimagebs.com"]');
      if (login) {
        login.classList.add('menu-login');
        secondary.append(login);
      }
      column.parentElement.append(secondary);
      const start = column.querySelector('a[href$="start-with-us.html"]');
      if (start) {
        const actions = document.createElement('div');
        actions.className = 'menu-bottom';
        actions.append(start);
        dialog.append(actions);
      }
    }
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
    button.addEventListener('click', event => {
      dialog.classList.toggle('keyboard-navigation', event.detail === 0);
      x = window.scrollX;
      y = window.scrollY;
      root.classList.add('public-menu-open');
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
    dialog.addEventListener('pointerdown', () => dialog.classList.remove('keyboard-navigation'));
    dialog.addEventListener('keydown', event => {
      if (event.key !== 'Tab') return;
      dialog.classList.add('keyboard-navigation');
      const controls = [...dialog.querySelectorAll('a[href], button')].filter(el => el.getClientRects().length);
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
    header.innerHTML = '<a class="nav-logo" href="/index.html" aria-label="Reimage homepage"><img src="/assets/reimage-logo-2026-transparent.png" alt="Reimage"></a><button class="menu-btn" aria-label="Open navigation"></button>';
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
  moreMenu?.querySelector('ul')?.insertAdjacentHTML('afterbegin','<li><a href="https://login.reimagebs.com/?view=rewards">Client Rewards</a></li>');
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

  function setupFooter(footer) {
    const groups = footer.querySelectorAll('.foot-group');
    if (!groups.length) return;
    const mobile = window.matchMedia('(max-width: 700px)');
    for (const group of groups) {
      const heading = group.querySelector('h2 span');
      const button = group.querySelector('button');
      const list = group.querySelector('.foot-links');
      function expand(open) {
        button.setAttribute('aria-expanded', String(open));
        list.hidden = !open;
      }
      function layout() {
        button.hidden = !mobile.matches;
        heading.hidden = mobile.matches;
        expand(!mobile.matches || (location.hash === '#browse-guides' && !!group.closest('#browse-guides')));
      }
      button.addEventListener('click', () => expand(list.hidden));
      mobile.addEventListener('change', layout);
      layout();
    }
  }

  const builtFooter = document.querySelector('footer[data-built-footer]');
  if (builtFooter) {
    setupFooter(builtFooter);
    return;
  }
  import('/public-footer.js?v=footer3').then(({footerContent}) => {
    const footer = document.querySelector('footer') || document.body.appendChild(document.createElement('footer'));
    const directory = footer.querySelector('.footer-directory')?.outerHTML;
    footer.id = 'site-footer';
    footer.className = '';
    footer.innerHTML = footerContent(directory);
    setupFooter(footer);
  });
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
