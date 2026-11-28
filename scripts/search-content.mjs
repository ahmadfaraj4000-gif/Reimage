// Shared visible copy and structured-data content. Keep claims tied to published sources.
export const marketSearch = {
  title: 'Business Loan, Hiring & Pricing Decisions | Market Signals | RE IMAGE',
  description: 'Compare economic indicators for small-business loan, hiring, and pricing decisions. Track interest rates, labor costs, inflation, fuel, and projected M2 growth.',
  reviewed: '2026-10-06',
  topics: ['Small business loan decisions', 'Small business hiring decisions', 'Small business pricing decisions', 'Business cost pressure', 'M2 money supply growth'],
  decisions: [
    {
      id: 'business-loan-decisions', label: 'Borrowing & cash flow', title: 'What should I check before taking a business loan?',
      answer: 'Start with the payment your business can support, then use interest-rate trends as context. Compare the lender’s quoted rate, fees, repayment schedule, and total borrowing cost with cash available after operating expenses and existing debt payments.',
      signals: 'Watch interest rates and the operating-cost indicators. A falling federal funds rate does not guarantee a lower business-loan offer, and the pressure score does not measure creditworthiness.',
      action: 'Prepare a base cash-flow forecast and a slower-sales scenario. Include the new payment in both, and review the assumptions with your lender or accountant.',
      link: '/business-funding.html', linkLabel: 'Explore business funding readiness',
      source: 'https://www.sba.gov/loans/', sourceLabel: 'SBA: business loans and repayment eligibility'
    },
    {
      id: 'small-business-hiring-decisions', label: 'Staffing & capacity', title: 'Can my small business afford to hire another employee?',
      answer: 'Compare the full added employment cost with the work and revenue the role can realistically support. Include wages, employer costs, benefits, recruiting, training, and the time before a new hire reaches normal productivity.',
      signals: 'Use the labor-cost indicator to understand national wage trends, then check local pay for the actual role. Consumer prices and sentiment add demand context; your bookings, backlog, and cash flow show what your business can sustain.',
      action: 'Estimate the monthly cost of the role and the additional contribution after variable costs it could create. Test whether you can carry that cost during a slower month.',
      link: '/website-development.html', linkLabel: 'Connect staffing and business operations',
      source: 'https://www.bls.gov/ces/', sourceLabel: 'BLS: employment, hours, and earnings data'
    },
    {
      id: 'small-business-pricing-decisions', label: 'Pricing & margins', title: 'When should a small business review its prices?',
      answer: 'Review pricing when your own labor, supplier, delivery, or financing costs change enough to affect margins. Use PPI, fuel, wages, and CPI to understand the wider environment, then calculate costs for the product or service you actually sell.',
      signals: 'Producer prices, fuel, and labor help explain cost movement. CPI and sentiment provide customer-demand context. M2 is a separate money-supply signal, not a percentage to add automatically to your prices.',
      action: 'Compare contribution per sale before and after a proposed change. For a single product, break-even units equal fixed costs divided by selling price minus variable cost per unit, provided the contribution per unit is positive.',
      link: '/start-with-us.html', linkLabel: 'Discuss a cost and margin dashboard',
      source: 'https://www.sba.gov/counseling/plan-your-business/', sourceLabel: 'SBA: business planning and break-even analysis'
    }
  ],
  faqs: [
    ['Which economic indicators help with small-business loan decisions?', 'Interest rates provide borrowing-cost context, while labor, producer prices, and fuel show pressures on operating cash flow. Compare those signals with actual lender terms, existing debt payments, and your own cash-flow forecast. This dashboard does not determine loan eligibility.'],
    ['How can market data help with hiring decisions?', 'Use wage trends to inform the cost assumptions in a hiring budget, then compare them with local compensation, expected workload, and available cash. National labor data cannot tell you whether one specific role will pay for itself.'],
    ['How do inflation and supplier costs affect pricing decisions?', 'Rising input costs can reduce contribution per sale if your selling price stays fixed. Review actual invoices, payroll, and delivery costs before testing a price change. Customer demand and competitors also matter; an inflation reading is not an automatic price-increase rule.'],
    ['Does the M2 projection predict inflation or tell me how much to raise prices?', 'No. M2 measures money supply, while CPI measures consumer prices. RE IMAGE extends current-year M2 growth at a linear pace and includes it at 25% of the pressure model. That projection is neither a CPI forecast nor a recommended price increase.'],
    ['Is the Market Signals dashboard only for Hartford businesses?', 'The dashboard is published by Hartford-based RE IMAGE for small-business owners in Connecticut and across the United States. Its economic series are national. Use local conditions and your own business figures alongside them.'],
    ['How often is the small-business economic data updated?', 'The data pipeline checks FRED and BLS every 12 hours. Observation dates vary by series and are displayed separately from the refresh time. Missing required inputs make the pressure score unavailable, and a notice appears after 48 hours without a refresh.']
  ]
};

