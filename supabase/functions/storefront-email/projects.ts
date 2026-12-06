import {letter,money,day} from "./customer-mail.ts";
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export async function sendProjectUpdates(db:SupabaseClient, key:string,sender:string){
  const now=new Date().toISOString();
  const {data:rows,error}=await db.from("system_updates").select("*,system_projects!inner(title,demo,order_id,step,setup_plan,approved_reviews,review_path,setup_cents,balance_cents,midpoint_paid_at,paid_at,waiting_since,charge_authorized,preview_url,live_url,first_monthly_charge_at,store_orders(email))")
    .eq("system_projects.demo",false).in("channel",["email","both"]).is("sent_at",null).lte("retry_at",now).order("created_at").limit(10);
  if(error) throw error;
  for(const row of rows||[]){
    const claim=await db.from("system_updates").update({retry_at:new Date(Date.now()+300000).toISOString()}).eq("id",row.id)
      .eq("retry_at",row.retry_at).is("sent_at",null).select("id").maybeSingle();
    if(claim.error)throw claim.error;
    if(!claim.data)continue;
    const p=row.system_projects;
    let kind=row.mail_kind;
    const stale=row.action_since && row.action_since!==p.waiting_since;
    const alreadyPaidDemo=kind==="demo_payment" && stale && !!p.midpoint_paid_at;
    if(alreadyPaidDemo)kind="review";
    const midpoint=p.setup_plan==="40-30-30" && !p.midpoint_paid_at;
    const due=midpoint?Math.round(p.setup_cents*.3):p.balance_cents-(p.setup_plan==="40-30-30"?Math.round(p.setup_cents*.3):0);
    let subject="Project update",action="Open my project";
    const paragraphs=[alreadyPaidDemo?row.body.replace(" The second payment of 30% is now due.",""):row.body],links:{name:string,url:string}[]=[];
    if(kind==="review" || kind==="demo_payment"){
      subject="Your demo is ready";action="Review my project";
      const demo=row.body.match(/https:\/\/[^\s]+/)?.[0]||p.preview_url;
      if(demo)links.push({name:"Open the demo",url:demo});
      paragraphs.push("Check your business details and send corrections through your project. Approve the review when you’re ready.");
    }
    if(kind==="payment" || kind==="demo_payment" || (kind==="reminder" && p.step===5)){
      subject=kind==="demo_payment"?"First demo ready · Second payment due":(midpoint?"Second payment":"Final payment")+" due";
      paragraphs.push("Amount due before applicable tax: "+money(due)+". "+(p.charge_authorized?"You authorized RE IMAGE to collect this installment from your saved card. We’ll send your invoice after collection.":"Open your project to review the total with tax and pay securely."));
      action=p.charge_authorized?"View my project":midpoint?"Pay second installment":"Pay final balance";
    }
    if(kind==="launch"){
      subject="Your website is live";if(p.live_url)links.push({name:"Visit your live website",url:p.live_url});
      if(p.first_monthly_charge_at)paragraphs.push("Your first monthly maintenance payment is scheduled for "+day(p.first_monthly_charge_at)+".");
    }
    if(kind==="failed"){subject="Payment needs your attention";action="Resolve payment";}
    if(kind==="weekly")subject="This week on your project";
    if(kind==="reminder")subject="Reminder · "+(p.step===4?"Your review is ready":subject);
    let repo=row.repo_url;
    if(!repo && ["review","demo_payment","launch"].includes(kind)){
      const prior=await db.from("system_updates").select("repo_url").eq("project_id",row.project_id).not("repo_url","is",null).order("created_at",{ascending:false}).limit(1).maybeSingle();
      if(prior.error)throw prior.error;repo=prior.data?.repo_url;
    }
    if(repo)links.push({name:"Open GitHub repository",url:repo});
    if(stale && !alreadyPaidDemo && ["review","demo_payment","payment","reminder","failed"].includes(kind)){
      const skip=await db.from("system_updates").update({sent_at:new Date().toISOString(),channel:"portal"}).eq("id",row.id);if(skip.error)throw skip.error;continue;
    }
    const mail=letter(subject+" · "+p.title,paragraphs,p.order_id,action,links);
    const response=await fetch("https://api.brevo.com/v3/smtp/email",{method:"POST",headers:{"api-key":key,"content-type":"application/json"},
      body:JSON.stringify({sender:{email:sender,name:"RE IMAGE Business Solutions"},to:[{email:p.store_orders.email}],headers:{idempotencyKey:row.id},...mail})});
    const result=await response.json().catch(()=>({}));
    if(response.ok || (result.code==="duplicate_parameter" && /idempotency/i.test(result.message||""))){
      const updated=await db.from("system_updates").update({sent_at:new Date().toISOString()}).eq("id",row.id);
      if(updated.error)throw updated.error;
    }else throw new Error("Email delivery pending");
  }
}
