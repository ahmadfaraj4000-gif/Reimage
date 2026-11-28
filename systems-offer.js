(() => {
  const ends = Date.parse('2026-12-01T00:00:00-05:00');
  if (Date.now() >= ends) return;

  const code = 'BLACKFRIDAY20';
  const seenKey = 'reimage-black-friday-2026-seen';
  const slot = document.getElementById('systems-offer-slot');
  const packages = '/website-development.html#system-packages';
  const copyControl = `<button class="bf-copy" type="button" aria-label="Copy promo code BLACKFRIDAY20"><span>${code}</span><span class="bf-copy-label" aria-live="polite">Copy</span></button>`;
  const content = `
    <img class="bf-logo" src="/assets/reimage-logo-2026-transparent.png" alt="RE IMAGE">
    <div class="bf-message"><strong>20% off system setup</strong>
    <p>Through Cyber Monday, Nov 30.</p></div>
    ${copyControl}`;
  function enableCopy(container) {
    const button = container.querySelector('.bf-copy');
    const label = button.querySelector('.bf-copy-label');
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(code);
        label.textContent = 'Copied!';
      } catch {
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(button.firstElementChild);
        selection.removeAllRanges();
        selection.addRange(range);
        label.textContent = document.execCommand('copy') ? 'Copied!' : 'Select to copy';
      }
    });
  }
  if (slot) {
    slot.innerHTML = `<aside class="bf-banner" aria-label="Black Friday offer">
      <span class="bf-strip-message"><strong>Save 20% on system setup</strong> <span>Use at checkout through Cyber Monday, Nov 30.</span></span>
      ${copyControl}</aside>`;
    enableCopy(slot);
    const nav = document.getElementById('navbar');
    const syncNavHeight = () => {
      const height = nav.getBoundingClientRect().height;
      slot.style.setProperty('--bf-nav-height', height + 'px');
      document.documentElement.style.setProperty('--bf-header-space', (height + slot.offsetHeight) + 'px');
    };
    syncNavHeight();
    const observer = new ResizeObserver(syncNavHeight);
    observer.observe(nav);
    observer.observe(slot);
  }
  let seen = false;
  for (const store of ['localStorage','sessionStorage']) {
    try { if (window[store].getItem(seenKey)) seen = true; } catch {}
  }
  let popup;
  if (!seen && typeof HTMLDialogElement !== 'undefined') {
    popup = document.createElement('dialog');
    popup.className = 'bf-popup';
    popup.setAttribute('aria-labelledby','bf-title');
    popup.innerHTML = `<button type="button" class="bf-close" aria-label="Close offer" autofocus>×</button>
      ${content}<div class="bf-actions"><a class="bf-primary" href="${packages}">Check systems</a>
      <button class="bf-ghost" type="button">Cancel</button></div>`;
    popup.querySelector('strong').id = 'bf-title';
    document.body.append(popup);
    enableCopy(popup);
    for (const control of popup.querySelectorAll('.bf-close,.bf-ghost,.bf-primary')) {
      control.addEventListener('click', () => popup.close());
    }
    popup.addEventListener('close', () => popup.remove(), {once:true});
    popup.showModal();
    for (const store of ['localStorage','sessionStorage']) {
      try { window[store].setItem(seenKey,'1'); break; } catch {}
    }
  }
  function expire() {
    if (Date.now() < ends) return;
    if (popup?.open) popup.close();
    slot?.replaceChildren();
  }
  setTimeout(expire, ends - Date.now());
  window.addEventListener('pageshow',expire);
  document.addEventListener('visibilitychange',expire);
})();
