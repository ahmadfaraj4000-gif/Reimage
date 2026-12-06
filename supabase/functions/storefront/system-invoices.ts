import {escape,paper,usd} from "./system-documents.ts";
import type {SupabaseClient} from "npm:@supabase/supabase-js@2";
export async function recordInvoice(db:SupabaseClient,orderId:string,kind:"Paid in full"|"Deposit"|"Second payment"|"Final payment"|"Monthly maintenance",ref:string,paid:number,subtotal:number,epoch:number){
 const {data:p,error}=await db.from("system_projects").select("setup_cents,balance_cents,setup_plan,store_orders!inner(title,business_name,buyer_name,email,checkout_authorization)").eq("order_id",orderId).single();
 if(error)throw error;
 const o=Array.isArray(p.store_orders)?p.store_orders[0]:p.store_orders;
 const split=p.setup_plan==="40-30-30",mid=Math.round(p.setup_cents*.3),deposit=p.setup_cents-p.balance_cents;
 const schedule=(p.setup_plan==="full"?[["Paid in full",p.setup_cents]]:[["Deposit",deposit],...(split?[["Second payment",mid]]:[]),["Final payment",p.balance_cents-(split?mid:0)]]) as [string,number][];
 const index=kind==="Monthly maintenance"?schedule.length:schedule.findIndex(([s])=>s===kind);
 const remaining=schedule.slice(index+1).reduce((sum,[,n])=>sum+n,0);
 const title=kind+" invoice",when=new Intl.DateTimeFormat("en-US",{dateStyle:"long",timeZone:"America/New_York"}).format(new Date(epoch*1000));
 const stage={"Paid in full":"Onboarding",Deposit:"Onboarding","Second payment":"Public pages demo","Final payment":"Final approval · domain connection next","Monthly maintenance":"Monthly service"}[kind];
 const html=paper(title,`<p><b>Paid</b> · ${when} · Invoice ${escape(ref)}</p><div class="meta"><strong>${escape(o.business_name||o.buyer_name)}</strong><br>${escape(o.buyer_name)} · ${escape(o.email)}<br>${escape(o.title)} · ${stage}</div><h2>Payment received</h2><table><tr><th>${kind}</th><td>${usd(subtotal)}</td></tr><tr><th>Applicable tax</th><td>${usd(paid-subtotal)}</td></tr><tr><th>Total paid this invoice</th><td><b>${usd(paid)}</b></td></tr></table><h2>Project payment schedule</h2>${o.checkout_authorization?.discount_code?`<p>Original setup ${usd(o.checkout_authorization.list_setup_cents)} · Discount ${usd(o.checkout_authorization.list_setup_cents-p.setup_cents)}</p>`:""}<table><tr><th>Installment</th><th>Before tax</th><th>Status</th></tr>${schedule.map(([s,n],i)=>`<tr><td>${s}</td><td>${usd(n)}</td><td>${i<=index?"Paid":"Upcoming"}</td></tr>`).join("")}</table><p>Setup price ${usd(p.setup_cents)} · Paid toward setup ${usd(p.setup_cents-remaining)}<br><strong>Remaining project balance before tax ${usd(remaining)}</strong></p><p><a href="https://login.reimagebs.com/?order=${escape(orderId)}">View your project and documents</a></p>`);
 const write=await db.from("system_documents").upsert({order_id:orderId,kind:"invoice",reference:ref,title,html,...(kind!=="Monthly maintenance"?{push_amount_cents:paid}:{}),created_at:new Date(epoch*1000).toISOString()},{onConflict:"reference",ignoreDuplicates:true});
 if(write.error)throw write.error;
}
