import Stripe from "npm:stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2";
import prices from "./prices.json" with {type:"json"};
import { offers } from "./catalog.ts";

export const isSystem = (sku:string) => ["foundation","business-hub","operations"].includes(sku);

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

function value<T>(result:{data:T,error:unknown}):T { if(result.error) throw result.error; return result.data; }

export async function installment(stripe:Stripe, sku:string, amount:number, label:string) {
  const setup=await stripe.prices.retrieve(prices[sku as keyof typeof prices][0],{expand:["product"]});
  const product=setup.product as Stripe.Product;
  return {quantity:1,price_data:{currency:setup.currency,unit_amount:amount,tax_behavior:setup.tax_behavior || "unspecified",
    product_data:{name:offers[sku].title+" · "+label,...(typeof product.tax_code==="string"?{tax_code:product.tax_code}:{})}}};
}

export async function registerProject(orderId:string, sku:string, authorized:boolean){
  const total=offers[sku].once!;
  value(await db.from("system_projects").upsert({order_id:orderId,title:offers[sku].title,charge_authorized:authorized,setup_cents:total,balance_cents:total-Math.round(total*.4)},
    {onConflict:"order_id",ignoreDuplicates:true}));
}

export async function settleInvoice(invoice:Stripe.Invoice){
  if(invoice.status!=="paid" || !invoice.metadata?.system_project)return;
  const p=value(await db.from("system_projects").select("*,store_orders!inner(stripe_customer)").eq("id",invoice.metadata.system_project).single());
  if(p.demo || p.invoice_id!==invoice.id || invoice.customer!==p.store_orders.stripe_customer || invoice.subtotal!==p.balance_cents ||
     invoice.currency!=="usd" || invoice.amount_remaining!==0)throw new Error("Invoice requires reconciliation");
  value(await db.from("system_projects").update({step:6,paid_at:new Date().toISOString()}).eq("id",p.id).eq("step",5));
}

export async function projectPayment(req:Request, body:{project:string,action:string,total?:number}){
  const token=req.headers.get("authorization")?.replace(/^Bearer /i,"") || "";
  const {data:{user}}=await db.auth.getUser(token);
  if(!user) throw new Error("Sign in first");
  const stripe=new Stripe(Deno.env.get("STOREFRONT_STRIPE_KEY")!);
  const p=value(await db.from("system_projects").select("*,store_orders!inner(*)").eq("id",body.project).single());
  const o=p.store_orders;
  if(p.demo || !isSystem(o.offer)) throw new Error("Unavailable");
  const caller=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_ANON_KEY")!,{global:{headers:{Authorization:"Bearer "+token}}});
  const staff=value(await caller.rpc("is_admin"))===true;
  const buyer=o.customer_id===user.id;
  if(!staff && !buyer)throw new Error("Project unavailable");
  if(body.action==="launch"){
    if(!staff || p.step!==6 || !p.paid_at) throw new Error("Launch unavailable");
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
    value(await db.from("system_projects").update({step:7,launched_at:new Date().toISOString()}).eq("id",p.id).eq("step",6));
    return {ok:true};
  }
  const action=body.action;
  if(!["quote","pay","charge","sync"].includes(action) || p.step!==5 ||
    (action==="pay" && !buyer) || (action==="charge" && (!staff || !p.charge_authorized))) throw new Error("Payment unavailable");
  if(action==="sync" && !p.invoice_id)return {paid:false};
  let invoice:Stripe.Invoice;
  if(p.invoice_id)invoice=await stripe.invoices.retrieve(p.invoice_id);
  else {
    // Recover a previously created draft if saving its ID was interrupted.
    let existing:Stripe.Invoice|undefined;
    for await(const inv of stripe.invoices.list({customer:o.stripe_customer,limit:100})){
      if(inv.metadata?.system_project===p.id && inv.metadata?.purpose==="setup-balance"){existing=inv;break;}
    }
    invoice=existing ?? await stripe.invoices.create({customer:o.stripe_customer,collection_method:"send_invoice",days_until_due:7,
      pending_invoice_items_behavior:"exclude",auto_advance:false,automatic_tax:{enabled:true},
      metadata:{system_project:p.id,purpose:"setup-balance"}},{idempotencyKey:"system-invoice-"+p.id});
    value(await db.from("system_projects").update({invoice_id:invoice.id}).eq("id",p.id).select("id").single());
  }
  if(action==="sync" && invoice.status!=="paid")return {paid:false};
  if(invoice.status==="draft"){
    if(!invoice.lines.data.length){
      const price=await stripe.prices.retrieve(prices[o.offer as keyof typeof prices][0]);
      await stripe.invoiceItems.create({customer:o.stripe_customer,invoice:invoice.id,
        price_data:{currency:"usd",product:String(price.product),unit_amount:p.balance_cents,tax_behavior:price.tax_behavior || "unspecified"},
        description:o.title+" · Final 60% setup balance"},{idempotencyKey:"system-item-"+p.id});
    }
    invoice=await stripe.invoices.retrieve(invoice.id!);
    if(invoice.subtotal!==p.balance_cents)throw new Error("Invoice amount requires review");
    invoice=await stripe.invoices.finalizeInvoice(invoice.id!,{auto_advance:false},{idempotencyKey:"system-final-"+p.id});
  }
  if(invoice.customer!==o.stripe_customer || invoice.subtotal!==p.balance_cents || invoice.currency!=="usd")throw new Error("Invoice mismatch");
  if(invoice.status==="paid"){await settleInvoice(invoice);return {paid:true};}
  if(invoice.status!=="open")throw new Error("Invoice unavailable");
  if(!o.buyer_name?.trim() || !o.email || !o.contact_phone || !o.checkout_authorization)throw new Error("Purchase contact or authorization missing");
  if(action==="quote")return {total:invoice.amount_remaining,contact:buyer?[o.buyer_name,o.email,o.contact_phone].join(" · "):null,hosted:buyer?invoice.hosted_invoice_url:null};
  if(!Number.isInteger(body.total) || body.total!==invoice.amount_remaining)throw new Error("Refresh the invoice total before paying");
  const deposit=await stripe.checkout.sessions.retrieve(o.checkout_id,{expand:["payment_intent"]});
  const intent=deposit.payment_intent as Stripe.PaymentIntent;
  if(deposit.customer!==o.stripe_customer || typeof intent?.payment_method!=="string" ||
    (action==="charge" && deposit.custom_fields?.find(f=>f.key==="balancecard")?.dropdown?.value!=="staff"))throw new Error("Saved card unavailable");
  try{
    invoice=await stripe.invoices.pay(invoice.id!,{payment_method:intent.payment_method,off_session:action==="charge"});
  }catch(e){
    if(!(e instanceof Stripe.errors.StripeCardError))throw e;
    return {paid:false,hosted:buyer?invoice.hosted_invoice_url:null,message:"Card payment needs customer attention. Open the invoice in the customer account."};
  }
  await settleInvoice(invoice);
  return {paid:invoice.status==="paid",hosted:buyer?invoice.hosted_invoice_url:null};
}
