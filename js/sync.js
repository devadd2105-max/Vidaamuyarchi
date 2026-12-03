/* Cross-device sync via Supabase (plain fetch, no library). One JSON row per user, protected by Row Level Security.
   Only the public publishable key is here; it is safe in a browser because RLS limits each user to their own row. */
const Sync = (() => {
  const URL_ = 'https://quglfqdjdkmhdwauwzvq.supabase.co', KEY = 'sb_publishable_hnYYrf4P07pEMLL7GO181g_IF6549H9';
  const SES = 'vm.session', isObj = o => o && typeof o === 'object' && !Array.isArray(o);

  /* Deep merge of two data snapshots. Date-keyed maps are unioned; on a clash the winner's value is used. */
  function merge(a, b, bWins) {
    if (!isObj(a) || !isObj(b)) return bWins ? (b === undefined ? a : b) : (a === undefined ? b : a);
    const out = {};
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (!(k in a)) out[k] = b[k]; else if (!(k in b)) out[k] = a[k];
      else if (isObj(a[k]) && isObj(b[k])) out[k] = merge(a[k], b[k], bWins);
      else out[k] = bWins ? b[k] : a[k];
    }
    return out;
  }
  const prune = m => { if (m && m.wdel && m.weights) for (const d of Object.keys(m.wdel)) if (m.wdel[d]) delete m.weights[d]; return m; };
  const strip = d => { const c = JSON.parse(JSON.stringify(d)); if (c.settings) delete c.settings.geminiKey; delete c._t; return c; };

  const get = () => { try { return JSON.parse(localStorage.getItem(SES) || 'null'); } catch (e) { return null; } };
  const put = s => { if (s) localStorage.setItem(SES, JSON.stringify(s)); else localStorage.removeItem(SES); };
  const H = tok => ({ apikey: KEY, Authorization: 'Bearer ' + (tok || KEY), 'Content-Type': 'application/json' });
  const keep = j => ({ access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + (j.expires_in || 3600) * 1000 - 60000, uid: j.user && j.user.id, email: j.user && j.user.email });

  async function auth(path, body) {
    const r = await fetch(URL_ + '/auth/v1/' + path, { method: 'POST', headers: H(), body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error_description || j.msg || j.message || ('Error ' + r.status));
    return j;
  }
  async function signIn(email, password) { const s = keep(await auth('token?grant_type=password', { email, password })); put(s); return s; }
  async function signUp(email, password) { const j = await auth('signup', { email, password }); if (!j.access_token) throw new Error('Account created. Confirm the email Supabase sent you, then sign in.'); const s = keep(j); put(s); return s; }
  async function session() {
    let s = get(); if (!s) return null;
    if (Date.now() > s.expires_at) {
      try { const n = keep(await auth('token?grant_type=refresh_token', { refresh_token: s.refresh_token })); n.uid = n.uid || s.uid; n.email = n.email || s.email; s = n; put(s); }
      catch (e) { if (!navigator.onLine) return s; put(null); return null; }
    }
    return s;
  }
  const signOut = () => put(null);

  async function pull(s) {
    const r = await fetch(URL_ + '/rest/v1/vidaamuyarchi_data?select=data,updated_at&user_id=eq.' + s.uid, { headers: H(s.access_token) });
    if (!r.ok) throw new Error('Pull failed ' + r.status);
    const rows = await r.json(); return rows[0] || null;
  }
  async function push(s, data) {
    const r = await fetch(URL_ + '/rest/v1/vidaamuyarchi_data?on_conflict=user_id', { method: 'POST', headers: Object.assign(H(s.access_token), { Prefer: 'resolution=merge-duplicates,return=minimal' }), body: JSON.stringify({ user_id: s.uid, data: strip(data), updated_at: new Date().toISOString() }) });
    if (!r.ok) throw new Error('Push failed ' + r.status);
  }

  /* Watch rows uploaded by the Android companion app. Applied only where values differ, so this never loops. */
  async function pullWatch(s) {
    const r = await fetch(URL_ + '/rest/v1/watch_days?select=day,metrics&user_id=eq.' + s.uid + '&order=day.desc&limit=400', { headers: H(s.access_token) });
    if (!r.ok) throw new Error('Watch pull failed ' + r.status);
    return r.json();
  }
  function applyWatch(rows) {
    let n = 0; const D = Store.data;
    for (const r of rows) {
      const m = r.metrics || {}, patch = {}, cur = D.body[r.day] || {};
      for (const k of (typeof Watch !== 'undefined' ? Watch.FIELDS : [])) if (m[k] != null && cur[k] !== m[k]) patch[k] = m[k];
      if (Object.keys(patch).length) { Store.setBody(r.day, patch); n++; }
      if (m.weight && !D.weights[r.day]) { Store.setWeight(r.day, m.weight); n++; }
    }
    return n;
  }

  let busy = false, again = false, timer = null, status = { text: '', ok: true, at: 0 };
  const listeners = [];
  const say = (text, ok = true) => { status = { text, ok, at: Date.now() }; listeners.forEach(f => f(status)); };

  /* Pull remote, merge with local (newer side wins clashes), push the result. */
  async function sync() {
    if (busy) { again = true; return; } const s = await session(); if (!s) return;
    busy = true;
    try {
      say('Syncing...');
      const row = await pull(s), D = Store.data;
      if (row) {
        const remoteT = Date.parse(row.updated_at) || 0, localT = D._t || 0;
        const merged = merge(strip(D), row.data || {}, remoteT > localT);
        merged.settings = Object.assign({}, merged.settings); prune(merged);
        const before = JSON.stringify(strip(D));
        if (JSON.stringify(merged) !== before) { Store.applyRemote(merged, Date.now()); if (window.vmRefresh) window.vmRefresh(); }
      }
      try { if (applyWatch(await pullWatch(s))) { if (window.vmRefresh) window.vmRefresh(); } } catch (e) { /* watch table is optional */ }
      await push(s, Store.data);
      say('Synced ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    } catch (e) { say(navigator.onLine ? 'Sync problem: ' + e.message : 'Offline. Changes are kept on this device and will sync later.', false); }
    busy = false;
    if (again || !status.ok) { const retry = !status.ok && !again; again = false; clearTimeout(timer); timer = setTimeout(sync, retry ? 15000 : 800); }
  }
  /* Light, watch-only refresh: 3 most recent days, no push. Runs every 15 s while the page is visible. */
  let liveBusy = false;
  async function live() {
    if (liveBusy || busy || !get() || document.hidden) return; liveBusy = true;
    try {
      const s = await session(); if (!s) return;
      const r = await fetch(URL_ + '/rest/v1/watch_days?select=day,metrics&user_id=eq.' + s.uid + '&order=day.desc&limit=3', { headers: H(s.access_token), cache: 'no-store' });
      if (r.ok && applyWatch(await r.json())) { if (window.vmRefresh) window.vmRefresh(); say('Live ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })); }
    } catch (e) { /* next tick */ }
    liveBusy = false;
  }
  const schedule = () => { clearTimeout(timer); timer = setTimeout(sync, 2500); };
  function start() {
    if (typeof Store === 'undefined') return;
    Store.onSave(() => { if (get()) schedule(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && get()) { live(); sync(); } });
    window.addEventListener('online', () => { if (get()) sync(); });
    setInterval(live, 8000);
    setInterval(() => { if (get() && !document.hidden) sync(); }, 30000);
    window.addEventListener('focus', () => { live(); sync(); });
    if (get()) sync();
  }
  return { merge, strip, prune, applyWatch, signIn, signUp, signOut, session, sync, start, onStatus: f => listeners.push(f), get status() { return status; }, get user() { const s = get(); return s && s.email; } };
})();
if (typeof module !== 'undefined') module.exports = Sync;
