import { hours, reviews } from './profile-visit.mjs';
import { profileGuides } from './profile-guides.mjs';
import { agencyGuide, agencyPages } from './agency-search.mjs';
import fs from 'node:fs';
import { categoryRedirects } from './category-redirects.mjs';
import { normalizeAutomobileCategories } from './automobile-categories.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { categoryTopics, locationFilters, marketSearch } from './search-content.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const profilePhotos = JSON.parse(fs.readFileSync(path.join(root, 'scripts/profile-photos.json'), 'utf8'));
const publishedFaqs = JSON.parse(fs.readFileSync(path.join(root, 'scripts/profile-faqs.json'), 'utf8'));

function profileModified(business) {
  return [business.verifiedAt || data.verifiedAt, profileGuides[business.slug] ? '2026-11-28' : ''].sort().at(-1);
}

const dataPath = process.env.MARKETPLACE_DATA_PATH || path.join(root, 'marketplace-data.json');
const data = normalizeAutomobileCategories(JSON.parse(fs.readFileSync(dataPath, 'utf8')));
const actionAudio = data.businesses.find(({slug}) => slug === 'action-audio');
if (actionAudio?.shortBio.startsWith('Interior and exterior car detailing and window tinting in Hartford;')) {
  actionAudio.shortBio = 'Car audio, remote starters, detailing and window tinting at two Connecticut shops in Hartford and Wethersfield. Established in 1983.';
}
if (actionAudio?.longBio.startsWith('Action Audio offers interior and exterior auto detailing and window tinting at 2814')) {
  actionAudio.longBio = 'Both Action Audio locations offer detailing, tint and vehicle electronics installation. Visit 2814 Main Street in Hartford or 105 Silas Deane Highway in Wethersfield. The online estimate form accepts vehicle and service details. The team follows up to confirm pricing and appointment availability.';
}
// Keep legacy CMS category descriptions aligned with the expanded directory.
for (const category of data.categories) {
  category.description = category.description
    .replace('signature Hartford flavors.', 'local flavors across Central Connecticut.')
    .replace('memorable nights out in Hartford.', 'memorable nights out in Central Connecticut.');
}
const siteUrl = 'https://reimagebs.com';
const hartfordOutingsPath = '/marketplace/guides/things-to-do-in-hartford/';
const guidePath = '/marketplace/guides/new-britain-avenue-hartford/';
const editorialPath = '/marketplace/about/';
const categoryMap = new Map(data.categories.map((category) => [category.slug, category]));
const businessMap = new Map(data.businesses.map((business) => [business.slug, business]));

const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
}[character]));

const escapeJson = (value) => JSON.stringify(value).replace(/</g, '\\u003c');
const formatDate = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
const categoryName = (slug) => categoryMap.get(slug)?.name || slug;
const categoryUrl = (slug) => `/marketplace/categories/${slug}/`;
const profileUrl = (slug) => `/marketplace/businesses/${slug}/`;
const locationUrl = (slug) => `/marketplace/locations/${slug}/`;
const businessesInLocation = (slug) => data.businesses.filter(business => (business.locations || [business.locationKey]).includes(slug));
const populatedLocations = locationFilters.filter(location => businessesInLocation(location.slug).length);
const searchUpdatedAt = [data.verifiedAt, marketSearch.reviewed, ...data.businesses.map(business => business.verifiedAt || data.verifiedAt)].sort().at(-1);
const topicFor = category => categoryTopics[category.slug] || { heading: category.name, terms: [category.name], copy: category.description };

function faqSchema(faqs, pageUrl) {
  return { '@type': 'FAQPage', '@id': `${pageUrl}#faq`, mainEntity: faqs.map(([name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } })) };
}

function faqSection(faqs, title) {
  const rows = faqs.map(([question, answer]) =>
    `<details><summary>${escapeHtml(question)}</summary><p>${escapeHtml(answer)}</p></details>`
  ).join('');
  return `<section class="agency-faq" id="faq" aria-labelledby="agency-faq-title"><h2 id="agency-faq-title">${escapeHtml(title)}</h2>${rows}</section>`;
}

function browseGuides() {
  return `<section class="market-section discovery-guides" id="browse-guides"><div class="market-wrap"><div class="section-heading"><div><p class="eyebrow">Explore by service or place</p><h2>Find the local business you need.</h2></div></div><p>Browse a dedicated guide for every service filter, with business specialties, locations, and official links.</p><div class="discovery-guide-grid">${data.categories.map(category => `<article><h3><a href="${categoryUrl(category.slug)}">${escapeHtml(category.name)}</a></h3><p>${escapeHtml(category.description)}</p></article>`).join('')}</div><h3>Browse businesses by area</h3><p>Choose a Central Connecticut town, other Connecticut service areas, or the clearly marked listings beyond Central Connecticut.</p><ul class="discovery-location-links">${populatedLocations.map(location => `<li><a href="${locationUrl(location.slug)}">${escapeHtml(location.name)} businesses</a></li>`).join('')}</ul><p class="directory-owner-resource">Planning your next business move? Read <a href="/market-signals.html">economic signals for business loan, hiring, and pricing decisions</a>.</p></div></section>`;
}

const logoAssets = {
  'munroes-tire-service': 'assets/marketplace/logos/munroes-tire-service.png',
  'vendetta': 'assets/marketplace/logos/vendetta-wordmark-pink.svg',
  'bethaney-brenner-dmd': 'assets/marketplace/logos/bethaney-brenner-dmd-black.webp',
  'comma-vintage': 'assets/marketplace/logos/comma-vintage.webp',
  'botticello-auto-repair': 'assets/marketplace/logos/botticello-auto-repair-2026.png',
  'tuff-cuts': 'assets/marketplace/logos/tuff-cuts-black-white.png',
  'dr-frank-aieta': 'assets/marketplace/logos/dr-frank-aieta.png',
  'fish-n-tingz': 'assets/marketplace/logos/fish-n-tingz.webp',
  'blue-hills-cafe': 'assets/marketplace/logos/blue-hills-cafe.jpg',
  'action-audio': 'assets/marketplace/logos/action-audio.webp',
  'amanah-medical-care': 'assets/marketplace/logos/amanah-medical-care.png',
  'las-tortas-mx': 'assets/las-tortas/logo.png',
  'jam-roc': 'assets/marketplace/logos/jam-roc.webp',
  'fusion-health-juice-bar': 'assets/marketplace/logos/fusion-health-juice-bar.png',
  '881-grab-and-go': 'assets/marketplace/logos/881-grab-and-go.png',
  'the-patio': 'assets/marketplace/logos/the-patio.webp',
  'lunch-box': 'assets/marketplace/logos/lunch-box.png',
  'mi-buen-pastor-mexican-fusion': 'assets/marketplace/logos/mi-buen-pastor-mexican-fusion-transparent.png',
  'car-craft-auto-body-towing': 'assets/marketplace/logos/car-craft-auto-body-towing.png',
  'rent-me-ct': 'assets/marketplace/logos/rent-me-ct.png',
  'cr8-autos': 'assets/marketplace/logos/cr8-autos.png',
  'empire-elite-rides': 'assets/marketplace/logos/empire-elite-rides.png',
  'techniq-skin-beauty': 'assets/marketplace/logos/techniq-skin-beauty.png',
  'lories-african-hair-braiding': 'assets/marketplace/logos/lories-african-hair-braiding-2026.webp',
  'living-word-imprints': 'assets/marketplace/logos/living-word-imprints.png',
  'andaleeb-enterprises': 'assets/marketplace/logos/andaleeb-wordmark.png',
  'the-anchor-collective': 'assets/marketplace/logos/the-anchor-collective.png'
};

const cuisineBySlug = {
  'fusion-health-juice-bar': ['Jamaican', 'Juice bar', 'Smoothies'],
  '881-grab-and-go': ['Caribbean', 'Jamaican', 'American'],
  'the-patio': ['American', 'Cocktails'],
  'lunch-box': ['Caribbean', 'Jamaican'],
  'mi-buen-pastor-mexican-fusion': ['Mexican', 'Mexican fusion']
};

const corridorSlugs = new Set([
  'lories-african-hair-braiding',
  'fusion-health-juice-bar',
  '881-grab-and-go',
  'mi-buen-pastor-mexican-fusion'
]);

function validateData() {
  const categorySlugs = new Set();
  const businessSlugs = new Set();
  for (const category of data.categories) {
    if (!category.slug || !category.name || !category.description) throw new Error(`Incomplete category: ${category.slug || 'unknown'}`);
    if (categorySlugs.has(category.slug)) throw new Error(`Duplicate category slug: ${category.slug}`);
    categorySlugs.add(category.slug);
  }
  for (const business of data.businesses) {
    const required = ['slug', 'name', 'ctaLabel', 'image', 'imageAlt', 'shortBio', 'longBio'];
    for (const field of required) if (!business[field]) throw new Error(`${business.slug || business.name || 'Business'} is missing ${field}`);
    if (!business.websitePending && (!business.website || !business.ctaUrl)) throw new Error(`${business.slug} needs website and CTA URLs`);
    if (businessSlugs.has(business.slug)) throw new Error(`Duplicate business slug: ${business.slug}`);
    businessSlugs.add(business.slug);
    if (!business.categories?.length) throw new Error(`${business.slug} needs a category`);
    business.categories.forEach((slug) => {
      if (!categorySlugs.has(slug)) throw new Error(`${business.slug} references unknown category ${slug}`);
    });
    if (!business.address && !business.serviceArea) throw new Error(`${business.slug} needs an address or service area`);
    if (!business.specialties?.length || !business.faq?.length) throw new Error(`${business.slug} needs specialties and FAQs`);
  }
  for (const category of data.categories) {
    if (!businessMap.has(category.featured)) throw new Error(`${category.slug} has an invalid featured business`);
  }
}

