const endpoint = 'https://uybcjtigyujoyrunecto.supabase.co/functions/v1/storefront';
const params = new URLSearchParams(location.search);
const sku = params.get('offer');
const get = id => document.getElementById(id);
const form = document.querySelector('form');
const payButton = form.querySelector('[type=submit]');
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
  document.querySelector('.checkout-card').classList.add('has-offer');
  const offer = offers[sku];
  const {showSteps} = await import('./branded-checkout.js?v=5');
  const steps = get('checkout-steps');
  steps.hidden = false;
  showSteps(steps, 0, sku.startsWith('discover'));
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
  const system = ['foundation','business-hub','operations'].includes(sku);
  if (system) get('summary').textContent = 'Review your build in your account. We connect your domain once the final balance is paid.';
  if (isMarketing) get('summary').textContent = `Billed weekly for six months. Buy today and billing ends ${marketingEndDate(new Date())}. Continuing requires a new contract.`;
  function item(label, cents) {
    const row = document.createElement('div');
    const term = document.createElement('dt');
    const value = document.createElement('dd');
    term.textContent = label;
    value.textContent = money(cents);
    row.append(term, value);
    get('items').append(row);
    return row;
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
    get('promo-status').classList.toggle('promo-applied',valid);
    promo.setAttribute('aria-invalid',String(Boolean(error)));
    get('promo-status').textContent = valid ? 'Applied to your setup fee.' : error;
    const discount = valid ? Math.round(offer.once * .2) : 0;
    const estimate = discount ? estimates[sku]?.BLACKFRIDAY20 : estimates[sku];
    get('items').replaceChildren();
    if (offer.once) item(recurring ? 'One-time setup' : 'One-time price', offer.once);
    if (discount) item('Setup discount (20%)', -discount);
    if(system){
      const deposit = Math.round((offer.once-discount)*.4);

      item('Remaining setup · one 60% or two 30% payments',offer.once-discount-deposit).id='remaining-setup';
      item('Monthly service starting one calendar month after final payment',recurring);
      get('total-label').textContent='40% deposit today';
      get('total').textContent=money(deposit);
      get('tax-note').hidden=false;
      payButton.textContent='Continue to details';
      return;
    }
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
    payButton.disabled = true;
    const response = await fetch(endpoint+'/catalog', {signal: AbortSignal.timeout(12000), cache: 'no-store'});
    if (!response.ok) throw new Error('Availability check failed');
    const {categories, allCategories, firstAvailable} = await response.json();
    if(sku==='discover-first' && !firstAvailable)throw new Error('The first-pick position is currently reserved. Choose a featured or directory listing.');
    const choices=sku==='discover-featured'?categories:allCategories;
    if(!choices.length) throw new Error('All featured categories are currently reserved. Contact Reimage to request a placement.');
    const fields = get('listing-details');
    function showDetails(open) {
      showSteps(steps, open ? 1 : 0, true);
      fields.hidden = !open;
      fields.disabled = !open;
      get('order-review').hidden = open;
      get('review-order').hidden = !open;
      get('listing-next').hidden = open;
      payButton.hidden = !open;
      if (open) form.elements.business.focus();
    }
    showDetails(false);
    get('listing-next').onclick = () => showDetails(true);
    get('review-order').onclick = () => {
      showDetails(false);
      get('listing-next').focus();
    };
    for(const field of ['business','website','description','location'])form.elements[field].required=true;
    form.elements.category.required=true;
    form.elements.category.add(new Option('Choose a category',''));
    for(const c of choices) form.elements.category.add(new Option(c.name,c.id));
    get('summary').textContent += ' Your listing goes live after approval.';
  }
  get('feedback').textContent = '';
  payButton.disabled = false;
  form.hidden=false;
}
get('retry').addEventListener('click', () => location.reload());
loadCheckout().catch(error => {
  get('feedback').textContent = error.message.includes('reserved') ? error.message : 'Couldn’t check availability. Try again in a moment.';
  get('retry').hidden = false;
});
form.onsubmit=async event=>{
  event.preventDefault();
  const button=payButton;
  if (button.disabled || button.hidden) return;
  button.disabled=true;
  try {
    const {mountPurchase,showSteps}=await import('./branded-checkout.js?v=5');
    const {offers}=JSON.parse(get('checkout-catalog').textContent);
    const details=Object.fromEntries(new FormData(form));
    const review=get('order-review');
    const wasHidden=review.hidden;
    const intro=document.querySelector('.checkout-intro');
    const remaining=get('remaining-setup');
    const planLabel=remaining?.querySelector('dt');
    const originalLabel=planLabel?.textContent;
    function restoreReview(){
      form.prepend(review);review.hidden=wasHidden;
      if(planLabel)planLabel.textContent=originalLabel;
    }
    intro.append(review);review.hidden=false;
    form.hidden=true;get('summary').hidden=true;
    get('payment-panel').onchange=event=>{
      if(planLabel && event.target.name==='setupPlan')planLabel.textContent=event.target.value==='40-30-30'
        ?'Remaining setup · two 30% installments':'Remaining setup · final 60% payment';
    };
    mountPurchase(get('payment-panel'),{sku,offer:offers[sku],steps:get('checkout-steps'),
      back:()=>{restoreReview();get('payment-panel').replaceChildren();get('summary').hidden=false;form.hidden=false;button.disabled=false;button.focus();showSteps(get('checkout-steps'),sku.startsWith('discover')?1:0,sku.startsWith('discover'));},
      async createSession(contact){
        const response=await fetch(endpoint+'/checkout',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({systemTerms:'split-v3',offer:sku,...details,...contact})});
        const result=await response.json();if(!response.ok || !result.clientSecret)throw new Error(result.error || 'Unable to start your payment.');
        return result;
      },complete:()=>location.assign('/checkout.html?paid=1')});
    get('checkout-steps').scrollIntoView({block:'start'});
  }catch(error){form.prepend(get('order-review'));get('order-review').hidden=sku.startsWith('discover');get('summary').hidden=false;form.hidden=false;get('feedback').textContent=error.message;button.disabled=false;}
};
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
