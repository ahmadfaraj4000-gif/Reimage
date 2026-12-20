import fs from 'node:fs';
import { hairAliases } from './category-redirects.mjs';
import { normalizeAutomobileCategories, retiredBusinessSlugs } from './automobile-categories.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
const anonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';

if (!supabaseUrl || !anonKey) throw new Error('SUPABASE_URL and SUPABASE_ANON_KEY are required to sync marketplace content.');

const headers = { apikey: anonKey, Authorization: `Bearer ${anonKey}` };
async function get(table, query = '') {
  const response = await fetch(`${supabaseUrl}/rest/v1/${table}?${query}`, { headers });
  if (!response.ok) throw new Error(`${table} sync failed (${response.status}): ${await response.text()}`);
  return response.json();
}

const [syncedCategories, syncedBusinesses, links, media, features] = await Promise.all([
  get('marketplace_categories', 'select=*&is_active=eq.true&order=display_order.asc'),
  get('marketplace_businesses', 'select=*&status=eq.published&order=region_rank.asc,name.asc'),
  get('marketplace_business_categories', 'select=business_id,category_id,is_primary'),
  get('marketplace_media', 'select=*&is_primary=eq.true&order=display_order.asc'),
  get('marketplace_active_features', 'select=category_id,business_id,placement_type,public_label,status,starts_at,ends_at')
]);

// Keep retired directory sections out of public builds even if an older
// published record still exists in Supabase.
const retiredCategorySlugs = new Set(['business-software']);
const categories = syncedCategories.filter((category) => !retiredCategorySlugs.has(category.slug));
const activeCategoryIds = new Set(categories.map((category) => category.id));
const businesses = syncedBusinesses.filter((business) =>
  !retiredBusinessSlugs.has(business.slug) &&
  links.some((link) => link.business_id === business.id && activeCategoryIds.has(link.category_id))
);

const categoryById = new Map(categories.map((category) => [category.id, category]));
const primaryMedia = new Map(media.map((item) => [item.business_id, item]));
const categoriesByBusiness = new Map();
for (const link of links) {
  const list = categoriesByBusiness.get(link.business_id) || [];
  list.push(link);
  categoriesByBusiness.set(link.business_id, list);
}
const featureByCategory = new Map(features.map((feature) => [feature.category_id, feature]));

const snapshot = {
  verifiedAt: businesses.map((business) => business.verified_at).filter(Boolean).sort().at(-1) || new Date().toISOString().slice(0, 10),
  categories: categories.map((category) => {
    const feature = featureByCategory.get(category.id);
    const featuredBusiness = businesses.find((business) => business.id === feature?.business_id);
    return {
      slug: category.slug,
      name: category.name,
      shortName: category.short_name,
      description: category.description,
      featured: featuredBusiness?.slug || businesses.find((business) => (categoriesByBusiness.get(business.id) || []).some((link) => link.category_id === category.id))?.slug
    };
  }),
  businesses: businesses.map((business) => {
    const categoryLinks = (categoriesByBusiness.get(business.id) || []).sort((a, b) => Number(b.is_primary) - Number(a.is_primary));
    const image = primaryMedia.get(business.id);
    const businessFeature = features.find((feature) => feature.business_id === business.id);
    return {
      slug: business.slug,
      name: business.name,
      verifiedAt: business.verified_at,
      categories: categoryLinks.map((link) => categoryById.get(link.category_id)?.slug).filter(Boolean),
      featuredLabel: businessFeature?.public_label,
      locationKey: business.location_keys?.[0] || 'other-connecticut',
      locations: business.location_keys || [],
      locationLabel: business.location_label,
      regionRank: business.region_rank,
      address: business.street ? { street: business.street, city: business.city, state: business.state, postalCode: business.postal_code } : undefined,
      secondaryAddress: business.secondary_address || undefined,
      serviceArea: business.service_area || undefined,
      phone: business.phone || undefined,
      website: business.website_url,
      ctaLabel: business.primary_cta_label,
      ctaUrl: business.primary_cta_url,
      secondaryCtaLabel: business.secondary_cta_label || undefined,
      secondaryCtaUrl: business.secondary_cta_url || undefined,
      image: image?.url,
      imageAlt: image?.alt_text,
      schemaType: business.schema_type,
      cuisine: business.cuisine || undefined,
      specialties: business.specialties || [],
      tags: business.tags || [],
      shortBio: business.short_bio,
      longBio: business.long_bio,
      faq: business.faq || []
    };
  })
};