function navigation(active = 'marketplace') {
  return `<nav class="navbar" id="navbar" aria-label="Main navigation">
    <a class="nav-logo new-brand" href="/index.html" aria-label="RE IMAGE homepage"><img src="/assets/reimage-logo-2026-transparent.png" alt="RE IMAGE"></a>
    <button class="menu-btn" id="menuBtn" type="button" aria-label="Open navigation" aria-expanded="false" aria-controls="navLinks"><svg aria-hidden="true" fill="none" height="24" viewBox="0 0 24 24" width="24"><rect fill="currentColor" height="2" rx="1" width="24" y="4"></rect><rect fill="currentColor" height="2" rx="1" width="24" y="11"></rect><rect fill="currentColor" height="2" rx="1" width="24" y="18"></rect></svg></button>
    <ul class="nav-links" id="navLinks">
      <li><a href="/website-development.html">Systems</a></li><li><a href="/marketing.html">Marketing</a></li>
      <li><a href="/products.html">Products</a></li>
      <li><a href="/marketplace.html"${active === 'marketplace' ? ' class="active" aria-current="page"' : ''}>Discover</a></li>
      <li><a href="/our-work.html">Portfolio</a></li>
      <li><a href="https://login.reimagebs.com/">Client Login</a></li>
      <li><details class="nav-more"><summary aria-expanded="false" aria-controls="moreLinks">More</summary><ul class="nav-more-links" id="moreLinks"><li><a href="/careers.html">Careers</a></li><li><a href="/market-signals.html">Market Signals</a></li></ul></details></li>
      <li><a class="nav-cta" href="/start-with-us.html">Start With Us</a></li>
    </ul>
  </nav>`;
}

function footer() {
  return `<footer class="minimal-footer public-site-footer">
    <a class="new-brand" href="/index.html#home" aria-label="RE IMAGE homepage"><img src="/assets/reimage-logo-2026-transparent.png" alt="RE IMAGE"></a>
    <p>Custom business operating systems, built around you.</p>
    <div><a href="/website-development.html">Systems</a><a href="/products.html">Products</a><a href="/marketplace.html">Discover</a><a href="/our-work.html">Portfolio</a><a href="/start-with-us.html">Contact</a><a href="https://login.reimagebs.com">Client Login</a></div>
    <small>© ${new Date().getFullYear()} RE IMAGE Business Solutions. All rights reserved.</small>
  </footer>`;
}

function categoryDirectory() {
  return `<nav class="marketplace-category-directory" aria-label="Central Connecticut business categories"><div class="market-wrap"><strong>Browse local businesses</strong><div><a href="/marketplace.html">All businesses</a>${data.categories.map((category) => `<a href="${categoryUrl(category.slug)}">${escapeHtml(category.name)}</a>`).join('')}${populatedLocations.map(location => `<a href="${locationUrl(location.slug)}">${escapeHtml(location.name)}</a>`).join('')}<a href="${hartfordOutingsPath}">Things to do in Hartford</a><a href="${guidePath}">New Britain Avenue guide</a><a href="${editorialPath}">About this directory</a></div></div></nav>`;
}

function absoluteAsset(value) {
  return value.startsWith('http') ? value : `${siteUrl}/${value.replace(/^\//, '')}`;
}

function head({ title, description, canonical, image = `${siteUrl}/assets/reimage-logo-2026-transparent.png`, imageAlt = 'RE IMAGE Central Connecticut local business guide', schema = [] }) {
  const absoluteImage = absoluteAsset(image);
  return `<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="author" content="RE IMAGE Business Solutions">
  <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1">
  <meta name="googlebot" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1">
  <meta name="bingbot" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1">
  <meta name="theme-color" content="#0877e8">
  <meta name="marketplace-events-endpoint" content="https://uybcjtigyujoyrunecto.supabase.co/functions/v1/record-marketplace-event">
  <link rel="canonical" href="${canonical}">
  <link rel="alternate" hreflang="en-US" href="${canonical}">
  <link rel="alternate" hreflang="x-default" href="${canonical}">
  <link rel="alternate" type="text/plain" href="${siteUrl}/llms.txt" title="RE IMAGE site overview">
  <link rel="icon" href="/assets/reimage-logo-2026-transparent.png">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="en_US">
  <meta property="og:site_name" content="Central Connecticut Discover by RE IMAGE">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${absoluteImage}">
  <meta property="og:image:alt" content="${escapeHtml(imageAlt)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${absoluteImage}">
  <meta name="twitter:image:alt" content="${escapeHtml(imageAlt)}">
  <link rel="stylesheet" href="/public-shell.css?v=20261128-1">
  <link rel="stylesheet" href="/marketplace.css?v=20261116-hero-logo">
  ${schema.map((item) => `<script type="application/ld+json">${escapeJson(item)}</script>`).join('\n  ')}
  <link rel="stylesheet" href="/public-typography.css?v=20260914-1">
  <link rel="stylesheet" href="/agency-faq.css?v=20261128-3">${canonical.includes('/marketplace/businesses/') ? '\n  <link rel="stylesheet" href="/profile-guides.css?v=20261128-3">' : ''}
</head>`;
}

function addressText(business) {
  if (!business.address) return business.serviceArea;
  return `${business.address.street}, ${business.address.city}, ${[business.address.state, business.address.postalCode].filter(Boolean).join(' ')}`;
}

function directionsUrl(business) {
  return business.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addressText(business))}` : '';
}

function profileFaqs(business) {
  if (business.slug === 'fusion-health-juice-bar') return [];
  const published = publishedFaqs[business.slug] || [];
  const questions = new Set(published.map(([question]) => question.toLowerCase()));
  const directory = business.faq.filter(([question]) => !questions.has(question.toLowerCase())
    && !/\bwhere\b|pick up|in connecticut|where does .* operate/i.test(question));
  // The store's current FAQ supersedes older service-by-location answers.
  return business.slug === 'action-audio' ? published : [...published, ...directory];
}

function businessLogo(business) {
  const logo = logoAssets[business.slug];
  const title = `${business.name} logo`;
  if (business.slug === 'blue-hills-cafe') {
    return `<span class="blue-hills-logo-crop"><img src="/${logo}" alt="${escapeHtml(title)}" loading="lazy" decoding="async"></span>`;
  }
  if (logo) {
    return `<img class="business-logo" src="/${logo}" alt="${escapeHtml(title)}" loading="lazy" decoding="async">`;
  }
  const initials = business.name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]).join('').toUpperCase();
  return `<span class="business-wordmark" role="img" aria-label="${escapeHtml(title)}"><span aria-hidden="true">${escapeHtml(initials)}</span><strong>${escapeHtml(business.name)}</strong></span>`;
}

function primaryAction(business, arrow = '') {
  if (business.websitePending) return `<button class="button button--pending" type="button" disabled>${escapeHtml(business.ctaLabel)}</button>`;
  return `<a class="button button--primary" href="${escapeHtml(business.ctaUrl)}" target="_blank" rel="noopener">${escapeHtml(business.ctaLabel)}${arrow}</a>`;
}

const discoverySearchPhrases = {
  'the-patio': 'things to do in Hartford date night mini golf live music',
  'blue-hills-cafe': 'things to do in Hartford at night',
  'rent-me-ct': 'cars to rent near Hartford CT rental cars',
  'car-craft-auto-body-towing': 'choosing the best body shops in the Hartford area auto body shop near Hartford CT'
};

function card(business, options = {}) {
  const primary = categoryMap.get(business.categories[0]);
  const isBeyond = business.regionRank === 4;
  const featured = options.featured;
  const directWebsite = ['munroes-tire-service', 'blue-hills-cafe', 'action-audio', 'tuff-cuts', 'comma-vintage', 'bethaney-brenner-dmd'].includes(business.slug);
  const officialLink = business.slug === 'action-audio' ? business.ctaUrl : business.website;
  const cardHref = directWebsite ? officialLink : profileUrl(business.slug);
  const cardLabel = directWebsite ? `Visit ${business.name} website` : `View ${business.name} profile`;
  const searchText = [business.name, business.locationLabel, addressText(business), business.shortBio, discoverySearchPhrases[business.slug], ...business.specialties, ...business.tags, ...business.categories.map(categoryName)].join(' ').toLowerCase();
  return `<article class="business-card${featured ? ' business-card--featured' : ''}" data-business-card data-slug="${business.slug}" data-primary-category="${business.categories[0]}" data-categories="${business.categories.join(' ')}" data-location="${(business.locations || [business.locationKey]).join(' ')}" data-rank="${business.regionRank}" data-search="${escapeHtml(searchText)}">
    <a class="business-card__media business-card__logo" href="${escapeHtml(cardHref)}" aria-label="${escapeHtml(cardLabel)}">
      <span class="business-logo-stage business-logo-stage--${business.slug}">${businessLogo(business)}</span>
      ${featured ? `<span class="feature-badge">${escapeHtml(business.featuredLabel || 'Featured')}</span>` : ''}
      ${isBeyond ? '<span class="area-badge">Beyond Central Connecticut</span>' : ''}
    </a>
    <div class="business-card__body">
      <div class="business-card__meta"><a href="${categoryUrl(primary.slug)}">${escapeHtml(primary.shortName)}</a><span>${escapeHtml(business.locationLabel)}</span></div>
      <h3><a href="${escapeHtml(cardHref)}">${escapeHtml(business.name)}</a></h3>
      <p>${escapeHtml(business.shortBio)}</p>
      <ul class="specialty-list" aria-label="Specialties">${business.specialties.slice(0, 3).map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>
      <div class="business-card__actions">${primaryAction(business)}<a class="text-link" href="${profileUrl(business.slug)}">View profile <span aria-hidden="true">→</span></a></div>
    </div>
  </article>`;
}

function shell({ title, description, canonical, image, imageAlt, schema, body, pageClass = '' }) {
  return `<!doctype html>
<html lang="en">
  ${head({ title, description, canonical, image, imageAlt, schema })}
<body class="marketplace-page ${pageClass}">
  <a class="skip-link" href="#main-content">Skip to marketplace content</a>
  ${navigation()}
  ${body}
  ${categoryDirectory()}
  ${footer()}
  <script src="/public-shell.js?v=20261007-3" defer></script>
  <script src="/marketplace.js?v=20261105-3" defer></script>
</body>
</html>\n`;
}

function hubSchema() {
  return [{
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization', '@id': `${siteUrl}/#organization`, name: 'RE IMAGE Business Solutions', alternateName: 'RE IMAGE', url: `${siteUrl}/`,
        logo: { '@type': 'ImageObject', url: `${siteUrl}/assets/reimage-logo-2026-transparent.png` },
        email: 'reimagebs@gmail.com', telephone: '+1-860-718-5928',
        areaServed: [{ '@type': 'City', name: 'Hartford', containedInPlace: { '@type': 'State', name: 'Connecticut' } }, { '@type': 'AdministrativeArea', name: 'Central Connecticut' }]
      },
      {
        '@type': 'WebSite', '@id': `${siteUrl}/#website`, name: 'RE IMAGE Business Solutions', url: `${siteUrl}/`, publisher: { '@id': `${siteUrl}/#organization` }, inLanguage: 'en-US',
        potentialAction: { '@type': 'SearchAction', target: `${siteUrl}/marketplace.html?q={search_term_string}`, 'query-input': 'required name=search_term_string' }
      },
      {
        '@type': 'CollectionPage', '@id': `${siteUrl}/marketplace.html#webpage`, name: 'Central Connecticut Local Business Directory by RE IMAGE', url: `${siteUrl}/marketplace.html`,
        description: 'Discover restaurants, rental cars, auto body shops, skincare, hair braiding, printing, property rentals, and local services in Central Connecticut.',
        isPartOf: { '@id': `${siteUrl}/#website` }, publisher: { '@id': `${siteUrl}/#organization` }, dateModified: searchUpdatedAt, inLanguage: 'en-US',
        hasPart: [...data.categories.map(category => ({ '@type': 'CollectionPage', name: category.name, url: `${siteUrl}${categoryUrl(category.slug)}` })), ...populatedLocations.map(location => ({ '@type': 'CollectionPage', name: location.title, url: `${siteUrl}${locationUrl(location.slug)}` }))],
        about: { '@type': 'AdministrativeArea', name: 'Central Connecticut', containedInPlace: { '@type': 'State', name: 'Connecticut' } },
        mainEntity: {
          '@type': 'ItemList', name: 'Businesses in Central Connecticut', numberOfItems: data.businesses.length,
          itemListElement: data.businesses.map((business, index) => ({ '@type': 'ListItem', position: index + 1, name: business.name, url: `${siteUrl}${profileUrl(business.slug)}` }))
        }
      }
    ]
  }];
}

