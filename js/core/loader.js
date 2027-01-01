// Loading screen: first load, slow page changes and slow requests.
// A plain script in <head>, so it appears before anything else loads.
(() => {
  const root = document.documentElement;
  try { root.dataset.theme = localStorage.getItem('icfc-theme') || 'day'; } catch { root.dataset.theme = 'day'; }

  const box = document.createElement('div');
  box.id = 'loader';
  box.setAttribute('role', 'status');
  box.innerHTML = `
    <div class="loader-mark"><img src="/images/ICFC-Logo.png" alt="Islamic Center of Fort Collins"></div>
    <p>Loading</p>
    <div class="loader-help">
      <button type="button" data-do="reload">Reload page</button>
      <button type="button" data-do="skip">Continue anyway</button>
    </div>`;
  root.append(box);

  const text = box.querySelector('p');
  let stuck, skipped = false;
  // ICFCircle gets its own logo
  const logo = box.querySelector('img');
  function brand(path) {
    const circle = /^\/feed(\.html)?$/.test(path);
    box.classList.toggle('circle', circle);
    logo.src = circle ? '/images/icfcircle-logo.png' : '/images/ICFC-Logo.png';
    logo.alt = circle ? 'ICFCircle' : 'Islamic Center of Fort Collins';
  }
  brand(location.pathname);

  function show(message = 'Loading') {
    if (skipped) return;
    text.textContent = message;
    box.classList.remove('gone');
    clearTimeout(stuck);
    stuck = setTimeout(() => { text.textContent = 'This is taking longer than usual'; box.classList.add('stuck'); }, 8000);
  }
  function hide() { clearTimeout(stuck); box.classList.add('gone'); box.classList.remove('stuck'); }
  box.addEventListener('click', e => {
    const action = e.target.dataset.do;
    if (action === 'reload') location.reload();
    if (action === 'skip') { skipped = true; hide(); }
  });

  show();
  const born = Date.now();
  let loaded = false;
  addEventListener('load', () => setTimeout(() => { loaded = true; hide(); }, Math.max(0, 1200 - (Date.now() - born))));
  addEventListener('pageshow', e => { if (e.persisted) hide(); });

  // Slow page change
  let leaving;
  addEventListener('click', e => {
    const a = e.target.closest?.('a[href]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a.target || a.download) return;
    const to = new URL(a.href);
    if (to.origin !== location.origin || to.pathname === location.pathname) return;
    clearTimeout(leaving);
    leaving = setTimeout(() => { skipped = false; brand(to.pathname); show(); }, 600);
  });
  addEventListener('pagehide', () => clearTimeout(leaving));

  // Slow requests (more than 5 seconds)
  const original = window.fetch;
  let slow = 0;
  window.fetch = (...args) => {
    let late = false;
    const timer = setTimeout(() => { late = true; slow++; show('Still working'); }, 5000);
    return original(...args).finally(() => {
      clearTimeout(timer);
      if (late && --slow === 0 && loaded) hide();
    });
  };
  addEventListener('offline', () => show('You appear to be offline'));
  addEventListener('online', hide);
})();