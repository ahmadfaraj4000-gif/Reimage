const project = ["Pending approval", "Approved", "Onboarding", "In production", "Customer review", "Launched"];
const physical = ["Pending approval", "Approved", "Preparing", "Ready for delivery", "Delivered"];
export type Offer = { title: string; once?: number; monthly?: number; weekly?: number; stages: string[]; ship?: boolean };
export const offers: Record<string, Offer> = {
  foundation: { title: "Foundation", once: 99900, monthly: 7999, stages: project },
  "business-hub": { title: "Business Hub", once: 189900, monthly: 12900, stages: project },
  operations: { title: "Operations", once: 269900, monthly: 15900, stages: project },
  "time-station": { title: "Time Station", once: 29900, monthly: 1499, stages: physical, ship: true },
  "business-cards": { title: "Customized Business Cards", once: 4999, stages: physical, ship: true },
  "qr-stand": { title: "Single-link QR Display Stand", once: 2999, stages: physical, ship: true },
  "qr-landing": { title: "QR Stand with Custom Landing Page", once: 9999, stages: physical, ship: true },
  "growth-foundation": { title: "Growth Foundation", weekly: 39900, stages: project },
  "full-scale": { title: "Full Scale System", weekly: 69900, stages: project },
  discover: { title: "Discover Directory Listing", monthly: 499, stages: ["Pending approval", "Approved", "Listing preparation", "Listed on Discover"] },
  "discover-featured": { title: "Discover Featured Placement", monthly: 1499, stages: ["Pending approval", "Approved", "Listing preparation", "Featured on Discover"] },
  "discover-first": { title: "Discover First Pick", monthly: 2999, stages: ["Pending approval", "Approved", "Listing preparation", "First pick on Discover"] }
};
