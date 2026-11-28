// Hours come from the business website unless a Google Maps listing is linked.
export const hours = {
  '881-grab-and-go': { rows: [['Mon–Thu', '11 AM–7 PM'], ['Fri–Sat', '11 AM–9 PM'], ['Sun', 'Closed']] },
  'fusion-health-juice-bar': { rows: [['Mon–Sat', '9 AM–7 PM'], ['Sun', '10 AM–4 PM']] },
  'fish-n-tingz': { rows: [['Mon–Wed', 'Closed'], ['Thu', '4 PM–11 PM'], ['Fri', '4 PM–1 AM'], ['Sat', 'Noon–2 AM'], ['Sun', 'Noon–7 PM']] },
  'las-tortas-mx': { label: 'Hartford & New Britain hours', rows: [['Sun–Tue', '11 AM–8 PM'], ['Wed–Thu', '11 AM–9 PM'], ['Fri–Sat', '11 AM–10 PM']], extraSource: ['New Britain on Google', 'https://www.google.com/maps/search/?api=1&query=Las+Tortas+MX+222+Main+St+New+Britain+CT'] },
  'blue-hills-cafe': { rows: [['Mon–Wed & Fri', '5 PM–midnight'], ['Thu', '10 AM–midnight'], ['Sat–Sun', '6 PM–1:30 AM']] },
  'jam-roc': { rows: [['Mon–Thu', '10 AM–1 AM'], ['Fri–Sat', '10 AM–2 AM'], ['Sun', '4 PM–1 AM']] },
  'the-patio': { rows: [['Mon, Wed & Thu', '6 PM–1 AM'], ['Tue', 'Closed'], ['Fri', '5 PM–2 AM'], ['Sat–Sun', '6 PM–2 AM']] },
  'lunch-box': { label: 'Truck pickup hours', rows: [['Fri–Sat', '1 PM–11 PM']], note: 'Call for today’s pickup location.', url: 'https://lunchboxct.com/contact.html' },
  'mi-buen-pastor-mexican-fusion': { rows: [['Daily', '10:30 AM–9 PM']], google: 'Mi Buen Pastor Mexican Fusion 265 Newfield Avenue Hartford CT' },
  'munroes-tire-service': { rows: [['Mon–Sat', '8 AM–5:30 PM'], ['Sun', '10 AM–3 PM']] },
  'botticello-auto-repair': { rows: [['Mon–Fri', '8 AM–5 PM'], ['Sat–Sun', 'Closed']] },
  'action-audio': { label: 'Hartford & Wethersfield hours', rows: [['Mon–Sat', '9 AM–6 PM'], ['Sun', 'Closed']] },
  'car-craft-auto-body-towing': { label: 'Body shop hours', rows: [['Mon–Fri', '8:30 AM–4:30 PM']], note: 'Emergency towing is available 24 hours a day.' },
  'cr8-autos': { label: 'Shop hours', rows: [['Mon–Fri', '9 AM–6 PM']] },
  'rent-me-ct': { rows: [['Daily', 'Open 24 hours']], google: 'Rent Me CT 12 Holmes Circle Farmington CT', note: 'Confirm pickup arrangements when booking.' },
  'tuff-cuts': { rows: [['Mon–Sat', '9 AM–8 PM'], ['Sun', '11 AM–8 PM']] },
  'lories-african-hair-braiding': { rows: [['Mon–Thu', '9 AM–7 PM'], ['Fri–Sat', '8:30 AM–7 PM'], ['Sun', 'By appointment']] },
  'bethaney-brenner-dmd': { label: 'Office hours', rows: [['Mon & Thu', '8 AM–5 PM'], ['Tue', '1 PM–6 PM'], ['Fri', '8 AM–4 PM'], ['Wed, Sat & Sun', 'Closed']], url: 'https://theburlingtondentist.com/about-us/our-office/' },
  'dr-frank-aieta': { label: 'Office hours', rows: [['Mon–Wed', '8:30 AM–4:30 PM'], ['Thu', '8:30 AM–11:30 AM'], ['Fri', 'Closed']], note: 'Visits are by appointment.', url: 'https://draieta.com/about/office-hours-policies-fees/' },
  'living-word-imprints': { rows: [['Hartford · Mon–Fri', '10 AM–6 PM'], ['East Hartford · Mon–Fri', '11 AM–5 PM'], ['Sat–Sun · Both shops', 'Closed']], url: 'https://livingwordimprints.com/contact-us' },
  'techniq-skin-beauty': { label: 'Appointment hours', note: 'Hours vary weekly. Check the studio’s booking calendar for available appointments.' },
  'empire-elite-rides': { label: 'Chauffeur availability', note: 'By reservation. Request a pickup date and time through the booking form.' }
};