function generateHub() {
  // Keep the requested Discover order stable across repository and CMS builds.
  const foodPick = categoryMap.get('restaurants-drinks')?.featured;
  const firstChoices = ['car-craft-auto-body-towing', 'rent-me-ct', foodPick];
  const lastChoices = ['mi-buen-pastor-mexican-fusion', 'the-anchor-collective', 'living-word-imprints'];
  // Restore the published slots on either side of Anchor's former spot.
  const restoredSlots = ['andaleeb-enterprises', 'bethaney-brenner-dmd', 'comma-vintage'];

  function discoverOrder(businesses, directory) {
    const slugs = new Set(businesses.map(business => business.slug));
    const reserved = new Set([...lastChoices, ...restoredSlots]);
    const ordered = [...new Set([...firstChoices, ...slugs])].filter(slug => slugs.has(slug) && !reserved.has(slug));
    const firstRestoredIndex = directory ? 9 : 7;
    ordered.splice(firstRestoredIndex, 0, ...restoredSlots.filter(slug => slugs.has(slug)));
    if (directory) ordered.push(...lastChoices.filter(slug => slugs.has(slug)));
    for (const [first, second] of [
      ['fish-n-tingz', 'fusion-health-juice-bar'],
      ['action-audio', 'lories-african-hair-braiding'],
      ['dr-frank-aieta', 'techniq-skin-beauty']
    ]) {
      const firstIndex = ordered.indexOf(first);
      const secondIndex = ordered.indexOf(second);
      if (firstIndex !== -1 && secondIndex !== -1) {
        [ordered[firstIndex], ordered[secondIndex]] = [ordered[secondIndex], ordered[firstIndex]];
      }
    }
    if (ordered.includes('vendetta') && ordered.includes('jam-roc')) {
      ordered.splice(ordered.indexOf('vendetta'), 1);
      ordered.splice(ordered.indexOf('jam-roc'), 0, 'vendetta');
    }
    if (ordered.includes('las-tortas-mx') && ordered.includes('jam-roc')) {
      ordered.splice(ordered.indexOf('las-tortas-mx'), 1);
      ordered.splice(ordered.indexOf('jam-roc'), 0, 'las-tortas-mx');
    }
    if (directory && ordered.includes('jam-roc') && ordered.includes('mi-buen-pastor-mexican-fusion')) {
      ordered.splice(ordered.indexOf('jam-roc'), 1);
      ordered.splice(ordered.indexOf('mi-buen-pastor-mexican-fusion') + 1, 0, 'jam-roc');
    }
    return ordered.map(slug => businessMap.get(slug));
  }

  const centralConnecticutBusinesses = discoverOrder(data.businesses.filter(business => business.regionRank < 4), true);
  const beyondBusinesses = data.businesses.filter(business => business.regionRank === 4);
  const featuredBusinesses = [...new Set([...firstChoices, ...data.categories.map(category => category.featured), ...restoredSlots])]
    .map(slug => businessMap.get(slug)).filter(business => business && business.regionRank < 4);
  const featured = discoverOrder(featuredBusinesses, false);
  const filterCategories = [...data.categories].sort((a, b) => Number(b.slug === 'clothing-accessories') - Number(a.slug === 'clothing-accessories'));
  const embedded = escapeJson({ categories: data.categories, businesses: data.businesses.map((business) => ({ slug: business.slug, name: business.name, categories: business.categories, locationKey: business.locationKey, regionRank: business.regionRank, specialties: business.specialties, tags: business.tags, shortBio: business.shortBio })) });
  const body = `<main id="main-content">
    <section class="market-hero">
      <div class="market-wrap market-hero__inner">
        <h1>Discover Central Connecticut’s <em>local businesses.</em></h1>
        <form class="market-search" id="marketSearchForm" role="search">
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m21 21-4.35-4.35m1.35-5.65a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z"/></svg>
          <label class="visually-hidden" for="marketSearch">Search Central Connecticut businesses</label>
          <input id="marketSearch" name="q" type="search" autocomplete="off" placeholder="Search food, cars, skincare, printing…">
          <button type="submit">Search</button>
        </form>
        <a class="button button--primary market-hero__featured-cta" href="/discover-plans.html">Get featured</a>
      </div>
    </section>

    <section class="discovery-bar" aria-label="Marketplace filters">
      <div class="market-wrap">
        <div class="directory-filters" hidden>
          <label class="filter-select"><span class="visually-hidden">Business category</span><select id="categoryFilter"><option value="all">All categories</option>${filterCategories.map(category => `<option value="${category.slug}"${category.slug === 'restaurants-drinks' ? ` data-featured-pick="${escapeHtml(foodPick)}"` : ''}>${escapeHtml(category.shortName)}</option>`).join('')}</select></label>
          <label class="filter-select"><span class="visually-hidden">Location</span><select id="locationFilter"><option value="all">All locations</option>${locationFilters.map(location => `<option value="${location.slug}">${escapeHtml(location.name)}</option>`).join('')}</select></label>
        </div>
        <noscript><a href="#browse-guides">Browse categories and locations</a></noscript>
      </div>
    </section>

    <script defer src="/discover-sponsors.js"></script>
    <section class="market-section featured-section" aria-labelledby="featuredTitle">
      <div class="market-wrap">
        <div class="section-heading"><div><p class="eyebrow">Featured in Central Connecticut</p><h2 id="featuredTitle">Local standouts.</h2></div></div>
        <div class="featured-rail" id="featuredRail">${featured.map((business) => card(business, { featured: true })).join('')}</div>
      </div>
    </section>

    <section class="market-section directory-section" aria-labelledby="directoryTitle">
      <div class="market-wrap">
        <div class="directory-heading"><div><p class="eyebrow">The local directory</p><h2 id="directoryTitle">Businesses across Central Connecticut</h2></div><p class="results-count" id="resultsCount" aria-live="polite">${centralConnecticutBusinesses.length} businesses</p></div>
        <div class="active-filters" id="activeFilters" hidden></div>
        <div class="business-grid" id="businessGrid">${centralConnecticutBusinesses.map((business) => card(business)).join('')}</div>
        <div class="empty-state" id="emptyState" hidden><span>0 results</span><h3>No exact matches yet.</h3><p>Try a broader service, clear the town filter, or tell RE IMAGE which Central Connecticut business should be added.</p><button class="button button--primary" id="clearFilters" type="button">Clear filters</button></div>
      </div>
    </section>

    <section class="market-section beyond-section" id="beyond" aria-labelledby="beyondTitle">
      <div class="market-wrap"><div class="section-heading"><div><p class="eyebrow">Beyond Central Connecticut</p><h2 id="beyondTitle">Trusted businesses farther out.</h2></div><p>These RE IMAGE clients serve New York and other markets outside Central Connecticut.</p></div><div class="business-grid" id="beyondGrid">${beyondBusinesses.map((business) => card(business)).join('')}</div></div>
    </section>

    ${browseGuides()}

    <script id="marketplaceData" type="application/json">${embedded}</script>
  </main>`;

  return shell({ title: 'Discover Hartford, CT | Things to Do & Local Businesses | RE IMAGE', description: 'Explore things to do in Hartford, from live music and mini golf to Caribbean food. Find nearby car rentals, collision repair, barbershops, and other local businesses.', canonical: `${siteUrl}/marketplace.html`, imageAlt: 'RE IMAGE Central Connecticut local business directory', schema: hubSchema(), body, pageClass: 'marketplace-hub' });
}

