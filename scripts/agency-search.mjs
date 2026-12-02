// Public summaries are shared by page metadata, the sitemap, and machine-readable guides.
export const agencyPages = {
  'index.html': {
    title: 'Connecticut Web Design & Social Media Marketing Agency | Reimage',
    description: 'Reimage builds business websites, designs digital menu screens for restaurants, and produces weekly social media content for Connecticut businesses.',
    type: 'WebPage'
  },
  'website-development.html': {
    title: 'Connecticut Web Design & Website Development Packages | Reimage',
    description: 'Compare Foundation, Business Hub, Operations, and Enterprise websites. See setup and monthly pricing, customer portals, and Connecticut projects from Munroe’s to RentMeCT.',
    type: 'Service', serviceType: 'Website design and development',
    faqTitle: 'Website package questions',
    faqs: [
      ['What does a business website cost?', 'Foundation is $999 to set up and $49.99 per month. Business Hub is $1,899 plus $129 per month. Operations is $2,699 plus $159 per month. Enterprise pricing depends on the project.'],
      ['Where can I see your Connecticut website development work?', 'At Munroe’s Tire Service in Hartford, drivers can check repair and mounting services, get directions, and call the shop with their tire size. RentMeCT gives renters access to their rental status and signed agreements. The portfolio includes screenshots of the customer and staff views.'],
      ['Which website includes a customer portal?', 'Operations adds a customer portal. At RentMeCT, renters can check their rental status and access signed agreements. Business Hub includes an admin portal for staff, while Foundation sends contact form inquiries to your inbox.'],
      ['Does a website package include local promotion?', 'Every system includes featured placement on Discover while your system contract is active. Foundation also includes search engine and AI search optimization.']
    ]
  },
  'marketing.html': {
    title: 'Connecticut Social Media Marketing & Weekly Content Packages | Reimage',
    description: 'Compare weekly social media marketing from $399. Reimage scripts, films, edits, and posts for Connecticut businesses, with a website included in each package.',
    type: 'Service', serviceType: 'Social media marketing and on-site content production',
    faqTitle: 'Weekly marketing questions',
    faqs: [
      ['How much content do you produce each week?', 'Growth Foundation includes one filming visit, two scripted videos, and three images or flyers for $399 per week. Full Scale includes two filming visits, three scripted videos, and four picture posts for $699 per week.'],
      ['How long is the marketing contract?', 'Growth Foundation and Full Scale each run for six months from purchase and are billed weekly. Billing stops at the end of the term. Continuing requires a new contract.'],
      ['Where do you publish, and who pays for boosting?', 'We publish organic posts on Instagram, TikTok, and Facebook. If you choose to boost a post or run ads, you pay the platform separately for that ad spend.'],
      ['How does the website work with the marketing?', 'Growth Foundation includes a Business Hub website. Full Scale includes an Operations website with a customer portal. For example, a Car Craft reel can show drivers how to request an estimate, then send them to the form that delivers the request to staff.']
    ]
  },
  'restaurant-menu-screens.html': {
    title: "Digital menu board design for Connecticut restaurants | Reimage",
    description: "See how Reimage organized digital menu screens for Fusion Health Juice Bar and Las Tortas MX, from drink categories to a step-by-step ordering guide.",
    type: 'WebPage'
  },
  'food-truck-websites.html': {
    title: "Food Truck POS & Online Ordering in Connecticut | Reimage",
    description: "See the Lunch Box food truck POS with Square Reader, online pickup orders, a shared kitchen board, staff-published stops, and live order status.",
    type: 'WebPage'
  },
  'auto-shop-estimate-systems.html': {
    title: "Online estimate systems for Connecticut auto shops | Reimage",
    description: "Compare Car Craft’s photo estimate form, automated email replies and staff phone alerts with Action Audio’s installation requests and vehicle status lookup.",
    type: 'WebPage'
  },
  'rental-fleet-portals.html': {
    title: "Car Rental Management Software in Connecticut | Reimage",
    description: "Rental software for Connecticut fleets with TollSpot toll tracking, ticket-to-rental matching, speed incident logs, SMS and email, Stripe payments, and maintenance updates.",
    type: 'Service', serviceType: 'Car rental management software for independent fleets'
  },
  'restaurant-social-media.html': {
    title: "Social media content for Connecticut restaurants | Reimage",
    description: "Connect restaurant reels to menus, reservations and catering pages. See Fish N Tingz and Lunch Box examples from Reimage’s Connecticut portfolio.",
    type: 'WebPage'
  },
  'local-service-websites.html': {
    title: "Local service website design for Connecticut businesses | Reimage",
    description: "See how Munroe’s Tire Service and Action Audio organize service information, location details and contact options for Connecticut customers.",
    type: 'WebPage'
  },
  'car-craft-website.html': {
    title: 'Auto Body Shop Website Design in West Hartford | Car Craft Case Study',
    description: 'See how Car Craft collects damage photos, emails drivers an automatic confirmation, alerts shop phones, and sends repair estimates from the lead dashboard.',
    type: 'WebPage'
  },
  'rentmect-booking-website.html': {
    title: 'Connecticut Rental Booking Website Design | RentMeCT Case Study',
    description: 'Explore the Connecticut vehicle rental website Reimage built for RentMeCT, from fleet availability to bookings, rental status, and signed agreements.',
    type: 'WebPage'
  },
  'products.html': {
    title: 'Restaurant Menu Screens, QR Stands, Business Cards & Time Stations | Reimage',
    description: 'Restaurant menu screen design is $499, with an optional $199 photo or video shoot. Explore QR stands, custom business cards, and employee Time Stations.',
    type: 'CollectionPage',
    items: [
      ['Employee Time Station', 'product-title'],
      ['Customized 3D-printed business cards', 'business-card-title'],
      ['Custom QR display stands', 'qr-stand-title'],
      ['Restaurant menu screen design', 'menu-screen-title']
    ]
  },
  'discover-plans.html': {
    title: 'Central Connecticut Business Directory Listing & Featured Plans | Reimage',
    description: 'List your business on Discover for $4.99 per month, get featured for $14.99, or choose first pick for $29.99. Compare placements in the Central Connecticut directory.',
    type: 'Service', serviceType: 'Business directory listing and featured placement',
    faqTitle: 'Discover listing questions',
    faqs: [
      ['What do the three monthly memberships cover?', 'You supply your business listing. Directory listing is $4.99 per month. Featured placement is $14.99 per month and includes a sponsored spot. First pick is $29.99 per month and puts your business first on the featured list when the position is available.'],
      ['When will my listing appear?', 'We review your submission and publish approved listings within 24 hours.']
    ]
  }
};

export function agencyGuide(siteUrl) {
  const pages = Object.entries(agencyPages).filter(([file]) => file !== 'index.html');
  return pages.map(([file, page]) => `- [${page.title.split(' | ')[0]}](${siteUrl}/${file}): ${page.description}`).concat(
    `- [Client portfolio](${siteUrl}/our-work.html): Explore The Patio in Hartford, Fish N Tingz in Manchester, and Action Audio in Hartford and Wethersfield, with screenshots of the websites and examples of filmed content.`,
    `- [Growth Foundation](${siteUrl}/growth-foundation.html) and [Full Scale](${siteUrl}/full-scale-system.html): Weekly filming and social media plans with six-month contracts.`,
    `- [Start a project](${siteUrl}/start-with-us.html): Contact Reimage about a website or marketing project.`
  ).join('\n');
}
