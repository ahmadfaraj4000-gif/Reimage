import {sendPaymentPush,sendMaintenancePush} from "./push.ts";
import {sendInvoices} from "./invoices.ts";
import {sendProjectUpdates} from "./projects.ts";
import { createClient } from 'npm:@supabase/supabase-js@2';
import { render } from './template.ts';
const env = (name:string) => Deno.env.get(name);
Deno.serve(async req => {
  const secret=env('STOREFRONT_EMAIL_WORKER_SECRET');
  if(req.method!=='POST' || !secret || req.headers.get('authorization')!=='Bearer '+secret) return new Response(null,{status:403});
  const key=env('BREVO_API_KEY'), sender=env('BREVO_SENDER_EMAIL');
  const maintenance=new URL(req.url).searchParams.has("maintenance");
  if(maintenance || new URL(req.url).searchParams.has("push")){
    try{await (maintenance?sendMaintenancePush:sendPaymentPush)(createClient(env('SUPABASE_URL')!,env('SUPABASE_SERVICE_ROLE_KEY')!));return new Response(null,{status:204});}
    catch{return new Response("Payment push pending",{status:503});}
  }
  if(!key || !sender) return new Response('Sender configuration pending',{status:503});
  const db=createClient(env('SUPABASE_URL')!,env('SUPABASE_SERVICE_ROLE_KEY')!);
  if(new URL(req.url).searchParams.has("invoices")){
    try{await sendInvoices(db,key,sender);return new Response(null,{status:204});}
    catch{return new Response("Invoice delivery pending",{status:503});}
  }
  if(new URL(req.url).searchParams.has("projects")){
    try {await sendProjectUpdates(db,key,sender);return new Response(null,{status:204});}
    catch{return new Response("Project email pending",{status:503});}
  }
  for(let i=0;i<10;i++){
    const {data,error}=await db.rpc('store_claim_email');
    if(error) return new Response('Queue unavailable',{status:503});
    const row=data?.[0];
    if(!row)break;
    let delivered=false, result='network';
    try {
      if (row.event==='purchase' && ['foundation','business-hub','operations'].includes(row.offer)){
        const {data,error}=await db.from('store_orders').select('stages,checkout_authorization').eq('id',row.order_id).single();
        if(error)throw error;
        row.demoDelivery=data?.checkout_authorization?.system_terms==="split-v4";
        row.setupPlan=data?.checkout_authorization?.setup_plan;
        row.monthlyAutopay=data?.checkout_authorization?.monthly_autopay===true;
        row.split=data?.stages?.[0]==='System project tracker';
      }
      if (row.offer==='growth-foundation' || row.offer==='full-scale') {
        const {data,error}=await db.from('store_orders').select('contract_ends_at').eq('id',row.order_id).single();
        if(error) throw error;
        row.contract_ends_at=data.contract_ends_at;
      }
      const response=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',signal:AbortSignal.timeout(8000),
        headers:{'api-key':key,'content-type':'application/json'},
        body:JSON.stringify({sender:{name:'RE IMAGE Business Solutions',email:sender},to:[{email:row.email}],
          headers:{idempotencyKey:row.job},...render(row)})});
      const body=await response.json().catch(()=>({}));
      delivered=response.ok || (body.code==='duplicate_parameter' && /idempotency/i.test(body.message||''));
      result=delivered?String(body.messageId||'previously accepted'):'HTTP '+response.status;
    } catch { /* Leave the message queued when Brevo cannot be reached. */ }
    const change=delivered?{sent_at:new Date().toISOString(),provider_result:result}:
      {available_at:new Date(Date.now()+Math.min(360,2**Math.min(9,row.attempt))*60000).toISOString(),provider_result:result};
    const {error:updateError}=await db.from('store_email_queue').update(change).eq('id',row.job).eq('attempts',row.attempt);
    if(updateError || !delivered)return new Response('Delivery pending',{status:503});
  }
  return new Response(null,{status:204});
});
