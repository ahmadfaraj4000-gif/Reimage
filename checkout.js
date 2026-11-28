const endpoint = 'https://uybcjtigyujoyrunecto.supabase.co/functions/v1/storefront';
const params = new URLSearchParams(location.search);
const sku = params.get('offer');
const get = id => document.getElementById(id);
const form = document.querySelector('form');
const money = cents => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100);

async function loadCheckout() {
  if (params.has('paid')) {
    get('title').textContent = 'Check your email';
    get('summary').textContent = 'After payment confirmation, we’ll send your sign-in link to the email you used at checkout.';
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
  const isDiscover = sku.startsWith('discover');
  const back = get('back');
  const isProduct = offer.ship;
  const isMarketing = Boolean(offer.weekly);
  back.href = isDiscover ? '/discover-plans.html' : isMarketing ? '/marketing.html' : isProduct ? '/products.html' : '/website-development.html';
  back.textContent = isDiscover ? '← Discover plans' : isMarketing ? '← Marketing' : isProduct ? '← Products' : '← Systems';
  get('summary').textContent = recurring ? 'Renews at '+money(recurring)+' per '+interval+(isDiscover ? '.' : ' plus applicable tax.') : 'One-time purchase.';
  if (['foundation','business-hub','operations'].includes(sku)) get('summary').textContent += ' Includes featured placement on Discover while your system contract is active.';
  function item(label, cents) {
    const row = document.createElement('div');
    const term = document.createElement('dt');
    const value = document.createElement('dd');
    term.textContent = label;
    value.textContent = money(cents);
    row.append(term, value);
    get('items').append(row);
  }
  if (offer.once) item(recurring ? 'One-time setup' : offer.title, offer.once);
  if (recurring) item(offer.monthly ? 'First month' : 'First week', recurring);
  const estimate = isDiscover ? null : estimates[sku];
  get("tax-note").hidden = isDiscover;
  if (estimate) item('Connecticut sales tax', estimate.tax);
  get('total-label').textContent = isDiscover ? 'Total today' : estimate ? 'Total today in Connecticut' : 'Subtotal today';
  get('total').textContent = money(estimate?.total ?? ((offer.once || 0) + (recurring || 0)));
  if (sku.startsWith('discover')) {
    if(sku==='discover-first' && !firstAvailable)throw new Error('The first-pick position is currently reserved. Choose a featured or directory listing.');
    const choices=sku==='discover-featured'?categories:allCategories;
    if(!choices.length) throw new Error('All featured categories are currently reserved. Contact RE IMAGE to request a placement.');
    form.querySelector('fieldset').hidden=false;
    for(const field of ['business','website','description','location'])form.elements[field].required=true;
    form.elements.category.required=true;
    form.elements.category.add(new Option('Choose a category',''));
    for(const c of choices) form.elements.category.add(new Option(c.name,c.id));
    get('summary').textContent += ' Your listing goes live after approval.';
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
