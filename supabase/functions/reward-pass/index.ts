import forge from 'npm:node-forge@1.4.6';
import {PKPass} from 'npm:passkit-generator@3.7.2';
import {createClient} from 'npm:@supabase/supabase-js@2';
import {identity,sign} from './wallet.mjs';
import {handle} from './handler.mjs';
const env=(name:string)=>Deno.env.get(name) || '';
const db=createClient(env('SUPABASE_URL'),env('SUPABASE_SERVICE_ROLE_KEY'),{auth:{persistSession:false}});
Deno.serve((request:Request)=>{
  let signer;
  try {
    const config=identity(env,forge.pki);
    signer=(card:{serial:string,code:string,key:string,credits:number})=>sign(PKPass,config,card);
  } catch { signer=null; }
  return handle(request,signer,async(secret:string,operation:string,receipt_id?:string)=>{
    const {data,error}=operation==='reserve'||operation==='pickup'
      ? await db.rpc('reward_delivery',{secret,operation,receipt_id:receipt_id||null})
      : await db.rpc('reward_pass',{secret,operation});
    if(error)throw error;
    return data;
  });
});
