(() => {
  const key = 'reimage-consent-v1';
  let choice = null;
  let usePageChoice = false;
  const gpc = () => navigator.globalPrivacyControl === true;
  const allowed = () => !gpc() && choice === 'accepted';
  window.reimagePrivacy = { analyticsAllowed: allowed };

  const banner = document.getElementById('privacy-banner');
  if ('ResizeObserver' in window) {
    new ResizeObserver(() => {
      const space = Math.ceil(banner.getBoundingClientRect().height + parseFloat(getComputedStyle(banner).bottom || 0) + 12);
      document.documentElement.style.setProperty('--privacy-space', space + 'px');
    }).observe(banner);
  }
  const form = document.getElementById('privacy-preferences');
  function sync() {
    try { if (!usePageChoice) choice = localStorage.getItem(key); } catch { /* Use this page's choice. */ }
    if (!allowed()) {
      try {
        Object.keys(sessionStorage).filter(item => item.startsWith('marketplace-feature:'))
          .forEach(item => sessionStorage.removeItem(item));
      } catch { /* Storage can be disabled. */ }
    }
    banner.hidden = Boolean(form || gpc() || ['accepted', 'rejected'].includes(choice));
    if (form) {
      form.hidden = false;
      form.elements.measurement.checked = allowed();
      form.elements.measurement.disabled = gpc();
      document.getElementById('gpc-note').hidden = !gpc();
    }
    window.dispatchEvent(new Event('reimage:consent'));
  }

  function save(value) {
    choice = value;
    try { localStorage.setItem(key, choice); } catch { usePageChoice = true; }
    sync();
  }
  banner.querySelectorAll('[data-choice]').forEach(button => button.addEventListener('click', () => {
    save(button.dataset.choice);
    const main = document.querySelector('main') || document.querySelector('h1');
    if (main) { main.tabIndex = -1; main.focus({preventScroll:true}); }
  }));
  form?.addEventListener('submit', event => {
    event.preventDefault();
    save(form.elements.measurement.checked && !gpc() ? 'accepted' : 'rejected');
    document.getElementById('saved-choice').textContent = allowed() ? 'Saved. Optional measurement is on.' : 'Saved. Optional measurement is off.';
  });
  window.addEventListener('storage', event => { if (!event.key || event.key === key) sync(); });
  window.addEventListener('pageshow', sync);
  sync();
  // The public shell may generate its footer after deferred scripts execute.
  window.addEventListener('DOMContentLoaded', () => {
    const footer = document.querySelector('footer');
    if (footer) footer.after(document.getElementById('policy-links'));
  });
})();
