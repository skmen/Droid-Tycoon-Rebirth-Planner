// Shared by the planner, roadmap, inventory and generated requirements page.
(() => {
  const dialog = document.createElement('dialog');
  dialog.className = 'fusion-dialog';
  dialog.setAttribute('aria-labelledby', 'fusion-label fusion-name');
  dialog.innerHTML = `
    <div class="fusion-panel">
      <header>
        <div>
          <p id="fusion-label">Fusion recipe</p>
          <h2 id="fusion-name"></h2>
        </div>
        <form method="dialog"><button type="submit" aria-label="Close recipe" autofocus>×</button></form>
      </header>
      <ul aria-label="Required droids"></ul>
    </div>`;
  document.body.append(dialog);

  const heading = dialog.querySelector('h2');
  const list = dialog.querySelector('ul');
  let opener;
  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-fusion-droid]');
    if (!trigger || dialog.open) return;
    opener = trigger;
    heading.textContent = trigger.dataset.fusionDroid;
    dialog.dataset.theme = trigger.closest('[data-theme]')?.dataset.theme || 'dark';

    const counts = new Map();
    for (const name of JSON.parse(trigger.dataset.ingredients)) {
      counts.set(name, (counts.get(name) || 0) + 1);
    }
    list.replaceChildren();
    for (const [name, count] of counts) {
      const item = document.createElement('li');
      const quantity = document.createElement('strong');
      quantity.textContent = `×${count}`;
      item.append(name, quantity);
      list.append(item);
    }
    dialog.showModal();
  });

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    opener?.focus({ preventScroll: true });
  });
})();
