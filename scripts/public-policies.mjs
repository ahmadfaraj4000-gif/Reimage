import fs from 'node:fs';
import path from 'node:path';

const links = '<nav id="policy-links" aria-label="Policies"><a href="/accessibility.html">Accessibility</a><a href="/privacy.html">Privacy</a><a href="/terms.html">Terms &amp; billing</a><a href="/cookie-settings.html">Cookie settings</a></nav>';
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
    const output = html.replace(/marketplace\.js(?:\?v=[\w.-]+)?/g, 'marketplace.js?v=consent1')
      .replace(/<\/head>/i, '<link rel="stylesheet" href="/privacy-controls.css?v=1"><script defer src="/privacy-controls.js?v=1"></script>' + campaign + '</head>')
      .replace(/<\/body>/i, links + banner + '</body>');
    fs.writeFileSync(file, output);
  }
}