export const locationFilters = [
  { slug: 'hartford', name: 'Hartford', title: 'Hartford, CT Local Businesses', description: 'Explore Hartford restaurants, juice bars, hair braiding, car audio, printing, property services, and community organizations. Check each profile for its storefront or service area.' },
  { slug: 'west-hartford', name: 'West Hartford', title: 'West Hartford, CT Local Businesses', description: 'Find businesses listed for West Hartford, including auto body repair and towing. Compare service details and follow official links for estimates and availability.' },
  { slug: 'east-hartford', name: 'East Hartford', title: 'East Hartford, CT Business Services', description: 'Browse businesses serving East Hartford, including custom printing, apparel, and property services. Profiles distinguish service areas from storefront addresses.' },
  { slug: 'manchester', name: 'Manchester', title: 'Manchester, CT Local Businesses', description: 'Explore Manchester restaurants, bars, skincare, and esthetics. Browse specialties, request a table, or follow official business links for appointments and availability.' },
  { slug: 'burlington', name: 'Burlington', title: 'Burlington, CT Local Businesses', description: 'Explore businesses in Burlington, Connecticut, including dental care on Milford Street. Find services, contact details, and official websites.' },
  { slug: 'farmington', name: 'Farmington', title: 'Farmington, CT Local Businesses', description: 'Find businesses listed for Farmington, including car rentals. Check vehicle options through the provider and confirm current availability, pricing, and pickup details.' },
  { slug: 'new-britain', name: 'New Britain', title: 'Local Businesses in New Britain, CT', description: 'Explore businesses in New Britain, including Mexican food on Main Street.' },
  { slug: 'other-connecticut', name: 'Other Connecticut', title: 'More Connecticut Businesses & Services', description: 'Explore businesses with additional Connecticut locations or service areas, including Wethersfield and Clinton. Check individual profiles for the precise areas and services offered.' },
  { slug: 'beyond', name: 'Beyond Central Connecticut', title: 'Businesses Beyond Central Connecticut', description: 'Explore RE IMAGE directory listings outside Central Connecticut, including New York auto services and private transportation, plus a Chicago-based healthcare initiative.' }
];

