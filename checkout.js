const endpoint = 'https://uybcjtigyujoyrunecto.supabase.co/functions/v1/storefront';
const params = new URLSearchParams(location.search);
const sku = params.get('offer');
const get = id => document.getElementById(id);
const form = document.querySelector('form');
const money = cents => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100);

async function loadCheckout() {
  if (params.has('paid')) {
    get('title').textContent = 'Thank you';
    get('summary').textContent = 'Once Stripe confirms payment, we’ll email a secure link to track your purchase. Your first stage is Pending approval.';
    get('portal').hidden = false;
    return;
  }
  const response = await fetch(endpoint+'/catalog');
  if(!response.ok) throw new Error('Checkout is temporarily unavailable.');
  const {offers,categories,allCategories,firstAvailable,estimates} = await response.json();
  if(!Object.hasOwn(offers,sku)) throw new Error('Choose an offer from the RE IMAGE website.');
  const offer = offers[sku];
  get('title').textContent = offer.title;
  const recurring = offer.monthly || offer.weekly;
  const interval = offer.monthly ? 'month' : 'week';
  get('summary').textContent = money((offer.once||0)+(recurring||0))+' before tax today'+(recurring ? ' · '+money(recurring)+' every '+interval+' thereafter' : ' · One-time purchase');
  get('terms').textContent = offer.once && recurring ? 'Today’s payment includes setup and your first '+interval+'.' : '';
  const estimate=estimates[sku];
  if(estimate) get('estimate').textContent='Connecticut estimate: '+money(estimate.tax)+' tax · '+money(estimate.total)+' total today. Stripe confirms tax from your address before payment.';
  if (sku.startsWith('discover')) {
    if(sku==='discover-first' && !firstAvailable)throw new Error('The first-pick position is currently reserved. Choose a featured or directory listing.');
    const choices=sku==='discover-featured'?categories:allCategories;
    if(!choices.length) throw new Error('All featured categories are currently reserved. Contact RE IMAGE to request a placement.');
    form.querySelector('fieldset').hidden=false;
    for(const field of ['business','website','description','location'])form.elements[field].required=true;
    form.elements.category.required=true;
    form.elements.category.add(new Option('Choose a category',''));
    for(const c of choices) form.elements.category.add(new Option(c.name,c.id));
    get('terms').textContent='Billing starts today. RE IMAGE reviews your business before publishing your listing.';
  }
  form.hidden=false;
}
loadCheckout().catch(error=>get('summary').textContent=error.message);
form.onsubmit=async event=>{
  event.preventDefault();
  const button=form.querySelector('button');
  button.disabled=true;get('feedback').textContent='Opening secure checkout…';
  try {
    const response=await fetch(endpoint+'/checkout',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({offer:sku,...Object.fromEntries(new FormData(form))})});
    const result=await response.json();
    if(!response.ok) throw new Error(result.error);
    const destination=new URL(result.url);
    if(destination.origin!=='https://checkout.stripe.com') throw new Error('Unable to open Stripe Checkout.');
    location.assign(destination.href);
  } catch(error){get('feedback').textContent=error.message;button.disabled=false;}
};
window.addEventListener('pageshow',()=>{form.querySelector('button').disabled=false;});
