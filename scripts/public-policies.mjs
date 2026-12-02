import fs from 'node:fs';
import path from 'node:path';

const footerNav = `<nav class="footer-navigation" aria-label="Footer navigation">
  <a href="/website-development.html">Systems</a><a href="/products.html">Products</a><a href="/marketplace.html">Discover</a><a href="/our-work.html">Portfolio</a><a href="/start-with-us.html">Contact</a><a href="https://login.reimagebs.com">Client Login</a>
  <a href="/accessibility.html">Accessibility</a><a href="/privacy.html">Privacy</a><a href="/terms.html">Terms &amp; Billing</a><a href="/cookie-settings.html">Cookie Settings</a>
</nav>`;

function integrateFooter(html) {
  if (html.includes('public-shell.js') && !html.includes('data-contact-menu')) {
    const directory = html.match(/<details class="footer-directory"[^>]*>[\s\S]*?<\/details>/)?.[0];
    // Render the same footer on pages with and without client-side JavaScript.
    const footer = `<footer class="minimal-footer public-site-footer" data-built-footer>
      <a class="new-brand" href="/index.html#home" aria-label="RE IMAGE homepage"><img src="/assets/reimage-logo-2026-transparent.png" alt="RE IMAGE"></a>
      <p>Custom business operating systems, built around you.</p>
      ${footerNav}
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
      ${directory || `<details class="footer-directory"><summary>Discover categories</summary><nav class="footer-guides" aria-label="Discover categories"><a href="/marketplace/categories/restaurants-drinks/">Restaurants &amp; drinks</a>
        <a href="/marketplace/categories/automobile-services/">Automobile services</a>
        <a href="/marketplace/categories/skincare-esthetics/">Beauty &amp; skincare</a>
        <a href="/marketplace/categories/printing-apparel/">Printing &amp; apparel</a></nav></details>`}
      <small>© ${new Date().getUTCFullYear()} RE IMAGE Business Solutions. All rights reserved.</small>
    </footer>`;
    return /<footer\b/i.test(html) ? html.replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/i, footer) : html.replace(/<\/body>/i, footer + '</body>');
  }
  return /<\/footer>/i.test(html) ? html.replace(/<\/footer>/i, footerNav + '</footer>') :
    html.replace(/<\/body>/i, '<footer class="standalone-footer">' + footerNav + '</footer></body>');
}
const banner = `<section id="privacy-banner" aria-labelledby="privacy-heading" hidden>
<div><h2 id="privacy-heading">Cookie choices</h2>
<p>Count Discover views and clicks? <a href="/cookie-settings.html">Cookie settings</a></p></div>
<div class="privacy-actions"><button type="button" data-choice="rejected">Reject optional</button><button type="button" data-choice="accepted">Accept optional</button></div></section>`;

export function addPublicPolicies(directory) {
  for (const entry of fs.readdirSync(directory, {withFileTypes:true})) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'marketplace' || directory.split(path.sep).includes('marketplace')) addPublicPolicies(file);
      continue;
    }
    if (!entry.name.endsWith('.html')) continue;
    const html = fs.readFileSync(file, 'utf8');
    if (!/<\/body>/i.test(html) || /http-equiv=["']refresh/i.test(html)) continue;
    // Keep checkout, policies and personal contact cards free of promotional dialogs.
    const campaign = directory.split(path.sep).includes('marketplace') || !/^(checkout|accessibility|privacy|terms|cookie-settings|terminal.*|landing-page-.*)\.html$/.test(entry.name)
      ? '<link rel="stylesheet" href="/systems-offer.css?v=4"><script defer src="/systems-offer.js?v=4"></script>' : '';
    const output = integrateFooter(html)
      .replace(/public-shell\.(css|js)(?:\?v=[\w.-]+)?/g, 'public-shell.$1?v=mobile2')
      .replace(/marketplace\.js(?:\?v=[\w.-]+)?/g, 'marketplace.js?v=consent1')
      .replace(/<\/head>/i, '<link rel="stylesheet" href="/privacy-controls.css?v=2"><script defer src="/privacy-controls.js?v=2"></script>' + campaign + '</head>')
      .replace(/<\/body>/i, banner + '</body>');
    fs.writeFileSync(file, output);
  }
}