// Each link opens the individual customer's review on Google Maps.
export const reviews = {
  '881-grab-and-go': ['Ashley Foreman', 'It’s fresh, flavorful, and filling.', 'ZexUqexfEuNJ3W41A'],
  'fusion-health-juice-bar': ['Adri G', 'Our favorites are the house made açaí bowls, peanut punch and spinach Pattie.', 'NkFVUwNcnvQPqUqr9'],
  'fish-n-tingz': ['Nevaeh Hutchins', 'The food is phenomenal. If you’re looking for authentic Caribbean food, this is the place to go.', '3G28nh5Co9CbVyYo8'],
  'mi-buen-pastor-mexican-fusion': ['El Chelle', 'The passion fruit juice was especially good, not too sweet, just right.', 'C9UvAZJaJdxmGuCBA'],
  'las-tortas-mx': ['Andrea Monson', 'Not only are their tacos insanely delicious, the guy greeted me with a smile.', 'G1B5u3vWkAE2f9PT8'],
  'jam-roc': ['Octavia Belardo', 'The food came hot and fresh. Even the side salad had great leafy greens.', 't2q9UTkdatMhbuvv6'],
  'botticello-auto-repair': ['Lauren Polzella', 'The woman at the front desk was so kind and helpful and made the experience such a breeze.', 'AikxpBXunpyt4U3X9'],
  'munroes-tire-service': ['edwin morales', 'Best place for tires service in and out quick', 'TvkeM7FaANcStVN56'],
  'car-craft-auto-body-towing': ['grant Washington', 'They did a fine job at repairing my car. Took great care of the car.', 'ZFywUC79NRZ85tYm7'],
  'action-audio': ['Linda Marie Hernandez', 'Customer service is excellent. Prices are reasonable and they know their stuff.', 'frTFiVVBUbYtS7Jt9'],
  'cr8-autos': ['Brianna Boylan', 'The color match was perfect, couldn’t even tell the scratch was there.', 'JPnZBoZXf5ZN5duv7'],
  'rent-me-ct': ['Keila Maldonado', 'I was very pleased and happy that we did.', 'Wxx6ZWeCs6TN3e4YA'],
  'tuff-cuts': ['Ron H', 'It was good going back here after so many years; my haircut is still crisp and on point.', '7pkpLkiWHdTDgqUC9'],
  'lories-african-hair-braiding': ['Patrisha Hilliman', 'My last style, a boho knotless bob, it is 5Star AMAZING!!!!', 'aa7LNb8cT3V8FHbY7'],
  'living-word-imprints': ['Sarah-Lee Louison', 'The owners are very friendly, patient, attentive, and take pride in their craft.', 'XdiCzt3zZALRB5d86'],
  'techniq-skin-beauty': ['Sherelle Reid', 'Shaniqua created a very relaxing and cozy experience for my facial.', 'DeZiAuTbNkzGCQ6LA'],
  'bethaney-brenner-dmd': ['Ronnie Bickford', 'First visit they were extremely caring and helped me keep calm.', 'W53v5Wbu9aKYuZz16'],
  'dr-frank-aieta': ['Marilyn Holt', 'He is a great teacher, which made me feel that I am very much a part of my health.', '8GrUGiWx2Y7WRuUFA']
};
