import {fullScaleAnswers} from "./full-scale.ts";
import {recordInvoice} from "./system-invoices.ts";
import {contractHtml,signatureMark,digest} from "./system-documents.ts";
import {discountedSetup} from "./discount-price.ts";
import {brandedSession} from './branded-session.ts';
import {isSystem,depositItem,projectPayment,registerProject,settleInvoice} from "./system-payments.ts";
import Stripe from "npm:stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2";
import { offers } from "./catalog.ts";
import estimates from "./connecticut-estimates.json" with { type: "json" };
import prices from "./prices.json" with { type: "json" };

const requiresMarketingIntake = (sku:string) => sku==="growth-foundation" || sku==="full-scale";
const env = (name: string) => Deno.env.get(name) || "";
const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {auth:{persistSession:false}});
const portal = "https://login.reimagebs.com";
const site = "https://reimagebs.com";
const headers = {"Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"content-type,authorization,apikey,x-client-info", "Access-Control-Allow-Methods":"POST,GET,OPTIONS"};
const json = (body: unknown, status=200) => Response.json(body,{status,headers});
function checked<T>(r: {data:T; error:unknown}): T { if(r.error) throw new Error("Database operation failed"); return r.data; }
const oldLinks: Record<string,string> = {
  plink_1TMuunPKw66Pd4QDVuWnOriV:"growth-foundation", plink_1TMuvLPKw66Pd4QDakHgsvNQ:"full-scale"
};

async function sendLink(email:string, agreement?:string, order?:string) {
  const {data,error} = await db.auth.admin.generateLink({type:"magiclink",email});
  if(error) throw new Error("Link generation failed");
  const url = new URL(portal);
  if(agreement) url.searchParams.set("agreement",agreement);
  if(order) url.searchParams.set("order",order);
  url.hash = new URLSearchParams({store_token:data.properties.hashed_token}).toString();
  const response = await fetch("https://api.resend.com/emails",{
    method:"POST",headers:{"Authorization":"Bearer "+env("RESEND_API_KEY"),"Content-Type":"application/json"},
    body:JSON.stringify({from:env("RESEND_FROM_EMAIL"),to:[email],subject:"Your Reimage client portal sign-in link",
      text:"Open your secure client portal to see purchases, approvals, and updates.\n\n"+url.href+"\n\nThis sign-in link can be used once. If you did not request this email, you can ignore it."})
  });
  if(!response.ok) throw new Error("Email delivery failed");
}

async function deliver(order: any, kind:"push"|"email") {
  const table = db.from("store_deliveries");
  if(!checked(await db.rpc("store_claim_delivery",{order_key:order.id,channel:kind}))) {
    const delivery = checked(await table.select("sent_at").eq("order_id",order.id).eq("kind",kind).single());
    if(!delivery?.sent_at) throw new Error("Delivery pending");
    return;
  }
  try {
    if(kind==="email") await sendLink(order.email,undefined,order.id);
    else {
      const response = await fetch("https://api.pushover.net/1/messages.json",{method:"POST",body:new URLSearchParams({
        token:env("PUSHOVER_APP_TOKEN"),user:env("PUSHOVER_USER_KEY"),title:"New Reimage purchase",
        message:[order.buyer_name,order.email,order.title].join("\n"),url:"https://admin.reimagebs.com/?view=purchases",url_title:"View online purchases"
      })});
      if(!response.ok || (await response.json()).status!==1) throw new Error("Phone delivery failed");
    }
    checked(await table.update({sent_at:new Date().toISOString()}).eq("order_id",order.id).eq("kind",kind));
  } catch(e) {
    checked(await table.update({lease_until:new Date(0).toISOString()}).eq("order_id",order.id).eq("kind",kind));
    throw e;
  }
}

async function webhook(event:Stripe.Event) {
  if(!event.livemode) return;
  if(event.type==="invoice.payment_failed"){
    const inv=event.data.object;
    const project=inv.metadata?.system_project || inv.parent?.subscription_details?.metadata?.system_project;
    if(!project || !inv.id)return;
    const p=checked(await db.from("system_projects").select("id,step,waiting_since,midpoint_invoice_id,invoice_id,store_orders!inner(stripe_customer)").eq("id",project).single());
    if(!p)throw new Error("Missing invoiced project");
    const o=Array.isArray(p.store_orders)?p.store_orders[0]:p.store_orders;
    if(o.stripe_customer!==inv.customer)throw new Error("Invoice customer mismatch");
    const setup=!!inv.metadata?.purpose;
    if(setup && (p.step!==5 || ![p.midpoint_invoice_id,p.invoice_id].includes(inv.id)))return;
    const current=await new Stripe(env("STOREFRONT_STRIPE_KEY")).invoices.retrieve(inv.id);
    if(current.status!=="open" || !current.amount_remaining)return;
    checked(await db.from("system_updates").upsert({project_id:project,channel:"both",mail_kind:"failed",action_since:setup?p.waiting_since:null,
      mail_key:"failed-"+inv.id,body:setup?"We couldn’t collect your installment. Open your project to pay with an updated card.":"We couldn’t collect your maintenance payment. In Billing & documents, open your billing account to update your payment method."},{onConflict:"mail_key",ignoreDuplicates:true}));
    return;
  }
  if(event.type==="invoice.paid" && ["setup-midpoint","setup-balance"].includes(event.data.object.metadata?.purpose || "")){await settleInvoice(event.data.object);return;}
  if(event.type==="invoice.paid"){
    const inv=event.data.object;
    const projectId=inv.parent?.subscription_details?.metadata?.system_project;
    if(projectId && inv.amount_paid>0){
      const project=checked(await db.from("system_projects").select("order_id,store_orders!inner(stripe_customer)").eq("id",projectId).single());
      if(!project || !inv.id)throw new Error("Missing invoiced project");
      const owner=Array.isArray(project.store_orders)?project.store_orders[0]:project.store_orders;
      if(owner.stripe_customer!==inv.customer)throw new Error("Invoice customer mismatch");
      await recordInvoice(db,project.order_id,"Monthly maintenance",inv.id,inv.amount_paid,inv.subtotal,inv.status_transitions.paid_at||event.created,inv.lines.data.find(line=>line.parent?.type==="subscription_item_details")?.period.end||inv.period_end);
    }
    return;
  }
  if(event.type.startsWith("customer.subscription.")) {
    const sub = event.data.object as Stripe.Subscription;
    if(sub.metadata?.source!=="reimage-storefront") return;
    checked(await db.rpc("store_sync_subscription",{sub_id:sub.id,event_time:event.created,status_value:sub.status,
      until_time:new Date((sub.items.data[0]?.current_period_end || event.created)*1000).toISOString(),
      reservation:sub.metadata?.reservation || null}));
    if(sub.metadata.offer==="discover-first" && ["canceled","incomplete_expired"].includes(sub.status))
      checked(await db.from("store_first_pick").delete().eq("token",sub.metadata.reservation));
    return;
  }
  if(!event.type.startsWith("checkout.session.")) return;
  const session = event.data.object as Stripe.Checkout.Session;
  const meta = session.metadata || {};
  const sku = meta.source==="reimage-storefront" ? meta.offer : oldLinks[String(session.payment_link)];
  if(!Object.hasOwn(offers,sku)) return;
  if(event.type==="checkout.session.expired" || event.type==="checkout.session.async_payment_failed") {
    if(requiresMarketingIntake(sku) && meta.intake_version==="1")
      checked(await db.from("full_scale_intakes").delete().eq("checkout_id",session.id));
    if(meta.reservation) checked(await db.from(sku==="discover-first"?"store_first_pick":"store_feature_reservations").delete().eq("token",meta.reservation));
    return;
  }
  if(!["checkout.session.completed","checkout.session.async_payment_succeeded"].includes(event.type) || session.payment_status!=="paid") return;
  const email=session.customer_details?.email?.trim().toLowerCase();
  if(!email) throw new Error("Missing buyer email");
  const offer=offers[sku];
  const branded=meta.authorization_version==="reimage-elements-v1";
  const authorized=branded?meta.balance_authorization==="staff":session.custom_fields?.find(f=>f.key==="balancecard")?.dropdown?.value==="staff";
  const accepted=branded || session.custom_fields?.some(f=>
    (f.key==="authorization" || f.key==="contract") && f.dropdown?.value==="accepted" ||
    f.key==="balancecard" && ["self","staff"].includes(f.dropdown?.value || ""));
  const splitTerms=["split-v1","split-v2","split-v3","split-v4"].includes(meta.system_terms);
  const monthlyAutopay=isSystem(sku) && ["split-v2","split-v3","split-v4"].includes(meta.system_terms) && (branded?meta.monthly_autopay==="accepted":
    session.custom_fields?.some(field=>field.key==="monthlyautopay" && field.dropdown?.value==="accepted"));
  if(["split-v2","split-v3","split-v4"].includes(meta.system_terms) && !monthlyAutopay)throw new Error("Monthly authorization missing");
  const setupTotal=meta.discount_code?Number(meta.setup_cents):offer.once;
  if(meta.discount_code && (!isSystem(sku) || !Number.isSafeInteger(setupTotal) || setupTotal!<167 ||
    session.amount_subtotal!==(meta.setup_plan==="full"?setupTotal:Math.round(setupTotal!*.4))))throw new Error("Discounted deposit mismatch");
  if(meta.setup_plan==="full" && (session.amount_subtotal!==setupTotal || !monthlyAutopay || authorized))throw new Error("Full setup payment mismatch");
  const receipt=(branded || meta.authorization_version==="checkout-v1") && accepted?{version:meta.authorization_version,offer:sku,
    ...(isSystem(sku) && meta.system_terms==="split-v4"?{email_sequence:"milestones-v1"}:{}),system_terms:meta.system_terms||null,setup_plan:meta.setup_plan||"40-60",...(meta.discount_code?{discount_code:meta.discount_code,setup_cents:setupTotal,list_setup_cents:Number(meta.list_setup_cents)}:{}),...(monthlyAutopay?{monthly_autopay:true,monthly_price:meta.monthly_price,monthly_cents:offer.monthly}:{}),admin_balance_charge:authorized,accepted_at:new Date(event.created*1000).toISOString()}:null;
  checked(await db.from("store_orders").upsert({
    checkout_authorization:receipt,
    checkout_id:session.id,subscription_id:session.subscription || null,stripe_customer:session.customer || null,
    created_at:new Date(event.created*1000).toISOString(),contact_phone:session.customer_details?.phone || (branded?meta.checkout_phone:null) || null,
    marketing_term:offer.weekly && meta.marketing_term==="six-month-v1" &&
      (branded || session.custom_fields?.some(field=>field.key==="contract" && field.dropdown?.value==="accepted")) ? meta.marketing_term : null,
    email,buyer_name:meta.buyer_name || session.custom_fields?.find(f=>f.key==="buyer")?.text?.value || session.customer_details?.name || email,
    title:offer.title,offer:sku,stages:splitTerms?["System project tracker"]:offer.stages,amount_paid:session.amount_total,
    listing_url:meta.website || null,listing_description:meta.description || null,business_location:meta.location || null,
    business_name:meta.business || null,category_id:meta.category || null,shipping:session.collected_information?.shipping_details || null
  },{onConflict:"checkout_id",ignoreDuplicates:true}));
  const order=checked(await db.from("store_orders").select("id,email,buyer_name,title,contract_ends_at").eq("checkout_id",session.id).single());
  if(!order)throw new Error("Order not found");
  if(meta.system_terms==="split-v4"){
    if(!meta.agreement_id)throw new Error("Missing signed agreement");
    checked(await db.from("system_documents").update({order_id:order.id}).eq("id",meta.agreement_id).eq("kind","agreement").or("order_id.is.null,order_id.eq."+order.id).select("id").single());
  }
  if(isSystem(sku) && splitTerms) await registerProject(order.id,sku,authorized,meta.setup_plan,setupTotal,new Date(event.created*1000).toISOString());
  if(meta.system_terms==="split-v4")await recordInvoice(db,order.id,meta.setup_plan==="full"?"Paid in full":"Deposit",session.id,session.amount_total!,session.amount_subtotal!,event.created);
  if(order.contract_ends_at && typeof session.subscription==="string"){
    await new Stripe(env("STOREFRONT_STRIPE_KEY")).subscriptions.update(session.subscription,{
      cancel_at:Math.floor(Date.parse(order.contract_ends_at)/1000)
    },{idempotencyKey:"contract-end-"+session.id});
  }
  const deliveries=await Promise.allSettled(isSystem(sku) && meta.system_terms==="split-v4"?[]:[deliver(order,"push"),deliver(order,"email")]);
  if(deliveries.some(d=>d.status==="rejected")) throw new Error("Order saved; notification pending");
}

Deno.serve(async req=>{
  if(req.method==="OPTIONS") return new Response(null,{headers});
  const url=new URL(req.url);
  try {
    if(req.method==="POST" && url.pathname.endsWith("/webhook")){
      const key=env("STOREFRONT_WEBHOOK_SECRET"), signature=req.headers.get("stripe-signature");
      if(!key || !signature) return json({error:"Signature required"},400);
      let event:Stripe.Event;
      try {event=await Stripe.webhooks.constructEventAsync(await req.text(),signature,key,undefined,Stripe.createSubtleCryptoProvider());}
      catch{return json({error:"Invalid signature"},400);}
      await webhook(event);return json({received:true});
    }
    if(req.method==="GET" && url.pathname.endsWith("/sponsors")) return json(checked(await db.rpc("store_public_listings")));
    if(req.method==="GET" && url.pathname.endsWith("/catalog")) {
      const categories=checked(await db.rpc("store_available_categories"));
      const allCategories=checked(await db.from("marketplace_categories").select("id,name").eq("is_active",true).order("name"));
      const first=checked(await db.from("store_first_pick").select("singleton").gt("expires_at",new Date().toISOString()).limit(1));
      return json({offers:{...offers,'growth-foundation':{...offers['growth-foundation'],intakeVersion:1},'full-scale':{...offers['full-scale'],intakeVersion:1}},estimates,categories,allCategories,firstAvailable:first?.length===0});
    }
    if(req.method!=="POST") return json({error:"Method not allowed"},405);
    const body=await req.json();
    if(url.pathname.endsWith("/login")){
      const email=String(body.email||"").trim().toLowerCase();
      if(email.length<=254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && checked(await db.rpc("store_allow_link",{buyer:email}))) {
        await sendLink(email,/^[\da-f-]{36}$/i.test(body.agreement||"") ? body.agreement : undefined, /^[0-9a-f-]{36}$/i.test(body.order||"") ? body.order : undefined);
      }
      return json({ok:true});
    }
    if(url.pathname.endsWith("/project-payment")) return json(await projectPayment(req,body));
    const quote=url.pathname.endsWith("/discount");
    if(!quote && !url.pathname.endsWith("/checkout")) return json({error:"Unknown action"},404);
    const sku=String(body.offer);
    if(!Object.hasOwn(offers,sku)) return json({error:"Choose an available offer."},400);
    const offer=offers[sku], key=env("STOREFRONT_STRIPE_KEY");
    if(!/^(sk|rk)_live_/.test(key)) return json({error:"Checkout is unavailable. Please try again shortly."},503);
    const promoCode=String(body.promoCode || "").trim().toUpperCase();
    let setupCents=offer.once;
    if(quote || promoCode){
      const invalid=()=>json({error:"This discount code is invalid, expired, or for a different system."},400);
      if(!isSystem(sku) || !/^RE-[A-F0-9]{16}$/.test(promoCode))return invalid();
      const today=new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
      const row=checked(await db.from("system_discount_codes").select("offer,setup_cents,discount_kind,discount_units")
        .eq("code",promoCode).gte("expires_on",today).maybeSingle());
      const discounted=row && discountedSetup(offer.once!,sku,row);
      if(discounted==null || discounted>=offer.once! || discounted<167)return invalid();
      setupCents=discounted;
      if(quote)return json({setupCents,code:promoCode});
      if(body.quotedSetupCents!==setupCents)return json({error:"Apply the discount again to confirm your setup price."},409);
    }
    let accountEmail:string|undefined;
    if(body.portalPurchase===true){
      const token=req.headers.get("authorization")?.replace(/^Bearer /i,"") || "";
      const {data:{user},error}=await db.auth.getUser(token);
      if(error || !user?.email_confirmed_at || !user.email)return json({error:"Sign in to your verified customer account."},401);
      accountEmail=user.email;
    }
    const embedded=body.presentation==="elements";
    const publishable=Deno.env.get("STOREFRONT_STRIPE_PUBLISHABLE_KEY") || "";
    const contactEmail=String(accountEmail || body.buyerEmail || "").trim().toLowerCase();
    const contactPhone=String(body.buyerPhone || "").trim();
    if(embedded && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail) || contactEmail.length>254 || !/^[+0-9() .-]{7,30}$/.test(contactPhone) ||
      !/^\d{7,15}$/.test(contactPhone.replace(/\D/g,"")) || !(isSystem(sku)?["self","staff"]:["accepted"]).includes(body.approval)))
      return json({error:"Enter your contact details and payment authorization."},400);
    if(embedded && !publishable.startsWith("pk_live_"))return json({error:"On-site payment is being configured."},503);
    const metadata:Record<string,string>={source:"reimage-storefront",offer:sku,authorization_version:"checkout-v1"};
    const needsIntake=requiresMarketingIntake(sku);
    if(needsIntake && !embedded)return json({error:"Use the on-site marketing checkout."},400);
    const intake=needsIntake?fullScaleAnswers(body.intake,contactEmail,contactPhone):null;
    if(needsIntake && !intake)return json({error:"Complete your business, filming and marketing details before payment."},400);
    if(intake){
      metadata.business=intake.business;
      metadata.buyer_name=intake.name;
      metadata.intake_version="1";
    }
    if (offer.weekly) metadata.marketing_term = "six-month-v1";
    if(sku.startsWith("discover")) {
      if(!/^[\da-f-]{36}$/i.test(body.category||"") || !String(body.business||"").trim() || String(body.business).length>160) return json({error:"Choose a category and enter your business name."},400);
      metadata.category=body.category; metadata.business=String(body.business).trim();
      const website=new URL(String(body.website));
      if(!["https:","http:"].includes(website.protocol) || website.username || website.password || website.href.length>450) return json({error:"Enter a public business website."},400);
      metadata.website=website.href;
      metadata.description=String(body.description||"").trim().slice(0,450);
      metadata.location=String(body.location||"").trim().slice(0,120);
      if(!metadata.description || !metadata.location) return json({error:"Add your service area and business description."},400);
      if(sku!=="discover") {
        metadata.reservation=crypto.randomUUID();
        const reserved=sku==="discover-first" ? await db.rpc("store_reserve_first_pick",{reservation:metadata.reservation}) :
          await db.rpc("store_reserve_feature",{category:metadata.category,reservation:metadata.reservation});
        if(!checked(reserved))return json({error:"This placement is currently reserved. Choose another category or plan."},409);
      }
      const category=checked(await db.from("marketplace_categories").select("id").eq("id",metadata.category).eq("is_active",true).maybeSingle());
      if(!category)return json({error:"Choose an active category."},400);
    }
    const split=isSystem(sku);
    if(split && ((body.systemTerms!=="split-v4" || !["40-60","40-30-30","full"].includes(body.setupPlan)) || (embedded && body.monthlyAutopay!==true))) return json({error:"Please refresh the Systems checkout or contact Reimage."},409);
    if(split){
      if(promoCode){
        metadata.discount_code=promoCode;
        metadata.setup_cents=String(setupCents);
        metadata.list_setup_cents=String(offer.once);
      }
      const business=typeof body.businessName==="string"?body.businessName.trim():"";
      const buyer=typeof body.customerName==="string"?body.customerName.trim():"";
      if(!business || business.length>160 || !buyer || buyer.length>120)return json({error:"Enter the business name and customer full name."},400);
      if(body.setupPlan==="full" && body.approval!=="self")return json({error:"No installment authorization is needed for full payment."},400);
      const contract={business,buyer,email:contactEmail,phone:contactPhone,system:offer.title,setup:setupCents!,monthly:offer.monthly!,full:body.setupPlan==="full",split:body.setupPlan==="40-30-30",staff:body.approval==="staff",start:new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date())};
      const html=contractHtml(contract),hash=await digest(html);
      if(!embedded)return json({error:"Use the on-site agreement and payment form."},400);
      if(body.agreementPreview===true)return json({html,digest:hash});
      const sig=body.signature;
      const mark=sig && sig.digest===hash && signatureMark(sig,buyer);
      if(!mark)return json({error:"Review and sign the current agreement before payment."},400);
      const signedAt=new Date().toISOString();
      const document=checked(await db.from("system_documents").insert({kind:"agreement",title:"Signed Website Service Agreement",html:contractHtml(contract,mark,signedAt)}).select("id").single());
      if(!document)throw new Error("Unable to record signature");
      metadata.agreement_id=document.id;
      metadata.business=business;
      metadata.buyer_name=buyer;
      metadata.system_terms="split-v4";
      metadata.setup_plan=body.setupPlan;
      metadata.monthly_price=prices[sku as keyof typeof prices][1];
      if(embedded)metadata.monthly_autopay="accepted";
    }
    const stripe=new Stripe(key);
    const recurring=!split && Boolean(offer.monthly||offer.weekly);
    const usd=(cents:number)=>(cents/100).toFixed(2);
    const terms=split?`Pay 40% today. ${body.setupPlan==="40-30-30"?"Pay 30% when you receive the first demo link and 30% after approving the completed build.":"Pay the remaining 60% after approving the completed build."} Applicable tax is added. We connect the domain after payment. One calendar month after the final balance clears, automatic monthly charges begin on your deposit card at $${usd(offer.monthly!)} plus applicable tax.`:
      offer.weekly?"Six-month contract, billed weekly. Billing stops six months from purchase. Continuing requires a new contract.":"Review your order and payment schedule above.";
    const session=embedded?await brandedSession(key,sku,metadata,contactEmail,contactPhone,body.approval,Boolean(accountEmail)):await stripe.checkout.sessions.create({
      ...(accountEmail?{customer_email:accountEmail}:{}),
      mode:recurring?"subscription":"payment",metadata,phone_number_collection:{enabled:true},
      ...(recurring?{subscription_data:{metadata}}:{}),
      ...(split?{customer_creation:"always",payment_intent_data:{setup_future_usage:"off_session"}}:{}),
      line_items:split?[depositItem(sku,metadata)]:prices[sku as keyof typeof prices].map(price=>({price,quantity:1})),
      ...(offer.ship?{shipping_address_collection:{allowed_countries:["US"]}}:{}),
      automatic_tax:{enabled:!sku.startsWith("discover")},billing_address_collection:"required",
      custom_fields:split?[{key:"monthlyautopay",label:{type:"custom",custom:"Monthly service authorization"},type:"dropdown",optional:false,
        dropdown:{options:[{label:"I authorize the automatic monthly card charges described below",value:"accepted"}]}},{key:"balancecard",label:{type:"custom",custom:"Setup installment payment authorization"},type:"dropdown",optional:false,
        dropdown:{options:[{label:"I will pay each scheduled setup installment myself",value:"self"},
          {label:"I authorize each setup installment on my saved card when due",value:"staff"}]}}]:
        [{key:offer.weekly?"contract":"authorization",label:{type:"custom",custom:offer.weekly?"Six-month marketing contract":"Purchase authorization"},type:"dropdown",optional:false,
          dropdown:{options:[{label:offer.weekly?"I agree to six months of the displayed weekly payments":recurring?"I authorize the displayed recurring payments":"I authorize this one-time purchase",value:"accepted"}]}}],
      custom_text:{submit:{message:terms+" By authorizing this purchase you accept the [Reimage billing terms](https://reimagebs.com/terms.html)."}},
      expires_at:Math.floor(Date.now()/1000)+1860,
      success_url:site+"/checkout.html?paid=1",cancel_url:site+"/checkout.html?offer="+encodeURIComponent(sku)
    },{idempotencyKey:metadata.reservation||crypto.randomUUID()});
    if(intake)checked(await db.from("full_scale_intakes").insert({checkout_id:session.id,answers:intake}));
    if(metadata.reservation) checked(await db.from(sku==="discover-first"?"store_first_pick":"store_feature_reservations").update({expires_at:"infinity"}).eq("token",metadata.reservation));
    return embedded?json({clientSecret:session.client_secret,publishableKey:publishable}):json({url:session.url,systemTerms:metadata.system_terms});
  } catch(e) {console.error("Storefront request failed",e instanceof Error?e.message:"Unknown error");return json({error:"We couldn’t complete this request. Please try again."},503);}
});
