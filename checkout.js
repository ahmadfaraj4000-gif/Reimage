const endpoint = 'https://uybcjtigyujoyrunecto.supabase.co/functions/v1/storefront';
const params = new URLSearchParams(location.search);
const sku = params.get('offer');
const get = id => document.getElementById(id);
const form = document.querySelector('form');
const money = cents => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100);

function marketingEndDate(purchase) {
  const parts = new Intl.DateTimeFormat('en-US', {timeZone:'America/New_York', year:'numeric', month:'numeric', day:'numeric'}).formatToParts(purchase);
  const date = Object.fromEntries(parts.map(part => [part.type, Number(part.value)]));
  const month = date.month - 1 + 6;
  const lastDay = new Date(Date.UTC(date.year, month + 1, 0)).getUTCDate();
  const end = new Date(Date.UTC(date.year, month, Math.min(date.day, lastDay)));
  return new Intl.DateTimeFormat('en-US', {dateStyle:'long', timeZone:'UTC'}).format(end);
}

async function loadCheckout() {
  if (params.has('paid')) {
    get('title').textContent = 'Check your email';
    get('summary').textContent = 'After payment confirmation, we’ll send your sign-in link to the email you used at checkout.';
    get('portal').hidden = false;
    return;
  }
  const {offers, estimates} = JSON.parse(get('checkout-catalog').textContent);
  if (!Object.prototype.hasOwnProperty.call(offers, sku)) {
    get('summary').textContent = 'Choose a product or plan to start checkout.';
    get('back').href = '/products.html';
    get('back').textContent = 'Explore products';
    return;
  }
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
  if (isMarketing) get('summary').textContent = `Six-month contract, billed weekly. If purchased today, your term ends ${marketingEndDate(new Date())}. Billing stops at the end of the term. Your portal shows the confirmed date. Continuing requires a new contract. Applicable tax is added at checkout.`;
  function item(label, cents) {
    const row = document.createElement('div');
    const term = document.createElement('dt');
    const value = document.createElement('dd');
    term.textContent = label;
    value.textContent = money(cents);
    row.append(term, value);
    get('items').append(row);
  }
  const promo = get('promo-code');
  const eligible = ['foundation','business-hub','operations'].includes(sku);
  const ends = Date.parse('2026-12-01T00:00:00-05:00');
  const showPromo = eligible && Date.now() < ends;
  get('promo-field').hidden = !showPromo;
  promo.disabled = !showPromo;
  function updateSummary() {
    const entered = promo.value.trim().toUpperCase();
    const valid = showPromo && entered === 'BLACKFRIDAY20' && Date.now() < ends;
    const error = entered && !valid ? 'This code is invalid or expired. Check it or clear the field to continue.' : '';
    promo.setCustomValidity(error);
    promo.setAttribute('aria-invalid',String(Boolean(error)));
    get('promo-status').textContent = valid ? 'Applied to your setup fee.' : error;
    const discount = valid ? Math.round(offer.once * .2) : 0;
    const estimate = isDiscover || discount ? null : estimates[sku];
    get('items').replaceChildren();
    if (offer.once) item(recurring ? 'One-time setup' : offer.title, offer.once);
    if (discount) item('Setup discount (20%)', -discount);
    if (recurring) item(offer.monthly ? 'First month' : 'First week', recurring);
    get('tax-note').hidden = isDiscover;
    if (estimate) item('Connecticut sales tax', estimate.tax);
    get('total-label').textContent = isDiscover ? 'Total today' : estimate ? 'Total today in Connecticut' : 'Subtotal before tax';
    get('total').textContent = money(estimate?.total ?? ((offer.once || 0) + (recurring || 0) - discount));
  }
  function expirePromo() {
    if (Date.now() < ends || promo.disabled) return;
    const hadCode = Boolean(promo.value.trim());
    promo.value = '';
    promo.disabled = true;
    get('promo-field').hidden = true;
    updateSummary();
    if (hadCode) get('feedback').textContent = 'The Cyber Monday offer has ended. Review the updated total before continuing.';
  }
  if (showPromo) {
    setTimeout(expirePromo, ends - Date.now());
    window.addEventListener('pageshow', expirePromo);
    document.addEventListener('visibilitychange', expirePromo);
    form.addEventListener('submit', event => {
      if (!promo.disabled && Date.now() >= ends) {
        const hadCode = Boolean(promo.value.trim());
        expirePromo();
        if (hadCode) {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
      }
    }, {capture:true});
  }
  promo.addEventListener('input',updateSummary);
  updateSummary();
  if (sku.startsWith('discover')) {
    get('feedback').textContent = 'Checking listing availability…';
    form.hidden = false;
    form.querySelector('button').disabled = true;
    const response = await fetch(endpoint+'/catalog', {signal: AbortSignal.timeout(12000), cache: 'no-store'});
    if (!response.ok) throw new Error('Availability check failed');
    const {categories, allCategories, firstAvailable} = await response.json();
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
  get('feedback').textContent = '';
  form.querySelector('button').disabled = false;
  form.hidden=false;
}
get('retry').addEventListener('click', () => location.reload());
loadCheckout().catch(error => {
  get('feedback').textContent = error.message.includes('reserved') ? error.message : 'Couldn’t check availability. Try again in a moment.';
  get('retry').hidden = false;
});
form.onsubmit=async event=>{
  event.preventDefault();
  const button=form.querySelector('button');
  if (button.disabled) return;
  button.disabled=true;get('feedback').textContent='Opening secure checkout…';
  try {
    const response=await fetch(endpoint+'/checkout',{signal:AbortSignal.timeout(30000),method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({offer:sku,...Object.fromEntries(new FormData(form))})});
    const result=await response.json();
    if(!response.ok) throw new Error(result.error);
    const destination=new URL(result.url);
    if(destination.origin!=='https://checkout.stripe.com') throw new Error('Unable to open Stripe Checkout.');
    location.assign(destination.href);
  } catch(error){get('feedback').textContent=['TimeoutError','AbortError','TypeError'].includes(error.name) ? 'Couldn’t reach checkout. Check your connection and try again.' : error.message;button.disabled=false;}
};
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
