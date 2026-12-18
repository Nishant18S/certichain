/* Shared helpers for every page: DOM, API calls, file fields, menu. */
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
  const status = (kind, text) => el('span', { class: 'pill ' + kind }, text);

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
  return { $, el, icon, status, alertBox, api, post, busy, date, fileField };
})();
