begin;
insert into public.marketplace_categories (slug, name, short_name, description, display_order, is_active)
values ('lawyer-services', 'Lawyer Services', 'Lawyer Services', 'Find family law attorneys and divorce mediation services in Central Connecticut.', 19, true)
on conflict (slug) do nothing;

with added as (
  insert into public.marketplace_businesses (
    slug, name, status, location_type, location_label, location_keys, region_rank, street, city, state, postal_code, phone, website_url, primary_cta_label, primary_cta_url, short_bio, long_bio, specialties, tags, faq, schema_type, verified_at, published_at
  ) values (
    'ollennu-associates', 'Ollennu & Associates, LLC', 'published', 'storefront', 'Portland, CT', array['other-connecticut'], 3, '262 Marlborough Street, Suite 101', 'Portland', 'CT', '06480', '(860) 218-2122', 'https://reimage-demo.github.io/ollennu-associates/', 'Tell us about your case', 'https://reimage-demo.github.io/ollennu-associates/consultation.html', 'Family law and divorce mediation in Portland, Connecticut.', 'Attorney Jeremiah Ollennu helps families with divorce mediation, parenting plans, custody and support. The online consultation form lets visitors type or dictate their story.', array['Divorce mediation', 'Child custody', 'Child support and alimony'], array['family law', 'lawyer', 'attorney', 'parenting plans'], '[["Where is the office?", "The office is at 262 Marlborough Street, Suite 101 in Portland, Connecticut."], ["Can I dictate my story?", "Yes. Open the consultation form, select Voice to text beside Describe your situation, and allow microphone access."]]'::jsonb, 'LegalService', '2026-12-07', now()
  ) on conflict (slug) do nothing returning id
), categorized as (
  insert into public.marketplace_business_categories (business_id, category_id, is_primary)
  select added.id, c.id, true from added cross join public.marketplace_categories c where c.slug='lawyer-services'
  returning business_id
)
insert into public.marketplace_media (business_id, url, alt_text, is_primary, display_order)
select business_id, 'https://reimagebs.com/assets/marketplace/logos/ollennu-associates.png', 'Ollennu & Associates, LLC logo', true, 0 from categorized;
commit;
