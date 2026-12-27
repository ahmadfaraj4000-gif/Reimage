export async function handle(request,signer,rpc){
 const headers={'Cache-Control':'no-store','Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET,POST,OPTIONS','X-Content-Type-Options':'nosniff'};
 const error=(text,status)=>new Response(text,{headers,status});
 if(request.method==='OPTIONS')return new Response(null,{headers});
 if(request.method==='GET')return Response.json({ready:!!signer},{headers});
 if(request.method!=='POST')return error('Use the private Wallet invitation.',405);
 if(!signer)return error('Apple Wallet signing is unavailable. Your invitation was not used.',503);
 try{
   const form=new URLSearchParams(await request.text());
   const refresh=form.has('refresh');
   const secret=form.get(refresh?'refresh':'invite');
   if(!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(secret))return error('Invalid QR.',400);
   const invalid=()=>error('This link expired or is no longer valid. Ask staff for a fresh QR.',410);
   const card=await rpc(secret,refresh?'refresh':'prepare');
   if(!card)return invalid();
   const bytes=await signer(card);
   if(!refresh&&!(await rpc(secret,'consume')))return invalid();
   return new Response(new Uint8Array(bytes),{headers:{...headers,'Content-Type':'application/vnd.apple.pkpass','Content-Disposition':'attachment; filename="Reimage.pkpass"'}});
 }catch{return error('Wallet could not issue this pass. Ask staff to check the invitation.',503)}
}
