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

function node(tag, text) {
  const item = document.createElement(tag);
  if (text) item.textContent = text;
  return item;
}
// Keep a regular text field for the same sizing, validation and review flow as Website.
function industryPicker(label, input, signal) {
  const field = node('div');
  field.className = 'industry-picker';
  const list = node('div');
  list.id = 'industry-options';
  list.hidden = true;
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Industries');
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-controls', list.id);
  input.setAttribute('aria-expanded', 'false');
  input.setAttribute('aria-autocomplete', 'list');
  input.spellcheck = false;
  field.append(label, list);

  const options = industries.map((name, index) => {
    const option = node('div', name);
    option.id = 'industry-option-' + index;
    option.setAttribute('role', 'option');
    option.onclick = () => choose(option);
    list.append(option);
    return option;
  });
  let active;
  function highlight(option) {
    active?.classList.remove('highlighted');
    active = option;
    if (!active) return input.removeAttribute('aria-activedescendant');
    active.classList.add('highlighted');
    input.setAttribute('aria-activedescendant', active.id);
    active.scrollIntoView({ block: 'nearest' });
  }
  function close() {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    highlight(null);
  }
  function choose(option) {
    input.value = option.textContent;
    input.setCustomValidity('');
    close();
    input.focus({ preventScroll: true });
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function position() {
    if (list.hidden) return;
    const rect = input.getBoundingClientRect();
    const viewport = window.visualViewport;
    const top = viewport?.offsetTop || 0;
    const above = rect.top - top - 78;
    const below = top + (viewport?.height || window.innerHeight) - rect.bottom - 16;
    const up = below < 260 && above > below;
    list.classList.toggle('above', up);
    list.style.maxHeight = Math.max(96, Math.min(286, up ? above : below)) + 'px';
  }
  function open(filter = '') {
    for (const option of options) {
      option.hidden = !option.textContent.toLowerCase().includes(filter);
      option.setAttribute('aria-selected', String(option.textContent === input.value));
    }
    const first = options.find(option => !option.hidden);
    if (!first) return close();
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    position();
    highlight(options.find(option => option.textContent === input.value) || (filter ? first : null));
  }
  // Prevent mouse clicks on the list from blurring the field before selection.
  list.onmousedown = event => event.preventDefault();
  input.onclick = () => {
    if (!list.hidden) return close();
    input.select();
    open();
  };
  input.oninput = () => open(input.value.trim().toLowerCase());
  input.onblur = close;
  input.onkeydown = event => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (list.hidden) open();
      const visible = options.filter(option => !option.hidden);
      const index = visible.indexOf(active);
      const down = event.key === 'ArrowDown';
      const next = index < 0 ? (down ? 0 : visible.length - 1) : index + (down ? 1 : -1);
      highlight(visible[Math.max(0, Math.min(next, visible.length - 1))]);
    } else if (event.key === 'Escape' && !list.hidden) {
      event.preventDefault();
      close();
    } else if (event.key === 'Enter' && !list.hidden) {
      event.preventDefault();
      if (active) choose(active);
      else highlight(options[0]);
    }
  };
  window.addEventListener('resize', position, { signal });
  window.visualViewport?.addEventListener('resize', position, { signal });
  window.visualViewport?.addEventListener('scroll', position, { signal });
  return field;
}

