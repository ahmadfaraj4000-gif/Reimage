import {recordInvoice} from "./system-invoices.ts";
import { Temporal } from "npm:@js-temporal/polyfill@0.5.1";
import Stripe from "npm:stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2";
import prices from "./prices.json" with {type:"json"};
import systemPrices from "./system-prices.json" with {type:"json"};
import { offers } from "./catalog.ts";

export const isSystem = (sku:string) => ["foundation","business-hub","operations"].includes(sku);

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

function value<T>(result:{data:T,error:unknown}):T { if(result.error) throw result.error; return result.data; }

export const installmentPrice=(sku:string, installment:"deposit"|"balance"|"half")=>systemPrices[sku as keyof typeof systemPrices][installment];

function customPrice(sku:string,cents:number){
  return {currency:"usd",tax_behavior:"exclusive" as const,unit_amount:cents,product:systemPrices[sku as keyof typeof systemPrices].product};
}

export function depositItem(sku:string,metadata:Record<string,string>){
  if(metadata.setup_plan==="full")return {price_data:customPrice(sku,Number(metadata.setup_cents||offers[sku].once)),quantity:1};
  if(metadata.discount_code)return {price_data:customPrice(sku,Math.round(Number(metadata.setup_cents)*.4)),quantity:1};
  return {price:installmentPrice(sku,"deposit"),quantity:1};
}

export async function registerProject(orderId:string, sku:string, authorized:boolean, plan="40-60",total=offers[sku].once!,paidAt?:string){
  value(await db.from("system_projects").upsert({order_id:orderId,title:offers[sku].title,charge_authorized:authorized,setup_plan:plan,setup_cents:total,balance_cents:plan==="full"?0:total-Math.round(total*.4),...(plan==="full"?{paid_at:paidAt}:{})},
    {onConflict:"order_id",ignoreDuplicates:true}));
}

function installment(p:{setup_plan:string,balance_cents:number,setup_cents:number},midpoint:boolean){
  if(p.setup_plan!=="40-30-30")return p.balance_cents;
  const first=Math.round(p.setup_cents*.3);
  return midpoint?first:p.balance_cents-first;
}

async function scheduleMaintenance(order:{id:string;offer:string;checkout_id:string;stripe_customer:string;checkout_authorization:{monthly_price:string}},projectId:string,firstCharge:Temporal.ZonedDateTime){
    const stripe=new Stripe(Deno.env.get("STOREFRONT_STRIPE_KEY")!);
    const deposit=await stripe.checkout.sessions.retrieve(order.checkout_id,{expand:["payment_intent"]});
    const intent=deposit.payment_intent as Stripe.PaymentIntent;
    if(deposit.customer!==order.stripe_customer || intent.setup_future_usage!=="off_session" ||
      typeof intent.payment_method!=="string")throw new Error("Authorized deposit card unavailable");
    // A retry may arrive after Stripe's idempotency key expires or after cancellation.
    let subscription:Stripe.Subscription|undefined;
    for await(const sub of stripe.subscriptions.list({customer:order.stripe_customer,status:"all",limit:100})){
      if(sub.metadata.system_project===projectId){subscription=sub;break;}
    }
    subscription??=await stripe.subscriptions.create({customer:order.stripe_customer,
      items:[{price:order.checkout_authorization.monthly_price}],collection_method:"charge_automatically",
      default_payment_method:intent.payment_method,trial_end:Math.floor(firstCharge.epochMilliseconds/1000),
      automatic_tax:{enabled:true},metadata:{source:"reimage-storefront",offer:order.offer,system_project:projectId}},
      {idempotencyKey:"system-monthly-"+projectId});
    value(await db.from("store_orders").update({subscription_id:subscription.id,subscription_status:subscription.status})
      .eq("id",order.id).is("subscription_id",null));
}

