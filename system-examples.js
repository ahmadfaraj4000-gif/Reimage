for (const section of document.querySelectorAll('.project-examples')) {
  const picker = section.querySelector('.project-picker');
  if (!picker) continue;
  const buttons = [...picker.querySelectorAll('button')];
  const previews = [...section.querySelectorAll('.system-example')];
  function show(selected) {
    for (const button of buttons) button.setAttribute('aria-pressed', String(button === selected));
    for (const preview of previews) preview.hidden = preview.id !== selected.getAttribute('aria-controls');
  }
  for (const button of buttons) button.addEventListener('click', () => show(button));
  show(buttons[0]);
  picker.hidden = false;
}
