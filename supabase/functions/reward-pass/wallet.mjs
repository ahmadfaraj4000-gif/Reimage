import {Buffer} from 'node:buffer';

import art from './art.json' with {type:'json'};

export function identity(env,pki){
 const signerCert=env('REWARDS_CERT_PEM')?.replaceAll('\\n','\n');
 const signerKey=env('REWARDS_KEY_PEM')?.replaceAll('\\n','\n');
 const wwdr=env('REWARDS_WWDR_PEM')?.replaceAll('\\n','\n');
 const cert=pki.certificateFromPem(signerCert);
 const issuer=pki.certificateFromPem(wwdr);
 const key=pki.privateKeyFromPem(signerKey);
 const passTypeIdentifier=cert.subject.getField({type:'0.9.2342.19200300.100.1.1'})?.value;
 const teamIdentifier=cert.subject.getField('OU')?.value;
 const now=new Date();
 if(!teamIdentifier||passTypeIdentifier!=='pass.com.reimagebs.rewards'||
    !cert.publicKey.n.equals(key.n)||!cert.publicKey.e.equals(key.e)||
    !issuer.verify(cert)||[cert,issuer].some(c=>c.validity.notBefore>now||c.validity.notAfter<now))throw Error('Invalid signing identity');
 return {certificates:{signerCert,signerKey,wwdr},passTypeIdentifier,teamIdentifier};
}

export function sign(PKPass,{certificates,passTypeIdentifier,teamIdentifier},{serial,code,key,credits:n,test=false},site="https://reimagebs.com"){
 const files={};
 for(const [name,base64] of Object.entries(art)){
   if(!name.includes('-')||name.startsWith(n+'-'))files[name.replace(/^\d-/,'')]=Buffer.from(base64,'base64');
 }
 const pass=new PKPass(files,certificates,{
   serialNumber:serial,passTypeIdentifier,teamIdentifier,organizationName:'Reimage Business Solutions',
   description:'Reimage referral rewards',logoText:test?'Reimage · TEST':'Reimage Rewards',sharingProhibited:true,
   backgroundColor:'rgb(9,28,53)',labelColor:'rgb(164,204,255)',foregroundColor:'rgb(255,255,255)'
 });
 pass.type='storeCard';
 pass.headerFields.push({key:'confirmed',label:'REFERRALS',value:n+' of 5'});
 if(test){
   pass.secondaryFields.push({key:'testing',label:'ADMIN TEST ONLY',value:'No redeemable rewards'});
   pass.setBarcodes({format:'PKBarcodeFormatQR',message:site+'/rewards.html#test',messageEncoding:'iso-8859-1'});
   pass.backFields.push({key:'test',label:'Test pass',value:'This pass tests Wallet installation only. It has no referral credit or customer account.'});
   return pass.getAsBuffer();
 }
 pass.secondaryFields.push({key:'video',label:n>=3?'EARNED':'AT 3 REFERRALS',value:'Free promo video'},
 {key:'month',label:n===5?'ALSO EARNED':(5-n)+' MORE REFERRAL'+(n===4?'':'S'),value:'One free month',textAlignment:'PKTextAlignmentRight'});
 const link=site+'/start-with-us.html?ref='+code;
 pass.setBarcodes({format:'PKBarcodeFormatQR',message:link,messageEncoding:'iso-8859-1'});
 pass.backFields.push({key:'share',label:'Share your referral link',value:link},
 {key:'terms',label:'How it works',value:'Each distinct referral confirmed by staff fills one circle. Earn a free promo video at three and one free subscription month at five. Contact Reimage for fulfillment.'},
 {key:'refresh',label:'Update this card · private link',value:site+'/rewards.html#refresh='+key});
 return pass.getAsBuffer();
}
