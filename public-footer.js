// Shared by the static publisher and unbuilt page previews.
const services = [
  ['/website-development.html', 'Website development'], ['/marketing.html', 'Marketing'],
  ['/products.html', 'Products'], ['/start-with-us.html', 'Contact'], ['https://login.reimagebs.com', 'Client login']
];
const guides = [
  ['/restaurant-menu-screens.html', 'Restaurant menu screens'], ['/food-truck-websites.html', 'Food truck websites'],
  ['/auto-shop-estimate-systems.html', 'Auto shop estimate systems'], ['/rental-fleet-portals.html', 'Car rental management software'],
  ['/restaurant-social-media.html', 'Restaurant social media'], ['/local-service-websites.html', 'Local service websites']
];
const work = [
  ['/our-work.html', 'Portfolio'], ['/car-craft-website.html', 'Car Craft case study'],
  ['/rentmect-booking-website.html', 'RentMeCT case study']
];
const categories = [
  ['/marketplace/categories/restaurants-drinks/', 'Restaurants &amp; drinks'],
  ['/marketplace/categories/automobile-services/', 'Automobile services'],
  ['/marketplace/categories/skincare-esthetics/', 'Beauty &amp; skincare'],
  ['/marketplace/categories/printing-apparel/', 'Printing &amp; apparel']
];
const policies = [
  ['/accessibility.html', 'Accessibility'], ['/privacy.html', 'Privacy'],
  ['/terms.html', 'Terms &amp; billing'], ['/cookie-settings.html', 'Cookie settings']
];

function links(items) {
  return items.map(([href, label]) => `<a href="${href}">${label}</a>`).join('\n');
}

function group(id, title, content) {
  return `<section class="foot-group"><h2><span>${title}</span><button type="button" hidden aria-expanded="true" aria-controls="foot-${id}">${title}</button></h2>
    <div id="foot-${id}" class="foot-links">${content}</div></section>`;
}

export function footerContent(directory = '') {
  let discover = links([['/marketplace.html', 'All local businesses'], ...categories]);
  if (directory) {
    // These are the escaped anchors from the marketplace generator, including the current towns.
    const items = [...directory.matchAll(/<a href="([^"]+)">([^<]+)<\/a>/g)].map(match => match.slice(1, 3));
    const categories = items.filter(([url]) => url.startsWith('/marketplace/categories/'));
    const places = items.filter(([url]) => url.startsWith('/marketplace/locations/'));
    const resources = items.filter(item => !categories.includes(item) && !places.includes(item));
    discover = links(resources) + [['Business categories', categories], ['Locations', places]].map(([label, entries]) =>
      `<details><summary>${label}</summary><div class="foot-links">${links(entries)}</div></details>`).join('');
  }
  return `<div class="foot-brand"><a href="/index.html#home" aria-label="Reimage homepage"><img src="/assets/reimage-logo-2026-transparent.png" alt="" width="40" height="40"><strong>Reimage</strong></a>
    <p>Custom business operating systems, built around you.</p></div>
    <nav class="foot-columns" aria-label="Footer navigation">
      ${group('services', 'Services', links(services))}
      ${group('guides', 'Service guides', links(guides))}
      ${group('work', 'Our work', links(work))}
      <div id="browse-guides">${group('discover', 'Discover', discover)}</div>
    </nav>
    <div class="foot-base"><small>© ${new Date().getUTCFullYear()} Reimage Business Solutions. All rights reserved.</small>
    <nav aria-label="Legal and accessibility">${links(policies)}</nav></div>`;
}
