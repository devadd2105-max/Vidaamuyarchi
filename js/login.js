/* Login overlay: unlocks the encrypted API key and remembers the login on this device. */
(() => {
  const FLAG = 'vm.authed', ov = document.getElementById('login');
  if (!ov) return;
  const unlocked = () => { try { return localStorage.getItem(FLAG) === '1' && !!Store.data.settings.geminiKey; } catch (e) { return false; } };
  const show = () => { ov.hidden = false; document.body.classList.add('locked'); };
  const hide = () => { ov.hidden = true; document.body.classList.remove('locked'); };
  if (!unlocked()) show();
  document.getElementById('loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    const u = document.getElementById('lUser').value, p = document.getElementById('lPass').value, msg = document.getElementById('lMsg'), btn = document.getElementById('lBtn');
    msg.textContent = 'Checking...'; btn.disabled = true;
    try {
      const key = await Auth.decrypt(u, p, VAULT);
      Store.data.settings.geminiKey = key; Store.save(); localStorage.setItem(FLAG, '1');
      document.getElementById('lPass').value = ''; hide(); msg.textContent = '';
      if (typeof window.vmRefresh === 'function') window.vmRefresh();
    } catch (err) { msg.textContent = 'Wrong username or password.'; }
    btn.disabled = false;
  });
  window.vmLogout = () => { try { localStorage.removeItem(FLAG); Store.data.settings.geminiKey = ''; Store.save(); } catch (e) { /* ignore */ } show(); };
})();
