import { applyPublicTypeScale } from "./public-type-scale.mjs";
import { addPublicPolicies } from "./public-policies.mjs";
import { optimizePublicImages } from './mobile-images.mjs';
import fs from 'node:fs';
import { offers } from '../supabase/functions/storefront/catalog.js';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const generatedData = path.join(root, '.marketplace-data.generated.json');
const hasSupabase = Boolean((process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL) && (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY));

if (hasSupabase) {
  const sync = spawnSync(process.execPath, [path.join(root, 'scripts/sync-marketplace-from-supabase.mjs')], { cwd: root, stdio: 'inherit', env: { ...process.env, MARKETPLACE_DATA_PATH: generatedData } });
  if (sync.status !== 0) process.exit(sync.status || 1);
}

const generate = spawnSync(process.execPath, [path.join(root, 'scripts/generate-marketplace.mjs')], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, MARKETPLACE_DATA_PATH: hasSupabase ? generatedData : path.join(root, 'marketplace-data.json') }
});
if (generate.status !== 0) process.exit(generate.status || 1);

const enhanceSeo = spawnSync(process.execPath, [path.join(root, 'scripts/enhance-public-seo.mjs')], {
  cwd: root,
  stdio: 'inherit'
});
if (enhanceSeo.status !== 0) process.exit(enhanceSeo.status || 1);

// Bundle fixed prices with the page so rendering an offer needs no network request.
const estimates = JSON.parse(fs.readFileSync(path.join(root, 'supabase/functions/storefront/connecticut-estimates.json'), 'utf8'));
const checkoutPath = path.join(root, 'checkout.html');
const checkout = fs.readFileSync(checkoutPath, 'utf8');
const catalog = JSON.stringify({ offers, estimates }).replace(/</g, '\\u003c');
fs.writeFileSync(checkoutPath, checkout.replace(/(<script id="checkout-catalog" type="application\/json">)[\s\S]*?(<\/script>)/, (_, open, close) => open + catalog + close));

const dist = path.join(root, 'dist');
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

const allowedRootExtensions = new Set(['.html', '.css', '.js', '.json', '.png', '.jpg', '.jpeg', '.webp', '.svg', '.xml', '.txt']);
for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
  if (entry.isFile() && (allowedRootExtensions.has(path.extname(entry.name).toLowerCase()) || entry.name === 'CNAME')) {
    fs.copyFileSync(path.join(root, entry.name), path.join(dist, entry.name));
  }
}
fs.cpSync(path.join(root, 'assets'), path.join(dist, 'assets'), { recursive: true });
fs.cpSync(path.join(root, 'marketplace'), path.join(dist, 'marketplace'), { recursive: true });
fs.cpSync(path.join(root, 'data/market'), path.join(dist, 'data/market'), { recursive: true });
addPublicPolicies(dist);
applyPublicTypeScale(dist);
await optimizePublicImages(dist);
// Keep the printed QR destination independent of storefront campaigns and scripts.
fs.cpSync(path.join(root, "time-station"), path.join(dist, "time-station"), { recursive: true });
console.log('Built static public website in dist/.');