export function mountIntake(form, { phone, emailField, auth, start, progress, defaults = {} }) {
  form.classList.add('full-intake');
  const back = form.querySelector('.purchase-back');
  const controller = new AbortController();
  const leave = back.onclick;
  const exit = () => {
    controller.abort();
    leave();
  };
  const heading = form.querySelector('h2');
  heading.tabIndex = -1;
  const counter = node('span');
  counter.className = 'intake-count';
  back.after(counter);
  const grid = node('div');
  grid.className = 'intake-grid';
  heading.after(grid);
  const controls = {};
  const blocks = [];
  function group(title, section) {
    const box = node('div');
    box.className = 'intake-block';
    blocks.push({ box, title, section });
    grid.append(box);
    return box;
  }
  function field(
    key,
    title,
    { type = 'text', hint = '', optional = false, auto = 'off', max = 450, input } = {},
  ) {
    const label = node('label', title);
    if (optional) label.append(node('small', ' (optional)'));
    const control = input || node(type === 'textarea' ? type : 'input');
    if (!input) {
      if (control.tagName === 'INPUT') control.type = type;
      if (type === 'textarea') control.rows = 2;
      control.maxLength = max;
      control.placeholder = hint;
      control.autocomplete = auto;
      control.value = defaults[key] || '';
    }
    control.required = !optional;
    control.name = key;
    controls[key] = control;
    label.append(control);
    return key === 'industry' ? industryPicker(label, control, controller.signal) : label;
  }
  function choices(key, title, options, single = false) {
    const set = node('fieldset');
    set.className = 'options ' + key;
    set.append(node('legend', title));
    const items = (controls[key] = []);
    for (const option of options) {
      const label = node('label'),
        input = node('input');
      input.type = single ? 'radio' : 'checkbox';
      input.name = key;
      input.value = option;
      items.push(input);
      label.append(input, document.createTextNode(option));
      set.append(label);
      input.onchange = () => {
        if (key === 'talent' && input.checked) {
          const exclusive = ['Undecided', 'Products and services only'];
          for (const other of items)
            if (other !== input && (exclusive.includes(other.value) || exclusive.includes(option)))
              other.checked = false;
        }
        items[0].setCustomValidity('');
      };
    }
    return set;
  }
  const business = 'Business information',
    film = 'Filming details',
    marketing = 'Marketing preferences';
  emailField.maxLength = 254;
  const contact = group('Business & contact', business);
  phone.parentElement.remove();
  emailField.parentElement.remove();
  contact.append(
    field('business', 'Business name', {
      max: 160,
      auto: 'organization',
      hint: 'As it should appear in your videos',
    }),
    field('name', 'Primary contact name', { max: 120, auto: 'name', hint: 'First and last name' }),
  );
  group('Contact details', business).append(
    field('phone', 'Phone number', { input: phone }),
    field('email', 'Email address', { input: emailField }),
  );
  group('Business profile', business).append(
    field('industry', 'Industry', { hint: 'Select your industry' }),
    field('website', 'Business website', { optional: true, hint: 'example.com', auto: 'url' }),
    field('social', 'Social media handles', {
      optional: true,
      type: 'textarea',
      hint: 'Instagram, Facebook or TikTok',
    }),
  );
  group('Filming location', film).append(
    field('location', 'Filming location', { hint: 'Street address, city, state and ZIP' }),
    field('suite', 'Suite or unit number', { optional: true, max: 80 }),
  );
  const onsite = group('On-site contact', film);
  const same = node('input'),
    sameLabel = node('label');
  same.type = 'checkbox';
  same.checked = true;
  sameLabel.className = 'same-contact';
  sameLabel.append(same, document.createTextNode('Same as primary contact'));
  onsite.append(
    node('strong', 'On-site contact'),
    sameLabel,
    field('siteName', 'On-site contact name', { max: 120 }),
    field('sitePhone', 'On-site phone', { type: 'tel', max: 30 }),
  );
  same.onchange = () => {
    for (const c of [controls.siteName, controls.sitePhone])
      c.parentElement.hidden = c.disabled = same.checked;
  };
  same.onchange();
  group('Filming schedule', film).append(
    choices('days', 'Preferred filming days', days),
    choices('time', 'Preferred filming time', times, true),
  );
  group('On camera', film).append(choices('talent', 'Who will appear on camera?', talent));
  group('Marketing goals', marketing).append(
    choices('goals', 'Main goals · Select all that apply', goals),
  );
  const note = (key, title, hint) =>
    field(key, title, { type: 'textarea', optional: true, hint, max: 1500 });
  group('Audience & reach', marketing).append(
    note('audience', 'Who is your ideal customer?', 'Describe the people you want to reach'),
    field('areas', 'Where do you want to reach them?', {
      optional: true,
      hint: 'Cities, towns or service areas',
    }),
  );
  group('Marketing priorities', marketing).append(
    note('promote', 'What should we promote first?', 'Products or services'),
    note('difference', 'What sets your business apart?', 'What makes customers choose you?'),
  );
  group('Events & notes', marketing).append(
    note('events', 'Upcoming promotions or events', 'Include any important dates'),
    note('notes', 'Additional information', 'Anything else we should know?'),
  );
  const review = node('div');
  review.className = 'intake-review';
  auth.before(review);
  const desktop = matchMedia('(min-width: 900px)'),
    short = matchMedia('(max-height: 720px)');
  function pages() {
    const list = [];
    for (const block of blocks) {
      const prev = list.at(-1);
      if (
        prev &&
        (desktop.matches ? prev[0].section === block.section : !short.matches && block === blocks[1])
      )
        prev.push(block);
      else list.push([block]);
    }
    return list;
  }
  let active = blocks[0];
  function values() {
    const result = { sameContact: same.checked };
    for (const [key, c] of Object.entries(controls)) {
      if (Array.isArray(c)) result[key] = c.filter((i) => i.checked).map((i) => i.value);
      else if (!c.parentElement.hidden) result[key] = c.value.trim();
    }
    return result;
  }
  function render() {
    const list = pages(),
      index = active ? list.findIndex((p) => p.includes(active)) : list.length;
    const page = list[index] || [];
    const title = (p) => (desktop.matches ? p[0].section : p[0].title);
    back.textContent = index ? 'Back' : 'Back to order';
    back.onclick = () => {
      if (!index) return exit();
      active = list[index - 1][0];
      render();
    };
    counter.textContent = active ? index + 1 + ' / ' + list.length : 'Review';
    heading.textContent = active ? title(page) : 'Review details';
    for (const { box } of blocks) {
      box.hidden = !page.some((b) => b.box === box);
      for (const c of box.querySelectorAll('input,select,textarea'))
        c.disabled = box.hidden || c.parentElement.hidden;
    }
    auth.hidden = review.hidden = Boolean(active);
    auth.querySelector('input').disabled = Boolean(active);
    start.textContent = !active
      ? 'Continue to payment'
      : !list[index + 1]
        ? 'Review details'
        : desktop.matches
          ? 'Continue to ' + title(list[index + 1]).toLowerCase()
          : 'Continue';
    if (!active) {
      review.replaceChildren();
      for (const section of [business, film, marketing]) {
        const edit = node('button', 'Edit ' + section.toLowerCase());
        edit.type = 'button';
        edit.onclick = () => {
          active = blocks.find((b) => b.section === section);
          render();
        };
        const details = node('details'),
          summary = node('summary', section);
        const data = values();
        const fields = node('dl');
        for (const block of blocks.filter((b) => b.section === section)) {
          for (const c of block.box.querySelectorAll('input[name],select,textarea')) {
            if (!data[c.name] || (Array.isArray(controls[c.name]) && c !== controls[c.name][0]))
              continue;
            const label =
              c.closest('fieldset')?.querySelector('legend').textContent ||
              c.parentElement.firstChild.textContent;
            fields.append(node('dt', label), node('dd', [].concat(data[c.name]).join(', ')));
          }
        }
        if (section === film && same.checked)
          fields.append(node('dt', 'On-site contact'), node('dd', data.name));

        details.append(summary, fields, edit);
        review.append(details);
      }
    }
    heading.focus({ preventScroll: true });
    if (document.body.classList.contains('full-scale-checkout'))
      window.scrollTo({ top: 0, behavior: 'instant' });
    else progress.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  form.noValidate = true;

  form.oninput = (e) => e.target.setCustomValidity('');
  form.addEventListener('submit', (e) => {
    for (const [key, c] of Object.entries(controls)) {
      if (Array.isArray(c)) {
        if (!c[0].disabled)
          c[0].setCustomValidity(c.some((i) => i.checked) ? '' : 'Choose at least one option.');
      } else if (!c.disabled) {
        c.value = c.value.trim();
        if (key === 'industry') {
          const match = industries.find(name => name.toLowerCase() === c.value.toLowerCase());
          if (match) c.value = match;
          c.setCustomValidity(match ? '' : 'Choose an industry from the list.');
        }
        if (
          c.type === 'tel' &&
          (!/^[+0-9() .-]{7,30}$/.test(c.value) || !/^\d{7,15}$/.test(c.value.replace(/\D/g, '')))
        )
          c.setCustomValidity('Enter a valid phone number with area code.');
        if (key === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.value))
          c.setCustomValidity('Enter a valid email address.');
        if (
          key === 'website' &&
          c.value &&
          !/^(https?:\/\/)?[^\s/:@]+\.[^\s/:@]+(\/\S*)?$/i.test(c.value)
        )
          c.setCustomValidity('Enter a website like example.com.');
      }
    }
    if (!form.reportValidity()) {
      e.preventDefault();
      return;
    }
    if (active) {
      e.preventDefault();
      const list = pages();
      active = list[list.findIndex((p) => p.includes(active)) + 1]?.[0];
      render();
    }
  });
  for (const query of [desktop, short])
    query.addEventListener('change', render, { signal: controller.signal });
  render();
  return { values, dispose: () => controller.abort() };
}
