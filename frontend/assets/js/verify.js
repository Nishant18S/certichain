(() => {
  const { $, el, icon, seal } = CC;
  const form = $('verifyForm'), idInput = $('certificateId'), pdfInput = $('certificatePdf');
  const result = $('verificationResult'), error = $('fileError');
  const file = CC.fileField(pdfInput, text => { error.textContent = text; });

  /* What each API status means, in plain words */
  const VERDICTS = {
    VALID: ['', 'check', 'This certificate is genuine', 'The PDF you uploaded is identical to the one that was issued.'],
    RECORDED: ['note', 'help', 'Record found', 'This ID is on the ledger and has not been revoked. To confirm that a document is the original, add its PDF and verify again.'],
    HASH_MISMATCH: ['bad', 'warn', 'This PDF does not match', 'The ID is on the ledger, but the file you uploaded is not the one that was issued. It may have been edited or saved again.'],
    REVOKED: ['bad', 'ban', 'This certificate was revoked', 'The institution has withdrawn it. It should not be accepted.'],
    NOT_FOUND: ['bad', 'warn', 'No record of this ID', 'Nothing was issued under this ID. Check it for typing mistakes, then ask the institution.']
  };
  const verdict = (kind, iconName, title, text) =>
    el('div', { class: 'verdict ' + kind }, icon(iconName), el('h2', { tabindex: '-1' }, title), el('p', {}, text));

  function fact(list, name, value, mono) {
    if (value) list.append(el('div', {}, el('dt', {}, name), el('dd', { class: mono && 'mono' }, value)));
  }

  function qrCode(url) {
    const qr = qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    const n = qr.getModuleCount();
    let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
    const t = document.createElement('template');
    t.innerHTML = `<svg viewBox="0 0 ${n + 8} ${n + 8}" role="img" aria-label="QR code for this certificate’s verification page" shape-rendering="crispEdges"><path d="${d}" fill="#000"/></svg>`;
    return t.content.firstChild;
  }

  function show(data, id) {
    const status = String(data.status || '').toUpperCase();
    const known = VERDICTS[status];
    result.replaceChildren(known ? verdict(...known) : verdict('note', 'help', 'Result unclear', data.message || 'The server returned a result this page does not recognise.'));

    const record = data.record || data;
    if (status !== 'NOT_FOUND' && record.documentHash) {
      const body = el('div', { class: 'result-body' });
      const voided = status === 'REVOKED';
      const seals = el('div', { class: 'seals' }, el('figure', {},
        seal(record.documentHash, { voided, draw: true, label: 'Seal of the issued document' }), el('figcaption', {}, 'Issued document')));
      if (data.uploadedHash) seals.append(el('figure', {},
        seal(data.uploadedHash, { draw: true, label: 'Seal of your PDF' }), el('figcaption', {}, 'Your PDF')));
      body.append(seals);

      const facts = el('dl', { class: 'facts' });
      fact(facts, 'Certificate', data.metadata?.title);
      fact(facts, 'Institution', data.metadata?.institution);
      fact(facts, 'Certificate ID', record.certificateId || id);
      fact(facts, 'Issued', record.issuedAt && CC.date(record.issuedAt));
      fact(facts, 'Revoked', record.revokedAt && CC.date(record.revokedAt));
      fact(facts, 'Ledger issuer', record.issuerMspId);
      fact(facts, 'Issued SHA-256', record.documentHash, true);
      fact(facts, 'Your PDF SHA-256', data.uploadedHash, true);
      body.append(facts);

      const link = location.origin + '/verify/?id=' + encodeURIComponent(record.certificateId || id);
      const qr = el('div', { class: 'qr', 'aria-live': 'polite' });
      const copy = el('button', { class: 'btn plain small', type: 'button' }, icon('link'), 'Copy link');
      copy.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(link); copy.lastChild.textContent = 'Link copied'; }
        catch (_) { qr.replaceChildren(el('p', { class: 'mono' }, link)); }
      });
      body.append(el('div', { class: 'row' }, copy,
        el('button', { class: 'btn plain small', type: 'button', onclick: () =>
          qr.replaceChildren(qrCode(link), el('p', { class: 'hint' }, 'Opens this certificate’s verification page.')) }, icon('qr'), 'Show QR code')), qr);
      result.append(body);
    }
    reveal();
  }

  function reveal() {
    result.querySelector('h2')?.focus({ preventScroll: true });
    if (window.innerWidth < 940) result.scrollIntoView({ block: 'start' });
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const id = idInput.value.trim();
    const done = CC.busy($('verifyButton'), 'Verifying…');
    try {
      let data;
      if (pdfInput.files[0]) {
        const body = new FormData();
        body.append('certificateId', id);
        body.append('certificate', pdfInput.files[0]);
        data = await CC.api('/api/certificates/verify', { method: 'POST', body });
      } else {
        data = await CC.api('/api/public/verify/' + encodeURIComponent(id));
      }
      show(data, id);
    } catch (err) {
      if (err.data?.status) show(err.data, id);
      else { result.replaceChildren(verdict('bad', 'warn', 'Could not check this certificate', err.message)); reveal(); }
    } finally { done(); }
  });

  const preset = new URLSearchParams(location.search).get('id');
  if (preset) { idInput.value = preset; form.requestSubmit(); }
})();