function generateCategory(category) {
  const businesses = data.businesses.filter((business) => business.categories.includes(category.slug)).sort((a, b) => a.regionRank - b.regionRank || a.name.localeCompare(b.name));
  if (category.slug === 'restaurants-drinks') {
    const last = ['mi-buen-pastor-mexican-fusion', 'jam-roc'];
    businesses.sort((a, b) => last.indexOf(a.slug) - last.indexOf(b.slug));
  }
  const featured = businessMap.get(category.featured);
  const categoryLocation = businesses.some((business) => business.regionRank < 4) ? 'in Central Connecticut' : 'beyond Central Connecticut';
  const topic = topicFor(category);
  const title = topic.title || `${category.name} ${categoryLocation}`;
  const description = topic.description || category.description;
  const categoryFaqs = [
    ...(topic.faq ? [topic.faq] : []),
    [`Which ${category.name.toLowerCase()} businesses are listed?`, `${businesses.map(business => business.name).join(', ')} ${businesses.length === 1 ? 'is listed' : 'are listed'} in this category. Check each profile for specialties, location or service area, and the official business website.`],
    [`Where do these ${category.name.toLowerCase()} businesses operate?`, `The listed locations or service areas are ${[...new Set(businesses.map(business => business.locationLabel))].join('; ')}. A service area is not necessarily a storefront. Confirm the specific location and availability directly with the business.`],
    [`How do I compare ${category.name.toLowerCase()} providers?`, topic.copy]
  ];
  const breadcrumb = { '@type': 'BreadcrumbList', '@id': `${siteUrl}${categoryUrl(category.slug)}#breadcrumb`, itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Discover', item: `${siteUrl}/marketplace.html` }, { '@type': 'ListItem', position: 2, name: category.name, item: `${siteUrl}${categoryUrl(category.slug)}` }] };
  const schema = [{
    '@context': 'https://schema.org', '@graph': [{
      '@type': 'CollectionPage', '@id': `${siteUrl}${categoryUrl(category.slug)}#webpage`, name: title, url: `${siteUrl}${categoryUrl(category.slug)}`, description,
      isPartOf: { '@id': `${siteUrl}/#website` }, publisher: { '@id': `${siteUrl}/#organization` }, dateModified: searchUpdatedAt, inLanguage: 'en-US',
      about: [{ '@type': 'Thing', name: category.name }, ...businesses.map(business => ({ '@type': 'Place', name: business.locationLabel }))], keywords: topic.terms.join(', '), breadcrumb: { '@id': breadcrumb['@id'] },
      mainEntity: { '@type': 'ItemList', name: `${category.name} in Central Connecticut`, numberOfItems: businesses.length, itemListElement: businesses.map((business, index) => ({ '@type': 'ListItem', position: index + 1, name: business.name, item: { '@type': business.schemaType || 'Organization', '@id': `${siteUrl}${profileUrl(business.slug)}#business`, name: business.name, url: `${siteUrl}${profileUrl(business.slug)}` } })) }
    }, breadcrumb, faqSchema(categoryFaqs, `${siteUrl}${categoryUrl(category.slug)}`)]
  }];
  const body = `<main id="main-content">
    <section class="category-hero"><div class="market-wrap"><nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/marketplace.html">Discover</a><span>/</span><span aria-current="page">${escapeHtml(category.name)}</span></nav><p class="eyebrow">${businesses.some((business) => business.regionRank < 4) ? 'Central Connecticut local guide' : 'Beyond Central Connecticut'}</p><h1>${topic.title ? escapeHtml(title) : `${escapeHtml(category.name)}<br><em>${escapeHtml(categoryLocation)}.</em>`}</h1><p>${escapeHtml(description)}</p><a class="back-link" href="/marketplace.html">← Search all Central Connecticut businesses</a></div></section>
    <section class="market-section category-feature"><div class="market-wrap"><div class="section-heading"><div><p class="eyebrow">Featured ${escapeHtml(category.shortName)}</p><h2>Start with a local standout.</h2></div></div><div class="featured-single">${card(featured, { featured: true })}</div></div></section>
    <section class="market-section"><div class="market-wrap"><div class="directory-heading"><div><p class="eyebrow">Browse the category</p><h2>${businesses.length} ${businesses.length === 1 ? 'business' : 'businesses'} to explore</h2></div><a class="text-link" href="/marketplace.html?category=${category.slug}">Open filtered marketplace →</a></div><div class="business-grid">${businesses.map((business) => card(business)).join('')}</div></div></section>
    <section class="category-copy"><div class="market-wrap category-copy__inner"><div><p class="eyebrow">Find the right fit</p><h2>${escapeHtml(topic.heading)}</h2></div><div><p>${escapeHtml(topic.copy)}</p><p>Explore: ${topic.terms.map(escapeHtml).join(', ')}.</p></div></div></section>
    ${faqSection(categoryFaqs, `${category.name}: common questions`)}
  </main>`;
  return shell({ title: `${title} | RE IMAGE Local Guide`, description: topic.description || `${description} Compare specialties and contact businesses through official links.`, canonical: `${siteUrl}${categoryUrl(category.slug)}`, image: logoAssets[featured.slug] || featured.image, imageAlt: `${featured.name} logo — featured ${category.shortName} business`, schema, body, pageClass: 'marketplace-category' });
}

function generateLocation(location) {
  const businesses = businessesInLocation(location.slug).sort((a,b) => a.name.localeCompare(b.name));
  const categories = data.categories.filter(category => businesses.some(business => business.categories.includes(category.slug)));
  const pageUrl = `${siteUrl}${locationUrl(location.slug)}`;
  const faqs = [
    [`Which businesses are listed for ${location.name}?`, `${businesses.map(business => business.name).join(', ')} ${businesses.length === 1 ? 'is included' : 'are included'} in this area guide. Each profile links to the business’s official website for current services and inquiries.`],
    [`What services can I find in the ${location.name} guide?`, `The current listings cover ${categories.map(category => category.name.toLowerCase()).join(', ')}. Use the category guides to compare the wider directory, or the area filter to narrow your search.`],
    ['Does a listing mean the business has a storefront in this area?', 'Not always. This guide includes businesses tagged for a location or service area. Each business card and profile identifies its listed location; check the official website to confirm where services are provided.']
  ];
  const breadcrumb = {'@type':'BreadcrumbList','@id':`${pageUrl}#breadcrumb`,itemListElement:[
    {'@type':'ListItem',position:1,name:'Discover',item:`${siteUrl}/marketplace.html`},
    {'@type':'ListItem',position:2,name:location.name,item:pageUrl}
  ]};
  const schema = [{'@context':'https://schema.org','@graph':[
    {'@type':'CollectionPage','@id':`${pageUrl}#webpage`,name:location.title,url:pageUrl,description:location.description,dateModified:searchUpdatedAt,inLanguage:'en-US',isPartOf:{'@id':`${siteUrl}/#website`},publisher:{'@id':`${siteUrl}/#organization`},about:{'@type':'Place',name:location.name},breadcrumb:{'@id':breadcrumb['@id']},mainEntity:{'@type':'ItemList',numberOfItems:businesses.length,itemListElement:businesses.map((business,index)=>({'@type':'ListItem',position:index+1,name:business.name,url:`${siteUrl}${profileUrl(business.slug)}`}))}},
    breadcrumb,faqSchema(faqs,pageUrl)
  ]}];
  const body = `<main id="main-content">
    <section class="category-hero"><div class="market-wrap"><nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/marketplace.html">Discover</a><span>/</span><span aria-current="page">${escapeHtml(location.name)}</span></nav><p class="eyebrow">Browse by area</p><h1>${escapeHtml(location.title)}</h1><p>${escapeHtml(location.description)}</p><a class="back-link" href="/marketplace.html?location=${location.slug}">Open this area in Discover →</a></div></section>
    <section class="market-section"><div class="market-wrap"><div class="directory-heading"><div><p class="eyebrow">Locations &amp; service areas</p><h2>${businesses.length} ${businesses.length === 1 ? 'business' : 'businesses'} to explore</h2></div></div><div class="business-grid">${businesses.map(business=>card(business)).join('')}</div></div></section>
    <section class="category-copy"><div class="market-wrap"><h2>Services listed for ${escapeHtml(location.name)}</h2><ul class="discovery-location-links">${categories.map(category=>`<li><a href="${categoryUrl(category.slug)}">${escapeHtml(category.name)}</a></li>`).join('')}</ul><p>Browse each profile for specialties and contact options. Service areas can span multiple towns; current prices, booking availability, and opening hours are confirmed directly by the business.</p></div></section>
    ${faqSection(faqs, `${location.name} business guide: common questions`)}
  </main>`;
  return shell({title:`${location.title} | RE IMAGE Discover`,description:location.description,canonical:pageUrl,schema,body,pageClass:'marketplace-location'});
}

function profileHours(business) {
  const schedule = hours[business.slug];
  if (!schedule) return '';
  const url = schedule.google ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(schedule.google)}` : schedule.url || business.website;
  const rows = (schedule.rows || []).map(([days, time]) =>
    `<li><span>${escapeHtml(days)}</span><strong>${escapeHtml(time)}</strong></li>`).join('');
  const source = (url !== business.website || business.websitePending)
    ? `<a href="${escapeHtml(url)}">${schedule.google ? 'Hours on Google Maps' : 'Hours on the business website'}</a>` : '';
  const additional = schedule.extraSource;
  return `<div class="profile-hours"><dt>${escapeHtml(schedule.label || 'Opening hours')}</dt><dd>${rows ? `<ul>${rows}</ul>` : ''}${schedule.note ? `<p>${escapeHtml(schedule.note)}</p>` : ''}${source}${additional ? `${source ? ' · ' : ''}<a href="${escapeHtml(additional[1])}">${escapeHtml(additional[0])}</a>` : ''}</dd></div>`;
}

function profileReview(slug) {
  const review = reviews[slug];
  if (!review) return '';
  const [author, excerpt, link] = review;
  return `<figure class="profile-review"><div class="profile-review-label"><span aria-hidden="true">★★★★★</span> Selected 5-star Google review</div><blockquote>“${escapeHtml(excerpt)}”</blockquote><figcaption>${escapeHtml(author)} · <a href="https://maps.app.goo.gl/${escapeHtml(link)}">Read on Google Maps</a></figcaption></figure>`;
}

function profileFeature(business) {
  const guide = profileGuides[business.slug];
  if (!guide) return '';
  const photos = profilePhotos[business.slug] || [];
  const figures = photos.map(({ path, caption, width, height }) =>
    `<figure><img src="/${escapeHtml(path)}" width="${width}" height="${height}" loading="lazy" decoding="async" alt="${escapeHtml(caption)}"><figcaption>${escapeHtml(caption)}</figcaption></figure>`
  ).join('');
  const links = guide.sources.map(([label, url]) => `<a href="${escapeHtml(url)}">${escapeHtml(label)}</a>`).join(' · ');
  return `<article class="profile-feature"><h2>${escapeHtml(guide.heading)}</h2><p>${escapeHtml(guide.story)}</p><p>${escapeHtml(guide.tip)}</p>${figures ? `<div class="profile-gallery">${figures}</div>` : ''}<p class="profile-sources">${links}</p></article>`;
}

function profileQuestions(faqs) {
  if (!faqs.length) return '';
  const row = ([question, answer, url]) => `<details><summary>${escapeHtml(question)}</summary><p>${escapeHtml(answer)}${url ? ` <a class="profile-faq-source" href="${escapeHtml(url)}">Business website ↗</a>` : ''}</p></details>`;
  let rows;
  if (faqs.length <= 16) {
    rows = faqs.map(row).join('');
  } else {
    const topics = new Map();
    for (const faq of faqs) {
      const slug = faq[2] ? new URL(faq[2]).pathname.split('/').filter(Boolean).at(-1) : '';
      const topic = (slug || 'General questions').replace(/\.html$/, '').replaceAll('-', ' ');
      if (!topics.has(topic)) topics.set(topic, []);
      topics.get(topic).push(faq);
    }
    rows = [...topics].map(([topic, items]) => topic === 'General questions' ? items.map(row).join('')
      : `<details class="profile-faq-topic"><summary>${escapeHtml(topic[0].toUpperCase() + topic.slice(1))}</summary><div>${items.map(row).join('')}</div></details>`).join('');
  }
  return `<section class="agency-faq" id="faq" aria-labelledby="agency-faq-title"><h2 id="agency-faq-title">Know before you go</h2>${rows}</section>`;
}

function profileSchema(business) {
  const pageUrl = `${siteUrl}${profileUrl(business.slug)}`;
  const logo = absoluteAsset(logoAssets[business.slug] || business.image);
  const image = absoluteAsset(business.image);
  const breadcrumb = {
    '@type': 'BreadcrumbList', '@id': `${pageUrl}#breadcrumb`, itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Discover', item: `${siteUrl}/marketplace.html` },
      { '@type': 'ListItem', position: 2, name: categoryName(business.categories[0]), item: `${siteUrl}${categoryUrl(business.categories[0])}` },
      { '@type': 'ListItem', position: 3, name: business.name, item: pageUrl }
    ]
  };
  const object = {
    '@type': business.schemaType || 'LocalBusiness', '@id': `${pageUrl}#business`, name: business.name, url: business.website,
    mainEntityOfPage: { '@id': `${pageUrl}#webpage` }, image: [{ '@type': 'ImageObject', url: logo, caption: `${business.name} logo` }, { '@type': 'ImageObject', url: image, caption: business.imageAlt }, ...(profilePhotos[business.slug] || []).map(({path, caption}) => ({ '@type': 'ImageObject', url: absoluteAsset(path), caption }))], logo: { '@type': 'ImageObject', url: logo, caption: `${business.name} logo` },
    description: business.longBio, telephone: business.phone, areaServed: business.serviceArea || business.address?.city,
    address: business.address ? { '@type': 'PostalAddress', streetAddress: business.address.street, addressLocality: business.address.city, addressRegion: business.address.state, postalCode: business.address.postalCode, addressCountry: 'US' } : undefined,
    hasMap: business.address && business.slug !== 'amanah-medical-care' ? directionsUrl(business) : undefined,
    knowsAbout: [...business.specialties, ...business.tags],
    servesCuisine: business.cuisine || cuisineBySlug[business.slug],
    menu: ['Restaurant', 'BarOrPub'].includes(business.schemaType) ? business.website : undefined,
    sameAs: business.website ? [business.website] : undefined,
    potentialAction: business.ctaUrl ? { '@type': 'ViewAction', name: business.ctaLabel, target: business.ctaUrl } : undefined
  };
  Object.keys(object).forEach((key) => object[key] === undefined && delete object[key]);
  const faqs = profileFaqs(business);
  return [{
    '@context': 'https://schema.org', '@graph': [
      {
        '@type': 'WebPage', '@id': `${pageUrl}#webpage`, url: pageUrl, name: `${business.name} — ${business.specialties[0]} in ${business.locationLabel}`,
        description: business.shortBio, citation: profileGuides[business.slug]?.sources.map(([, url]) => url), dateModified: profileModified(business), inLanguage: 'en-US', isPartOf: { '@id': `${siteUrl}/#website` },
        publisher: { '@id': `${siteUrl}/#organization` }, breadcrumb: { '@id': breadcrumb['@id'] }, mainEntity: { '@id': object['@id'] }
      },
      object,
      breadcrumb,
      ...(faqs.length ? [{ '@type': 'FAQPage', '@id': `${pageUrl}#faq`, mainEntity: faqs.map(([question, answer]) => ({ '@type': 'Question', name: question, acceptedAnswer: { '@type': 'Answer', text: answer } })) }] : [])
    ]
  }];
}

