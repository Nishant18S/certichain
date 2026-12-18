/* Dashboard shell shared by the administrator and student workspaces:
   sidebar (drawer on phones, collapsible on desktop), account menu and #view routing. */
(() => {
  'use strict';
  const { $ } = CC, root = document.documentElement;
  const side = $('sidebar'), scrim = $('scrim'), opener = $('drawerOpen');
  const rest = document.querySelectorAll('.topbar, .app > main, .app-foot');

  function drawer(open, refocus = true) {
    if (side.classList.contains('open') === open) return;
    side.classList.toggle('open', open);
    scrim.hidden = !open;
    opener.setAttribute('aria-expanded', String(open));
    rest.forEach(node => { node.inert = open; });
    if (open) $('drawerClose').focus(); else if (refocus) opener.focus();
  }
  opener.addEventListener('click', () => drawer(true));
  $('drawerClose').addEventListener('click', () => drawer(false));
  scrim.addEventListener('click', () => drawer(false));
  side.addEventListener('click', event => { if (event.target.closest('nav a')) drawer(false, false); });
  window.matchMedia('(min-width:1080px)').addEventListener('change', () => drawer(false, false));

  const collapse = $('collapse');
  const label = () => {
    const mini = root.dataset.side === 'mini';
    collapse.title = mini ? 'Expand sidebar' : 'Collapse sidebar';
    collapse.querySelector('span').textContent = collapse.title;
    side.querySelectorAll('nav a').forEach(a => { a.title = mini ? a.textContent.trim() : ''; });
  };
  collapse.addEventListener('click', () => {
    if (root.dataset.side === 'mini') delete root.dataset.side; else root.dataset.side = 'mini';
    try { localStorage.setItem('certichain-sidebar', root.dataset.side || 'full'); } catch (_) { /* applies to this visit only */ }
    label();
  });
  label();

  const account = document.querySelector('.account');
  document.addEventListener('click', event => { if (!account.contains(event.target) || event.target.closest('.menu a')) account.open = false; });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (account.open) { account.open = false; account.querySelector('summary').focus(); }
    else drawer(false);
  });

  CC.account = (user, role) => {
    const name = user.fullName || role;
    document.querySelectorAll('[data-user=name]').forEach(n => { n.textContent = name; });
    document.querySelectorAll('[data-user=email]').forEach(n => { n.textContent = user.email; });
    document.querySelectorAll('[data-user=initial]').forEach(n => { n.textContent = name.trim().charAt(0).toUpperCase(); });
  };
  CC.signOut = next => document.querySelectorAll('.sign-out').forEach(button => button.addEventListener('click', async () => {
    await CC.post('/api/auth/logout').catch(() => {});
    location.href = next;
  }));
  /* Shows one .view at a time, named by the address hash */
  CC.shell = (views, home, msg) => {
    const route = focus => {
      const asked = location.hash.slice(1), name = views[asked] ? asked : home;
      document.querySelectorAll('.view').forEach(v => { v.hidden = v.dataset.view !== name; });
      side.querySelectorAll('nav a').forEach(a =>
        a.getAttribute('href') === '#' + name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
      $('viewName').textContent = views[name];
      document.title = views[name] + ' | CertiChain';
      if (focus) {
        msg?.replaceChildren();
        document.querySelector(`[data-view=${name}] h1`).focus({ preventScroll: true });
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
    };
    window.addEventListener('hashchange', () => { if (location.hash !== '#main') route(true); });
    return route;
  };
})();
