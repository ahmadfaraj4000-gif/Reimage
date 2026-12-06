import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export async function sendProjectUpdates(db:SupabaseClient, key:string,sender:string){
  const now=new Date().toISOString();
  const {data:rows,error}=await db.from("system_updates").select("*,system_projects!inner(title,demo,order_id,store_orders(email))")
    .eq("system_projects.demo",false).in("channel",["email","both"]).is("sent_at",null).lte("retry_at",now).order("created_at").limit(10);
  if(error) throw error;
  for(const row of rows||[]){
    const claim=await db.from("system_updates").update({retry_at:new Date(Date.now()+300000).toISOString()}).eq("id",row.id)
      .eq("retry_at",row.retry_at).is("sent_at",null).select("id").maybeSingle();
    if(claim.error)throw claim.error;
    if(!claim.data)continue;
    const p=row.system_projects, projectUrl="https://login.reimagebs.com/?order="+p.order_id;
    const subject="Project update · "+p.title;
    const response=await fetch("https://api.brevo.com/v3/smtp/email",{method:"POST",headers:{"api-key":key,"content-type":"application/json"},
      body:JSON.stringify({sender:{email:sender,name:"RE IMAGE Business Solutions"},to:[{email:p.store_orders.email}],subject,
        headers:{idempotencyKey:row.id},textContent:[subject,row.body,row.repo_url,projectUrl].filter(Boolean).join("\n\n"),
        htmlContent:`<div style="background:#f3f6fa;padding:24px;font-family:Arial,sans-serif;color:#10283d"><div style="max-width:540px;margin:auto;background:white;padding:28px;border-radius:16px"><img src="https://reimagebs.com/assets/reimage-email-logo.png" width="96" alt="RE IMAGE"><h1>${escape(p.title)}</h1><p style="white-space:pre-wrap">${escape(row.body)}</p>${row.repo_url?'<p><a href="'+escape(row.repo_url)+'">Open GitHub repository</a></p>':''}<a href="${projectUrl}">Open your project tracker</a></div></div>`})});
    const result=await response.json().catch(()=>({}));
    if(response.ok || (result.code==="duplicate_parameter" && /idempotency/i.test(result.message||""))){
      const updated=await db.from("system_updates").update({sent_at:new Date().toISOString()}).eq("id",row.id);
      if(updated.error)throw updated.error;
    }else throw new Error("Email delivery pending");
  }
}