const portfolioProfiles = new Set(['action-audio', 'fish-n-tingz', 'the-patio']);
function generateProfile(business) {
  const primary = categoryMap.get(business.categories[0]);
  const photo = profilePhotos[business.slug]?.[0];
  const mailing = business.slug === 'amanah-medical-care';
  const related = data.businesses.filter((item) => item.slug !== business.slug && item.categories.some((slug) => business.categories.includes(slug))).sort((a, b) => a.regionRank - b.regionRank).slice(0, 3);
  const address = addressText(business);
  const faqs = profileFaqs(business);
  const body = `<main id="main-content" data-profile-business="${business.slug}" data-profile-category="${business.categories[0]}">
    <header class="profile-hero"><div class="market-wrap">
      <nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/marketplace.html">Discover</a><span>/</span><a href="${categoryUrl(primary.slug)}">${escapeHtml(primary.shortName)}</a></nav>
      <div class="profile-identity">
        <div class="profile-hero__media profile-hero__logo"><span class="business-logo-stage business-logo-stage--${business.slug}">${businessLogo(business)}</span></div>
        <div><p class="profile-location">${escapeHtml(business.locationLabel)}</p><h1>${escapeHtml(business.name)}</h1></div>
      </div>
      <p class="profile-lead">${escapeHtml(business.shortBio)}</p>
      <div class="profile-actions">${primaryAction(business, ' ↗')}${business.address && !mailing ? `<a class="button button--outline" href="${directionsUrl(business)}" target="_blank" rel="noopener">Get directions</a>` : ''}${business.phone ? `<a class="profile-call" href="tel:${business.phone.replace(/[^\d+]/g, '')}">Call ${escapeHtml(business.phone)}</a>` : ''}</div>
    </div></header>
    <section class="profile-details"><div class="market-wrap profile-details__grid">
      <aside class="profile-info" aria-labelledby="contact-heading"><h2 id="contact-heading">${hours[business.slug] ? 'Contact &amp; hours' : 'Contact details'}</h2><dl><div><dt>${mailing ? 'Mailing address' : business.address ? 'Address' : 'Service area'}</dt><dd>${escapeHtml(address)}</dd></div>${business.secondaryAddress ? `<div><dt>Second location</dt><dd>${escapeHtml(business.secondaryAddress)}</dd></div>` : ''}${business.phone ? `<div><dt>Phone</dt><dd><a href="tel:${business.phone.replace(/[^\d+]/g, '')}">${escapeHtml(business.phone)}</a></dd></div>` : ''}${profileHours(business)}<div><dt>Official website</dt><dd>${business.websitePending ? 'Website coming soon' : `<a href="${business.website}" target="_blank" rel="noopener">Visit ${escapeHtml(business.name)} ↗</a>`}</dd></div></dl>${business.secondaryCtaUrl ? `<a class="button button--outline button--full" href="${business.secondaryCtaUrl}" target="_blank" rel="noopener">${escapeHtml(business.secondaryCtaLabel)}</a>` : ''}</aside>
      <div class="profile-story">
        ${profileFeature(business)}
        <section class="profile-offerings"><h2>Services &amp; specialties</h2>
          <ul>${business.specialties.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul>
          <p>${escapeHtml(business.longBio)}</p>
        </section>
        ${profileReview(business.slug)}
        ${profileQuestions(faqs)}
      </div>
    </div></section>
    ${related.length ? `<section class="market-section related-section"><div class="market-wrap"><div class="directory-heading"><div><p class="eyebrow">Keep exploring</p><h2>More ${escapeHtml(primary.shortName)}</h2></div><a class="text-link" href="${categoryUrl(primary.slug)}">View category →</a></div><div class="business-grid">${related.map((item) => card(item)).join('')}</div></div></section>` : ''}
    ${corridorSlugs.has(business.slug) ? `<aside class="profile-guide-link"><div class="market-wrap"><p><strong>Planning a New Britain Avenue stop?</strong> Use the <a href="${guidePath}">New Britain Avenue Hartford business guide</a> to explore nearby food, drinks, and braiding.</p></div></aside>` : ''}
    <section class="profile-owner-note"><div class="market-wrap"><p>Listing details verified <time datetime="${business.verifiedAt || data.verifiedAt}">${formatDate(business.verifiedAt || data.verifiedAt)}</time>.</p>${portfolioProfiles.has(business.slug) ? `<p><a href="/our-work.html#${business.slug}">See the website RE IMAGE built for ${escapeHtml(business.name)}</a>.</p>` : ''}<p>Own or manage this business? <a href="/start-with-us.html?service=Marketplace%20Listing">Request an information update</a>.</p></div></section>
  </main>`;
  return shell({ title: `${business.name} | ${business.specialties[0]} in ${business.locationLabel} | RE IMAGE`, description: `${business.shortBio} Find verified location details, specialties, and direct booking or ordering links.`, canonical: `${siteUrl}${profileUrl(business.slug)}`, image: photo?.path || logoAssets[business.slug] || business.image, imageAlt: photo?.caption || `${business.name} logo`, schema: profileSchema(business), body, pageClass: 'marketplace-profile' });
}

