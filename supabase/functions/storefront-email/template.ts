export type OrderEvent = {
  event: 'purchase'|'approval'|'completion'; order_id: string; offer: string; title: string; amount_paid: number; contract_ends_at?: string; split?:boolean; monthlyAutopay?:boolean; demoDelivery?:boolean; setupPlan?:string;
};
const discoverPage = 'https://reimagebs.com/marketplace.html';
const escape = (s: string) => s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));

export function render(order: OrderEvent) {
  const discover = order.offer === 'discover' || order.offer.startsWith('discover-');
  const marketing = ['growth-foundation','full-scale'].includes(order.offer);
  const product = ['time-station','business-cards','qr-stand','qr-landing'].includes(order.offer);
  const status = 'https://login.reimagebs.com/?order='+encodeURIComponent(order.order_id);
  const amount = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(order.amount_paid/100);
  let heading: string, message: string;
  if (order.event === 'purchase') {
    heading = discover ? 'Submission received' : 'Payment received';
    message = 'We received your '+amount+' payment for '+order.title+'. ';
    message += discover ? 'We’ll review your submission and publish your approved listing within 24 hours.' :
      marketing ? (order.contract_ends_at ? 'Your six-month contract ends on '+new Intl.DateTimeFormat('en-US',{dateStyle:'long',timeZone:'America/New_York'}).format(new Date(order.contract_ends_at))+'. Billing stops then. To continue, start a new contract.' : 'View your purchase in your client portal.') :
      order.setupPlan==='full'?'Your project setup is paid in full. Review your demos and approve the completed project in your account. Monthly maintenance starts 30 days after your domain goes live.':
      order.split ? 'Your 40% setup deposit is recorded. Track the build and review the preview in your account. '+(order.setupPlan==='40-30-30'?'Your next 30% is due '+(order.demoDelivery?'when you receive the first demo link':'after you approve the midpoint demo')+', and your final 30% after you approve the completed build.':'Your final 60% is due after you approve the completed build.')+' We connect your domain after final payment. '+(order.monthlyAutopay?'We will charge your deposit card monthly starting one calendar month after your final payment clears.':'Monthly invoicing begins at launch.') :
      product ? 'You can view your order in your client portal.' : 'Your project is pending approval. We’ll email you when it’s approved.';
  } else if (order.event === 'approval') {
    heading = discover ? 'Listing approved' : 'Project approved';
    message = discover ? 'We approved your '+order.title+' submission. We’ll email you when the listing is live.' :
      'We approved your '+order.title+' project. You can follow its progress in your client portal.';
  } else {
    heading = discover ? 'Your listing is live' : 'Project complete';
    message = discover ? 'Your '+order.title+' listing is now live on Discover.' : 'Your '+order.title+' project is complete. You can review the final update in your client portal.';
  }
  const label = discover ? 'View Discover' : marketing || product ? 'View your order' : 'Check your project status';
  const link = discover ? discoverPage : status;
  return {
    subject: heading+' · '+order.title,
    textContent: [heading,message,label+' — '+link,...(discover?['Check your submission status — '+status]:[])].join('\n\n'),
    htmlContent: `<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;background:#f3f6fa;color:#071426;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="100%" style="max-width:560px;background:#fff;border:1px solid #dfe5ec;border-radius:20px"><tr><td style="padding:32px"><a href="https://reimagebs.com"><img alt="RE IMAGE Business Solutions" width="96" src="https://reimagebs.com/assets/reimage-email-logo.png" style="display:block"></a><h1 style="font-size:32px;line-height:1.15;letter-spacing:-1px;margin:32px 0 14px">${heading}</h1><p style="font-size:16px;line-height:1.6;margin:0 0 24px">${escape(message)}</p><a href="${link}" style="display:inline-block;background:#076fd9;border-radius:999px;color:white;padding:13px 22px;font-weight:600;text-decoration:none">${label}</a>${discover?'<p style="margin:20px 0 0"><a style="color:#076fd9" href="'+status+'">Check your submission status</a></p>':''}</td></tr></table></td></tr></table></body></html>`
  };
}