export const categoryTopics = {
  'hair-services': { heading: 'Haircuts, barbering & African hair braiding in Hartford', terms: ['Hartford barbershops', 'haircuts and fades', 'beard grooming', 'African hair braiding Hartford', 'protective styles', 'twists and locs'], copy: 'For a fade, lineup, or beard trim, visit Tuff Cuts Barbershop on Albany Avenue. For braids, twists, locs, or extensions, explore Lorie’s African Hair Braiding on New Britain Avenue. Check each shop’s website for services and booking details.' },
  'nutrition-supplements': { heading:'West Hartford nutrition care & nutritional supplements', terms:['West Hartford nutritionist','naturopathic physician','nutritional supplements','vitamins and minerals'], copy:'Find a West Hartford naturopathic practice offering nutrition consultations and an online supplement shop. Explore the practice profile for contact details and follow the official shop link to browse its catalog.' },
  'automobile-services': {
    title: "Auto body shops & collision repair near Hartford, CT",
    description: "Find Hartford-area auto body repair, towing and photo estimates at Car Craft in West Hartford, plus local mechanics, detailing and car audio services.",
    faq: ["How do I choose the best body shop near Hartford for my repair?", "For collision damage, ask for a written estimate that separates parts, labor, and paint. Ask how the shop handles insurance, additional damage, and repair warranties. Car Craft Auto Body & Towing in West Hartford accepts photo estimates for an initial assessment."],
    heading:'Mechanic services, auto body, detailing & car audio', terms:['mechanic services','auto repair','vehicle maintenance','auto body repair','collision repair','towing services','car detailing Hartford','car audio installation','auto electronics repair','remote starters','vehicle electrical installation'], copy:'Find the right automobile service for your vehicle. Botticello Auto Repair offers mechanic services and maintenance for cars, trucks, and diesel engines in West Hartford. Car Craft handles auto body and towing in West Hartford; Action Audio offers detailing in Hartford and car audio, remote starters, electronics repair, and installation in Wethersfield. Compare each shop’s specialties and location, then use its official links to request an estimate or appointment. Other listed automobile businesses are identified by their own service areas.' },
  'medical-healthcare': { heading:'Dental care, nutrition & medical education', terms:['Burlington dentist','dental care','physician collaboration','medical education','healthcare partnerships'], copy:'Find dental care in Burlington, nutrition consultations in West Hartford, and organizations working in medical education. Each profile links to the provider for appointments or inquiries.' },
  'restaurants-drinks': { heading:'Central Connecticut restaurants, takeout, juice bars & drinks', terms:['Hartford restaurants','Manchester restaurants','Central Connecticut restaurants','Jamaican food','Caribbean takeout','Mexican fusion','juice bars','smoothies'], copy:'Find Central Connecticut food and drink options by the meal or specialty you want: Jamaican and Caribbean favorites, Mexican fusion, fresh juice, smoothies, and takeout. Browse the businesses below, then open their official menus for current dishes, ordering options, and hours.' },
  'nightlife-events': {
    title: "Hartford nightlife, live music & mini golf",
    description: "Plan a night out in Hartford with mini golf and cocktails at The Patio on Main Street or a late-night stop at Blue Hills Cafe on Albany Avenue.",
    faq: ["What can I do in Hartford for a night out?", "Try the putting green at The Patio, then stay for cocktails. Check its events calendar before heading out for a DJ night or live performance. Blue Hills Cafe on Albany Avenue is another option for late-night drinks."],
    heading:'Central Connecticut nightlife, cocktails & private events', terms:['Hartford nightlife','cocktail bars','private events','live entertainment'], copy:'Planning a night out or a private gathering in Central Connecticut? Explore the listed venues and their event information. Confirm the current entertainment schedule, group arrangements, food and drink options, and reservation details directly with the venue.' },
  'car-rentals': {
    title: "Cars to rent near Hartford, CT",
    description: "Find cars, SUVs and passenger vans to rent near Hartford. Explore Rent Me CT in Farmington and check vehicle availability for your travel dates.",
    faq: ["Can I rent a car near Hartford for a group trip?", "Rent Me CT lists SUVs and passenger vans as well as sedans. Compare passenger and luggage space, then confirm pickup details and availability for your dates with the Farmington rental company."],
    heading:'Car rentals, SUVs & passenger vans near Hartford', terms:['car rentals near Hartford','Farmington car rentals','SUV rentals','passenger van rentals'], copy:'Explore a local vehicle-rental option for daily travel, group trips, or a larger vehicle. Follow the rental company’s booking link to confirm available cars, SUVs, trucks, or passenger vans for your dates. Rates, deposits, pickup arrangements, and driver requirements come from the provider.' },
  'skincare-esthetics': { heading:'Skincare, facials & esthetics near Hartford', terms:['Manchester skincare','esthetician near Hartford','customized facials','acne skincare','hyperpigmentation skincare'], copy:'Explore a Manchester skincare business offering customized and corrective skincare. Read the profile for its specialties, then contact the provider about consultations and the services available for your concerns. The directory does not diagnose skin conditions or promise treatment outcomes.' },
  'printing-apparel': { heading:'Custom printing, embroidery & business apparel', terms:['custom printing Hartford','custom apparel','embroidery','business uniforms','signs and banners'], copy:'Compare printing and custom-apparel options for business uniforms, events, signs, banners, and promotional products. Prepare your artwork, quantity, sizes, and deadline before requesting a quote. Ask the provider about proofs, production timing, and pickup or delivery.' },
  'real-estate-rentals': { heading:'Residential rentals, commercial space & property services', terms:['Hartford property rentals','East Hartford rentals','commercial rentals','property management'], copy:'Explore a property business serving Hartford, East Hartford, and Clinton. Use the official website for current residential or commercial availability and property-management inquiries. This directory describes the business; it does not represent a live inventory of vacant properties.' },
  'community-family': { heading:'Hartford-area community & family resources', terms:['Hartford community resources','family support','mentorship','community gatherings'], copy:'Explore a Hartford-area and online community organization focused on mentorship, gatherings, and resources. Read its profile to understand the activities described, then contact the organization for current participation opportunities, schedules, and availability.' },
  'private-transportation': { heading:'Private chauffeur, airport & corporate transportation', terms:['private chauffeur New York Capital Region','airport transportation','corporate car service','private event transportation'], copy:'Find a private-transportation provider serving New York’s Capital Region. Explore airport, corporate, event, and long-distance ride options, then request availability for your route and date. This listing is outside Central Connecticut and is labeled accordingly.' }
};