function guideListing(business, note = '') {
  return `<li class="guide-business">
    <div class="guide-business__logo"><span class="business-logo-stage business-logo-stage--${business.slug}">${businessLogo(business)}</span></div>
    <div><p class="business-card__meta"><a href="${categoryUrl(business.categories[0])}">${escapeHtml(categoryName(business.categories[0]))}</a></p><h2><a href="${profileUrl(business.slug)}">${escapeHtml(business.name)}</a></h2><address>${escapeHtml(addressText(business))}</address><p>${escapeHtml(business.shortBio)}</p>${note ? `<p class="guide-note">${escapeHtml(note)}</p>` : ''}<ul class="specialty-list" aria-label="${escapeHtml(business.name)} specialties">${business.specialties.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul><div class="business-card__actions">${primaryAction(business)}<a class="text-link" href="${profileUrl(business.slug)}">View full profile →</a></div></div>
  </li>`;
}

function generateHartfordOutingsGuide() {
  const title = 'Things to Do in Hartford, CT';
  const description = 'Plan a Hartford afternoon or night out with downtown art, riverfront events, Caribbean lunch stops and mini golf. Find addresses, menus and official calendars.';
  const url = siteUrl + hartfordOutingsPath;
  const schema = [{ '@context': 'https://schema.org', '@graph': [
    { '@type': 'Article', '@id': url + '#guide', headline: title, description, mainEntityOfPage: url, datePublished: '2026-11-05', dateModified: '2026-11-05', author: { '@type': 'Organization', name: 'RE IMAGE Business Solutions', url: siteUrl }, about: { '@type': 'City', name: 'Hartford, Connecticut' } },
    { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Discover', item: siteUrl + '/marketplace.html' },
      { '@type': 'ListItem', position: 2, name: title, item: url }
    ] }
  ] }];
  const body = `<main id="main-content">
    <header class="category-hero"><div class="market-wrap"><nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/marketplace.html">Discover</a><span>/</span><span aria-current="page">Hartford outings</span></nav>
      <h1>Things to do in <em>Hartford, CT</em></h1><p>Spend a first afternoon downtown, make lunch the reason for a neighborhood visit, or pick a spot for a night out. Choose a plan below and check the venue for your date.</p>
      <ul class="discovery-location-links"><li><a href="#downtown">A downtown afternoon</a></li><li><a href="#lunch">A neighborhood lunch</a></li><li><a href="#night-out">A night out</a></li><li><a href="#weekend">This weekend</a></li></ul>
    </div></header>
    <section class="editorial-content"><div class="market-wrap editorial-grid">
      <article id="downtown"><h2>A downtown afternoon</h2><p>Start at the Wadsworth Atheneum Museum of Art at <strong>600 Main Street</strong>. The galleries make a good rainy-day plan. If the weather clears, head to Mortensen Riverfront Plaza at <strong>300 Columbus Boulevard</strong> for a view of the Connecticut River. Hartford residents can check the museum’s resident admission program before buying a ticket.</p><ul class="discovery-location-links"><li><a href="https://www.thewadsworth.org/visit/hours-admission/">Museum hours and admission</a></li><li><a href="https://www.thewadsworth.org/visit/hours-admission/wadsworth-welcome/">Hartford resident admission</a></li></ul></article>
      <article id="lunch"><h2>Two stops for lunch on one block</h2><p>At <strong>879 New Britain Avenue</strong>, Fusion Health Juice Bar serves Peanut Punch and fresh juices. Next door at <strong>881 New Britain Avenue</strong>, 881 Grab &amp; Go serves a fried-whiting sandwich with pickled cabbage. For jerk chicken or escovitch fish on a different outing, head to Lunch Box at <strong>104 Baltimore Street</strong>.</p><ul class="discovery-location-links"><li><a href="${guidePath}">Explore the New Britain Avenue block</a></li><li><a href="${profileUrl('lunch-box')}">Lunch Box menu and ordering</a></li></ul></article>
      <article id="night-out"><h2>Mini golf, cocktails and live music</h2><p>For a date night with something to do between drinks, try the putting green at The Patio, <strong>2280 Main Street</strong>. Check the venue’s calendar if you want to catch a DJ or a live performance. For a Jamaican dinner instead, Jam Roc Restaurant &amp; Lounge serves jerk chicken and seafood at <strong>3395 Main Street</strong>.</p><ul class="discovery-location-links"><li><a href="https://thepatioct.com/">The Patio’s menu and events</a></li><li><a href="${profileUrl('jam-roc')}">Jam Roc dining details</a></li></ul></article>
      <article id="weekend"><h2>What’s happening this weekend?</h2><p>Riverfront Recapture’s calendar lists events by date and park. Open an event to check its start time, meeting point and registration details. Look at the town as well as the park name: the calendar includes both Hartford and East Hartford. If you’re coming from out of town and need a car, Rent Me CT lists vehicles in nearby Farmington.</p><ul class="discovery-location-links"><li><a href="https://riverfront.org/eventcalendar/">See the riverfront event calendar</a></li><li><a href="${categoryUrl('car-rentals')}">Find a rental car near Hartford</a></li></ul></article>
    </div></section>
    <aside class="profile-owner-note"><div class="market-wrap"><p>Explore more <a href="${locationUrl('hartford')}">Hartford businesses</a> or read <a href="${editorialPath}">how RE IMAGE selects and verifies listings</a>.</p></div></aside>
  </main>`;
  return shell({ title: title + ' | A Local Guide for Visitors & Residents | RE IMAGE', description, canonical: url, schema, body, pageClass: 'marketplace-guide' });
}