export async function settleInvoice(invoice:Stripe.Invoice){
  if(invoice.status!=="paid" || !invoice.metadata?.system_project)return;
  const p=value(await db.from("system_projects").select("*,store_orders!inner(*)").eq("id",invoice.metadata.system_project).single());
  const midpoint=invoice.metadata.purpose==="setup-midpoint";
  const expectedInvoice=midpoint?p.midpoint_invoice_id:p.invoice_id;
  if((midpoint && p.setup_plan!=="40-30-30") || (!midpoint && p.setup_plan==="40-30-30" && !p.midpoint_paid_at))throw new Error("Installment mismatch");
  if(p.demo || expectedInvoice!==invoice.id || invoice.customer!==p.store_orders.stripe_customer || invoice.subtotal!==installment(p,midpoint) ||
     invoice.currency!=="usd" || invoice.amount_remaining!==0)throw new Error("Invoice requires reconciliation");
  const paidAt=invoice.status_transitions.paid_at;
  if(!paidAt || !invoice.id)throw new Error("Paid invoice timestamp missing");
  const stripe=new Stripe(Deno.env.get("STOREFRONT_STRIPE_KEY")!);
  let collected=0;
  for await(const payment of stripe.invoicePayments.list({invoice:invoice.id,status:"paid",expand:["data.payment.payment_intent"]})){
    const intent=payment.payment.payment_intent;
    if(typeof intent==="object" && intent?.status==="succeeded" && intent.customer===invoice.customer &&
       intent.currency===invoice.currency && intent.amount_received>=(payment.amount_paid??0))collected+=payment.amount_paid??0;
  }
  if(collected!==invoice.total || invoice.amount_paid!==invoice.total || collected<=0)throw new Error("Awaiting verified Stripe collection");
  await recordInvoice(db,p.order_id,midpoint?"Second payment":"Final payment",invoice.id,invoice.amount_paid,invoice.subtotal,paidAt);
  if(midpoint){
    value(await db.from("system_projects").update({step:3,midpoint_paid_at:new Date(paidAt*1000).toISOString()})
      .eq("id",p.id).eq("step",5).is("midpoint_paid_at",null));
    return;
  }
  const order=p.store_orders;
  const firstCharge=Temporal.Instant.fromEpochMilliseconds(paidAt*1000).toZonedDateTimeISO("America/New_York").add({months:1});
  if(order.checkout_authorization?.monthly_autopay===true && !order.subscription_id){
    await scheduleMaintenance(order,p.id,firstCharge);
  }
  value(await db.from("system_projects").update({step:6,paid_at:new Date(paidAt*1000).toISOString(),
    first_monthly_charge_at:order.checkout_authorization?.monthly_autopay?firstCharge.toInstant().toString():null}).eq("id",p.id).eq("step",5));
}

