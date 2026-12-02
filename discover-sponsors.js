(async()=>{
  const grid=document.getElementById('businessGrid');
  const rail=document.getElementById('featuredRail');
  if(!grid || !rail)return;
  const categoryAliases={'auto-body-towing':'automobile-services','car-audio-detailing':'automobile-services','hair-braiding':'hair-services'};
  function card(item,featured) {
    const link=URL.canParse(item.website) ? new URL(item.website) : new URL('/marketplace/businesses/'+encodeURIComponent(item.business_slug)+'/',location.origin);
    if(!['http:','https:'].includes(link.protocol)) return null;
    const article=document.createElement('article');
    article.className=featured?'business-card business-card--featured':'business-card';
    const category=categoryAliases[item.category_slug]||item.category_slug;
    const location=item.location_label.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/-$/,'');
    Object.assign(article.dataset,{businessCard:'',paidListing:'true',slug:item.business_slug||item.listing_id,primaryCategory:category,
      categories:[category,item.category_slug].join(' '),location,search:[item.business_name,item.description,item.category,item.location_label].join(' ')});
    const body=document.createElement('div');body.className='business-card__body';
    const meta=document.createElement('p');meta.className='business-card__meta';
    const treatment=featured?(item.tier==='discover-first'?'Sponsored · First pick':item.tier==='system-feature'?'Featured · System client':'Sponsored · Featured'):'Directory listing';
    meta.textContent=[treatment,item.category,item.location_label].join(' · ');
    const title=document.createElement('h3');title.textContent=item.business_name;
    const desc=document.createElement('p');desc.textContent=item.description;
    const action=document.createElement('a');action.className='button button--primary';action.href=link.href;action.textContent='Visit business';
    body.append(meta,title,desc,action);article.append(body);return article;
  }
  try{
    const response=await fetch('https://uybcjtigyujoyrunecto.supabase.co/functions/v1/storefront/sponsors');
    if(!response.ok)return;
    const paid=await response.json();
    const featured=document.createDocumentFragment();
    const shown=new Set();
    const existing=new Set([...grid.querySelectorAll('[data-slug]')].map(el=>el.dataset.slug));
    for(const item of paid){
      if(!existing.has(item.business_slug||item.listing_id)){
        const listing=card(item,false);if(listing)grid.insertBefore(listing,grid.querySelector('[data-slug="andaleeb-enterprises"]') || grid.querySelector('[data-slug="las-tortas-mx"]') || grid.querySelector('[data-slug="mi-buen-pastor-mexican-fusion"]'));
        existing.add(item.business_slug||item.listing_id);
      }
      const slug=item.business_slug||item.listing_id;
      if(item.tier!=='discover' && !shown.has(slug)){
        const listing=card(item,true);
        if(listing){
          const existingPick=[...rail.children].find(el=>el.dataset.slug===slug);
          if(existingPick){
            existingPick.dataset.paidListing='true';
            const disclosure=document.createElement('span');
            disclosure.textContent=item.tier==='system-feature'?' · System client':' · Sponsored';
            existingPick.querySelector('.business-card__meta').append(disclosure);
          }else featured.append(listing);
          shown.add(slug);
        }
      }
    }
    rail.insertBefore(featured,rail.querySelector('[data-slug="vendetta"]'));
    document.dispatchEvent(new Event('discover-listings-loaded'));
  }catch{/* The static directory works independently of membership availability. */}
})();
