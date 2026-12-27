const bundleSelector = document.querySelector('[data-bundle-selector]');
if (bundleSelector) {
  const bundleTabs = Array.from(bundleSelector.querySelectorAll('[role="tab"]'));
  const bundlePanels = Array.from(bundleSelector.querySelectorAll('[role="tabpanel"]'));

  function selectBundle(index, moveFocus = false) {
    bundleTabs.forEach((tab, tabIndex) => {
      const selected = tabIndex === index;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (selected && moveFocus) tab.focus();
    });
    bundlePanels.forEach((panel, panelIndex) => {
      panel.hidden = panelIndex !== index;
    });
  }

  function selectLinkedBundle() {
    const index = bundleTabs.findIndex(tab => tab.id && location.hash === '#' + tab.id);
    if (index >= 0) selectBundle(index);
  }
  selectLinkedBundle();
  window.addEventListener('hashchange', selectLinkedBundle);

  bundleTabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectBundle(index));
    tab.addEventListener('keydown', (event) => {
      let nextIndex = index;
      if (event.key === 'ArrowRight') nextIndex = (index + 1) % bundleTabs.length;
      else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + bundleTabs.length) % bundleTabs.length;
      else if (event.key === 'Home') nextIndex = 0;
      else if (event.key === 'End') nextIndex = bundleTabs.length - 1;
      else return;
      event.preventDefault();
      selectBundle(nextIndex, true);
    });
  });

  bundleSelector.querySelectorAll('[data-next-bundle]').forEach((button) => {
    button.addEventListener('click', () => {
      selectBundle(Number(button.dataset.nextBundle), true);
    });
  });
}
