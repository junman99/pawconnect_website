const copyButton = document.querySelector('[data-copy]');
const note = document.getElementById('visit-note');
const status = document.querySelector('[data-copy-status]');

copyButton.hidden = false;
copyButton.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(note.value);
    status.textContent = status.dataset.success;
  } catch {
    note.focus();
    note.select();
    status.textContent = status.dataset.fallback;
  }
});
