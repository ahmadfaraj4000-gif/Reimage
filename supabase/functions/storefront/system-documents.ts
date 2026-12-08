import { Temporal } from "npm:@js-temporal/polyfill@0.5.1";
export const escape=(v:unknown)=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));
export const usd=(cents:number)=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(cents/100);
export const date=(s:string)=>Temporal.PlainDate.from(s).toLocaleString("en-US",{dateStyle:"long"});
export function paper(title:string,body:string){
 return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)}</title><style>*{box-sizing:border-box}body{font:15px/1.55 system-ui,sans-serif;color:#142c43;background:#fff;margin:0}main{max-width:820px;margin:auto;padding:clamp(18px,5vw,54px)}header{display:flex;align-items:center;gap:15px;padding-bottom:20px;border-bottom:3px solid #133e65;font-weight:700}h1{font:normal clamp(28px,6vw,42px)/1.08 Georgia,serif;color:#102c48}h2{font-size:19px;margin:26px 0 7px}p{margin:7px 0 14px}section{border-bottom:1px solid #d6dfe6;padding:10px 0}table{width:100%;border-collapse:collapse}th,td{text-align:left;vertical-align:top;border-bottom:1px solid #dce3e8;padding:9px 6px}svg{max-width:100%;height:78px}.signature{font:italic 32px Georgia,serif}.meta{background:#f2f5f8;padding:15px;border-radius:8px}@media print{main{max-width:none;padding:0}header,section,table,tr{break-inside:avoid}}</style><main><header><img src="https://reimagebs.com/assets/reimage-email-logo.png" width="65" alt="Reimage"> REIMAGE BUSINESS SOLUTIONS LLC</header><h1>${escape(title)}</h1>${body}</main></html>`;
}
export type Contract={business:string,buyer:string,email:string,phone:string,system:string,setup:number,monthly:number,full?:boolean;split:boolean,staff:boolean,start:string};
export function contractHtml(c:Contract,signature="",signedAt=""){
 const deposit=Math.round(c.setup*.4),mid=Math.round(c.setup*.3),end=Temporal.PlainDate.from(c.start).add({weeks:3}).toString();
 return paper("Website Service Agreement",`<div class="meta"><strong>${escape(c.business)}</strong><br>${escape(c.buyer)} · ${escape(c.phone)} · ${escape(c.email)}<br>${escape(c.system)} · Project price ${usd(c.setup)} · Monthly maintenance ${usd(c.monthly)}, plus applicable tax</div>
 <h2>What to expect</h2><p>We’ll build your website over three weeks, starting once we have your upfront payment, content, and account access.</p><p><b>Estimated start</b> ${date(c.start)}<br><b>Estimated completion</b> ${date(end)}. These dates move if we receive the required items later.</p>
 <p><b>Week 1.</b> We build the public pages using your photos, text, and business details.<br><b>Week 2.</b> We build the admin portal if included, or make corrections to public pages based on your feedback.<br><b>Week 3.</b> We make final updates and set up the included database, payment, portal, and notification features. After final approval and cleared payment, we connect your domain.</p>
 <h2>What we need from you</h2><p>Send your business hours, contact information, photos, and any text or menus for your site. Register your domain through GoDaddy or Cloudflare and pay its registration and renewal fees. If your site uses Pushover, install the app and pay its one-time platform license. If it accepts payments, open an account with Stripe, Square, or your preferred provider.</p>
 <h2>Your payment plan</h2><p>${c.full?`You pay the full setup price of ${usd(c.setup)} upfront. There are no further setup installments.`:`40% (${usd(deposit)}) is due upfront. `+ (c.split?`30% (${usd(mid)}) is due when you receive the first public pages demo link. The final 30% (${usd(c.setup-deposit-mid)}) is due after you approve the completed build.`:`The remaining 60% (${usd(c.setup-deposit)}) is due after you approve the completed build.`)} Open your demo link, check the details, and send corrections. We connect your domain after the final payment clears.</p><p>${c.full?"Your project follows the same demos and final approval before domain connection.":c.staff?"You authorize Reimage to charge your saved deposit card for each setup installment when due.":"You will sign in to pay your setup installments."}</p>
 <h2>Maintenance and missed payments</h2><p>You agree to 12 monthly maintenance payments and authorize Reimage Business Solutions to save your deposit card and automatically charge ${usd(c.monthly)} plus applicable tax each month. The first charge is due ${c.full?"30 days after your domain goes live":"one calendar month after we receive your final project payment"}. Later payments are due monthly on that billing day. Maintenance covers website upkeep, updates, and any included database.</p><p>If you cannot pay the monthly maintenance fee on time, please notify Reimage within 48 hours after the due date and tell us the new date you will pay. If the fee is still unpaid after those 48 hours and we have not received notice that includes a new payment date, we will take your website offline. We will restore it once we receive payment.</p>
 <h2>Domain and third-party fees</h2><p>You pay all setup, subscription, usage, licensing, processing, and transaction fees from providers connected to your website, including Twilio, Stripe, and Pushover. These costs are separate from Reimage’s fees.</p>
 <h2>After the first year</h2><p>You may continue maintenance month to month or end service. If you leave, the $249 migration fee covers database migration for a site with a database, or source code migration for a public-page-only site.</p>
 <h2>Your code and our website credit</h2><p>When the project is complete and you have paid the project price in full, Reimage assigns you its copyright in the custom source code built for you. You keep it when service ends. Third-party software keeps its own license. Reimage may display “Powered by Reimage” in the website footer and mobile menu.</p>
 <h2>Cancellation</h2><p>You may cancel by notifying Reimage in writing within 48 hours after your initial payment is created. We will itemize authorized work completed and approved nonrefundable costs and return any unearned balance.</p>
 <section><h2>Customer signature</h2>${signature?signature+'<p>I have read · Electronically signed by '+escape(c.buyer)+' · '+escape(signedAt)+'</p>':'<p>Awaiting electronic signature from '+escape(c.buyer)+'</p>'}</section><h2>Company acknowledgment</h2><p>REIMAGE BUSINESS SOLUTIONS LLC</p>`);
}
export function signatureMark(input:{method?:string;name?:string;strokes?:unknown;ack?:string},name:string){
 if(input.ack?.trim().toLowerCase()!=="i have read")return "";
 if(input.method==="typed" && input.name?.trim()===name)return '<p class="signature">'+escape(name)+'</p>';
 if(input.method!=="drawn" || !Array.isArray(input.strokes) || input.strokes.length>100)return "";
 let movement=0, count=0, paths="";
 for(const stroke of input.strokes){
   if(!Array.isArray(stroke) || stroke.length>2000)return "";
   let prev:number[]|undefined;
   for(const pt of stroke){
     if(++count>5000 || !Array.isArray(pt)||pt.length!==2||!pt.every(Number.isInteger)||pt[0]<0||pt[0]>600||pt[1]<0||pt[1]>150)return "";
     if(prev)movement+=Math.hypot(pt[0]-prev[0],pt[1]-prev[1]);
     prev=pt;
   }
   paths+='<polyline points="'+stroke.map(pt=>pt.join(",")).join(" ")+'"/>';
 }
 return movement<8?"":'<svg viewBox="0 0 600 150" role="img" aria-label="Customer signature" fill="none" stroke="#17304a" stroke-width="3">'+paths+'</svg>';
}
export async function digest(s:string){return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,"0")).join("");}
