begin;
insert into public.marketplace_categories (slug, name, short_name, description, display_order, is_active)
values ('specialty-retail','Specialty Retail','Specialty Retail','Find independent specialty shops in Hartford and check store details before visiting.', 18, true)
on conflict (slug) do nothing;

with added as (
  insert into public.marketplace_businesses (
    slug, name, status, location_type, location_label, location_keys, region_rank, street, city, state, postal_code,
    website_url, primary_cta_label, primary_cta_url, short_bio, long_bio, specialties, tags, faq, schema_type, verified_at, published_at
  ) values (
    'da-candy-shop','Da Candy Shop','published','storefront','Hartford',array['hartford'],1,'1120 Albany Ave','Hartford','CT','06112',
    'https://dacandyshopllc.com/','Visit website (21+)','https://dacandyshopllc.com/',
    'A neighborhood cannabis flower shop for adults 21 and older on Albany Avenue in Hartford.',
    'Da Candy Shop is at 1120 Albany Ave in Hartford. Adults 21 and older can check the shop’s website for its current flower menu, pickup information and hours.',
    array['Cannabis flower','In-store pickup'],array['Albany Avenue','Hartford','21+'],
    '[["Where is Da Candy Shop?","The shop is at 1120 Albany Ave, Hartford, CT 06112."],["Who can visit?","Da Candy Shop is for adults age 21 and older."]]'::jsonb,
    'Store','2026-11-30',now()
  ) on conflict (slug) do nothing returning id
), categorized as (
  insert into public.marketplace_business_categories (business_id,category_id,is_primary)
  select added.id,c.id,true from added cross join public.marketplace_categories c where c.slug='specialty-retail'
  returning business_id
)
insert into public.marketplace_media (business_id,url,alt_text,is_primary,display_order)
select business_id,'https://reimagebs.com/assets/marketplace/logos/da-candy-shop.webp','Da Candy Shop logo',true,0 from categorized;
commit;
