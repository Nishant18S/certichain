(() => {
  const { $, el, icon } = CC;
  const msg = $('msg');
  const VIEWS = { dashboard: 'Dashboard overview', issue: 'Issue certificate', registry: 'Certificate registry', audit: 'Audit explorer' };
  let page = 1, request = 0;

  /* Any expired session goes back to sign-in */
  async function api(...args) {
    try { return await CC.api(...args); }
    catch (error) {
      if (error.status === 401 || error.status === 403) location.href = '/admin/login.html';
      throw error;
    }
  }
  function say(text, kind, link) {
    CC.alertBox(msg, text, kind, link);
    window.scrollTo({ top: 0 });
  }
  const state = revoked => revoked ? CC.status('bad', 'Revoked') : CC.status('', 'Active');
  const failed = (target, error) => CC.alertBox(target, error.message, 'bad');

  const route = CC.shell(VIEWS, 'dashboard', msg);

  /* Overview */
  function monthBars(monthly) {
    const box = $('monthly');
    if (!monthly.length) return box.replaceChildren(el('p', { class: 'empty' }, 'Issue a certificate to see monthly totals here.'));
    const counts = new Map(monthly.map(m => [m.month, m.count]));
    const [y, m] = monthly.at(-1).month.split('-').map(Number), months = [];
    for (let i = 11; i >= 0; i--) {                       // months without certificates show as 0
      const d = new Date(Date.UTC(y, m - 1 - i, 1));
      const key = d.toISOString().slice(0, 7);
      if (key >= monthly[0].month) months.push([d, counts.get(key) || 0]);
    }
    const max = Math.max(...months.map(x => x[1]), 1);
    const label = (d, o) => d.toLocaleDateString(undefined, { timeZone: 'UTC', ...o });
    box.replaceChildren(el('ul', { class: 'bars' }, months.map(([d, n]) =>
      el('li', { title: `${label(d, { month: 'long', year: 'numeric' })}: ${n}` },
        el('div', { class: 'col' }, String(n), el('i', { style: `height:${(n / max) * 86}%` })),
        el('span', {}, label(d, { month: months.length > 8 ? 'narrow' : 'short' }), el('span', { class: 'sr' }, ' ' + label(d, { year: 'numeric' })))))),
      el('p', { class: 'hint', style: 'margin-top:12px' }, `${label(months[0][0], { month: 'long', year: 'numeric' })} to ${label(months.at(-1)[0], { month: 'long', year: 'numeric' })}`));
  }
  function statusDonut({ active, revoked }) {
    const total = active + revoked, ring = 2 * Math.PI * 60;
    const gap = active && revoked ? 3 : 0, length = n => Math.max(0, n / total * ring - gap);
    const pct = n => total ? ` (${Math.round(n / total * 100)}%)` : '';
    const svg = document.createElement('template');
    svg.innerHTML = `<svg viewBox="0 0 150 150" aria-hidden="true"><g transform="rotate(-90 75 75)">` + (total
      ? `<circle class="ok" cx="75" cy="75" r="60" stroke-dasharray="${length(active)} ${ring}"/>` +
        `<circle class="bad" cx="75" cy="75" r="60" stroke-dasharray="${length(revoked)} ${ring}" stroke-dashoffset="${-active / total * ring}"/>`
      : '<circle class="none" cx="75" cy="75" r="60"/>') +
      `</g><text x="75" y="80">${Number(total)}</text><text x="75" y="97">certificates</text></svg>`;
    $('statusChart').replaceChildren(el('div', { class: 'donut' }, svg.content.firstChild, el('ul', {},
      el('li', {}, 'Active', el('b', {}, active + pct(active))),
      el('li', { class: 'bad' }, 'Revoked', el('b', {}, revoked + pct(revoked))))));
  }
  async function overview() {
    await Promise.all([
      api('/api/dashboard/stats').then(({ statistics: s, recentCertificates: recent = [] }) => {
        $('total').textContent = s.totalCertificates;
        $('active').textContent = s.activeCertificates;
        $('revoked').textContent = s.revokedCertificates;
        $('mapped').textContent = s.mappedCertificates;
        $('recent').replaceChildren(...(recent.length ? recent.slice(0, 5).map(c => el('li', {},
          el('b', {}, c.certificateId), state(c.revoked), el('small', {}, CC.date(c.issuedAt))))
          : [el('li', { class: 'empty' }, 'No certificates issued yet.')]));
      }).catch(e => say(e.message, 'bad')),
      api('/api/admin/analytics').then(a => { monthBars(a.monthly); statusDonut(a.status); })
        .catch(e => { failed($('monthly'), e); failed($('statusChart'), e); })
    ]);
  }

  /* Certificates */
  async function registry() {
    const mine = ++request, rows = $('rows');
    const query = new URLSearchParams({ search: $('search').value.trim(), status: $('filter').value, page, limit: 10 });
    try {
      const data = await api('/api/certificates?' + query);
      if (mine !== request) return;
      const { total, totalPages } = data.pagination;
      if (page > 1 && page > totalPages) { page = Math.max(1, totalPages); return registry(); }
      rows.replaceChildren(...(data.certificates.length ? data.certificates.map(row) :
        [el('tr', {}, el('td', { class: 'empty none', colspan: 4 }, $('search').value || $('filter').value !== 'all'
          ? 'No certificates match. Try a different ID or status.' : 'No certificates issued yet.'))]));
      $('pager').hidden = !total;
      $('pageInfo').textContent = `${(page - 1) * 10 + 1}–${Math.min(page * 10, total)} of ${total}`;
      $('prev').disabled = page <= 1;
      $('next').disabled = page >= totalPages;
    } catch (error) {
      if (mine === request) { rows.replaceChildren(el('tr', {}, el('td', { class: 'empty none', colspan: 4 }, error.message))); $('pager').hidden = true; }
    }
  }
  function row(c) {
    const id = String(c.certificateId);
    const button = (text, fn, extra = '') => el('button', { type: 'button', class: 'text-btn ' + extra, 'aria-label': `${text} ${id}`, onclick: fn }, text);
    return el('tr', {},
      el('td', { class: 'id' }, id),
      el('td', { class: 'date' }, CC.date(c.issuedAt, true)),
      el('td', {}, state(c.revoked)),
      el('td', { class: 'acts' },
        button('History', () => history(id)),
        el('a', { href: '/verify/?id=' + encodeURIComponent(id), 'aria-label': 'Verify ' + id }, 'Verify'),
        !c.revoked && button('Revoke', () => askRevoke(id), 'danger')));
  }
  let timer;
  $('search').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { page = 1; registry(); }, 250); });
  $('filter').addEventListener('change', () => { page = 1; registry(); });
  $('prev').addEventListener('click', () => { page--; registry(); });
  $('next').addEventListener('click', () => { page++; registry(); });

  async function history(id) {
    const body = $('historyBody');
    $('historyId').textContent = id;
    body.replaceChildren(el('p', { class: 'muted' }, 'Loading history…'));
    $('historyDialog').showModal();
    try {
      const data = await api(`/api/certificates/${encodeURIComponent(id)}/history`);
      const when = t => typeof t === 'object' && t ? Number(t.seconds?.low ?? t.seconds) * 1000 : t;   // Fabric may send {seconds}
      const items = (data.history || []).map(h => ({ ...h, at: when(h.timestamp) })).sort((a, b) => new Date(a.at) - new Date(b.at));
      body.replaceChildren(el('ol', { class: 'history' }, items.map(h => {
        const bad = h.isDelete || h.value?.revoked;
        return el('li', { class: bad && 'bad' }, el('h3', {}, h.isDelete ? 'Deleted' : bad ? 'Revoked' : 'Issued'),
          el('p', { class: 'muted' }, CC.date(h.at, true)), h.txId && el('p', { class: 'mono muted' }, 'Transaction ' + h.txId));
      })));
    } catch (error) { failed(body, error); }
  }

  let revoking = null;
  function askRevoke(id) {
    revoking = id;
    $('revokeId').textContent = id;
    $('revokeError').replaceChildren();
    $('revokeDialog').showModal();
  }
  $('revokeConfirm').addEventListener('click', async event => {
    const id = revoking, done = CC.busy(event.currentTarget, 'Revoking…');
    try {
      await api('/api/certificates/revoke', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ certificateId: id }) });
      $('revokeDialog').close();
      say(`Certificate ${id} revoked.`);
      refresh();
    } catch (error) { failed($('revokeError'), error); } finally { done(); }
  });
  document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => {
    if (e.target === d || e.target.closest('[data-close]')) d.close();
  }));

  /* Issue */
  const form = $('issueForm');
  const file = CC.fileField($('issuePdf'), text => { $('issueFileError').textContent = text; });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const done = CC.busy($('issueButton'), 'Issuing…');
    try {
      const data = await api('/api/certificates/issue', { method: 'POST', body: new FormData(form) });
      form.reset();
      file.reset();
      say(`Certificate ${data.certificate.certificateId} issued.`, 'ok', { href: '#registry', text: 'See all certificates' });
      refresh();
    } catch (error) { say(error.message, 'bad'); } finally { done(); }
  });

  /* Activity */
  async function audit() {
    try {
      const { events = [] } = await api('/api/admin/audit');
      const NAMES = { ISSUE: 'issued', REVOKE: 'revoked' };
      const item = e => {
        let details = e.details;
        try { if (typeof details === 'string') details = JSON.parse(details); } catch (_) { details = null; }
        return el('li', { class: e.action === 'REVOKE' && 'bad' },
          el('span', {}, el('b', {}, e.certificateId), ' ' + (NAMES[e.action] || String(e.action).toLowerCase())),
          el('time', { datetime: e.createdAt }, CC.date(e.createdAt, true)),
          el('small', {}, (details?.title && details.studentEmail ? `${details.title} for ${details.studentEmail}. ` : '') + 'By ' + (e.actor || 'system')));
      };
      const none = () => el('li', { class: 'empty' }, 'Issued and revoked certificates will be listed here.');
      $('events').replaceChildren(...(events.length ? events.map(item) : [none()]));
      $('latest').replaceChildren(...(events.length ? events.slice(0, 5).map(item) : [none()]));
    } catch (error) { failed($('events'), error); failed($('latest'), error); }
  }

  const refresh = () => Promise.all([overview(), registry(), audit()]);

  CC.signOut('/admin/login.html');
  $('quickSearch').addEventListener('submit', event => {
    event.preventDefault();
    $('search').value = $('quickInput').value.trim();
    $('filter').value = 'all';
    page = 1;
    registry();
    location.hash = '#registry';
  });
  $('refresh').addEventListener('click', async event => {
    const done = CC.busy(event.currentTarget, 'Refreshing…');
    await refresh();
    done();
  });

  (async () => {
    route();
    try {
      const { user } = await api('/api/auth/me');
      if (user?.role !== 'admin') return void (location.href = '/admin/login.html');
      CC.account(user, 'Administrator');
      await refresh();
    } catch (error) { say(error.message, 'bad'); }
  })();
})();
