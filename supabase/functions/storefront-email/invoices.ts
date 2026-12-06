import type {SupabaseClient} from "npm:@supabase/supabase-js@2";
export async function sendInvoices(db:SupabaseClient,key:string,sender:string){
 const now=new Date().toISOString();
 const {data:rows,error}=await db.from("system_documents").select("id,html,title,retry_at,store_orders!inner(email)").eq("kind","invoice").is("sent_at",null).lte("retry_at",now).order("created_at").limit(10);
 if(error)throw error;
 for(const row of rows){
   const claim=await db.from("system_documents").update({retry_at:new Date(Date.now()+300000).toISOString()}).eq("id",row.id).eq("retry_at",row.retry_at).is("sent_at",null).select("id").maybeSingle();
   if(claim.error)throw claim.error;
   if(!claim.data)continue;
   const order=Array.isArray(row.store_orders)?row.store_orders[0]:row.store_orders;
   const res=await fetch("https://api.brevo.com/v3/smtp/email",{method:"POST",headers:{"api-key":key,"content-type":"application/json"},body:JSON.stringify({sender:{name:"RE IMAGE Business Solutions",email:sender},to:[{email:order.email}],subject:"RE IMAGE · "+row.title,htmlContent:row.html,headers:{idempotencyKey:row.id}})});
   const result=await res.json().catch(()=>({}));
   if(!res.ok && !(result.code==="duplicate_parameter" && /idempotency/i.test(result.message||"")))throw new Error("Invoice email pending");
   const saved=await db.from("system_documents").update({sent_at:new Date().toISOString()}).eq("id",row.id);
   if(saved.error)throw saved.error;
 }
}
