(() => {
  const { $, el, icon } = CC;
  const list = $('certificateList'), message = $('studentMessage');

  function card(c) {
    const ledger = c.ledger, revoked = Boolean(ledger?.revoked);
    const path = encodeURIComponent(c.certificateId);
    return el('li', { class: 'cert' },
      el('div', { class: 'cert-seal' }, CC.seal(ledger?.documentHash, { voided: revoked, muted: !ledger })),
      el('div', { class: 'cert-main' },
        el('h3', {}, c.title || 'Academic certificate'),
        el('p', {}, c.institution || 'Institution not available'),
        el('p', { class: 'mono muted' }, c.certificateId),
        ledger && el('p', { class: 'muted' }, 'Issued ' + CC.date(ledger.issuedAt)),
        !ledger ? CC.status('note', 'No ledger record') : revoked ? CC.status('bad', 'Revoked') : CC.status('', 'Active')),
      el('div', { class: 'row' },
        ledger && !revoked && el('a', { class: 'btn small', href: `/api/certificates/${path}/document` }, icon('download'), 'Download PDF'),
        el('a', { class: 'btn plain small', href: '/verify/?id=' + path }, icon('shield'), 'Verify')));
  }

  async function init() {
    try {
      const { user } = await CC.api('/api/auth/me');
      if (!user) return void (location.href = '/student/login.html');
      if (user.role !== 'student') return void (location.href = '/admin/');
      $('welcomeTitle').textContent = user.fullName ? user.fullName + '’s certificates' : 'Your certificates';
      $('welcomeEmail').textContent = 'Issued to ' + user.email;

      const data = await CC.api('/api/student/certificates');
      const all = Array.isArray(data.certificates) ? data.certificates : [];
      const revoked = all.filter(c => c.ledger?.revoked).length;
      const active = all.filter(c => c.ledger && !c.ledger.revoked).length;
      $('totalCount').textContent = all.length;
      $('activeCount').textContent = active;
      $('revokedCount').textContent = revoked;
      $('tally').hidden = !all.length;
      message.hidden = all.length > 0;
      message.textContent = 'No certificates yet. They appear here when an institution issues one to ' + user.email + '. If you expected one, ask them which email address they used.';
      list.replaceChildren(...all.map(card));
    } catch (error) {
      if (error.status === 401) return void (location.href = '/student/login.html');
      message.className = '';
      CC.alertBox(message, error.message, 'bad');
    }
  }
  $('logoutButton').addEventListener('click', async () => {
    await CC.post('/api/auth/logout').catch(() => {});
    location.href = '/student/login.html';
  });
  init();
})();
