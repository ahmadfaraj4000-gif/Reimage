const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const times = ['Morning', 'Afternoon', 'Evening', 'Flexible'];
const talent = [
  'Business owner',
  'Employees',
  'Customers',
  'Products and services only',
  'We need help finding talent',
  'Undecided',
];
const goals = [
  'Build brand awareness',
  'Generate more leads',
  'Increase sales',
  'Bring more customers into the store',
  'Increase online bookings',
  'Grow our social media following',
  'Promote a product or service',
  'Build trust and credibility',
];
const industries = [
  'Automotive',
  'Beauty & wellness',
  'Construction & home services',
  'Education',
  'Entertainment & events',
  'Finance & insurance',
  'Fitness',
  'Food & beverage',
  'Healthcare',
  'Hospitality',
  'Manufacturing',
  'Nonprofit',
  'Professional services',
  'Real estate',
  'Retail & e-commerce',
  'Technology',
  'Other',
];

export function fullScaleAnswers(raw: unknown, email: string, phone: string) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const data = raw as Record<string, unknown>;
  const answer: Record<string, string | string[] | boolean> = { email, phone };
  const required = ['business', 'name', 'industry', 'location'];
  if (typeof data.sameContact !== 'boolean') return null;
  answer.sameContact = data.sameContact;
  if (!data.sameContact) required.push('siteName', 'sitePhone');
  for (const [key, max] of Object.entries({
    business: 160,
    name: 120,
    industry: 80,
    website: 450,
    social: 450,
    location: 450,
    suite: 80,
    siteName: 120,
    sitePhone: 30,
    audience: 1500,
    areas: 450,
    promote: 1500,
    difference: 1500,
    events: 1500,
    notes: 1500,
  })) {
    if (data.sameContact && ['siteName', 'sitePhone'].includes(key)) continue;
    const value = data[key] ?? '';
    if (
      typeof value !== 'string' ||
      value.length > max ||
      value.includes('\0') ||
      (required.includes(key) && !value.trim())
    )
      return null;
    if (value.trim()) answer[key] = value.trim();
  }
  if (!industries.includes(String(answer.industry))) return null;
  if (answer.website && !/^(https?:\/\/)?[^\s/:@]+\.[^\s/:@]+(\/\S*)?$/i.test(String(answer.website)))
    return null;
  if (
    !data.sameContact &&
    (!/^[+0-9() .-]{7,30}$/.test(String(answer.sitePhone)) ||
      !/^\d{7,15}$/.test(String(answer.sitePhone).replace(/\D/g, '')))
  )
    return null;
  for (const [key, options] of Object.entries({ days, time: times, talent, goals })) {
    const selected = data[key];
    if (
      !Array.isArray(selected) ||
      !selected.length ||
      selected.length > options.length ||
      new Set(selected).size !== selected.length ||
      selected.some((v) => !options.includes(v))
    )
      return null;
    if (
      selected.length > 1 &&
      (key === 'time' ||
        selected.includes('Undecided') ||
        selected.includes('Products and services only'))
    )
      return null;
    answer[key] = selected;
  }
  return { ...answer, business: String(answer.business), name: String(answer.name) };
}
