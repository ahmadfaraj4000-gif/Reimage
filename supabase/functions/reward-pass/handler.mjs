export async function handle(request,signer,rpc){
 const headers={'Cache-Control':'no-store','Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET,POST,OPTIONS','X-Content-Type-Options':'nosniff'};
 const error=(text,status)=>new Response(text,{headers,status});
 if(request.method==='OPTIONS')return new Response(null,{headers});
 if(request.method==='GET')return Response.json({ready:!!signer},{headers});
 if(request.method!=='POST')return error('Use the private Wallet invitation.',405);
 if(!signer)return error('Apple Wallet signing is unavailable. Your invitation was not used.',503);
 try{
   const form=new URLSearchParams(await request.text());
   const valid=value=>/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value);
   const field=form.has('receipt')?'receipt':form.has('refresh')?'refresh':'invite';
   const secret=form.get(field);
   const action=form.get('action')||'download';
   if(!valid(secret)||!['inspect','reserve','download'].includes(action))return error('Invalid QR.',400);
   const invalid=()=>error('Link expired or used. Go back and ask staff for a fresh QR.',410);
   const card=await rpc(secret,field==='receipt'?'pickup':field==='refresh'?'refresh':'prepare');
   if(!card)return invalid();
   const summary=()=>Response.json({test:card.test===true,credits:card.credits},{headers});
   if(action==='inspect')return summary();
   if(action==='reserve'&&(field!=='invite'||!valid(form.get('retry'))))return error('Invalid request.',400);
   const bytes=await signer(card);
   if(action==='reserve'){
     if(!await rpc(secret,'reserve',form.get('retry')))return invalid();
     return summary();
   }
   if(field==='invite'&&!await rpc(secret,'consume'))return invalid();
   return new Response(new Uint8Array(bytes),{headers:{...headers,'Content-Type':'application/vnd.apple.pkpass','Content-Disposition':'attachment; filename="Reimage.pkpass"'}});
 }catch{return error('Wallet could not issue this pass. Ask staff to check the invitation.',503)}
}
