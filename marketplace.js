(() => {
  document.querySelectorAll('.business-card img, .profile-hero__media img').forEach((image) => {
    image.addEventListener('error', () => {
      if (image.dataset.fallbackApplied) return;
      image.dataset.fallbackApplied = 'true';
      image.src = '/assets/reimage-logo-2026-transparent.png';
      image.style.objectFit = 'contain';
      image.style.padding = '14%';
    });
  });

  const metricsEndpoint = document.querySelector('meta[name="marketplace-events-endpoint"]')?.content;
  const measurementAllowed = () => window.reimagePrivacy?.analyticsAllowed() === true;
  const sendMetric = (business, category, event) => {
    if (!measurementAllowed() || !metricsEndpoint || !business) return;
    fetch(metricsEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ business, category, event }),
      keepalive: true
    }).catch(() => {});
  };

  const profile = document.querySelector('[data-profile-business]');
  let countedProfile = false;
  let observer;
  function syncMeasurement() {
    if (!measurementAllowed()) {
      observer?.disconnect();
      return;
    }
    if (profile && !countedProfile) {
      sendMetric(profile.dataset.profileBusiness, profile.dataset.profileCategory, 'profile_view');
      countedProfile = true;
    }
    document.querySelectorAll('.business-card--featured').forEach(card => observer?.observe(card));
  }


  document.querySelectorAll('a.button[href^="http"]').forEach((link) => {
    link.addEventListener('click', () => {
      const card = link.closest('[data-business-card]');
      sendMetric(card?.dataset.slug || profile?.dataset.profileBusiness, card?.dataset.primaryCategory || profile?.dataset.profileCategory, 'outbound_click');
    });
  });

  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!measurementAllowed() || !entry.isIntersecting) return;
        const card = entry.target;
        const key = `marketplace-feature:${card.dataset.primaryCategory}:${card.dataset.slug}`;
        try {
          if (!sessionStorage.getItem(key)) {
            sendMetric(card.dataset.slug, card.dataset.primaryCategory, 'featured_impression');
            sessionStorage.setItem(key, '1');
          }
        } catch {
          sendMetric(card.dataset.slug, card.dataset.primaryCategory, 'featured_impression');
        }
        observer.unobserve(card);
      });
    }, { threshold: .5 });

  }

  window.addEventListener('reimage:consent', syncMeasurement);
  syncMeasurement();

  const searchInput = document.getElementById('marketSearch');
  const searchForm = document.getElementById('marketSearchForm');
  const categoryFilter = document.getElementById('categoryFilter');
  const locationFilter = document.getElementById('locationFilter');
  const businessGrid = document.getElementById('businessGrid');
  const resultsCount = document.getElementById('resultsCount');
  const emptyState = document.getElementById('emptyState');
  const activeFilters = document.getElementById('activeFilters');

  if (!searchInput || !categoryFilter || !locationFilter || !businessGrid) return;

  const normalize = (value) => String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

  const params = new URLSearchParams(window.location.search);
  if (['auto-body-towing', 'car-audio-detailing'].includes(params.get('category'))) params.set('category', 'automobile-services');
  if (['barbershops', 'hair-braiding'].includes(params.get('category'))) params.set('category', 'hair-services');
  const validCategory = [...categoryFilter.options].some(option => option.value === params.get('category'));
  const validLocation = [...locationFilter.options].some((option) => option.value === params.get('location'));
  const state = {
    query: params.get('q') || '',
    category: validCategory ? params.get('category') : 'all',
    location: validLocation ? params.get('location') : 'all'
  };

  searchInput.value = state.query;
  locationFilter.value = state.location;

  function cardMatches(card) {
    const terms = normalize(state.query).split(/\s+/).filter(Boolean);
    const haystack = normalize(card.dataset.search);
    const categoryMatch = state.category === 'all' || card.dataset.categories.split(' ').includes(state.category);
    const locations = card.dataset.location.split(' ');
    const locationMatch = state.location === 'all' || locations.includes(state.location);
    const searchMatch = !terms.length || terms.every((term) => haystack.includes(term));
    return categoryMatch && locationMatch && searchMatch;
  }

  function syncUrl() {
    const next = new URLSearchParams();
    if (state.query) next.set('q', state.query);
    if (state.category !== 'all') next.set('category', state.category);
    if (state.location !== 'all') next.set('location', state.location);
    const query = next.toString();
    window.history.replaceState({}, '', `${window.location.pathname}${query ? `?${query}` : ''}`);
  }

  document.addEventListener('discover-listings-loaded',renderFilters);
  function renderFilters() {
    categoryFilter.value = state.category;

    let visible = 0;
    for (const card of businessGrid.querySelectorAll('[data-business-card]')) {
      card.hidden = !cardMatches(card);
      if (!card.hidden) visible++;
    }
    if (resultsCount) resultsCount.textContent = `${visible} ${visible === 1 ? 'business' : 'businesses'}`;
    if (emptyState) emptyState.hidden = visible !== 0;
    if (businessGrid) businessGrid.hidden = visible === 0 || !businessGrid.querySelector('[data-business-card]:not([hidden])');

    const labels = [];
    if (state.query) labels.push(`Search: “${state.query}”`);
    if (state.category !== 'all') labels.push(categoryFilter.selectedOptions[0]?.textContent.trim());
    if (state.location !== 'all') labels.push(locationFilter.selectedOptions[0]?.textContent.trim());
    if (activeFilters) {
      activeFilters.hidden = labels.length === 0;
      activeFilters.innerHTML = labels.length ? '<span></span><button type="button" data-clear-all>Clear all</button>' : '';
      if (labels.length) activeFilters.querySelector('span').textContent = `Showing ${labels.join(' · ')}`;
      activeFilters.querySelector('[data-clear-all]')?.addEventListener('click', clearAll);
    }

    syncUrl();
  }

  function clearAll() {
    state.query = '';
    state.category = 'all';
    state.location = 'all';
    searchInput.value = '';
    locationFilter.value = 'all';
    renderFilters();
    searchInput.focus();
  }

  searchForm.addEventListener('submit', (event) => {
    event.preventDefault();
    state.query = searchInput.value.trim();
    renderFilters();
  });

  searchInput.addEventListener('input', () => {
    state.query = searchInput.value.trim();
    renderFilters();
  });

  const filters = document.getElementById('discoverFilters');
  const filterToggle = document.getElementById('filterToggle');
  function showFilters(open) {
    filters.hidden = !open;
    filterToggle.setAttribute('aria-expanded', String(open));
  }

  filterToggle.addEventListener('click', () => showFilters(filters.hidden));
  document.addEventListener('click', event => {
    if (!filters.hidden && !filters.contains(event.target) && !filterToggle.contains(event.target)) showFilters(false);
  });
  filterToggle.closest('.discover-toolbar').addEventListener('keydown', event => {
    if (event.key !== 'Escape' || filters.hidden) return;
    showFilters(false);
    filterToggle.focus();
  });

  categoryFilter.addEventListener('change', () => {
    state.category = categoryFilter.value;
    renderFilters();
  });

  locationFilter.addEventListener('change', () => {
    state.location = locationFilter.value;
    renderFilters();
  });

  document.querySelectorAll('[data-quick-search]').forEach((button) => {
    button.addEventListener('click', () => {
      state.query = button.dataset.quickSearch;
      searchInput.value = state.query;
      renderFilters();
    });
  });

  document.getElementById('clearFilters')?.addEventListener('click', clearAll);
  renderFilters();
  filterToggle.hidden = false;
})();
