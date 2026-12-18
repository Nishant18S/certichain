/* Sign in, create account, forgot password and reset password. */
(() => {
  const { $ } = CC;
  const msg = $('msg');
  const fail = error => CC.alertBox(msg, error.message, 'bad');

  async function signIn(url, body, role, next) {
    const data = await CC.post(url, body);
    if (data.user?.role !== role) {
      await CC.post('/api/auth/logout').catch(() => {});
      throw new Error(role === 'admin' ? 'This account is not an administrator. Use the student sign-in instead.' : 'This is not a student account. Use the administrator sign-in instead.');
    }
    location.href = next;
  }

  $('adminForm')?.addEventListener('submit', async event => {
    event.preventDefault();
    msg.replaceChildren();
    const done = CC.busy(event.submitter || event.target.querySelector('.btn'), 'Signing in…');
    try { await signIn('/api/auth/login', Object.fromEntries(new FormData(event.target)), 'admin', '/admin/'); }
    catch (error) { fail(error); done(); }
  });

  const student = $('studentForm');
  if (student) {
    let registering = false;
    const tabs = [$('loginTab'), $('regTab')];
    const setMode = value => {
      registering = value;
      tabs.forEach((tab, i) => {
        tab.setAttribute('aria-selected', String(Boolean(i) === value));
        tab.tabIndex = Boolean(i) === value ? 0 : -1;
      });
      student.setAttribute('aria-labelledby', tabs[+value].id);
      $('nameWrap').hidden = $('studentWrap').hidden = $('passwordHint').hidden = !value;
      $('fullName').required = value;
      $('forgotLink').hidden = value;
      $('password').autocomplete = value ? 'new-password' : 'current-password';
      $('formKicker').textContent = value ? 'New student account' : 'Student account';
      $('formTitle').textContent = value ? 'Create your account' : 'Welcome back';
      $('formDescription').textContent = value
        ? 'Use the email address your institution has for you, so your certificates appear.'
        : 'Sign in to access your academic credentials.';
      $('submitText').textContent = value ? 'Create account' : 'Sign in';
      msg.replaceChildren();
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => setMode(Boolean(i)));
      tab.addEventListener('keydown', e => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { setMode(!registering); tabs[+registering].focus(); }
      });
    });
    student.addEventListener('submit', async event => {
      event.preventDefault();
      msg.replaceChildren();
      const done = CC.busy($('submitButton'), registering ? 'Creating account…' : 'Signing in…');
      try { await signIn('/api/auth/' + (registering ? 'register' : 'login'), Object.fromEntries(new FormData(student)), 'student', '/student/'); }
      catch (error) { fail(error); done(); }
    });
    setMode(location.hash === '#register');
  }

  $('forgotForm')?.addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.target, done = CC.busy(form.querySelector('.btn'), 'Sending…');
    msg.replaceChildren();
    try {
      const data = await CC.post('/api/auth/forgot-password', { email: $('email').value.trim() });
      CC.alertBox(msg, data.message || 'If a student account exists for that email, a password reset link has been sent.');
      form.reset();
    } catch (error) { fail(error); } finally { done(); }
  });

  const reset = $('resetForm');
  if (reset) {
    const token = new URLSearchParams(location.search).get('token') || '';
    if (!/^[a-f0-9]{64}$/i.test(token)) {
      CC.alertBox(msg, 'This reset link is incomplete or invalid.', 'bad', { href: '/student/forgot-password.html', text: 'Request a new link' });
      reset.hidden = true;
    }
    reset.addEventListener('submit', async event => {
      event.preventDefault();
      const password = $('newPassword').value;
      if (password !== $('confirmPassword').value) return fail({ message: 'The two passwords are different. Enter the same password twice.' });
      if (new TextEncoder().encode(password).length > 72) return fail({ message: 'This password is too long. Use 72 characters or fewer.' });
      const done = CC.busy(reset.querySelector('.btn'), 'Saving…');
      msg.replaceChildren();
      try {
        const data = await CC.post('/api/auth/reset-password', { token, password });
        CC.alertBox(msg, data.message || 'Password saved.', 'ok', { href: '/student/login.html', text: 'Sign in' });
        reset.hidden = true;
      } catch (error) { fail(error); } finally { done(); }
    });
  }
})();
