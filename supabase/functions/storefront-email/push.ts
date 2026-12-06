import type {SupabaseClient} from "npm:@supabase/supabase-js@2";
import {money} from "./customer-mail.ts";
export async function sendPaymentPush(db:SupabaseClient){
 const {data,error}=await db.from("system_documents").select("id,title,push_amount_cents,push_retry_at,store_orders!inner(title,business_name,buyer_name,email,contact_phone,checkout_authorization)").not("push_amount_cents","is",null).is("push_sent_at",null).lte("push_retry_at",new Date().toISOString()).order("created_at").limit(10);
 if(error)throw error;
 for(const row of data){
   const claim=await db.from("system_documents").update({push_retry_at:new Date(Date.now()+300000).toISOString()}).eq("id",row.id).eq("push_retry_at",row.push_retry_at).is("push_sent_at",null).select("id").maybeSingle();
   if(claim.error)throw claim.error;
   if(!claim.data)continue;
   const order=Array.isArray(row.store_orders)?row.store_orders[0]:row.store_orders;
   const plan=order.checkout_authorization?.setup_plan||"40-60";
   const collection=plan==="full"?"Setup paid in full":order.checkout_authorization?.admin_balance_charge?"RE IMAGE authorized to charge saved card":"Customer pays installments in portal";
   const installment=row.title.startsWith("Final")?(plan==="40-30-30"?"Payment 3 of 3":"Payment 2 of 2"):row.title.startsWith("Second")?"Payment 2 of 3":plan==="full"?"Payment 1 of 1":"40% deposit";
   const res=await fetch("https://api.pushover.net/1/messages.json",{method:"POST",body:new URLSearchParams({
     token:Deno.env.get("PUSHOVER_APP_TOKEN")!,user:Deno.env.get("PUSHOVER_USER_KEY")!,title:installment+" received · "+money(row.push_amount_cents),
     message:[order.business_name,order.title,order.buyer_name,order.email,order.contact_phone,"Payment plan: "+plan,collection].filter(Boolean).join("\n"),
     url:"https://admin.reimagebs.com/?view=projects",url_title:"Open system projects"
   })});
   if(!res.ok || (await res.json()).status!==1)throw new Error("Pushover delivery pending");
   const saved=await db.from("system_documents").update({push_sent_at:new Date().toISOString()}).eq("id",row.id);
   if(saved.error)throw saved.error;
 }
}

export async function sendMaintenancePush(db:SupabaseClient){
 const requests=db.from("system_maintenance_requests");
 const {data,error}=await requests.select("id,category,description,push_retry_at,system_projects!inner(title,store_orders!inner(business_name,buyer_name,email))").is("push_sent_at",null).lte("push_retry_at",new Date().toISOString()).order("created_at").limit(10);
 if(error)throw error;
 for(const row of data){
   const lease=await requests.update({push_retry_at:new Date(Date.now()+300000).toISOString()}).eq("id",row.id).eq("push_retry_at",row.push_retry_at).is("push_sent_at",null).select("id").maybeSingle();
   if(lease.error)throw lease.error;if(!lease.data)continue;
   const project=Array.isArray(row.system_projects)?row.system_projects[0]:row.system_projects;
   const order=Array.isArray(project.store_orders)?project.store_orders[0]:project.store_orders;
   const result=await fetch("https://api.pushover.net/1/messages.json",{method:"POST",body:new URLSearchParams({
     token:Deno.env.get("PUSHOVER_APP_TOKEN")!,user:Deno.env.get("PUSHOVER_USER_KEY")!,title:"Maintenance request · "+row.category,
     message:[order.business_name,project.title,order.buyer_name,order.email,row.description].filter(Boolean).join("\n").slice(0,950),
     url:"https://admin.reimagebs.com/?view=maintenance",url_title:"Open maintenance requests"
   })});
   if(!result.ok || (await result.json()).status!==1)throw new Error("Maintenance push pending");
   const saved=await requests.update({push_sent_at:new Date().toISOString()}).eq("id",row.id);if(saved.error)throw saved.error;
 }
}
