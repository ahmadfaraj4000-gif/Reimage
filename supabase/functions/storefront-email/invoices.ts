import {pdfAttachment} from "./document-pdf.ts";
import {day,letter,money} from "./customer-mail.ts";
import type {SupabaseClient} from "npm:@supabase/supabase-js@2";
export async function sendInvoices(db:SupabaseClient,key:string,sender:string){
 const now=new Date().toISOString();
 const {data:rows,error}=await db.from("system_documents").select("id,delivery_id,order_id,html,title,retry_at,push_amount_cents,store_orders!inner(email,title,buyer_name,business_name,amount_paid,checkout_authorization)").eq("kind","invoice").is("sent_at",null).lte("retry_at",now).order("created_at").limit(2);
 if(error)throw error;
 for(const row of rows){
   const claim=await db.from("system_documents").update({retry_at:new Date(Date.now()+300000).toISOString()}).eq("id",row.id).eq("retry_at",row.retry_at).is("sent_at",null).select("id").maybeSingle();
   if(claim.error)throw claim.error;
   if(!claim.data)continue;
   const order=Array.isArray(row.store_orders)?row.store_orders[0]:row.store_orders;
   const welcome=["Deposit invoice","Paid in full invoice"].includes(row.title) && order.checkout_authorization?.email_sequence==="milestones-v1";
   const project=await db.from("system_projects").select("setup_plan,setup_cents,balance_cents,first_monthly_charge_at,paid_at").eq("order_id",row.order_id).single();
   if(project.error)throw project.error;
   const p=project.data, full=p.setup_plan==="full", split=p.setup_plan==="40-30-30";
   const mid=split?Math.round(p.setup_cents*.3):0;
   const files=[await pdfAttachment(row.title,row.html)];
   let mail;
   if(welcome){
     const agreement=await db.from("system_documents").select("html").eq("order_id",row.order_id).eq("kind","agreement").single();
     if(agreement.error)throw agreement.error;
     const dates=agreement.data.html.match(/<b>Estimated start<\/b> ([^<]+)<br><b>Estimated completion<\/b> ([^.<>]+)/);
     files.push(await pdfAttachment("Website Service Agreement",agreement.data.html));
     const signIn=await db.auth.admin.generateLink({type:"magiclink",email:order.email});
     if(signIn.error)throw signIn.error;
     mail=letter("Welcome to RE IMAGE · "+order.title,[
       "Hello "+order.buyer_name.split(" ")[0]+", we received "+money(row.push_amount_cents??order.amount_paid)+" for "+(order.business_name||order.title)+". Your paid invoice and agreement are attached. The invoice itemizes applicable tax.",
       full?"Your setup is paid in full. Maintenance starts 30 days after your domain goes live.":"Your remaining setup balance is "+money(p.balance_cents)+" before applicable tax. "+(split?"The next "+money(mid)+" is due when we send your first public pages demo. The final "+money(p.balance_cents-mid)+" is due after final approval.":"The final 60% is due after you approve the completed build.")+" Maintenance starts one calendar month after your final payment clears.",
       "Use the secure button below to sign in and open this project. If the link has expired, visit login.reimagebs.com and request another link with "+order.email+". My projects tracks reviews and payments, Messages reaches our team, and Billing & documents keeps your paperwork.",
       "To start the three-week build, send business hours, contact details, photos, menus or copy through Messages and invite us to the accounts included in your project. Keep passwords out of messages.",
       "Week 1 · We build the public pages. Week 2 · "+(order.title.includes("Foundation")?"We revise your pages using your feedback.":"We build and review the included portal features.")+" Week 3 · We finish integrations and final review. After approval and cleared setup payment, we connect your domain. Your agreement lists the estimated dates."+(dates?" Estimated start: "+dates[1]+". Estimated completion: "+dates[2]+".":"")
     ],row.order_id,"Open my project",[],signIn.data.properties.hashed_token);
   }else{
     const final=row.title==="Final payment invoice";
     if(final && order.checkout_authorization?.monthly_autopay && !p.first_monthly_charge_at)throw new Error("Awaiting final payment settlement");
     mail=letter(order.title+" · "+row.title,["Your payment has been received. Your attached invoice shows the payment, applicable tax, and remaining setup balance.",
       ...(final?["Your setup balance is $0.00. Domain connection is next."+(p.first_monthly_charge_at?" Your first maintenance billing date is "+day(p.first_monthly_charge_at)+".":"")]:row.title==="Second payment invoice"?["Your final setup installment is "+money(p.balance_cents-mid)+" before tax and is due after final approval."]:[])],row.order_id,"View project and invoice");
   }
   const res=await fetch("https://api.brevo.com/v3/smtp/email",{method:"POST",headers:{"api-key":key,"content-type":"application/json"},body:JSON.stringify({sender:{name:"RE IMAGE Business Solutions",email:sender},to:[{email:order.email}],...mail,attachment:files,headers:{idempotencyKey:row.delivery_id||row.id}})});
   const result=await res.json().catch(()=>({}));
   if(!res.ok && !(result.code==="duplicate_parameter" && /idempotency/i.test(result.message||"")))throw new Error("Invoice email pending");
   const saved=await db.from("system_documents").update({sent_at:new Date().toISOString()}).eq("id",row.id);
   if(saved.error)throw saved.error;
 }
}