function generateCorridorGuide() {
  const orderedSlugs = ['lories-african-hair-braiding', 'fusion-health-juice-bar', '881-grab-and-go', 'mi-buen-pastor-mexican-fusion'];
  const businesses = orderedSlugs.map((slug) => businessMap.get(slug)).filter(Boolean);
  const faqs = [
    ['What businesses are located between 875 and 881 New Britain Avenue in Hartford?', 'Lorie’s African Hair Braiding is at 875, Fusion Health Juice Bar is at 879, and 881 Grab & Go is at 881 New Britain Avenue.'],
    ['Where can I get Peanut Punch on New Britain Avenue?', 'Fusion Health Juice Bar serves its signature Jamaican-inspired Peanut Punch at 879 New Britain Avenue in Hartford.'],
    ['Where can I get the Cheyney Fish Sandwich in Hartford?', '881 Grab & Go serves the Cheyney Fish Sandwich at 881 New Britain Avenue. It features fried whiting, 881 aioli, pickled cabbage, and cheese.'],
    ['Where can I get African hair braiding near New Britain Avenue?', 'Lorie’s African Hair Braiding at 875 New Britain Avenue offers box braids, feed-in braids, Fulani styles, twists, cornrows, extensions, and locs.'],
    ['Is there Mexican food nearby?', 'Mi Buen Pastor Mexican Fusion is nearby at 265 Newfield Avenue, serving handmade tortillas, quesabirria tacos, burritos, churros, and aguas frescas.']
  ];
  const pageUrl = `${siteUrl}${guidePath}`;
  const breadcrumb = { '@type': 'BreadcrumbList', '@id': `${pageUrl}#breadcrumb`, itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Discover', item: `${siteUrl}/marketplace.html` },
    { '@type': 'ListItem', position: 2, name: 'New Britain Avenue Hartford Business Guide', item: pageUrl }
  ] };
  const schema = [{ '@context': 'https://schema.org', '@graph': [
    {
      '@type': 'CollectionPage', '@id': `${pageUrl}#webpage`, url: pageUrl, name: 'New Britain Avenue Hartford Business Guide',
      description: 'A block-by-block guide to food, fresh drinks, and African hair braiding on New Britain Avenue in Hartford, plus Mexican fusion nearby.',
      dateModified: data.verifiedAt, inLanguage: 'en-US', isPartOf: { '@id': `${siteUrl}/#website` }, publisher: { '@id': `${siteUrl}/#organization` },
      about: { '@type': 'Place', name: 'New Britain Avenue, Hartford, Connecticut' }, breadcrumb: { '@id': breadcrumb['@id'] },
      mainEntity: { '@type': 'ItemList', name: 'Businesses on and near New Britain Avenue in Hartford', numberOfItems: businesses.length, itemListElement: businesses.map((business, index) => ({ '@type': 'ListItem', position: index + 1, name: business.name, url: `${siteUrl}${profileUrl(business.slug)}` })) }
    },
    breadcrumb,
    { '@type': 'FAQPage', '@id': `${pageUrl}#faq`, mainEntity: faqs.map(([question, answer]) => ({ '@type': 'Question', name: question, acceptedAnswer: { '@type': 'Answer', text: answer } })) }
  ] }];
  const body = `<main id="main-content">
    <section class="category-hero corridor-hero"><div class="market-wrap"><nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/marketplace.html">Discover</a><span>/</span><span aria-current="page">New Britain Avenue</span></nav><p class="eyebrow">Hartford street guide</p><h1>New Britain Avenue<br><em>business guide.</em></h1><p>Find signature food, fresh drinks, and African hair braiding in one compact Hartford block—with Mexican fusion nearby on Newfield Avenue.</p><a class="back-link" href="/marketplace.html">← Search all Central Connecticut businesses</a></div></section>
    <section class="corridor-answer"><div class="market-wrap corridor-answer__inner"><p class="eyebrow">The quick answer</p><h2>Three storefronts sit within six street numbers.</h2><p>Lorie’s African Hair Braiding is at <strong>875</strong>, Fusion Health Juice Bar is at <strong>879</strong>, and 881 Grab &amp; Go is at <strong>881 New Britain Avenue</strong>. That makes this small stretch a useful stop for braiding, Peanut Punch, Caribbean food, and the Cheyney Fish Sandwich.</p><p class="guide-verified">Business details last verified <time datetime="${data.verifiedAt}">${formatDate(data.verifiedAt)}</time>.</p></div></section>
    <section class="market-section guide-directory" aria-labelledby="guideDirectoryTitle"><div class="market-wrap"><div class="section-heading"><div><p class="eyebrow">Block by block</p><h2 id="guideDirectoryTitle">What to find and where.</h2></div></div><ol class="guide-business-list">${businesses.map((business) => guideListing(business, business.slug === 'mi-buen-pastor-mexican-fusion' ? 'Nearby on Newfield Avenue.' : 'On New Britain Avenue.')).join('')}</ol></div></section>
    ${faqSection(faqs, 'Answers before you go.')}
    <section class="profile-owner-note"><div class="market-wrap"><p>See something that needs updating? Read <a href="${editorialPath}">how RE IMAGE verifies this Hartford guide</a> or request a correction.</p></div></section>
  </main>`;
  return shell({ title: 'New Britain Avenue Hartford Business Guide | RE IMAGE', description: 'Explore businesses on New Britain Avenue in Hartford: Peanut Punch, the Cheyney Fish Sandwich, African hair braiding, Caribbean food, and nearby Mexican fusion.', canonical: pageUrl, image: logoAssets['fusion-health-juice-bar'], imageAlt: 'Fusion Health Juice Bar logo, one of the businesses on New Britain Avenue in Hartford', schema, body, pageClass: 'marketplace-guide' });
}

function generateEditorialPage() {
  const pageUrl = `${siteUrl}${editorialPath}`;
  const schema = [{ '@context': 'https://schema.org', '@graph': [
    { '@type': 'AboutPage', '@id': `${pageUrl}#webpage`, url: pageUrl, name: 'About the RE IMAGE Central Connecticut Local Business Directory', description: 'How RE IMAGE researches, verifies, updates, and labels businesses in its Central Connecticut local guide.', dateModified: data.verifiedAt, inLanguage: 'en-US', isPartOf: { '@id': `${siteUrl}/#website` }, publisher: { '@id': `${siteUrl}/#organization` } },
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Discover', item: `${siteUrl}/marketplace.html` }, { '@type': 'ListItem', position: 2, name: 'About this directory', item: pageUrl }] }
  ] }];
  const body = `<main id="main-content">
    <section class="category-hero editorial-hero"><div class="market-wrap"><nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/marketplace.html">Discover</a><span>/</span><span aria-current="page">About this directory</span></nav><p class="eyebrow">How the guide works</p><h1>Local information<br><em>people can verify.</em></h1><p>RE IMAGE publishes concise Central Connecticut business profiles built from official business sources and owner-supplied information.</p><a class="back-link" href="/marketplace.html">← Browse Central Connecticut businesses</a></div></section>
    <section class="editorial-content"><div class="market-wrap editorial-grid"><article><p class="eyebrow">Our process</p><h2>What gets checked.</h2><p>Before a listing is published, we check the business name, official website, physical address or truthful service area, direct customer action, core specialties, and image attribution. Each profile shows the date its information was last verified.</p><h3>Corrections and updates</h3><p>Business owners can request a correction through RE IMAGE. We update factual details when a current official source or owner confirmation supports the change.</p><p class="guide-verified">Directory information last reviewed <time datetime="${data.verifiedAt}">${formatDate(data.verifiedAt)}</time>.</p></article><article><p class="eyebrow">What you will not find</p><h2>No invented trust signals.</h2><p>We do not publish fabricated ratings, copied reviews, unsupported “best” claims, or fake storefront addresses. Paid placements are labeled <strong>Sponsored</strong>; editorial selections are labeled <strong>RE IMAGE Pick</strong>.</p><h3>How listings are organized</h3><p>The main directory covers Central Connecticut and other Connecticut service areas. Businesses farther away appear in a separate section.</p></article></div></section>
    <section class="owner-cta"><div class="market-wrap owner-cta__inner"><div><p class="eyebrow">Keep it accurate</p><h2>Own or manage a listed business?</h2><p>Send RE IMAGE a correction, new official link, updated service area, or current business image.</p></div><div class="owner-cta__actions"><a class="button button--light" href="/start-with-us.html?service=Marketplace%20Listing">Request an update</a></div></div></section>
  </main>`;
  return shell({ title: 'About the Central Connecticut Local Business Directory | RE IMAGE', description: 'Learn how RE IMAGE researches, verifies, updates, and labels businesses in its Central Connecticut local business directory.', canonical: pageUrl, imageAlt: 'RE IMAGE Business Solutions logo', schema, body, pageClass: 'marketplace-editorial' });
}

function generateMarketplaceFeed() {
  return `${JSON.stringify({
    schemaVersion: '1.1', name: 'RE IMAGE Central Connecticut Local Business Directory', url: `${siteUrl}/marketplace.html`, focusArea: 'Central Connecticut', informationLastVerified: data.verifiedAt,
    editorialPolicy: `${siteUrl}${editorialPath}`, featuredGuide: `${siteUrl}${guidePath}`,
    categories: data.categories.map(category => ({ slug: category.slug, name: category.name, description: category.description, topics: topicFor(category).terms, guide: topicFor(category).copy, url: `${siteUrl}${categoryUrl(category.slug)}` })),
    locations: populatedLocations.map(location => ({ ...location, url: `${siteUrl}${locationUrl(location.slug)}`, businesses: businessesInLocation(location.slug).map(business => `${siteUrl}${profileUrl(business.slug)}`) })),
    businessDecisionResource: { url: `${siteUrl}/market-signals.html`, topics: marketSearch.topics, snapshot: `${siteUrl}/data/market/latest.json`, methodology: `${siteUrl}/market-signals.html#methodology` },
    businesses: data.businesses.map((business) => ({
      name: business.name, profile: `${siteUrl}${profileUrl(business.slug)}`, officialWebsite: business.website, category: business.categories.map(categoryName),
      location: business.address ? addressText(business) : business.serviceArea, specialties: business.specialties, description: business.shortBio, primaryAction: { label: business.ctaLabel, url: business.ctaUrl, ...(business.websitePending ? { available: false } : {}) }, informationLastVerified: business.verifiedAt || data.verifiedAt
    }))
  }, null, 2)}\n`;
}

function generateLlmsSummary() {
  return `# RE IMAGE Business Solutions\n\n> Hartford-based website development and social media marketing agency serving Connecticut businesses. RE IMAGE also publishes the Central Connecticut Discover directory.\n\n## Agency services and products\n\n${agencyGuide(siteUrl)}\n\n## Primary URLs\n\n- [Homepage](${siteUrl}/): Custom websites, customer portals, payment systems, automation, and connected business operating systems.\n- [Business loan, hiring, and pricing decisions](${siteUrl}/market-signals.html): National FRED and BLS indicators, source dates, M2 projection, decision guides, and a transparent RE IMAGE pressure model.\n- [Published economic data](${siteUrl}/data/market/latest.json): Timestamped observations and model components; M2 projection is money-supply growth, not a CPI forecast.\n- [Central Connecticut Local Business Directory](${siteUrl}/marketplace.html): Search verified Central Connecticut businesses by service, specialty, and town.\n- [Things to do in Hartford](${siteUrl}${hartfordOutingsPath}): Downtown art, neighborhood food stops, nightlife, and official event calendars.\n- [New Britain Avenue Hartford Business Guide](${siteUrl}${guidePath}): Block-by-block guide to food, fresh drinks, and African hair braiding.\n- [Directory methodology](${siteUrl}${editorialPath}): Verification, corrections, ranking, and placement-label policy.\n- [Complete machine-readable directory](${siteUrl}/llms-full.txt): Full verified listing summaries and direct links.\n- [Marketplace JSON feed](${siteUrl}/marketplace-feed.json): Structured public listing data.\n- [XML sitemap](${siteUrl}/sitemap.xml): Canonical public URLs and image discovery.\n\n## Central Connecticut directory categories\n\n${data.categories.map((category) => `- [${category.name}](${siteUrl}${categoryUrl(category.slug)}): ${category.description}`).join('\n')}\n\n## Location guides\n\n${populatedLocations.map(location => `- [${location.title}](${siteUrl}${locationUrl(location.slug)}): ${location.description}`).join('\n')}\n\n## Key facts\n\n- Agency service area: Connecticut. Directory focus: Central Connecticut.\n- Listings use official business links and verified storefront addresses or truthful service areas.\n- Profiles include specialties, direct actions, factual FAQs, and the information verification date.\n- Businesses outside Central Connecticut are separated from the main local listings.\n- No fabricated ratings, copied reviews, or unsupported ranking claims are published.\n\n## Contact\n\n- Email: reimagebs@gmail.com\n- Phone: +1-860-718-5928\n- Project inquiry: ${siteUrl}/start-with-us.html\n`;
}