export async function projectPayment(req:Request, body:{project:string,action:string,total?:number,installment?:string,liveUrl?:string}){
  const token=req.headers.get("authorization")?.replace(/^Bearer /i,"") || "";
  const {data:{user}}=await db.auth.getUser(token);
  if(!user) throw new Error("Sign in first");
  const stripe=new Stripe(Deno.env.get("STOREFRONT_STRIPE_KEY")!);
  const p=value(await db.from("system_projects").select("*,store_orders!inner(*)").eq("id",body.project).is("project_deleted_at",null).single());
  const o=p.store_orders;
  if(p.demo || o.checkout_id.startsWith("preview_") || !isSystem(o.offer)) throw new Error("Unavailable");
  const caller=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_ANON_KEY")!,{global:{headers:{Authorization:"Bearer "+token}}});
  const staff=value(await caller.rpc("is_admin"))===true;
  const buyer=o.customer_id===user.id;
  if(!staff && !buyer)throw new Error("Project unavailable");
  if(body.action==="launch"){
    if(!staff || p.step!==6 || !p.paid_at) throw new Error("Launch unavailable");
    let liveUrl=p.live_url;
    if(body.liveUrl){
      const url=new URL(body.liveUrl);
      if(url.protocol!=="https:" || url.username || url.password || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(url.hostname))throw new Error("Enter the live HTTPS website address");
      liveUrl=url.href;
    }
    if(!liveUrl)throw new Error("Enter the live HTTPS website address before launch");
    if(p.setup_plan==="full"){
      if(!o.checkout_authorization?.monthly_autopay)throw new Error("Monthly authorization missing");
      if(!p.launched_at) value(await db.from("system_projects").update({launched_at:new Date().toISOString()}).eq("id",p.id).eq("step",6).is("launched_at",null));
      const launch=value(await db.from("system_projects").select("launched_at").eq("id",p.id).single());
      if(!launch?.launched_at)throw new Error("Missing domain launch timestamp");
      const first=Temporal.Instant.from(launch.launched_at).toZonedDateTimeISO("America/New_York").add({days:30});
      await scheduleMaintenance(o,p.id,first);
      value(await db.from("system_projects").update({step:7,live_url:liveUrl,first_monthly_charge_at:first.toInstant().toString()}).eq("id",p.id).eq("step",6));
      return {ok:true};
    }
    if(!o.checkout_authorization?.monthly_autopay){
      const monthly=prices[o.offer as keyof typeof prices][1];
      let subscription:Stripe.Subscription|undefined;
      for await (const sub of stripe.subscriptions.list({customer:o.stripe_customer,status:"all",limit:100})){
        if(sub.metadata.system_project===p.id){subscription=sub;break;}
      }
      subscription??=await stripe.subscriptions.create({customer:o.stripe_customer,items:[{price:monthly}],
        collection_method:"send_invoice",days_until_due:7,automatic_tax:{enabled:true},
        metadata:{source:"reimage-storefront",offer:o.offer,system_project:p.id}},
        {idempotencyKey:"system-launch-"+p.id});
      value(await db.from("store_orders").update({subscription_id:subscription.id,subscription_status:subscription.status}).eq("id",o.id));
    }
    value(await db.from("system_projects").update({step:7,live_url:liveUrl,launched_at:new Date().toISOString()}).eq("id",p.id).eq("step",6));
    return {ok:true};
  }
  const action=body.action;
  if(!["quote","pay","charge","sync"].includes(action) || p.step!==5 ||
    (action==="pay" && !buyer) || (action==="charge" && (!staff || !p.charge_authorized))) throw new Error("Payment unavailable");
  const midpoint=p.setup_plan==="40-30-30" && !p.midpoint_paid_at;
  const purpose=midpoint?"setup-midpoint":"setup-balance";
  if(p.setup_plan==="40-30-30" && body.installment!==(midpoint?"midpoint":"final"))throw new Error("Refresh the installment");
  const invoiceColumn=midpoint?"midpoint_invoice_id":"invoice_id";
  const invoiceId=p[invoiceColumn];
  const invoiceKey=midpoint?p.id+"-midpoint":p.id;
  if(action==="sync" && !invoiceId)return {paid:false};
  let invoice:Stripe.Invoice;
  if(invoiceId)invoice=await stripe.invoices.retrieve(invoiceId);
  else {
    // Recover a previously created draft if saving its ID was interrupted.
    let existing:Stripe.Invoice|undefined;
    for await(const inv of stripe.invoices.list({customer:o.stripe_customer,limit:100})){
      if(inv.metadata?.system_project===p.id && inv.metadata?.purpose===purpose){existing=inv;break;}
    }
    invoice=existing ?? await stripe.invoices.create({customer:o.stripe_customer,collection_method:"send_invoice",days_until_due:7,
      pending_invoice_items_behavior:"exclude",auto_advance:false,automatic_tax:{enabled:true},
      metadata:{system_project:p.id,purpose}},{idempotencyKey:"system-invoice-"+invoiceKey});
    value(await db.from("system_projects").update({[invoiceColumn]:invoice.id}).eq("id",p.id).select("id").single());
  }
  if(action==="sync" && invoice.status!=="paid")return {paid:false};
  if(invoice.status==="draft"){
    if(!invoice.lines.data.length){
      await stripe.invoiceItems.create({customer:o.stripe_customer,invoice:invoice.id,
        ...(o.checkout_authorization?.discount_code?{price_data:customPrice(o.offer,installment(p,midpoint))}:
          {pricing:{price:installmentPrice(o.offer,p.setup_plan==="40-30-30"?"half":"balance")}}),quantity:1,
        description:o.title+(midpoint?" · Midpoint demo (30%)":p.setup_plan==="40-30-30"?" · Final setup payment (30%)":" · Final setup payment (60%)")},{idempotencyKey:"system-item-"+invoiceKey});
    }
    invoice=await stripe.invoices.retrieve(invoice.id!);
    if(invoice.subtotal!==installment(p,midpoint))throw new Error("Invoice amount requires review");
    invoice=await stripe.invoices.finalizeInvoice(invoice.id!,{auto_advance:false},{idempotencyKey:"system-final-"+invoiceKey});
  }
  if(invoice.customer!==o.stripe_customer || invoice.subtotal!==installment(p,midpoint) || invoice.currency!=="usd")throw new Error("Invoice mismatch");
  if(invoice.status==="paid"){await settleInvoice(invoice);return {paid:true};}
  if(invoice.status!=="open")throw new Error("Invoice unavailable");
  if(!o.buyer_name?.trim() || !o.email || !o.contact_phone || !o.checkout_authorization)throw new Error("Purchase contact or authorization missing");
  if(action==="quote"){
    if(!buyer)return {total:invoice.amount_remaining};
    const payable=await stripe.invoices.retrieve(invoice.id!,{expand:["confirmation_secret"]});
    return {total:payable.amount_remaining,contact:[o.buyer_name,o.email,o.contact_phone].join(" · "),
      billingDetails:{name:o.buyer_name,email:o.email,phone:o.contact_phone,address:payable.customer_address},
      clientSecret:payable.confirmation_secret?.client_secret,publishableKey:Deno.env.get("STOREFRONT_STRIPE_PUBLISHABLE_KEY")};
  }
  if(!Number.isInteger(body.total) || body.total!==invoice.amount_remaining)throw new Error("Refresh the invoice total before paying");
  const deposit=await stripe.checkout.sessions.retrieve(o.checkout_id,{expand:["payment_intent"]});
  const intent=deposit.payment_intent as Stripe.PaymentIntent;
  if(deposit.customer!==o.stripe_customer || typeof intent?.payment_method!=="string" ||
    (action==="charge" && (deposit.metadata?.authorization_version==="reimage-elements-v1"?deposit.metadata?.balance_authorization:deposit.custom_fields?.find(f=>f.key==="balancecard")?.dropdown?.value)!=="staff"))throw new Error("Saved card unavailable");
  try{
    invoice=await stripe.invoices.pay(invoice.id!,{payment_method:intent.payment_method,off_session:action==="charge"});
  }catch(e){
    if(!(e instanceof Stripe.errors.StripeCardError))throw e;
    return {paid:false,message:"Card payment needs customer attention. Use the secure card form in the customer account."};
  }
  await settleInvoice(invoice);
  return {paid:invoice.status==="paid"};
}
