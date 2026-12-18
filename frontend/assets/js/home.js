/* Sample certificate: the seal is redrawn from the SHA-256 of what is typed. */
(() => {
  const input = CC.$('sampleName'), holder = CC.$('sampleSeal'), out = CC.$('sampleHash');
  let run = 0;
  async function update() {
    const mine = ++run;
    if (!window.crypto?.subtle) { holder.replaceChildren(CC.seal('3f9a1c')); input.readOnly = true; return; } // needs https or localhost
    const bytes = new TextEncoder().encode('Bachelor of Science|' + input.value);
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    if (mine !== run) return;
    const hash = [...digest].map(b => b.toString(16).padStart(2, '0')).join('');
    holder.replaceChildren(CC.seal(hash, { draw: mine === 1 }));
    out.textContent = hash;
  }
  input.addEventListener('input', update);
  update();
})();