function generateLlmsFull() {
  const listings = data.businesses.map((business) => `## ${business.name}\n\n- RE IMAGE profile: ${siteUrl}${profileUrl(business.slug)}\n- Official website: ${business.website || 'Coming soon'}\n- Category: ${business.categories.map(categoryName).join(', ')}\n- Location or service area: ${business.address ? addressText(business) : business.serviceArea}\n- Specialties: ${business.specialties.join(', ')}\n- Summary: ${business.shortBio}${profileGuides[business.slug] ? `\n- Profile guide: ${profileGuides[business.slug].story} ${profileGuides[business.slug].tip}\n- Sources: ${profileGuides[business.slug].sources.map(([,url]) => url).join(', ')}` : ''}\n- Primary action: ${business.ctaLabel}${business.ctaUrl ? ` — ${business.ctaUrl}` : ''}\n- Information last verified: ${business.verifiedAt || data.verifiedAt}`).join('\n\n');
  return `# RE IMAGE Business Solutions — Connecticut Agency Services and Local Business Directory\n\n> Public facts for citation and discovery. Prefer each RE IMAGE profile for complete visible context and the official business link for transactions.\n\nDirectory: ${siteUrl}/marketplace.html\nEditorial policy: ${siteUrl}${editorialPath}\nInformation last verified: ${data.verifiedAt}\n\n## RE IMAGE agency services and products\n\n${agencyGuide(siteUrl)}\n\n${Object.entries(agencyPages).filter(([file]) => ['website-development.html','marketing.html'].includes(file)).map(([file,page]) => `### ${page.serviceType}\n\nSource: ${siteUrl}/${file}\n\n${page.faqs.map(([question,answer]) => question+' '+answer).join('\n\n')}`).join('\n\n')}\n\n## Business decision resource\n\n${siteUrl}/market-signals.html\nNational economic indicators for small-business loan, hiring, and pricing decisions. Published by RE IMAGE; not an assessment of a particular loan, employee, or price. Source dates and methodology are visible on the page. M2 is a linear money-supply projection and is weighted at 25%; it is not a CPI forecast.\n\n## Category guides\n\n${data.categories.map(category => `### ${category.name}\n\nURL: ${siteUrl}${categoryUrl(category.slug)}\n${topicFor(category).copy}\nTopics: ${topicFor(category).terms.join(', ')}`).join('\n\n')}\n\n## Location guides\n\n${populatedLocations.map(location => `### ${location.title}\n\nURL: ${siteUrl}${locationUrl(location.slug)}\n${location.description}\nListed businesses: ${businessesInLocation(location.slug).map(business => business.name).join(', ')}`).join('\n\n')}\n\n${listings}\n`;
}

function write(relativePath, contents) {
  const destination = path.join(root, relativePath);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, contents.replace(/[ \t]+$/gm, ''));
}

function updateHomepageBanner() {
  const clients = data.businesses
    .filter(business => business.slug !== 'jam-roc')
    .map(business => ({ name: business.name, url: profileUrl(business.slug) }));
  // Keep this portfolio client until it also has a Discover profile.
  if (!businessMap.has('da-candy-shop') && !clients.some(client => client.name.toLowerCase() === 'da candy shop')) {
    clients.push({ name: 'Da Candy Shop', url: 'https://dacandyshopllc.com/' });
  }
  function track(duplicate) {
    const items = clients.map(client =>
      `            <li><a href="${escapeHtml(client.url)}"${duplicate ? ' tabindex="-1"' : ''}>${escapeHtml(client.name)}</a></li>`
    );
    return [`          <ul class="brand-strip-track"${duplicate ? ' aria-hidden="true"' : ''}>`, ...items, '          </ul>'].join('\n');
  }
  const banner = [`        <div class="brand-belt" style="--client-count: ${clients.length}">`, track(false), track(true), '        </div>'].join('\n');
  const homepagePath = path.join(root, 'index.html');
  const homepage = fs.readFileSync(homepagePath, 'utf8');
  const region = /(<!-- Discover banner start -->)[\s\S]*?(        <!-- Discover banner end -->)/;
  if (!region.test(homepage)) throw new Error('Homepage is missing the Discover banner markers');
  fs.writeFileSync(homepagePath, homepage.replace(region, (_, start, end) => `${start}\n${banner}\n${end}`));
}

function generateSitemap() {
  const urls = [
    { loc: `${siteUrl}/`, priority: '1.0', image: `${siteUrl}/assets/reimage-logo-2026-transparent.png` },
    { loc: `${siteUrl}/marketplace.html`, lastmod: searchUpdatedAt, priority: '1.0', image: `${siteUrl}/assets/reimage-logo-2026-transparent.png` },
    { loc: siteUrl + hartfordOutingsPath, lastmod: '2026-11-05', priority: '0.9' },
    { loc: `${siteUrl}${guidePath}`, priority: '0.9', image: absoluteAsset(logoAssets['fusion-health-juice-bar']) },
    { loc: `${siteUrl}${editorialPath}`, priority: '0.6', image: `${siteUrl}/assets/reimage-logo-2026-transparent.png` },
    ...data.categories.map((category) => ({ loc: `${siteUrl}${categoryUrl(category.slug)}`, lastmod: searchUpdatedAt, priority: '0.8', image: absoluteAsset(logoAssets[category.featured] || businessMap.get(category.featured).image) })),
    ...populatedLocations.map(location => ({ loc: `${siteUrl}${locationUrl(location.slug)}`, lastmod: searchUpdatedAt, priority: '0.7', image: `${siteUrl}/assets/reimage-logo-2026-transparent.png` })),
    ...data.businesses.map((business) => ({ loc: `${siteUrl}${profileUrl(business.slug)}`, lastmod: profileModified(business), priority: '0.8', image: absoluteAsset(profilePhotos[business.slug]?.[0]?.path || logoAssets[business.slug] || business.image) })),
    ...[...Object.keys(agencyPages).filter(file => file !== 'index.html'), 'our-work.html', 'careers.html', 'market-signals.html', 'start-with-us.html', 'ai-receptionists.html', 'ai-automation.html', 'business-funding.html', 'growth-foundation.html', 'full-scale-system.html', 'social-media-management.html', 'map.html'].map((page) => ({ loc: `${siteUrl}/${page}`, lastmod: page === 'market-signals.html' ? marketSearch.reviewed : undefined, priority: '0.6', image: `${siteUrl}/assets/reimage-logo-2026-transparent.png` }))
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls.map(({ loc, priority, image, lastmod }) => `  <url><loc>${escapeHtml(loc)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}${image ? `<image:image><image:loc>${escapeHtml(image)}</image:loc></image:image>` : ''}</url>`).join('\n')}\n</urlset>\n`;
}

validateData();
updateHomepageBanner();
write('marketplace.html', generateHub());
data.categories.forEach((category) => write(`marketplace/categories/${category.slug}/index.html`, generateCategory(category)));
populatedLocations.forEach(location => write(`marketplace/locations/${location.slug}/index.html`, generateLocation(location)));
data.businesses.forEach((business) => write(`marketplace/businesses/${business.slug}/index.html`, generateProfile(business)));
write(`.${hartfordOutingsPath}index.html`, generateHartfordOutingsGuide());
write('marketplace/guides/new-britain-avenue-hartford/index.html', generateCorridorGuide());
write('marketplace/about/index.html', generateEditorialPage());
write('marketplace-feed.json', generateMarketplaceFeed());
write('llms.txt', generateLlmsSummary());
write('llms-full.txt', generateLlmsFull());
write('sitemap.xml', generateSitemap());
write('robots.txt', `User-agent: OAI-SearchBot\nAllow: /\nDisallow: /reimage-admin-portal/\nDisallow: /reimage-login-portal/\nDisallow: /reimage-salesman-portal/\n\nUser-agent: ChatGPT-User\nAllow: /\nDisallow: /reimage-admin-portal/\nDisallow: /reimage-login-portal/\nDisallow: /reimage-salesman-portal/\n\nUser-agent: *\nAllow: /\nDisallow: /reimage-admin-portal/\nDisallow: /reimage-login-portal/\nDisallow: /reimage-salesman-portal/\n\nSitemap: ${siteUrl}/sitemap.xml\n`);

console.log(`Generated marketplace hub, ${data.categories.length} category pages, ${populatedLocations.length} location guides, ${data.businesses.length} business profiles, two trust/guide pages, AI feeds, sitemap.xml, and robots.txt.`);

// Preserve published category URLs while consolidating discovery into one broad guide.
for (const [alias, slug] of categoryRedirects) {
  const target = categoryUrl(slug);
  const name = escapeHtml(categoryName(slug));
  write(`marketplace/categories/${alias}/index.html`, `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${name} | RE IMAGE</title><meta name="robots" content="noindex,follow"><link rel="canonical" href="${siteUrl}${target}"><meta http-equiv="refresh" content="0;url=${target}"></head><body><p>This guide has moved to <a href="${target}">${name}</a>.</p></body></html>`);
}
