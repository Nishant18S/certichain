(() => {
  const { $, el, icon } = CC;
  const msg = $('msg');
  const route = CC.shell({ overview: 'Overview', certificates: 'My certificates', profile: 'Profile' }, 'overview', msg);
  let all = [];
  const stateOf = c => !c.ledger ? 'unknown' : c.ledger.revoked ? 'revoked' : 'active';

  function card(c) {
    const state = stateOf(c), path = encodeURIComponent(c.certificateId);
    return el('li', { class: 'cert' },
      el('header', {}, state === 'active' ? CC.status('', 'Active') : state === 'revoked' ? CC.status('bad', 'Revoked') : CC.status('warn', 'No ledger record'),
        el('span', { class: 'mark', 'aria-hidden': 'true' }, 'C')),
      el('div', {},
        el('h3', {}, c.title || 'Academic certificate'),
        el('p', {}, c.institution || 'Institution not available'),
        el('p', { class: 'mono muted' }, c.certificateId),
        c.ledger && el('p', { class: 'muted hint' }, 'Issued ' + CC.date(c.ledger.issuedAt))),
      el('div', { class: 'row' },
        state === 'active' && el('a', { class: 'btn small', href: `/api/certificates/${path}/document` }, icon('download'), 'Download PDF'),
        el('a', { class: 'btn plain small', href: '/verify/?id=' + path }, icon('shield'), 'Verify')));
  }
  const none = text => el('li', { class: 'empty', style: 'grid-column:1/-1' }, text);

  function filter() {
    const term = $('search').value.trim().toLowerCase(), state = $('filter').value;
    const found = all.filter(c => (state === 'all' || stateOf(c) === state) &&
      [c.title, c.institution, c.certificateId].some(v => String(v || '').toLowerCase().includes(term)));
    $('certificateList').replaceChildren(...(found.length ? found.map(card)
      : [none(all.length ? 'No certificates match. Try a different word or status.' : 'No certificates yet.')]));
  }
  $('search').addEventListener('input', filter);
  $('filter').addEventListener('change', filter);
  CC.signOut('/student/login.html');

  (async () => {
    route();
    try {
      const { user } = await CC.api('/api/auth/me');
      if (!user) return void (location.href = '/student/login.html');
      if (user.role !== 'student') return void (location.href = '/admin/');
      CC.account(user, 'Student');
      $('welcomeTitle').textContent = 'Welcome, ' + (user.fullName || 'student');

      const data = await CC.api('/api/student/certificates');
      all = Array.isArray(data.certificates) ? data.certificates : [];
      $('totalCount').textContent = all.length;
      $('activeCount').textContent = all.filter(c => stateOf(c) === 'active').length;
      $('revokedCount').textContent = all.filter(c => stateOf(c) === 'revoked').length;
      $('latest').replaceChildren(...(all.length ? all.slice(0, 3).map(card)
        : [none(`No certificates yet. They appear here when an institution issues one to ${user.email}. If you expected one, ask them which email address they used.`)]));
      filter();
    } catch (error) {
      if (error.status === 401) return void (location.href = '/student/login.html');
      CC.alertBox(msg, error.message, 'bad');
      $('latest').replaceChildren();
      $('certificateList').replaceChildren();
    }
  })();
})();
