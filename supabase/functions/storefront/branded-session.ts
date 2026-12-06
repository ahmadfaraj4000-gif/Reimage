import Stripe from "npm:stripe@23.2.0";
import {depositItem,isSystem} from "./system-payments.ts";
import {offers} from "./catalog.ts";
import prices from "./prices.json" with {type:"json"};

export async function brandedSession(key:string, sku:string, metadata:Record<string,string>, email:string, buyerPhone:string, approval:string, portal:boolean){
  const client=new Stripe(key);
  const offer=offers[sku],split=isSystem(sku), recurring=!split && Boolean(offer.monthly||offer.weekly);
  metadata.authorization_version="reimage-elements-v1";
  metadata.balance_authorization=split?approval:"self";
  metadata.checkout_phone=buyerPhone;
  return await client.checkout.sessions.create({
    ui_mode:"elements",mode:recurring?"subscription":"payment",
    // System agreements authorize future installments and maintenance on the saved card.
    ...(split ? {allowed_payment_method_types:["card" as const]} : {}),
    customer_email:email,metadata,billing_address_collection:"required",automatic_tax:{enabled:!sku.startsWith("discover")},
    ...(split?{customer_creation:"always",payment_intent_data:{setup_future_usage:"off_session"}}:{}),
    ...(recurring?{subscription_data:{metadata:{source:metadata.source,offer:sku,...(metadata.reservation?{reservation:metadata.reservation}:{})}}}:{}),
    line_items:split?[depositItem(sku,metadata)]:prices[sku as keyof typeof prices].map(price=>({price,quantity:1})),
    ...(offer.ship?{shipping_address_collection:{allowed_countries:["US"]}}:{}),
    expires_at:Math.floor(Date.now()/1000)+1860,
    return_url:portal?"https://login.reimagebs.com/?checkout=complete":"https://reimagebs.com/checkout.html?paid=1"
  },{idempotencyKey:metadata.reservation||crypto.randomUUID()});
}