// Legacy URL corrections use the repository catalog. Publication is controlled by the CMS.
const repositoryCatalog = JSON.parse(fs.readFileSync(path.join(root, 'marketplace-data.json'), 'utf8'));

// Publish the repository listing until the Lawyer Services category is provisioned in the CMS.
if (!snapshot.categories.some(category => category.slug === 'lawyer-services')) {
  snapshot.categories.push(repositoryCatalog.categories.find(category => category.slug === 'lawyer-services'));
  if (!snapshot.businesses.some(business => business.slug === 'ollennu-associates')) {
    snapshot.businesses.push(repositoryCatalog.businesses.find(business => business.slug === 'ollennu-associates'));
  }
}

// Keep the release copy and checkout together when syncing the old EP listing.
const vendetta = snapshot.businesses.find(b => b.slug === 'vendetta');
const track = repositoryCatalog.businesses.find(b => b.slug === 'vendetta');
if (vendetta && track && /^(?:https?:\/\/krisnova13\.gumroad\.com\/l\/cnodjv|https?:\/\/(?:www\.)?vendetta878\.com\/tryouts\.html)(?:[/?#]|$)/i.test(vendetta.ctaUrl)) {
  vendetta.ctaUrl = track.ctaUrl;
  vendetta.ctaLabel = track.ctaLabel;
  if (vendetta.shortBio?.includes('purchase his EP')) vendetta.shortBio = track.shortBio;
  if (vendetta.longBio?.includes('purchasing the EP')) vendetta.longBio = track.longBio;
  vendetta.faq = vendetta.faq.map(item => item[0] === 'Where can I purchase his EP?' ? track.faq[1] : item);
}

// Migrate known previous destinations while preserving future CMS edits.
const previousDestinations = {
  'bethaney-brenner-dmd': /^https?:\/\/(?:www\.)?theburlingtondentist\.com\/?$/i,
  'action-audio': /^https?:\/\/(?:reimage-demo\.github\.io\/action-audio(?:\/|$))/i,
  'tuff-cuts': /^https?:\/\/reimage-demo\.github\.io\/tuff-cuts?(?:\/|$)/i
};
for (const [slug, previous] of Object.entries(previousDestinations)) {
  const listing = snapshot.businesses.find(business => business.slug === slug);
  const source = repositoryCatalog.businesses.find(business => business.slug === slug);
  if (!listing || !source) continue;
  for (const field of ['website', 'ctaUrl']) {
    const oldHomepageButton = slug === 'action-audio' && field === 'ctaUrl' && /^https?:\/\/(?:www\.)?actionaudiostorellc\.com\/?$/i.test(listing[field] || '');
    if (!oldHomepageButton && !previous.test(listing[field] || '')) continue;
    listing[field] = source[field];
    if (field === 'ctaUrl') listing.ctaLabel = source.ctaLabel;
  }
}

const actionAudio = snapshot.businesses.find((business) => business.slug === 'action-audio');
const repositoryActionAudio = repositoryCatalog.businesses.find((business) => business.slug === 'action-audio');
// Correct the retired repair description only while the CMS still contains it.
// Later business-managed copy remains authoritative.
if (actionAudio && repositoryActionAudio && /electronics repair/i.test(actionAudio.shortBio || '')) {
  for (const field of ['shortBio', 'longBio', 'specialties', 'tags', 'faq', 'verifiedAt']) {
    actionAudio[field] = repositoryActionAudio[field];
  }
}

// Keep Fish N Tingz on its custom domain when a published CMS record still
// references the retired GitHub Pages site. Preserve future admin-managed URLs.
const fishNTingz = snapshot.businesses.find((business) => business.slug === 'fish-n-tingz');
const repositoryFishNTingz = repositoryCatalog.businesses.find((business) => business.slug === 'fish-n-tingz');
for (const field of ['website', 'ctaUrl', 'secondaryCtaUrl']) {
  if (fishNTingz && repositoryFishNTingz?.[field] && /^https?:\/\/reimage-demo\.github\.io\/fish-n-tingz(?:\/|$)/i.test(fishNTingz[field] || '')) {
    fishNTingz[field] = repositoryFishNTingz[field];
  }
}

// Replace retired demo links from older CMS records with the catalog's live URLs.
for (const slug of ['blue-hills-cafe', 'munroes-tire-service']) {
  const published = snapshot.businesses.find((business) => business.slug === slug);
  const catalog = repositoryCatalog.businesses.find((business) => business.slug === slug);
  for (const field of ['website', 'ctaUrl']) {
    const oldLink = published?.[field]?.toLowerCase().replace(/^https?:\/\//, '').replace(/\/$/, '');
    if (oldLink === `reimage-demo.github.io/${slug}` && catalog?.[field]) {
      published[field] = catalog[field];
    }
  }
}

// Correct Fusion's retired domain while older published records remain in Supabase.
// Leave future admin-managed URLs unchanged.
const fusion = snapshot.businesses.find((business) => business.slug === 'fusion-health-juice-bar');
const repositoryFusion = repositoryCatalog.businesses.find((business) => business.slug === 'fusion-health-juice-bar');
for (const field of ['website', 'ctaUrl']) {
  if (fusion && repositoryFusion?.[field] && /^https?:\/\/(?:www\.)?fusionhealthjuicebarllc\.com\/?$/.test(fusion[field] || '')) {
    fusion[field] = repositoryFusion[field];
  }
}

if (fusion && repositoryFusion && /^https?:\/\/(?:www\.)?fusionhealthjuicebar\.com\/?$/i.test(fusion.ctaUrl || '')) {
  fusion.ctaUrl = repositoryFusion.ctaUrl;
}

// Migrate Comma's homepage CTA to the requested annual membership page.
const comma = snapshot.businesses.find(business => business.slug === 'comma-vintage');
const repositoryComma = repositoryCatalog.businesses.find(business => business.slug === 'comma-vintage');
if (comma && repositoryComma && /^https?:\/\/(?:www\.)?commavintage\.com\/?$/i.test(comma.ctaUrl || '')) {
  comma.ctaUrl = repositoryComma.ctaUrl;
  comma.ctaLabel = repositoryComma.ctaLabel;
}

// Remove the old rarity claim from Comma's published description and tags.
if (comma) {
  comma.shortBio = comma.shortBio?.replace('finds rare vintage menswear', 'finds vintage menswear');
  comma.tags = comma.tags.map(tag => tag === 'rare vintage clothing' ? 'vintage menswear' : tag);
}

// Send The Patio's homepage CTA directly to its menu.
const patio = snapshot.businesses.find(business => business.slug === 'the-patio');
const repositoryPatio = repositoryCatalog.businesses.find(business => business.slug === 'the-patio');
if (patio && repositoryPatio && /^https?:\/\/(?:www\.)?thepatioct\.com\/?$/i.test(patio.ctaUrl || '')) {
  patio.ctaUrl = repositoryPatio.ctaUrl;
}

// Migrate Techniq's homepage booking button to the consultation page.
const techniq = snapshot.businesses.find(business => business.slug === 'techniq-skin-beauty');
const repositoryTechniq = repositoryCatalog.businesses.find(business => business.slug === 'techniq-skin-beauty');
if (techniq && repositoryTechniq && /^https?:\/\/(?:www\.)?techniqskinandbeauty\.com\/?$/i.test(techniq.ctaUrl || '')) {
  techniq.ctaUrl = repositoryTechniq.ctaUrl;
  techniq.ctaLabel = repositoryTechniq.ctaLabel;
}

// Keep the rental button on the booking page while older CMS data uses the homepage.
const rentMe = snapshot.businesses.find(business => business.slug === 'rent-me-ct');
const repositoryRentMe = repositoryCatalog.businesses.find(business => business.slug === 'rent-me-ct');
if (rentMe && repositoryRentMe && /^https?:\/\/(?:www\.)?rentmect\.com\/?$/i.test(rentMe.ctaUrl || '')) {
  rentMe.ctaUrl = repositoryRentMe.ctaUrl;
  rentMe.ctaLabel = repositoryRentMe.ctaLabel;
}

// Replace ACE's old rental portal with the corrected Andaleeb website.
const andaleeb = snapshot.businesses.find((business) => business.slug === 'andaleeb-enterprises');
const repositoryAndaleeb = repositoryCatalog.businesses.find((business) => business.slug === 'andaleeb-enterprises');
for (const field of ['website', 'ctaUrl']) {
  if (andaleeb && repositoryAndaleeb?.[field] && /^https?:\/\/acedevelopments10\.managebuilding\.com(?:\/|$)/i.test(andaleeb[field] || '')) {
    andaleeb[field] = repositoryAndaleeb[field];
  }
}

if (andaleeb && repositoryAndaleeb && andaleeb.ctaLabel === 'View Available Rentals') {
  andaleeb.ctaLabel = repositoryAndaleeb.ctaLabel;
}

// Preserve the requested Mi Buen Pastor landing page while the CMS has its old URL.
const miBuenPastor = snapshot.businesses.find((business) => business.slug === 'mi-buen-pastor-mexican-fusion');
const repositoryMiBuenPastor = repositoryCatalog.businesses.find((business) => business.slug === 'mi-buen-pastor-mexican-fusion');
for (const field of ['website', 'ctaUrl']) {
  if (miBuenPastor && repositoryMiBuenPastor?.[field] && /^https?:\/\/(?:www\.)?mibuenpastorct\.com\/?$/i.test(miBuenPastor[field] || '')) {
    miBuenPastor[field] = repositoryMiBuenPastor[field];
  }
}

// Keep Lorie's new website while older published CMS records use the previous domain.
// A future custom domain entered by an admin remains authoritative.
const lories = snapshot.businesses.find((business) => business.slug === 'lories-african-hair-braiding');
const repositoryLories = repositoryCatalog.businesses.find((business) => business.slug === 'lories-african-hair-braiding');
for (const field of ['website', 'ctaUrl']) {
  if (lories && repositoryLories?.[field] && /^https?:\/\/(?:(?:www\.)?loriesafricanhairbraiding\.com\/?|reimage-demo\.github\.io\/Lories-Hair-Braiding\/?)$/i.test(lories[field] || '')) {
    lories[field] = repositoryLories[field];
  }
}

const botticello = snapshot.businesses.find((business) => business.slug === 'botticello-auto-repair');
for (const field of ['website', 'ctaUrl']) {
  if (botticello?.[field]?.startsWith('https://reimage-demo.github.io/botticello/')) {
    botticello[field] = botticello[field].replace('https://reimage-demo.github.io/botticello/', 'https://www.botticelloautorepair.com/');
  }
}

// Fold legacy CMS memberships into the shared public hair services filter.
if (snapshot.categories.some(category => hairAliases.includes(category.slug))) {
  const hair = repositoryCatalog.categories.find(category => category.slug === 'hair-services');
  const first = snapshot.categories.findIndex(category => hairAliases.includes(category.slug) || category.slug === hair.slug);
  snapshot.categories = snapshot.categories.filter(category => !hairAliases.includes(category.slug) && category.slug !== hair.slug);
  snapshot.categories.splice(first, 0, hair);
  for (const business of snapshot.businesses) {
    business.categories = [...new Set(business.categories.map(slug => hairAliases.includes(slug) ? hair.slug : slug))];
  }
}

// Replace the previous restaurant picks in older published snapshots.
const foodCategory = snapshot.categories.find(category => category.slug === 'restaurants-drinks');
if (foodCategory) {
  const pick = repositoryCatalog.categories.find(category => category.slug === foodCategory.slug)?.featured;
  if (snapshot.businesses.some(business => business.slug === pick && business.categories.includes(foodCategory.slug))) {
    foodCategory.featured = pick;
  }
}

const destination = process.env.MARKETPLACE_DATA_PATH || path.join(root, '.marketplace-data.generated.json');
fs.writeFileSync(destination, `${JSON.stringify(normalizeAutomobileCategories(snapshot), (_, value) => typeof value === 'string' ? value.replace(/\bRE IMAGE\b/gi, 'Reimage') : value, 2)}\n`);
console.log(`Synced ${snapshot.businesses.length} published businesses from Supabase to ${destination}.`);
