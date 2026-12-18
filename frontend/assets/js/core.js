/* Shared helpers for every page: DOM, API calls, seals, file fields, menu. */
const CC = (() => {
  'use strict';
  const $ = id => document.getElementById(id);

  /* el('p', {class:'x'}, 'text', child) - text is always set as text, never HTML */
  function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
      if (value === false || value == null) continue;
      if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
      else node.setAttribute(key, value === true ? '' : value);
    }
    node.append(...children.flat().filter(c => c != null && c !== false));
    return node;
  }
  function icon(name) {
    const span = document.createElement('template');
    span.innerHTML = `<svg class="icon" aria-hidden="true"><use href="/assets/icons.svg#${name}"></use></svg>`;
    return span.content.firstChild;
  }
  const status = (kind, text) =>
    el('span', { class: 'status ' + kind }, icon(kind === 'bad' ? 'ban' : kind === 'note' ? 'help' : 'check'), text);

  function alertBox(target, text, kind = 'ok', link) {
    target.replaceChildren(el('div', { class: 'alert ' + kind }, icon(kind === 'bad' ? 'warn' : 'check'),
      el('span', {}, text, link ? [' ', el('a', { href: link.href }, link.text)] : null)));
  }

  /* fetch + JSON. Errors carry .status and .data so callers can react to them. */
  async function api(url, options = {}) {
    let response;
    try { response = await fetch(url, { credentials: 'include', ...options }); }
    catch (_) { throw new Error('Can’t reach the server. Check your connection and try again.'); }
    let data = {};
    try { data = await response.json(); } catch (_) { /* handled by the status check below */ }
    if (!response.ok) {
      const error = new Error(data.error || data.message || 'The server could not complete this request. Try again in a moment.');
      error.status = response.status;
      error.data = data;
      throw error;
    }
    return data;
  }
  const post = (url, body) => api(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {})
  });

  function busy(button, text) {
    const original = [...button.childNodes];
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    button.replaceChildren(text);
    return () => { button.disabled = false; button.removeAttribute('aria-busy'); button.replaceChildren(...original); };
  }

  function date(value, withTime) {
    const d = new Date(value);
    if (!value || Number.isNaN(d.getTime())) return 'Not available';
    return d.toLocaleString(undefined, withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' });
  }

  /* A seal is engraved-style linework drawn from a SHA-256 hash.
     The same hash always gives the same seal; a different hash gives a different one. */
  function seal(hash, { label, voided = false, muted = false, draw = false } = {}) {
    const hex = String(hash || '').replace(/^0x/i, '').replace(/[^0-9a-f]/gi, '').padEnd(64, '0');
    const byte = i => parseInt(hex.substr((i % 32) * 2, 2), 16);
    const pick = (i, min, max) => min + (byte(i) % (max - min + 1));
    const band = (radius, depth, petals, strands, wobble, turn) => {
      const steps = Math.max(150, petals * 14);
      let d = '';
      for (let s = 0; s < strands; s++) {
        const phase = (s / strands) * Math.PI * 2;
        for (let i = 0; i <= steps; i++) {
          const t = (i / steps) * Math.PI * 2;
          const r = radius + depth * Math.cos(petals * t + phase) * (1 + .35 * Math.cos(wobble * t + turn));
          d += (i ? 'L' : 'M') + (100 + r * Math.cos(t + turn)).toFixed(1) + ' ' + (100 + r * Math.sin(t + turn)).toFixed(1);
        }
      }
      return d;
    };
    const turn = i => (byte(i) / 255) * Math.PI * 2;
    const paths = [
      ['a', band(85, 9, pick(0, 14, 30), pick(1, 4, 6), pick(2, 2, 8), turn(3))],
      ['b', band(62, 12, pick(4, 6, 15), pick(5, 5, 8), pick(6, 2, 6), turn(7))],
      ['a', band(36, 13, pick(8, 4, 11), pick(9, 5, 8), pick(10, 2, 5), turn(11))],
      ['b', band(13, 8, pick(12, 3, 8), pick(13, 3, 5), pick(14, 1, 4), turn(15))]
    ];
    const t = document.createElement('template');
    t.innerHTML = `<svg class="seal${voided || muted ? ' void' : ''}${draw ? ' draw' : ''}" viewBox="0 0 200 200">` +
      paths.map(([c, d]) => `<path class="${c}" pathLength="1" d="${d}"/>`).join('') +
      (voided ? '<path class="strike" d="M22 178 178 22"/>' : '') + '</svg>';
    const svg = t.content.firstChild;
    if (label) { svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', label); }
    else svg.setAttribute('aria-hidden', 'true');
    return svg;
  }

  /* PDF picker: name + size feedback, drag and drop, and the same limits the server enforces */
  function fileField(input, onError) {
    const box = input.closest('.drop');
    const title = box.querySelector('b'), note = box.querySelector('small');
    const clear = box.parentElement.querySelector('.drop-clear');
    const initial = [title.textContent, note.textContent];
    const refresh = () => {
      const file = input.files[0];
      box.classList.toggle('has-file', Boolean(file));
      title.textContent = file ? file.name : initial[0];
      note.textContent = file ? (file.size < 1048576 ? Math.max(1, Math.round(file.size / 1024)) + ' KB' : (file.size / 1048576).toFixed(1) + ' MB') : initial[1];
      if (clear) clear.hidden = !file;
    };
    const reset = () => { input.value = ''; refresh(); };
    input.addEventListener('change', () => {
      const file = input.files[0];
      onError('');
      if (file && (file.type !== 'application/pdf' || !/\.pdf$/i.test(file.name))) { onError('Choose a PDF file.'); input.value = ''; }
      else if (file && file.size > 8 * 1048576) { onError('This PDF is larger than 8 MB. Choose a smaller file.'); input.value = ''; }
      refresh();
    });
    ['dragenter', 'dragover'].forEach(e => box.addEventListener(e, () => box.classList.add('over')));
    ['dragleave', 'drop'].forEach(e => box.addEventListener(e, () => box.classList.remove('over')));
    clear?.addEventListener('click', () => { reset(); input.focus(); });
    return { reset };
  }

  /* Every page */
  document.querySelectorAll('[data-seal]').forEach(node => node.append(seal(node.dataset.seal)));
  document.querySelectorAll('[data-reveal]').forEach(button => button.addEventListener('click', () => {
    const input = $(button.dataset.reveal), show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    button.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    button.replaceChildren(icon(show ? 'eye-off' : 'eye'));
  }));
  const menu = document.querySelector('.menu-btn'), nav = document.querySelector('.site-nav');
  if (menu) {
    const set = open => {
      nav.classList.toggle('open', open);
      menu.setAttribute('aria-expanded', String(open));
      menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      menu.replaceChildren(icon(open ? 'x' : 'menu'));
    };
    menu.addEventListener('click', () => set(!nav.classList.contains('open')));
    nav.addEventListener('click', () => set(false));
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { set(false); menu.focus(); } });
    document.addEventListener('click', e => { if (!e.composedPath().includes(menu.closest('.site-head'))) set(false); });
  }
  return { $, el, icon, status, alertBox, api, post, busy, date, seal, fileField };
})();
