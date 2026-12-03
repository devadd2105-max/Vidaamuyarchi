/* Vidaamuyarchi app UI v2 */
(() => {
  'use strict';
  const D = Store.data, P = PLAN;
  // session swaps (drag or "Swap with"): D.moves[date] = the date whose session runs on this day
  (function () {
    const orig = P.sessionFor;
    P.sessionFor = function (d) {
      const m = (D.moves || {})[d];
      if (m && m !== d && m >= P.START && d >= P.START) { const o = orig(m), me = orig(d); return Object.assign({}, o, { date: d, dayName: me.dayName, moved: true }); }
      return orig(d);
    };
    P.sessionFor.orig = orig;
  })();
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sgToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Singapore' }).format(new Date());
  const sgNow = () => { const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Singapore', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date()); return { h: +p.find(x => x.type === 'hour').value % 24, m: +p.find(x => x.type === 'minute').value }; };
  const nice = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const shortNice = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const f1 = n => (n == null || isNaN(n) ? '--' : (Math.round(n * 10) / 10).toFixed(1));
  const r0 = n => (n == null || isNaN(n) ? '--' : Math.round(n).toLocaleString());
  let TODAY = sgToday(), tab = 'today', view = TODAY, planWeek = null, photoData = null, foodRange = 30, liftSel = null, coachText = '';

  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2000); }
  const sessionItem = name => P.sessionFor(view).items.find(i => i.name === name);
  const kcalTarget = () => P.calorieTarget(Metrics.weightOn(D, view));

  function ring(pct, color, val, label) {
    const r = 30, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, pct || 0));
    return `<div class="ring"><svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="${r}" fill="none" stroke="rgba(255,255,255,.09)" stroke-width="8"/><circle cx="40" cy="40" r="${r}" fill="none" stroke="${color}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${c * p} ${c}" transform="rotate(-90 40 40)"/><text x="40" y="45" text-anchor="middle" fill="#F4EDE0" font-size="15" font-weight="800">${Math.round(p * 100)}%</text></svg><div class="v">${val}</div><div class="l">${label}</div></div>`;
  }
  const tile = (label, value, sub, cls = '') => `<div class="tile"><small>${label}</small><b class="${cls}">${value}</b><span>${sub || ''}</span></div>`;


  // ================= SHARED UI =================
  const QUOTES = ['Show up even when it is dull. That is the whole trick.', 'You do not need to feel ready. You need to start the warm-up.', 'Never miss twice. One slip is nothing, two is a habit.', 'The 5 AM version of you is building the one who passes IPPT.', 'Small reps, every day, add up to a different body.', 'Discipline is just remembering what you want most.', 'Tired is temporary. Strong is the thing you keep.', 'Every set you finish is a vote for who you are becoming.', 'Fit for service. Sharp for cyber. Consistent for life.', 'Progress is quiet. The scale and the bar will speak later.', 'Eat clean, lift heavy, sleep early. Repeat.', 'Outwork yesterday, not other people.', 'A bad session still beats a skipped one.', 'Today is a rep. Do the rep.'];
  const quoteOf = d => QUOTES[Math.abs(P.diffDays(P.START, d)) % QUOTES.length];
  const RANGES = [[7, '7D'], [30, '30D'], [90, '90D']];
  const rangeSeg = () => `<div class="seg">${RANGES.map(([n, l]) => `<button data-act="range" data-n="${n}" class="${foodRange === n ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const rangeDays = n => [...Array(n)].map((_, i) => P.addDays(TODAY, -(n - 1 - i))).filter(d => d >= P.START);
  const dayState = d => { const s = P.sessionFor(d); if (d < P.START) return 'pre'; if (Stats.sessionComplete(D, d)) return 'done'; if (s.type === 'rest') return d === TODAY ? 'today' : 'rest'; if (d === TODAY) return 'today'; return d < TODAY ? 'missed' : 'plan'; };
  const STATE_ICON = { done: '&#10003;', missed: '&times;', rest: '&#9790;', today: '&#9679;', plan: '', pre: '' };
  const KPI_NAMES = { c1: 'Steps today', c2: 'Active kcal', c3: 'Resting HR', c4: 'Sleep', c5: 'Workout streak', c6: 'Lost so far' };
  function paintAvatar() {
    const ph = D.settings && D.settings.photo, ini = (myName() || 'D').trim().charAt(0).toUpperCase();
    document.querySelectorAll('.avatar').forEach(el => { el.style.backgroundImage = ph ? 'url(' + ph + ')' : ''; el.textContent = ph ? '' : ini; });
  }
  function kpiStrip() {
    const b = D.body[TODAY] || {}, st = Stats.streaks(D, TODAY), l = Stats.latest(D.weights), rh = b.rhr != null ? { v: b.rhr } : Metrics.lastVal(D, 'rhr'), sl = b.sleepH != null ? { v: b.sleepH } : Metrics.lastVal(D, 'sleepH');
    const lost = l ? 89.9 - l[1] : 0, k = (cls, label, val, sub, pct) => `<div class="kpi ${cls}"><small>${label}</small><b>${val}</b><span>${sub}</span><i style="width:${Math.round(Math.max(0, Math.min(1, pct || 0)) * 100)}%"></i></div>`;
    const hide = (D.settings && D.settings.hide) || {};
    const all = [['c1', 'Steps today', r0(b.steps || 0), 'goal ' + r0(stepGoal()), (b.steps || 0) / stepGoal()], ['c2', 'Active kcal', b.kcal != null ? r0(b.kcal) : '--', 'watch', (b.kcal || 0) / 800], ['c3', 'Resting HR', rh ? Math.round(rh.v) : '--', 'bpm', rh ? 0.6 : 0], ['c4', 'Sleep', sl ? f1(sl.v) + ' h' : '--', 'target 7.5 h', sl ? sl.v / 7.5 : 0], ['c5', 'Workout streak', st.workout + ' &#128293;', 'never miss twice', Math.min(1, st.workout / 14)], ['c6', 'Lost so far', f1(lost) + ' kg', 'goal ' + f1(goalKg()) + ' kg', lost / (89.9 - goalKg())]];
    const shown = all.filter(x => !hide[x[0]]); if (!shown.length) return '';
    return `<div class="kpis">${shown.map(x => k(...x)).join('')}</div>`;
  }
  function calendar() {
    const mon = P.addDays(P.mondayOf(TODAY), -35), days = [...Array(49)].map((_, i) => P.addDays(mon, i)), st = Stats.streaks(D, TODAY);
    const done = days.filter(d => dayState(d) === 'done').length, planned = days.filter(d => d >= P.START && d <= TODAY && P.sessionFor(d).type !== 'rest').length;
    return `<div class="card"><h3>Calendar <small>${st.workout}-day streak · ${done} sessions done</small></h3><div class="cal head">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(x => `<span>${x}</span>`).join('')}</div>
      <div class="cal">${days.map(d => { const s = dayState(d); return `<button class="cd ${s} ${d === view ? 'sel' : ''}" data-act="goto" data-d="${d}" title="${esc(nice(d) + ' · ' + P.sessionFor(d).title)}"><b>${+d.slice(8)}</b><em>${STATE_ICON[s]}</em></button>`; }).join('')}</div>
      <div class="legend"><span><i style="background:#7FB58A"></i>Done</span><span><i style="background:#E2672B"></i>Missed</span><span><i style="background:#F2A65A"></i>Today</span><span><i style="background:#7FA3B8"></i>Rest</span><span><i style="background:rgba(255,255,255,.18)"></i>Planned</span></div></div>`;
  }
  function weekCard() {
    const mon = P.mondayOf(TODAY), days = [...Array(7)].map((_, i) => P.addDays(mon, i));
    return `<div class="card"><h3>This week <small>${shortNice(mon)} to ${shortNice(days[6])}</small></h3>${days.map(d => { const q = P.sessionFor(d), s = dayState(d), n = q.items.length; return `<button class="wrow ${s} ${d === view ? 'sel' : ''}" data-act="goto" data-d="${d}"><span class="wd">${q.dayName.slice(0, 3)}<b>${+d.slice(8)}</b></span><span class="wt"><b>${esc(q.title)}</b><small>${esc(q.time || '')}${q.type === 'rest' ? '' : ' · ' + n + ' blocks'}</small></span><span class="wst">${STATE_ICON[s] || ''}</span></button>`; }).join('')}</div>`;
  }
  const MANTRA = `<div class="mantra"><button class="mhide" data-act="quote-hide" aria-label="Hide quote" title="Hide quote">&times;</button><div class="mq">&ldquo;</div><p class="mta" lang="ta">இந்த உலகமே உன்னை எதிர்த்தாலும்... எல்லா சூழ்நிலையும் உனக்கு எதிராக மாறினாலும்... நீ தோத்துட்ட, தோத்துட்டன்னு உன் முன்னாடி நின்னு பல குரல் அலறினாலும்... நீயா ஒத்துக்குற வரைக்கும், எவனாலும், எங்கேயும், எப்போதும் உன்னை ஜெயிக்க முடியாது.</p><p class="men">Never ever give up.</p><div class="mby">&mdash; Ajith Kumar</div></div>`;
  const greeting = () => { const h = sgNow().h; return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };
  const BUILD = '2026-12-03.5';
  function syncBanner() {
    if (Sync.user) return '';
    return `<form class="card syncban" data-form="sync-banner" autocomplete="on"><h3>Cloud sync is OFF on this device <small>build ${BUILD}</small></h3><p class="note" style="margin:0 0 10px">Your phone, iPad and laptop only show the same data once each one is signed in here. Use the same email and password everywhere.</p><div class="row"><input id="bEmail" type="email" name="email" autocomplete="username" aria-label="Cloud sync email" placeholder="Email" value="devadd2105@gmail.com"><input id="bPass" type="password" name="password" autocomplete="current-password" aria-label="Cloud sync password" placeholder="Password"></div><div class="row" style="margin-top:10px"><button class="btn" type="submit">Turn on sync</button></div><p id="bMsg" class="note" style="margin:8px 0 0"></p></form>`;
  }
  document.addEventListener('submit', async e => {
    if (!e.target.matches('[data-form="sync-banner"]')) return; e.preventDefault();
    const m = $('#bMsg'), em = $('#bEmail').value.trim(), pw = $('#bPass').value;
    if (!em || !pw) { m.textContent = 'Enter your email and password.'; return; }
    m.textContent = 'Signing in...';
    try { await Sync.signIn(em, pw); m.textContent = 'Syncing...'; await Sync.sync(); toast('Cloud sync is on'); render(); }
    catch (err) { m.textContent = 'Could not sign in: ' + err.message + '. Use the email and password you made for Cloud sync (not the unlock password).'; }
  });
  function briefing() {
    const sess = P.sessionFor(view), dn = D.done[view] || {}, ft = Stats.foodTotals(D.food, view), b = D.body[view] || {}, water = D.water[view] || 0;
    const prog = Stats.sessionProgress(D, view), kt = kcalTarget();
    const parts = [['Workout', prog, Math.round(prog * 100) + '%', '#E2672B'], ['Protein', ft.protein / P.PROTEIN, r0(ft.protein) + ' / ' + P.PROTEIN + ' g', '#F2A65A'], ['Water', water / P.WATER, (water / 1000).toFixed(1) + ' / 3 L', '#7FA3B8'], ['Steps', (b.steps || 0) / 10000, r0(b.steps || 0) + ' / ' + r0(stepGoal()), '#7FB58A']];
    const rest = sess.type === 'rest';
    const score = Math.round(100 * parts.filter((x, i) => !(rest && i === 0)).reduce((a, x) => a + Math.min(1, x[1] || 0), 0) / (rest ? 3 : 4));
    const undone = sess.items.filter(it => !(dn[it.id] || dn._all));
    let next;
    if (!rest && undone.length) next = ['Up next', esc(undone[0].name), sess.time + ' · ' + undone.length + ' of ' + sess.items.length + ' blocks left'];
    else if (ft.protein < P.PROTEIN * 0.9) next = ['Next', 'Eat ' + r0(P.PROTEIN - ft.protein) + ' g more protein', 'Tap a food in the Protein card'];
    else if (water < P.WATER) next = ['Next', 'Drink ' + ((P.WATER - water) / 1000).toFixed(1) + ' L more water', 'Tap +250 ml in the Today card'];
    else next = ['Done', 'Everything planned is ticked', 'Rest, eat well, sleep early'];
    const l = Stats.latest(D.weights), cur = l ? l[1] : 89.9, togo = Math.max(0, cur - goalKg()), days = Math.max(0, P.diffDays(TODAY, P.GOAL));
    const R = 46, C = 2 * Math.PI * R;
    const bars = parts.map(x => `<div class="bp"><div class="bpl"><span>${x[0]}</span><b>${x[2]}</b></div><div class="bpb"><i style="width:${Math.round(100 * Math.min(1, x[1] || 0))}%;background:${x[3]}"></i></div></div>`).join('');
    return `<div class="card brief"><div class="greet"><b>${greeting()}, ${esc(myName())}</b><span>${esc(nice(view))}</span></div><div class="bscore"><svg viewBox="0 0 110 110" aria-hidden="true"><circle cx="55" cy="55" r="${R}" fill="none" stroke="rgba(244,237,224,.1)" stroke-width="10"/><circle cx="55" cy="55" r="${R}" fill="none" stroke="#E2672B" stroke-width="10" stroke-linecap="round" stroke-dasharray="${C * score / 100} ${C}" transform="rotate(-90 55 55)"/></svg><div class="bsv"><b>${score}</b><small>day score</small></div></div>
      <div class="bmid"><div class="bnext"><small>${next[0]}</small><b>${next[1]}</b><span>${next[2]}</span></div><div class="bbars">${bars}</div></div>
      <div class="qa"><button class="chip" data-act="qa" data-to="food">+ Meal</button><button class="chip" data-act="qa" data-to="weight">+ Weight</button><button class="chip" data-act="qa" data-to="body">+ Fitness test</button><button class="chip" data-act="qa" data-to="body">+ Sleep / body</button></div><div class="bfacts"><div><b>${days}</b><small>days to 15 Mar</small></div><div><b>${f1(togo)}</b><small>kg to ${f1(goalKg())}</small></div><div><b>${f1(P.targetFor(view))}</b><small>plan kg today</small></div></div></div>`;
  }
  const PROTEIN_FOODS = [['Egg', 1, 70, 6], ['2 eggs', 1, 140, 12], ['Chicken breast 100 g', 1, 165, 31], ['Fish fillet 100 g', 1, 130, 22], ['Whey scoop', 1, 120, 24], ['Greek yogurt 170 g', 1, 100, 17], ['Tofu 100 g', 1, 76, 8], ['Tuna can', 1, 110, 25], ['Milk 250 ml', 1, 150, 8], ['Dhal cup', 1, 230, 12]];
  function proteinCard(ft) {
    const left = Math.max(0, P.PROTEIN - ft.protein), per = Math.round(P.PROTEIN / 4);
    const chips = PROTEIN_FOODS.map((f, i) => `<button class="chip" data-act="pfood" data-i="${i}">+ ${f[0]} <small>${f[3]} g</small></button>`).join('');
    const meals = D.meals.slice(0, 6).map((m, i) => `<button class="chip" data-act="meal" data-i="${i}">${esc(m.name)} <small>${r0(m.protein || 0)} g</small></button>`).join('');
    return `<div class="card"><h3>Protein <small>${r0(ft.protein)} / ${P.PROTEIN} g</small></h3><div class="pbar"><i style="width:${Math.min(100, Math.round(100 * ft.protein / P.PROTEIN))}%;background:linear-gradient(90deg,#7FB58A,#7FA3B8)"></i></div>
      <p class="note" style="margin:8px 0">${left ? r0(left) + ' g to go. Aim for about ' + per + ' g at each of 4 meals.' : 'Protein target reached. Nice.'} Tap to log, amounts are typical servings.</p><div class="chips">${chips}${meals}</div>
      <p class="note" style="margin-top:8px">No label? Palm of cooked chicken or fish is about 25-30 g, one egg 6 g. Packaged food shows protein per serving on the back. Use Food for photos and custom items.</p></div>`;
  }

  // ================= TODAY =================
  function exBlock(item) {
    const sug = Progression.suggest(D, item, view), sets = (D.sets[view] || {})[item.name] || [], n = Math.max(item.sets, sets.length);
    const done = Stats.itemDone(D, view, item), t = item.type, ex = esc(item.name);
    const tgt = t === 'w' ? `${item.sets} × ${item.reps} @ ${sug.w != null ? sug.w + ' kg' : 'choose weight'}` : t === 'time' ? `${item.sets} × ${sug.r} sec` : `${item.sets} × ${sug.r || item.reps}`;
    let rows = '';
    for (let i = 0; i < n; i++) {
      const s = sets[i] || {}, on = s.d ? 'on' : '';
      rows += t === 'w' ? `<div class="srow"><span>Set ${i + 1}</span><input type="number" inputmode="decimal" step="0.5" placeholder="${sug.w ?? 'kg'}" value="${s.w ?? ''}" data-change="set" data-n="${ex}" data-i="${i}" data-k="w" aria-label="Weight kg"><input type="number" inputmode="numeric" placeholder="${sug.r}" value="${s.r ?? ''}" data-change="set" data-n="${ex}" data-i="${i}" data-k="r" aria-label="Reps"><button class="sck ${on}" data-act="set-ck" data-n="${ex}" data-i="${i}" aria-label="Done">&#10003;</button></div>`
        : `<div class="srow t"><span>Set ${i + 1}</span><input type="number" inputmode="numeric" placeholder="${sug.r}" value="${s.r ?? ''}" data-change="set" data-n="${ex}" data-i="${i}" data-k="r" aria-label="${t === 'time' ? 'Seconds' : 'Reps'}"><button class="sck ${on}" data-act="set-ck" data-n="${ex}" data-i="${i}" aria-label="Done">&#10003;</button></div>`;
    }
    const vol = Progression.volume(sets.filter(s => s.d));
    const prior = Progression.liftHistory(D, item.name).filter(h => h.date < view), best = prior.length ? Math.max(...prior.map(h => h.e1rm)) : 0, today1 = sets.filter(x => x.d && x.w > 0).map(Progression.e1rm), isPR = t === 'w' && today1.length && prior.length && Math.max(...today1) > best + 0.01;
    let next = ''; if (done && (t === 'w' || t === 'bw' || t === 'time')) { const nx = Progression.suggest(D, item, P.addDays(view, 1)); next = `<div class="next">Next time: ${t === 'w' && nx.w != null ? nx.w + ' kg × ' + nx.r : t === 'time' ? nx.r + ' sec' : nx.r + ' reps'}. ${esc(nx.reason)}</div>`; }
    return `<div class="exc ${done ? 'done' : ''}" data-ex="${ex}"><div class="exh"><button class="ck ${done ? 'on' : ''}" data-act="ex-toggle" data-n="${ex}" aria-label="Complete exercise">&#10003;</button><div class="nm"><b>${ex}${isPR ? ' <span class="pr">PR</span>' : ''}</b><div class="tgt">${tgt}</div></div></div><div class="why">${esc(sug.reason)}</div>${rows}<div class="exf"><button class="mini" data-act="set-add" data-n="${ex}">+ Set</button><button class="mini" data-act="set-rm" data-n="${ex}">− Set</button><span class="vol">${t === 'w' ? 'Volume ' + r0(vol) + ' kg' : ''}</span></div>${next}</div>`;
  }
  function sessionBlocks() {
    const s = P.sessionFor(view), dn = D.done[view] || {};
    const items = s.items.map(it => {
      if (it.type === 'w' || it.type === 'bw' || it.type === 'time') return exBlock(it);
      const note = /km|m at|min|trial|walk|stair/i.test(it.name) && it.sets === 1;
      return `<div class="item ${dn[it.id] || dn._all ? 'done' : ''}"><button class="ck ${dn[it.id] || dn._all ? 'on' : ''}" data-act="tick" data-id="${it.id}" aria-label="Done">&#10003;</button><div class="nm"><b>${esc(it.name)}</b><small>${it.sets > 1 ? it.sets + ' × ' : ''}${esc(it.reps || '')}</small></div>${note ? `<input class="act" placeholder="Actual" value="${esc((D.notes[view] || {})[it.id] || '')}" data-change="note" data-id="${it.id}">` : ''}</div>`;
    }).join('');
    return items;
  }
  function renderToday() {
    const s = P.sessionFor(view), dn = D.done[view] || {}, wl = P.weekLabel(view), prog = Stats.sessionProgress(D, view), complete = Stats.sessionComplete(D, view);
    const water = D.water[view] || 0, ft = Stats.foodTotals(D.food, view), body = D.body[view] || {}, kt = kcalTarget(), st = Stats.streaks(D, TODAY), tgt = P.targetFor(view);
    const bu = Metrics.burn(D, view), has = (D.food[view] || []).length > 0;
    const items = sessionBlocks();
    const results = D.results[view] || {};
    const resultBox = (s.trial || s.tests) ? `<div class="card"><h3>Record results</h3><div class="row">${s.trial ? `<input placeholder="2.4 km time (m:ss)" value="${esc(results.tt || '')}" data-change="res" data-k="tt">` : `<input type="number" inputmode="numeric" placeholder="Push-ups (1 min)" value="${results.pushups || ''}" data-change="res" data-k="pushups"><input type="number" inputmode="numeric" placeholder="Sit-ups (1 min)" value="${results.situps || ''}" data-change="res" data-k="situps">`}</div></div>` : '';
    const waistBox = (P.dow(view) === 0 || view === P.GOAL) ? `<div class="card"><h3>Weekly measurement</h3><input type="number" inputmode="decimal" step="0.5" placeholder="Waist at belly button (cm)" value="${body.waist || ''}" data-change="body" data-k="waist"></div>` : '';
    const wd = D.weights[view], prev = D.weights[P.addDays(view, -1)];
    const dlt = wd != null && prev != null ? wd - prev : null;
    return `
    <div class="card hero"><div><span class="tag ${s.type === 'test' ? 'red' : ''}">${esc(s.dayName)}</span>${wl ? `<span class="tag">${wl[0]}</span>` : ''}<span class="tag">${esc(s.time)}</span></div>
      <h2>${esc(s.title)}</h2><div class="sub">${s.note ? esc(s.note) : 'Tick every set. Targets update from what you actually lift.'}</div><div class="quote">&ldquo;${esc(quoteOf(view))}&rdquo;</div>
      <div class="pbar"><i style="width:${Math.round(prog * 100)}%"></i></div>
      <div class="row"><span class="note">${Math.round(prog * 100)}% of the session done</span><button class="btn fix ${complete ? 'alt' : 'gold'}" data-act="session-done">${complete ? 'Undo session' : 'Finish all as planned'}</button></div></div>
    <div class="grid two" style="margin-top:14px">
      <div class="col"><div class="card"><h3>Workout <small>${s.items.length} blocks</small></h3>${items}</div>${resultBox}${weekCard()}</div>
      <div class="col">
        <div class="card"><h3>Body weight <small>${wd != null ? 'logged' : 'not logged yet'}</small></h3>
          <div class="row"><input id="wIn" class="bigin" type="number" inputmode="decimal" step="0.1" placeholder="--.-" value="${wd ?? ''}"><button class="btn fix" data-act="save-weight">Save</button></div>
          <div class="note" style="margin-top:8px">${view < P.START ? 'Start 89.9 kg · goal 70 kg by mid-May' : 'Plan target today ' + f1(tgt) + ' kg · goal 70 kg'}${dlt != null ? ` · ${dlt <= 0 ? '' : '+'}${f1(dlt)} kg vs yesterday` : ''}${wd != null ? ` · <span class="${wd - tgt <= 0.6 ? 'good' : 'warn'}">${wd - tgt <= 0.6 ? 'on track' : 'above plan'}</span>` : ''}</div></div>
        <div class="card"><h3>Today</h3><div class="rings">${ring(water / P.WATER, '#7FA3B8', (water / 1000).toFixed(2) + ' L', 'Water')}${ring(ft.kcal / kt, '#F2A65A', r0(ft.kcal), 'of ' + kt + ' kcal')}${ring(ft.protein / P.PROTEIN, '#7FB58A', r0(ft.protein) + ' g', 'Protein')}${ring((body.steps || 0) / 10000, '#E2672B', r0(body.steps || 0), 'Steps')}</div>
          <div class="chips" style="margin-top:12px"><button class="chip" data-act="water" data-ml="250">+250 ml</button><button class="chip" data-act="water" data-ml="500">+500 ml</button><button class="chip" data-act="water" data-ml="750">+750 ml</button><button class="chip" data-act="water" data-ml="-250">-250</button></div></div>
        ${proteinCard(ft)}
        <div class="card"><h3>Energy <small>${bu ? (bu.src === 'watch' ? 'from your watch' : 'estimated') : ''}</small></h3><div class="tiles three">${tile('In', has ? r0(ft.kcal) : '--', 'kcal')}${tile('Out', bu ? r0(bu.total) : '--', 'kcal')}${tile('Deficit', has && bu ? r0(bu.total - ft.kcal) : '--', 'kcal', has && bu ? (bu.total - ft.kcal >= 0 ? 'good' : 'bad') : '')}</div></div>
        ${waistBox}
        <div class="card"><h3>Streaks</h3><div class="streaks"><div class="streak"><b>${st.workout}</b><small>Workout</small></div><div class="streak"><b>${st.water}</b><small>Water 3 L</small></div><div class="streak"><b>${st.food}</b><small>Food</small></div><div class="streak"><b>${st.weigh}</b><small>Weigh-in</small></div></div></div>
      </div></div>`;
  }

  // ================= PERSONAL SETTINGS =================
  const goalKg = () => { const g = +D.settings.goalKg; return g >= 40 && g < 89 ? g : 70; };
  const myName = () => (D.settings.name || 'Devadarshan').trim() || 'Devadarshan';
  const stepGoal = () => { const g = +D.settings.stepGoal; return g >= 1000 && g <= 50000 ? g : 10000; };
  const uid = () => 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  // confirmation dialog (promise based, keyboard friendly)
  function ask(msg, okLabel = 'Delete') {
    return new Promise(res => {
      const o = document.createElement('div'); o.className = 'modal';
      o.innerHTML = `<div class="mbox" role="alertdialog" aria-modal="true" aria-label="Confirm"><p>${esc(msg)}</p><div class="row"><button class="btn alt" data-r="0">Cancel</button><button class="btn" data-r="1">${esc(okLabel)}</button></div></div>`;
      const done = v => { o.remove(); document.removeEventListener('keydown', key); res(v); };
      const key = e => { if (e.key === 'Escape') done(false); };
      o.addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (b) done(b.dataset.r === '1'); else if (e.target === o) done(false); });
      document.addEventListener('keydown', key); document.body.appendChild(o); o.querySelector('[data-r="1"]').focus();
    });
  }

  // ================= FITNESS TESTS =================
  let tform = null; // 'run' | 'reps' | null
  const ttSec = t => { const m = /^\s*(\d{1,2}):([0-5]\d)\s*$/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : null; };
  const mmss = sec => sec == null || isNaN(sec) ? '--' : Math.floor(Math.round(sec) / 60) + ':' + String(Math.round(sec) % 60).padStart(2, '0');
  const kmh = sec => 2.4 / (sec / 3600);
  function testsCard() {
    const R = D.results || {}, runs = Object.keys(R).filter(d => ttSec(R[d].tt) != null).sort(), reps = Object.keys(R).filter(d => R[d].pushups || R[d].situps).sort();
    const secs = runs.map(d => ttSec(R[d].tt)), best = secs.length ? Math.min(...secs) : null, last = secs.length ? secs[secs.length - 1] : null;
    const gain = secs.length > 1 ? secs[0] - last : null;
    const lastP = reps.filter(d => R[d].pushups).map(d => R[d].pushups).pop(), lastS = reps.filter(d => R[d].situps).map(d => R[d].situps).pop();
    const form = tform === 'run'
      ? `<div class="tform"><div class="row"><div><label>Date</label><input id="tfDate" type="date" value="${TODAY}" max="${TODAY}" min="${P.START}"></div><div><label>2.4 km time (m:ss)</label><input id="tfTime" placeholder="e.g. 12:45" inputmode="numeric" maxlength="5"></div></div><div class="row" style="margin-top:8px"><button class="btn" data-act="t-save">Save time</button><button class="btn alt" data-act="t-close">Cancel</button></div></div>`
      : tform === 'reps'
        ? `<div class="tform"><div class="row"><div><label>Date</label><input id="tfDate" type="date" value="${TODAY}" max="${TODAY}" min="${P.START}"></div><div><label>Push-ups (1 min)</label><input id="tfPush" type="number" inputmode="numeric" min="0" max="200"></div><div><label>Sit-ups (1 min)</label><input id="tfSit" type="number" inputmode="numeric" min="0" max="200"></div></div><div class="row" style="margin-top:8px"><button class="btn" data-act="t-save">Save reps</button><button class="btn alt" data-act="t-close">Cancel</button></div></div>`
        : '';
    const log = [...runs.map(d => ({ d, k: 'tt', txt: '2.4 km ' + R[d].tt + ' &middot; ' + f1(kmh(ttSec(R[d].tt))) + ' km/h' })), ...reps.map(d => ({ d, k: 'reps', txt: 'Push-ups ' + (R[d].pushups || '--') + ' &middot; Sit-ups ' + (R[d].situps || '--') }))].sort((x, y) => y.d.localeCompare(x.d)).slice(0, 6)
      .map(e => `<div class="kv"><span>${shortNice(e.d)}</span><b>${e.txt}</b><button class="x" aria-label="Delete entry" data-act="t-del" data-d="${e.d}" data-k="${e.k}">&times;</button></div>`).join('');
    return `<div class="card tcard"><h3>Fitness tests <small>log any time</small></h3>
      <div class="row tbtn"><button class="btn" data-act="t-open" data-f="run">+ 2.4 km time</button><button class="btn alt" data-act="t-open" data-f="reps">+ Push-ups / sit-ups</button></div>${form}
      <div class="tiles four" style="margin-top:10px">${tile('Best 2.4 km', best != null ? mmss(best) : '--', best != null ? f1(kmh(best)) + ' km/h' : 'not logged')}${tile('Latest', last != null ? mmss(last) : '--', gain != null ? (gain >= 0 ? mmss(gain) + ' faster' : mmss(-gain) + ' slower') + ' vs first' : '')}${tile('Push-ups', lastP || '--', '1 min')}${tile('Sit-ups', lastS || '--', '1 min')}</div>
      ${log ? `<div style="margin-top:8px">${log}</div>` : '<div class="note" style="margin-top:8px">Nothing logged yet. Tap a button above to add your first result.</div>'}</div>`;
  }
  function testGraphs() {
    const R = D.results || {}, runs = Object.keys(R).filter(d => ttSec(R[d].tt) != null).sort(), reps = Object.keys(R).filter(d => R[d].pushups || R[d].situps).sort();
    const rl = runs.map(shortNice), secs = runs.map(d => ttSec(R[d].tt)), pl = reps.map(shortNice);
    const mins = secs.map(x => x / 60);
    return `<div class="grid eq" style="margin-top:14px">
      <div class="card"><h3>2.4 km time <small>m:ss, lower is better</small></h3>${Charts.chart({ labels: rl, lines: [{ name: 'Time', color: '#E2672B', values: mins, dots: true }], h: 190, half: true, fmt: v => mmss(v * 60), yMin: mins.length ? Math.max(0, Math.floor(Math.min(...mins) - 1)) : 0, emptyMsg: 'Log a 2.4 km time to see this graph' })}</div>
      <div class="card"><h3>Average speed <small>km/h</small></h3>${Charts.chart({ labels: rl, lines: [{ name: 'Speed', color: '#F2A65A', values: secs.map(x => Math.round(kmh(x) * 100) / 100), dots: true }], h: 190, half: true, yMin: secs.length ? Math.max(0, Math.floor(Math.min(...secs.map(kmh)) - 1)) : 0, emptyMsg: 'Speed appears once you log a time' })}</div></div>
    <div class="grid eq" style="margin-top:14px">
      <div class="card"><h3>Pace <small>min per km</small></h3>${Charts.chart({ labels: rl, lines: [{ name: 'Pace', color: '#E2672B', values: secs.map(x => x / 2.4 / 60), dots: true }], h: 190, half: true, fmt: v => mmss(v * 60), yMin: secs.length ? Math.max(0, Math.floor(Math.min(...secs) / 2.4 / 60 - 1)) : 0, emptyMsg: 'Pace appears once you log a time' })}</div>
      <div class="card"><h3>Push-ups and sit-ups <small>reps in 1 min</small></h3>${Charts.chart({ labels: pl, lines: [{ name: 'Push-ups', color: '#E2672B', values: reps.map(d => R[d].pushups || null), dots: true }, { name: 'Sit-ups', color: '#F2A65A', values: reps.map(d => R[d].situps || null), dots: true }], h: 190, half: true, emptyMsg: 'Log reps to see this graph' })}</div></div>`;
  }

  // ================= CONSISTENCY MAP + ARCHIVE =================
  const STATE_NAME = { done: 'Session done', rest: 'Rest day', missed: 'Missed', today: 'Today', plan: 'Planned', pre: 'Before plan' };
  function yearCard() {
    const start = P.mondayOf(P.START);
    let done = 0, planned = 0, longest = 0, run = 0;
    const cells = [...Array(371)].map((_, i) => {
      const d = P.addDays(start, i), st = dayState(d);
      if (d >= P.START && d <= TODAY) { if (st === 'done') { done++; run++; longest = Math.max(longest, run); } else if (st === 'missed') run = 0; if (P.sessionFor(d).type !== 'rest') planned++; }
      return `<i class="ym ${st}" data-tip="${esc(nice(d) + ' · ' + STATE_NAME[st])}"></i>`;
    }).join('');
    return `<div class="card" style="margin-top:14px"><h3>Consistency map <small>plan year · ${done} sessions done${planned ? ' of ' + planned + ' planned' : ''} · longest run ${longest}</small></h3>
      <div id="ymap" class="ymap" tabindex="0" aria-label="Year heatmap of training days">${cells}</div>
      <div class="legend"><span><i class="ym done" style="display:inline-block"></i> Done</span><span><i class="ym missed" style="display:inline-block"></i> Missed</span><span><i class="ym rest" style="display:inline-block"></i> Rest</span><span><i class="ym plan" style="display:inline-block"></i> Planned</span></div></div>`;
  }
  let aq = '';
  function archiveItems() {
    const items = [];
    Progression.loggedLifts(D).forEach(n => { let best = 0; Progression.liftHistory(D, n).forEach(h => { if (best > 0 && h.e1rm > best + 0.01) items.push({ date: h.date, kind: 'PR', title: n + ': new estimated 1RM ' + f1(h.e1rm) + ' kg', sub: 'Top set ' + h.top + ' kg' }); best = Math.max(best, h.e1rm); }); });
    const ws = Stats.sortedWeights(D.weights).filter(([, k]) => k != null && k > 0);
    [1, 2.5, 5, 7.5, 10, 15].forEach(t => { const hit = ws.find(([, k]) => 89.9 - k >= t); if (hit) items.push({ date: hit[0], kind: 'Weight', title: 'Down ' + t + ' kg from the start', sub: f1(hit[1]) + ' kg that day' }); });
    let n = 0, run = 0; const marks = { s: [1, 10, 25, 50, 75, 100], r: [3, 7, 14, 30, 60] };
    for (let d = P.START; d <= TODAY; d = P.addDays(d, 1)) { const st = dayState(d); if (st === 'done') { n++; run++; if (marks.s.includes(n)) items.push({ date: d, kind: 'Training', title: n === 1 ? 'First session completed' : n + ' sessions completed' }); if (marks.r.includes(run)) items.push({ date: d, kind: 'Streak', title: run + ' sessions in a row without a miss' }); } else if (st === 'missed') run = 0; }
    Object.values(D.milestones || {}).filter(m => !m.del && m.date).forEach(m => items.push({ date: m.date, kind: 'Milestone', title: m.title, sub: m.note, id: m.id }));
    return items.sort((a, b) => b.date.localeCompare(a.date));
  }
  function archiveCard() {
    const all = archiveItems(), list = all.filter(x => !aq || (x.title + ' ' + (x.sub || '') + ' ' + x.kind).toLowerCase().includes(aq.toLowerCase()));
    const rows = list.map(x => `<div class="arow"><span class="adot"></span><div class="at"><b>${esc(x.title)}</b><small>${esc(nice(x.date))} · ${esc(x.kind)}${x.sub ? ' · ' + esc(x.sub) : ''}</small></div>${x.id ? `<button class="mini" data-act="m-del" data-id="${x.id}" aria-label="Delete milestone">Delete</button>` : ''}</div>`).join('');
    return `<div class="card" style="margin-top:14px"><h3>Archive <small>${all.length} achievements, calculated from your records</small></h3>
      <div class="row"><input id="aSearch" type="search" aria-label="Search archive" placeholder="Search records and milestones" value="${esc(aq)}" data-change="aq"></div>
      <div style="margin-top:10px">${rows || '<div class="empty" style="height:90px;text-align:center;padding:10px">Personal records, weight milestones and streaks appear here automatically as you log. Add your own below.</div>'}</div>
      <div class="fields" style="margin-top:12px"><div><label for="mTitle">Milestone</label><input id="mTitle" maxlength="120" placeholder="e.g. First 2.4 km under 12 min"></div><div><label for="mDate">Date</label><input id="mDate" type="date" value="${view}"></div><div><label for="mNote">Note (optional)</label><input id="mNote" maxlength="200"></div></div>
      <button class="btn alt" style="margin-top:10px" data-act="m-add">Save to archive</button></div>`;
  }
  function personalCard() {
    const S = D.settings;
    return `<div class="card"><h3>Personal <small>shown across the app</small></h3><div class="fields"><div><label for="pName">Display name</label><input id="pName" maxlength="40" value="${esc(S.name || '')}" placeholder="Devadarshan"></div><div><label for="pGoal">Goal weight (kg)</label><input id="pGoal" type="number" inputmode="decimal" min="40" max="88" step="0.5" value="${goalKg()}"></div><div><label for="pSteps">Daily steps goal</label><input id="pSteps" type="number" inputmode="numeric" min="1000" max="50000" step="500" value="${stepGoal()}"></div></div><button class="btn alt" style="margin-top:10px" data-act="save-person">Save personal settings</button><div class="row" style="margin-top:14px;align-items:center"><span class="avatar big"></span><div style="flex:1"><label for="pPhoto">Profile photo</label><input id="pPhoto" type="file" accept="image/*" data-change="photo"></div>${S.photo ? '<button class="btn alt" data-act="photo-del">Remove</button>' : ''}</div><h3 style="margin-top:16px">Dashboard metrics <small>untick to hide</small></h3><div class="chips">${Object.keys(Object.assign({ quote: 'Motivation quote' }, KPI_NAMES)).map(k => { const NM = Object.assign({ quote: 'Motivation quote' }, KPI_NAMES); return `<label class="chip ${(S.hide || {})[k] ? '' : 'on'}"><input type="checkbox" data-change="hidek" data-k="${k}" ${(S.hide || {})[k] ? '' : 'checked'}> ${NM[k]}</label>`; }).join('')}</div></div>`;
  }

  // ================= WORKOUT =================
  let libQ = '', restEnd = 0, restLen = 0;
  const fmtDur = ms => { const m = Math.floor(ms / 60000), h = Math.floor(m / 60); return h ? h + 'h ' + (m % 60) + 'm' : m + ' min'; };
  let _lib = null;
  function library() {
    if (_lib) return _lib; const m = {};
    for (let d = P.START, n = 0; n < 130; d = P.addDays(d, 1), n++) P.sessionFor(d).items.forEach(it => { if (it.type === 'w' || it.type === 'bw' || it.type === 'time') m[it.name] = m[it.name] || { name: it.name, type: it.type, sets: it.sets, reps: it.reps }; });
    return (_lib = Object.values(m));
  }
  function dayVolume(d) { let v = 0, n = 0; Object.values(D.sets[d] || {}).forEach(a => { v += Progression.volume(a); n += a.filter(x => x.d).length; }); return { v: Math.round(v), n }; }
  function renderWorkout() {
    const s = P.sessionFor(view), prog = Stats.sessionProgress(D, view), complete = Stats.sessionComplete(D, view), rest = s.type === 'rest';
    const ss = (D.sessions || {})[view] || {}, running = ss.start && !ss.end;
    const R = 44, C = 2 * Math.PI * R, pct = Math.round(prog * 100);
    const planned = new Set(s.items.map(i => i.name)), extra = Object.keys(D.sets[view] || {}).filter(n => !planned.has(n) && (D.sets[view][n] || []).length);
    const extraRows = extra.map(n => { const a = D.sets[view][n].filter(x => x.d); return `<div class="item"><div class="nm"><b>${esc(n)}</b><small>${a.length} sets · ${a.map(x => (x.w ? x.w + ' kg × ' : '') + x.r).join(', ')}</small></div><button class="mini" data-act="x-del" data-n="${esc(n)}" aria-label="Remove ${esc(n)}">Remove</button></div>`; }).join('');
    const tplRows = Object.values(D.templates || {}).filter(t => !t.del && t.exs).map(t => `<div class="item"><div class="nm"><b>${esc(t.name)}</b><small>${t.exs.map(x => esc(x.name) + ' ' + x.sets + '\u00d7' + x.reps + (x.w ? ' @' + x.w : '')).join(' · ')}</small></div><button class="btn alt" data-act="tpl-use" data-id="${esc(t.id)}">Add to ${esc(shortNice(view))}</button><button class="mini" data-act="tpl-del" data-id="${esc(t.id)}" aria-label="Delete workout">&times;</button></div>`).join('');
    const known = [...new Set([...library().map(x => x.name), ...Progression.loggedLifts(D)])];
    // week summary
    const mon = P.mondayOf(view); let wDone = 0, wPlan = 0, wSets = 0, wVol = 0;
    for (let k = 0; k < 7; k++) { const d = P.addDays(mon, k); if (d >= P.START && P.sessionFor(d).type !== 'rest') { wPlan++; if (Stats.sessionComplete(D, d)) wDone++; } const dv = dayVolume(d); wSets += dv.n; wVol += dv.v; }
    // history
    const hist = []; for (let d = TODAY, n = 0; d >= P.START && hist.length < 14 && n < 120; d = P.addDays(d, -1), n++) { const q = P.sessionFor(d), dv = dayVolume(d); if (q.type !== 'rest' && (Stats.sessionComplete(D, d) || dv.n)) hist.push({ d, q, dv, t: (D.sessions || {})[d] }); }
    const histRows = hist.map(h => `<button class="wrow ${Stats.sessionComplete(D, h.d) ? 'done' : ''}" data-act="goto-w" data-d="${h.d}"><div class="wd">${esc(P.sessionFor(h.d).dayName.slice(0, 3))}<b>${+h.d.slice(8)}</b></div><div class="wt"><b>${esc(h.q.title)}</b><small>${h.dv.n} sets${h.dv.v ? ' · ' + r0(h.dv.v) + ' kg volume' : ''}${h.t && h.t.end ? ' · ' + fmtDur(h.t.end - h.t.start) : ''}</small></div><div class="wst">${Stats.sessionComplete(D, h.d) ? '&#10003;' : '&middot;'}</div></button>`).join('');
    // library
    const lib = library().filter(x => !libQ || x.name.toLowerCase().includes(libQ.toLowerCase())).map(x => { const h = Progression.liftHistory(D, x.name), last = h[h.length - 1], best = h.length ? Math.max(...h.map(y => y.e1rm)) : 0; return `<tr><td><b>${esc(x.name)}</b><br><span class="note">${x.type === 'w' ? 'Weights' : x.type === 'time' ? 'Timed' : 'Bodyweight'} · ${x.sets} × ${esc(x.reps || '')}</span></td><td>${last ? (last.top ? last.top + ' kg' : '--') : '--'}</td><td>${best ? f1(best) + ' kg' : '--'}</td></tr>`; }).join('');
    const prs = archiveItems().filter(x => x.kind === 'PR').slice(0, 6).map(x => `<div class="arow"><span class="adot"></span><div class="at"><b>${esc(x.title)}</b><small>${esc(nice(x.date))} · ${esc(x.sub || '')}</small></div></div>`).join('');
    return `<div class="card hero wk-hero"><div class="whead"><div><span class="tag">${esc(s.dayName)}</span><span class="tag">${esc(s.time)}</span><h2>${esc(s.title)}</h2><div class="sub">${s.note ? esc(s.note) : (rest ? 'Rest is part of the plan. Walk, stretch, sleep.' : 'Tick every set. Targets update from what you actually lift.')}</div></div>
      <div class="bscore" style="width:92px;height:92px"><svg viewBox="0 0 110 110" aria-hidden="true"><circle cx="55" cy="55" r="${R}" fill="none" stroke="rgba(244,237,224,.1)" stroke-width="10"/><circle cx="55" cy="55" r="${R}" fill="none" stroke="#E2672B" stroke-width="10" stroke-linecap="round" stroke-dasharray="${C * prog} ${C}" transform="rotate(-90 55 55)"/></svg><div class="bsv"><b style="font-size:26px">${pct}%</b><small>done</small></div></div></div>
      ${rest ? '' : `<div class="row" style="margin-top:12px"><div class="clock" id="sessClock" aria-live="off">${running ? fmtDur(Date.now() - ss.start) : ss.end ? fmtDur(ss.end - ss.start) : '0 min'}</div><button class="btn fix ${running ? 'alt' : ''}" data-act="${running ? 'ws-end' : 'ws-start'}">${running ? 'End session' : ss.end ? 'Restart timer' : 'Start session'}</button><button class="btn fix ${complete ? 'alt' : 'gold'}" data-act="session-done">${complete ? 'Undo' : 'Finish all as planned'}</button></div>`}</div>
    <div class="tiles four" style="margin-top:14px">${tile('This week', wDone + ' / ' + wPlan, 'sessions done')}${tile('Sets done', wSets, 'this week')}${tile('Volume', r0(wVol), 'kg lifted this week')}${tile('Streak', Stats.streaks(D, TODAY).workout, 'sessions in a row')}</div>
    <div class="grid two" style="margin-top:14px"><div class="col">
      <div class="card"><h3>${rest ? 'Recovery' : 'Exercises'} <small>${s.items.length} blocks</small></h3>${sessionBlocks()}</div>
      <div class="card"><h3>Session notes</h3><textarea aria-label="Session notes" placeholder="How did it feel? Pain, energy, what to change next time" data-change="note" data-id="_session" style="font-family:inherit;font-size:14px">${esc((D.notes[view] || {})._session || '')}</textarea></div>
      <div class="card"><h3>Add extra exercise <small>counts toward PRs and volume</small></h3>
        <input id="xName" list="xList" aria-label="Exercise name" placeholder="Exercise name" maxlength="60"><datalist id="xList">${known.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
        <div class="fields" style="margin-top:8px"><div><label for="xW">Weight (kg)</label><input id="xW" type="number" inputmode="decimal" step="0.5" min="0" max="500"></div><div><label for="xR">Reps</label><input id="xR" type="number" inputmode="numeric" min="1" max="200"></div><div><label for="xS">Sets</label><input id="xS" type="number" inputmode="numeric" min="1" max="20" value="3"></div></div>
        <button class="btn" style="margin-top:10px" data-act="x-add">Add to today</button>${extraRows ? '<div style="margin-top:10px">' + extraRows + '</div>' : ''}</div>
      <div class="card"><h3>My workouts <small>build your own</small></h3>${tplRows || '<div class="note">No saved workouts yet.</div>'}
        <input id="tName" aria-label="Workout name" placeholder="Workout name, e.g. Arm day" maxlength="50" style="margin-top:10px"><textarea id="tLines" aria-label="Exercises" placeholder="One exercise per line:&#10;Dumbbell curl 3x12 @10&#10;Push-ups 3x15" rows="4" style="margin-top:8px;font-family:inherit;font-size:14px"></textarea>
        <button class="btn" style="margin-top:8px" data-act="tpl-save">Save workout</button></div>
    </div><div class="col">
      <div class="card"><h3>Rest timer <small id="restLbl">${restEnd > Date.now() ? '' : 'tap to start'}</small></h3><div class="rest" id="restClock">${restEnd > Date.now() ? Math.ceil((restEnd - Date.now()) / 1000) + 's' : '--'}</div><div class="chips" style="justify-content:center;margin-top:8px">${[30, 60, 90, 120, 180].map(n => `<button class="chip" data-act="rest" data-n="${n}">${n < 60 ? n + 's' : n / 60 + ' min'}</button>`).join('')}<button class="chip" data-act="rest" data-n="0">Stop</button></div><p class="note" style="margin:8px 0 0">Between sets: about 60-90 s for most lifts, 2-3 min for the heaviest.</p></div>
      <div class="card"><h3>Recent sessions</h3>${histRows || '<div class="empty" style="height:90px;text-align:center;padding:10px">Completed sessions show up here with sets, volume and time.</div>'}</div>
      <div class="card"><h3>Personal records</h3>${prs || '<div class="empty" style="height:80px;text-align:center;padding:10px">A PR appears when your estimated 1RM beats your earlier best. Log two sessions of a lift to start.</div>'}</div>
      <div class="card"><h3>Exercise library</h3><input type="search" aria-label="Search exercises" placeholder="Search exercises" value="${esc(libQ)}" data-change="libq"><table style="margin-top:8px"><tr><th>Exercise</th><th>Last top</th><th>Best 1RM</th></tr>${lib || '<tr><td colspan="3" class="note">No match</td></tr>'}</table></div>
    </div></div>`;
  }

  // ================= WEIGHT =================
  function renderWeight() {
    const l = Stats.latest(D.weights), a7 = Stats.avgWeight(D.weights, TODAY), pr = Stats.projection(D.weights, TODAY, 70);
    const t = P.targetFor(TODAY), lost = l ? 89.9 - l[1] : 0, wr = Stats.weeklyReport(D, view), diff = a7 != null ? a7 - t : null;
    const pts = Stats.sortedWeights(D.weights).filter(([d]) => d >= P.START), ma = Stats.movingAvgSeries(D.weights).filter(([d]) => d >= P.START);
    const rows = Stats.sortedWeights(D.weights).slice(-14).reverse().map(([d, k]) => `<div class="foodrow"><span>${nice(d)}</span><span><b>${f1(k)} kg</b> <button data-act="del-weight" data-d="${d}" aria-label="Delete">&times;</button></span></div>`).join('') || '<div class="note">No entries yet. Log your first weigh-in.</div>';
    return `<div class="card"><h3>Weight vs target <small>${l ? 'latest ' + f1(l[1]) + ' kg' : ''}</small></h3>${Charts.weightChart(P, pts, ma, TODAY)}</div>
    <div class="grid eq" style="margin-top:14px">
      <div class="col"><div class="card"><h3>Log weight for ${shortNice(view)}</h3><div class="row"><input id="wIn" class="bigin" type="number" inputmode="decimal" step="0.1" placeholder="--.-" value="${D.weights[view] ?? ''}"><button class="btn fix" data-act="save-weight">Save</button></div></div>
        <div class="card"><h3>Status</h3>
          <div class="kv"><span>Latest</span><b>${l ? f1(l[1]) + ' kg (' + shortNice(l[0]) + ')' : '--'}</b></div>
          <div class="kv"><span>7-day average</span><b>${f1(a7)} kg</b></div>
          <div class="kv"><span>Target today</span><b>${f1(t)} kg</b></div>
          <div class="kv"><span>Versus target</span><b class="${diff == null ? '' : diff <= 0.6 ? 'good' : diff <= 1.5 ? 'warn' : 'bad'}">${diff == null ? '--' : (diff > 0 ? '+' : '') + f1(diff) + ' kg ' + (diff <= 0.6 ? '(on track)' : '(behind)')}</b></div>
          <div class="kv"><span>Lost so far</span><b class="good">${f1(lost)} kg</b></div>
          <div class="kv"><span>Pace (last 3 weeks)</span><b>${pr && pr.perWeek ? f1(pr.perWeek) + ' kg/week' : 'needs 4+ entries'}</b></div>
          <div class="kv"><span>Projected 70 kg</span><b>${pr && pr.date ? nice(pr.date) : '--'}</b></div></div></div>
      <div class="col"><div class="card"><h3>Weekly report <small>7 days to ${shortNice(view)}</small></h3>
          <div class="kv"><span>Average weight</span><b>${f1(wr.avg)} kg${wr.change != null ? ' (' + (wr.change > 0 ? '+' : '') + f1(wr.change) + ')' : ''}</b></div>
          <div class="kv"><span>Sessions done</span><b>${wr.sessions} / ${wr.planned}</b></div>
          <div class="kv"><span>Water goal days</span><b>${wr.waterDays} / 7</b></div>
          <div class="kv"><span>Avg calories / protein</span><b>${wr.avgKcal ?? '--'} kcal / ${wr.avgProtein ?? '--'} g</b></div>
          <p class="note">${esc(wr.hint)}</p></div>
        <div class="card"><h3>Recent entries</h3>${rows}</div></div></div>`;
  }

  // ================= FOOD =================
  function renderFood() {
    const list = D.food[view] || [], t = Stats.foodTotals(D.food, view), kt = kcalTarget(), ser = Metrics.daily(D, view, foodRange), sum = Metrics.deficitSummary(ser);
    const labels = ser.map(x => x.date), intake = ser.map(x => x.intake != null ? Math.round(x.intake) : null), act = ser.map(x => x.active != null ? Math.round(x.active) : null), bm = ser.map(x => x.bmr != null ? Math.round(x.bmr) : null);
    const def = ser.map(x => x.deficit != null ? Math.round(x.deficit) : null), defAvg = Metrics.movingAvg(def, 7).map(v => v == null ? null : Math.round(v));
    const w0 = Stats.avgWeight(D.weights, P.addDays(view, -(foodRange - 1)), 7), w1 = Stats.avgWeight(D.weights, view, 7), actual = w0 != null && w1 != null ? w1 - w0 : null;
    const rows = list.map((f, i) => `<div class="foodrow"><span><b>${esc(f.name)}</b><br><span class="note">${f.g ? esc(f.g) + ' g · ' : ''}${r0(f.protein || 0)} g protein</span></span><span><b>${r0(f.kcal)} kcal</b> <button data-act="del-food" data-i="${i}" aria-label="Delete">&times;</button></span></div>`).join('') || '<div class="note">Nothing logged for this day.</div>';
    const chips = D.meals.map((m, i) => `<button class="chip" data-act="meal" data-i="${i}">${esc(m.name)} · ${r0(m.kcal)}</button>`).join('');
    const hasKey = !!D.settings.geminiKey;
    const seg = rangeSeg();
    return `<div class="tiles four">${tile('Eaten today', r0(t.kcal), 'of ' + kt + ' kcal')}${tile('Remaining', r0(Math.max(0, kt - t.kcal)), 'never below 2,100/day')}${tile('Protein', r0(t.protein) + ' g', 'goal ' + P.PROTEIN + ' g')}${tile('Avg deficit', sum.avgDeficit != null ? r0(sum.avgDeficit) : '--', 'kcal/day, last ' + foodRange + 'd', sum.avgDeficit > 0 ? 'good' : '')}</div>
    <div class="card" style="margin-top:14px"><h3>Calories in vs target ${seg}</h3>${Charts.chart({ labels, bars: [{ name: 'Intake', color: '#F2A65A', values: intake }], hline: { y: kt, color: '#E2672B', name: 'Target ' + kt }, unit: ' kcal', fmt: v => Math.round(v), h: 240, title: 'Calories in', emptyMsg: 'Log food to see your intake' })}</div>
    <div class="grid eq" style="margin-top:14px">
      <div class="card"><h3>Calories burned <small>BMR + active</small></h3>${Charts.chart({ labels, stack: true, bars: [{ name: 'Resting (BMR)', color: '#7FA3B8', values: bm }, { name: 'Active', color: '#E2672B', values: act }], unit: ' kcal', fmt: v => Math.round(v), h: 240, half: true, title: 'Calories burned', emptyMsg: 'Add watch data or log steps to see calories burned' })}<p class="note">Uses your watch's calories when imported, otherwise estimates from steps and the session you completed.</p></div>
      <div class="card"><h3>Calorie deficit <small>burned − eaten</small></h3>${Charts.chart({ labels, bars: [{ name: 'Daily deficit', color: '#7FB58A', values: def }], lines: [{ name: '7-day average', color: '#ffffff', values: defAvg, width: 3 }], barColors: (i, v) => v >= 0 ? '#7FB58A' : '#E2672B', unit: ' kcal', fmt: v => Math.round(v), h: 240, half: true, title: 'Calorie deficit', emptyMsg: 'Needs food and burn data on the same day' })}
        <div class="kv" style="margin-top:8px"><span>Total deficit (${sum.days} days)</span><b class="${sum.total >= 0 ? 'good' : 'bad'}">${r0(sum.total)} kcal</b></div>
        <div class="kv"><span>Predicted fat loss</span><b>${sum.days ? f1(sum.predictedKg) + ' kg (' + f1(sum.perWeekKg) + ' kg/week)' : '--'}</b></div>
        <div class="kv"><span>Scale change (7-day avg)</span><b>${actual != null ? (actual > 0 ? '+' : '') + f1(actual) + ' kg' : '--'}</b></div>
        <p class="note">7,700 kcal is about 1 kg of body fat. The scale also moves with water and food weight, so judge by weekly averages.</p></div></div>
    <div class="grid eq" style="margin-top:14px">
      <div class="col"><div class="card"><h3>Photo to calories</h3>
        ${hasKey ? '' : '<p class="note warn">Log in to unlock the API key (or paste one in Plan and settings).</p>'}
        <input id="photoIn" type="file" accept="image/*" capture="environment" data-change="photo">
        ${photoData ? `<img class="photo" src="${photoData.url}" alt="Food photo">` : ''}
        <div class="row" style="margin-top:8px"><input id="gIn" type="number" inputmode="decimal" placeholder="Total mass of food (g)"><button class="btn fix" data-act="analyze" ${hasKey && photoData ? '' : 'disabled'}>Estimate</button></div>
        <p class="note">Estimates are usually within 15-20%. Check and edit before saving.</p><div id="aiOut"></div></div>
        <div class="card"><h3>Add manually</h3><input id="fName" placeholder="Food (e.g. chicken rice, small)" style="margin-bottom:8px">
          <div class="row"><input id="fKcal" type="number" inputmode="decimal" placeholder="kcal"><input id="fPro" type="number" inputmode="decimal" placeholder="protein g"></div>
          <div class="row" style="margin-top:8px"><button class="btn" data-act="add-food">Add</button><button class="btn alt" data-act="add-food-save">Add + save meal</button></div>
          ${chips ? `<h3 style="margin-top:14px">Saved meals</h3><div class="chips">${chips}</div>` : ''}</div></div>
      <div class="card"><h3>${nice(view)}</h3>${rows}</div></div>`;
  }

  async function geminiText(parts, json = true) {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': D.settings.geminiKey }, body: JSON.stringify({ contents: [{ parts }], generationConfig: Object.assign({ temperature: 0.2 }, json ? { responseMimeType: 'application/json' } : {}) }) });
    const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || 'Request failed (' + r.status + ')');
    return j.candidates?.[0]?.content?.parts?.map(p => p.text).join('') || '';
  }
  async function analyzePhoto() {
    const out = $('#aiOut'), g = parseFloat($('#gIn').value) || null; out.innerHTML = '<p class="note">Analysing...</p>';
    const prompt = `You are a nutrition estimator for Singapore food. Estimate the calories and protein in this meal photo.${g ? ` The total mass of the food is ${g} g; use it to scale portions.` : ''} Respond ONLY with JSON: {"name": short meal name, "kcal": number, "protein": number (grams), "notes": one short sentence on assumptions}.`;
    try {
      const o = JSON.parse((await geminiText([{ text: prompt }, { inline_data: { mime_type: 'image/jpeg', data: photoData.b64 } }])).replace(/^```json|```$/g, '').trim());
      out.innerHTML = `<div class="card" style="margin-top:8px"><input id="aName" value="${esc(o.name)}"><div class="row" style="margin:8px 0"><input id="aKcal" type="number" value="${Math.round(o.kcal)}"><input id="aPro" type="number" value="${Math.round(o.protein)}"></div><div class="note">${esc(o.notes || '')} (kcal / protein g)</div><div class="row" style="margin-top:8px"><button class="btn" data-act="save-ai" data-g="${g || ''}">Save to log</button></div></div>`;
    } catch (e) { out.innerHTML = `<p class="bad">Could not estimate: ${esc(e.message)}</p>`; }
  }
  function loadPhoto(file) {
    if (!file) return; const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => { const s = Math.min(1, 1024 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); const data = c.toDataURL('image/jpeg', 0.82); photoData = { url: data, b64: data.split(',')[1] }; URL.revokeObjectURL(url); render(); };
    img.src = url;
  }

  // ================= BODY / WATCH =================
  function renderBody() {
    const b = D.body[view] || {}, days = rangeDays(foodRange);
    const series = f => days.map(d => (D.body[d] || {})[f] ?? null);
    const bfD = Object.keys(D.body).filter(d => D.body[d].bf).sort(), wsD = Object.keys(D.body).filter(d => D.body[d].waist).sort();
    const fld = (k, label, step) => `<div><label>${label}</label><input aria-label="${label}" type="number" inputmode="decimal" step="${step || 1}" value="${b[k] ?? ''}" data-change="body" data-k="${k}"></div>`;
    const lastBf = Metrics.lastVal(D, 'bf'), lastMu = Metrics.lastVal(D, 'muscle');
    return `<div class="card hero"><h3>${nice(view)} <small>from your watch ${rangeSeg()}</small></h3><div class="rings">${ring((b.steps || 0) / 10000, '#E2672B', r0(b.steps || 0), 'Steps')}${ring((b.kcal || 0) / 800, '#F2A65A', r0(b.kcal || 0), 'Active kcal')}${ring((b.exerciseMin || 0) / 60, '#7FB58A', r0(b.exerciseMin || 0), 'Exercise min')}${ring((b.sleepH || 0) / 8, '#C8A07A', b.sleepH ? f1(b.sleepH) + ' h' : '--', 'Sleep')}</div>
      <div class="tiles four" style="margin-top:14px">${tile('Body fat', lastBf ? lastBf.v + '%' : '--', lastBf ? shortNice(lastBf.date) : 'watch estimate')}${tile('Skeletal muscle', lastMu ? lastMu.v + ' kg' : '--', lastMu ? shortNice(lastMu.date) : '')}${tile('Stress today', b.stress != null ? Math.round(b.stress) : '--', 'Samsung score, lower is calmer')}${tile('Resting HR', b.rhr != null ? Math.round(b.rhr) : '--', 'bpm')}</div></div>
    ${testsCard()}${testGraphs()}
    <div class="grid eq" style="margin-top:14px">
      <div class="card"><h3>Import Samsung data</h3>
        <p class="note" style="margin-top:0">Samsung has no web link to your watch, so there are two routes. Both land here as daily numbers.</p>
        <p style="margin:6px 0"><b>1. Samsung Health export (everything, including body composition and stress)</b></p>
        <p class="note" style="margin:0 0 8px">Samsung Health app, menu, Settings, Download personal data. Tick the data types and choose CSV. Open My Files, Downloads, Samsung Health, then pick the CSV files below (several at once is fine).</p>
        <input id="csvFiles" type="file" accept=".csv,text/csv" multiple data-change="csvfiles">
        <p style="margin:14px 0 6px"><b>2. Automatic sync from your phone (Android app)</b></p>
        <p class="note" style="margin:0 0 8px">The Vidaamuyarchi Watch app on your phone sends steps, calories, sleep, heart rate and weight every hour. Sign in to Cloud sync under Plan and settings on this device and they appear here. Stress and full body composition still come from route 1.</p>
        <a class="btn" href="https://github.com/devadd2105-max/Vidaamuyarchi/releases/download/latest/vidaamuyarchi-watch.apk" download>Download Android watch app (APK)</a> <button class="btn gold" data-act="sync-now">Sync now</button>
        <details style="margin-top:10px"><summary class="note">Old route: Google Sheet CSV</summary><button class="btn alt" style="margin-top:8px" data-act="sync-csv">Sync from Google Sheet now</button></details></div>
      <div class="card"><h3>Enter by hand <small>${shortNice(view)}</small></h3><div class="fields">${fld('steps', 'Steps')}${fld('kcal', 'Active kcal')}${fld('totalKcal', 'Total kcal burned')}${fld('exerciseMin', 'Exercise min')}${fld('bf', 'Body fat %', 0.1)}${fld('muscle', 'Skeletal muscle kg', 0.1)}${fld('stress', 'Stress score')}${fld('sleepH', 'Sleep hours', 0.1)}${fld('sleepScore', 'Sleep score')}${fld('rhr', 'Resting HR')}${fld('waist', 'Waist cm', 0.5)}</div>
        <p class="note">Watch body fat is a rough estimate. Compare readings taken under the same conditions each week and trust the waist and mirror more.</p></div></div>
    <div class="grid eq" style="margin-top:14px">
      <div class="card"><h3>Steps <small>${foodRange} days</small></h3>${Charts.chart({ labels: days, bars: [{ name: 'Steps', color: '#E2672B', values: series('steps') }], hline: { y: 10000, color: '#F2A65A', name: '10,000 goal' }, fmt: v => Math.round(v), h: 220, half: true, title: 'Steps', emptyMsg: 'Import or enter steps' })}</div>
      <div class="card"><h3>Sleep <small>hours</small></h3>${Charts.chart({ labels: days, bars: [{ name: 'Sleep', color: '#C8A07A', values: series('sleepH') }], hline: { y: 7.5, color: '#F2A65A', name: '7.5 h target' }, unit: ' h', h: 220, half: true, title: 'Sleep', emptyMsg: 'Import or enter sleep' })}</div>
      <div class="card"><h3>Stress <small>Samsung score</small></h3>${Charts.chart({ labels: days, lines: [{ name: 'Stress', color: '#E2672B', values: series('stress'), dots: true }], h: 220, half: true, title: 'Stress', emptyMsg: 'Import or enter stress' })}</div>
      <div class="card"><h3>Body fat % and waist</h3>${bfD.length || wsD.length ? (bfD.length ? Charts.chart({ labels: bfD, lines: [{ name: 'Body fat %', color: '#7FB58A', values: bfD.map(d => D.body[d].bf), dots: true }], unit: '%', h: 200, half: true, title: 'Body fat', xfmt: shortNice }) : '') + (wsD.length ? Charts.chart({ labels: wsD, lines: [{ name: 'Waist cm', color: '#7FA3B8', values: wsD.map(d => D.body[d].waist), dots: true }], unit: ' cm', h: 200, half: true, title: 'Waist', xfmt: shortNice }) : '') : '<div class="empty" style="height:140px">Add body fat or waist readings</div>'}</div></div>`;
  }

  // ================= INSIGHTS =================
  function renderInsights() {
    const I = Metrics.insights(D, view), ad = I.adherence, bar = (l, v) => `<div style="margin:8px 0"><div class="row"><span class="note">${l}</span><b class="fix">${v == null ? '--' : v + '%'}</b></div><div class="pbar" style="margin:4px 0"><i style="width:${v || 0}%"></i></div></div>`;
    const nw = Math.max(4, Math.ceil(foodRange / 7)), weeks = [...Array(nw)].map((_, i) => P.addDays(P.mondayOf(view), -7 * (nw - 1 - i))).filter(w => w >= P.addDays(P.START, -6));
    const vol = weeks.map(w => { let v = 0; for (let k = 0; k < 7; k++) { const day = D.sets[P.addDays(w, k)] || {}; Object.values(day).forEach(arr => v += Progression.volume(arr)); } return Math.round(v); });
    const lifts = Progression.loggedLifts(D); if (!liftSel || !lifts.includes(liftSel)) liftSel = lifts[0] || null;
    const lh = liftSel ? Progression.liftHistory(D, liftSel) : [], ds = I.deficit;
    return `<div class="tiles four">${tile('Consistency', ad.score != null ? ad.score + '/100' : '--', 'last 14 days', ad.score >= 80 ? 'good' : ad.score >= 55 ? 'warn' : '')}${tile('Lost so far', f1(I.lost) + ' kg', 'from 89.9 kg', 'good')}${tile('To 70 kg', I.toGoal != null ? f1(I.toGoal) + ' kg' : '--', I.projection && I.projection.date ? 'on pace for ' + shortNice(I.projection.date) : 'log weights to project')}${tile('BMI', f1(I.bmi), 'height 169 cm')}</div>
    <div class="tiles four" style="margin-top:10px">${tile('Waist / height', I.whtr ? I.whtr.toFixed(2) : '--', 'aim under 0.50', I.whtr && I.whtr < 0.5 ? 'good' : '')}${tile('Body fat (watch)', I.bf != null ? I.bf + '%' : '--', I.fatMass ? f1(I.fatMass) + ' kg fat' : 'import body composition')}${tile('Lean mass', I.leanMass ? f1(I.leanMass) + ' kg' : '--', 'weight minus fat')}${tile('Skeletal muscle', I.muscle != null ? I.muscle + ' kg' : '--', 'watch reading')}</div>
    <div class="tiles four" style="margin-top:10px">${tile('Steps (7d avg)', r0(I.steps7), 'goal 10,000')}${tile('Exercise (7d avg)', I.exMin7 != null ? Math.round(I.exMin7) + ' min' : '--', 'per day')}${tile('Sleep (7d avg)', I.sleep7 != null ? f1(I.sleep7) + ' h' : '--', I.sleepScore7 != null ? 'score ' + Math.round(I.sleepScore7) : 'target 7.5 h')}${tile('Stress (7d avg)', I.stress7 != null ? Math.round(I.stress7) : '--', 'lower is calmer')}</div>
    <div class="tiles four" style="margin-top:10px">${tile('Resting HR (7d)', I.rhr7 != null ? Math.round(I.rhr7) + ' bpm' : '--', 'trending down is good')}${tile('Resting burn (BMR)', r0(I.bmr), 'kcal/day at ' + f1(I.weight) + ' kg')}${tile('Avg deficit', ds.avgDeficit != null ? r0(ds.avgDeficit) : '--', 'kcal/day, last 14d', ds.avgDeficit > 0 ? 'good' : '')}${tile('Predicted loss', ds.perWeekKg != null ? f1(ds.perWeekKg) + ' kg/wk' : '--', 'from the deficit')}</div>
    <div class="grid eq" style="margin-top:14px">
      <div class="card"><h3>Adherence <small>last ${ad.days} days</small></h3>${bar('Workouts completed', ad.workout)}${bar('Water goal (3 L)', ad.water)}${bar('Food logged', ad.food)}${bar('Weigh-ins', ad.weigh)}</div>
      <div class="card"><h3>Weekly training volume <small>kg lifted ${rangeSeg()}</small></h3>${Charts.chart({ labels: weeks, bars: [{ name: 'Volume', color: '#F2A65A', values: vol }], unit: ' kg', fmt: v => Math.round(v), h: 220, half: true, title: 'Volume', xfmt: shortNice, emptyMsg: 'Log sets to see volume' })}</div></div>
    <div class="card" style="margin-top:14px"><h3>Lift progress ${lifts.length ? `<select id="liftSel" data-change="liftsel" style="width:auto;padding:6px 10px">${lifts.map(l => `<option ${l === liftSel ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>` : ''}</h3>
      ${lh.length ? Charts.chart({ labels: lh.map(x => x.date), lines: [{ name: 'Top set kg', color: '#F2A65A', values: lh.map(x => x.top), dots: true }, { name: 'Estimated 1RM', color: '#7FA3B8', values: lh.map(x => Math.round(x.e1rm * 10) / 10), dots: true }], unit: ' kg', h: 240, title: 'Lift progress', xfmt: shortNice }) : '<div class="empty" style="height:140px">Log weighted sets on Today and your lift progress appears here.</div>'}</div>
    <div class="card" style="margin-top:14px"><h3>Coach review <small>AI, uses your logged data</small></h3><button class="btn gold" data-act="coach" ${D.settings.geminiKey ? '' : 'disabled'}>Review my last 2 weeks</button>${D.settings.geminiKey ? '' : '<p class="note">Log in to unlock the API key first.</p>'}<div class="coach" id="coachOut" style="margin-top:10px">${esc(coachText)}</div></div>`;
  }
  async function coach() {
    const out = $('#coachOut'); out.textContent = 'Reading your numbers...';
    const I = Metrics.insights(D, TODAY), lifts = Progression.loggedLifts(D).slice(0, 5).map(n => ({ lift: n, history: Progression.liftHistory(D, n).slice(-5).map(x => ({ d: x.date, top: x.top, e1rm: Math.round(x.e1rm) })) }));
    const data = { age: 17, heightCm: 169, startKg: 89.9, goal: '70 kg by mid-May 2027, fit and lean by 15 Mar 2027, IPPT training', weightNow: I.weight, weights14d: Stats.sortedWeights(D.weights).slice(-14), adherence14d: I.adherence, avgDeficit: I.deficit.avgDeficit, avgIntake: I.deficit.avgIntake, avgProtein: I.deficit.avgProtein, steps7: I.steps7, sleep7: I.sleep7, stress7: I.stress7, lifts };
    try { coachText = await geminiText([{ text: 'You are a practical strength and fat-loss coach for a 17-year-old Singaporean training for IPPT. Using this data JSON, give 5 short, specific bullet points: what is going well, what to fix, and one change for next week. Never suggest eating below 2,100 kcal a day or crash dieting. Mention missing data if there is too little to judge. No medical advice.\n' + JSON.stringify(data) }], false); out.textContent = coachText; }
    catch (e) { out.textContent = 'Could not reach the coach: ' + e.message; }
  }

  // ================= PLAN =================
  function weekBoard() {
    const mon = planWeek || P.mondayOf(view), days = [...Array(7)].map((_, i) => P.addDays(mon, i)), can = d => d >= TODAY && d >= P.START;
    const cols = days.map(d => {
      const s = P.sessionFor(d), st = dayState(d), mv = can(d);
      const opts = days.filter(x => x !== d && can(x)).map(x => `<option value="${x}">${esc(P.sessionFor.orig(x).dayName.slice(0, 3))} ${+x.slice(8)}</option>`).join('');
      return `<div class="wb ${st} ${d === TODAY ? 'today' : ''}" ${mv ? 'draggable="true"' : ''} data-d="${d}"><b>${esc(s.dayName.slice(0, 3))} ${+d.slice(8)}${s.moved ? ' <em title="Swapped from its usual day">&#8646;</em>' : ''}</b><span>${esc(s.title)}</span><small>${esc(s.time)}</small>${mv && opts ? `<select aria-label="Swap session on ${esc(nice(d))}" data-change="swap" data-d="${d}"><option value="">Swap with...</option>${opts}</select>` : ''}<button class="mini" data-act="goto" data-d="${d}">Open day</button></div>`;
    }).join('');
    const anyMoved = days.some(d => (D.moves || {})[d] && D.moves[d] !== d);
    return `<div class="card"><h3>Week board <small>${shortNice(days[0])} to ${shortNice(days[6])} · drag a day onto another, or use Swap</small></h3><div class="wboard">${cols}</div><div class="row" style="margin-top:10px"><button class="btn alt" data-act="wk" data-n="-7">Previous week</button><button class="btn alt" data-act="wk" data-n="7">Next week</button>${anyMoved ? '<button class="btn alt" data-act="swap-reset">Reset swaps this week</button>' : ''}</div><p class="note">Only today and future days can be swapped, so logged history never changes. Your Google Calendar events are not moved by this.</p></div>`;
  }
  function swapDays(x, y) {
    if (!x || !y || x === y || x < TODAY || y < TODAY || x < P.START || y < P.START) return;
    D.moves = D.moves || {}; const a = D.moves[x] || x, b = D.moves[y] || y; D.moves[x] = b; D.moves[y] = a; Store.save(); toast('Swapped ' + shortNice(x) + ' and ' + shortNice(y)); render();
  }
  function renderPlan() {
    const mon = planWeek || P.mondayOf(view), days = [...Array(7)].map((_, i) => P.addDays(mon, i));
    const strip = days.map(d => { const s = P.sessionFor(d), ok = Stats.sessionComplete(D, d); return `<button data-act="goto" data-d="${d}" class="${d === view ? 'on' : ''}">${s.dayName.slice(0, 3)}<br>${+d.slice(8)}<span class="dot">${d < P.START ? '' : ok ? '&#9989;' : s.type === 'rest' ? '&#128564;' : s.type === 'test' ? '&#127937;' : '&#9899;'}</span></button>`; }).join('');
    const dayCards = days.filter(d => d >= P.START).map(d => { const s = P.sessionFor(d); return `<div class="card"><h3>${s.dayName.slice(0, 3)} ${+d.slice(8)} <small>${esc(s.title)}</small></h3>${s.items.map(it => { if (it.type === 'w') { const sg = Progression.suggest(D, it, d); return `<div class="kv"><span>${esc(it.name)}</span><b>${it.sets} × ${it.reps}${sg.w != null ? ' @ ' + sg.w + ' kg' : ''}</b></div>`; } return `<div class="kv"><span>${esc(it.name)}</span><b>${it.sets > 1 ? it.sets + ' × ' : ''}${esc(it.reps || '')}</b></div>`; }).join('')}</div>`; }).join('');
    const wrows = P.WEEKS.map(w => `<tr><td>${w[0]}</td><td>${w[1].slice(5)}</td><td>${esc(w[2])}</td><td><b>${f1(w[3])}</b></td></tr>`).join('');
    const S = D.settings;
    return `${weekBoard()}<div style="height:14px"></div>${calendar()}<div class="card" style="margin-top:14px"><h3>Week of ${shortNice(mon)} <small>weights update from what you log</small></h3><div class="wkbar"><button class="btn alt" data-act="wk" data-n="-7">&#8249;</button><div class="wk">${strip}</div><button class="btn alt" data-act="wk" data-n="7">&#8250;</button></div></div>
    <div class="grid eq" style="margin-top:14px">${dayCards}</div>
    <div class="grid eq" style="margin-top:14px">
      <div class="card"><h3>15-week plan</h3><table><tr><th></th><th>Mon</th><th>Focus</th><th>kg</th></tr>${wrows}</table><p class="note">Phase 3 (16 Mar to 31 May): same split, about 0.9 kg a week to about 71-72 kg by 30 Apr and 70 kg by mid-May.</p></div>
      <div class="col"><div class="card"><h3>Settings</h3>
        <label class="note">Gemini API key (unlocked by your login, stored only on this device)</label><input id="sKey" type="password" placeholder="Paste key" value="${esc(S.geminiKey)}" style="margin:4px 0 10px">
        <label class="note">Published Google Sheet CSV link (daily watch data)</label><input id="sCsv" placeholder="https://docs.google.com/.../pub?output=csv" value="${esc(S.csvUrl)}" style="margin:4px 0 10px">
        <div class="row"><button class="btn" data-act="save-settings">Save settings</button><button class="btn alt" data-act="notify">${S.notify ? 'Notifications: ON' : 'Enable notifications'}</button></div>
        <div class="row" style="margin-top:8px"><button class="btn alt" data-act="logout">Log out on this device</button></div>
        <p class="note">Notifications fire while the app is open or running in the background. Your Gym calendar reminders are the reliable wake-up alarm.</p></div>
      <div class="card"><h3>Cloud sync <small>${Sync.user ? 'signed in' : 'optional'}</small></h3>
        ${Sync.user ? `<p class="note" style="margin:0 0 8px">Signed in as <b>${esc(Sync.user)}</b>. Every change is saved to your Supabase and shows on your other devices.</p><div class="row"><button class="btn" data-act="sync-now">Sync now</button><button class="btn alt" data-act="sync-out">Sign out</button></div>` : `<input id="cEmail" type="email" placeholder="Email" autocomplete="username" style="margin-bottom:8px"><input id="cPass" type="password" placeholder="Password (8+ characters)" autocomplete="current-password" style="margin-bottom:8px"><div class="row"><button class="btn" data-act="sync-in">Sign in</button><button class="btn alt" data-act="sync-up">Create account</button></div>`}
        <p class="note" id="syncMsg">${esc(Sync.status.text)}</p></div>
      ${personalCard()}<div class="card"><h3>Backup and move between devices</h3><div class="row"><button class="btn alt" data-act="export">Copy backup</button><button class="btn alt" data-act="import">Restore from box</button></div>
        <textarea id="bk" placeholder="Backup JSON appears here. Paste a backup here and tap Restore." style="margin-top:8px"></textarea>
        <p class="note">Without cloud sync, data lives on each device. Copy a backup on one device, paste it on another and tap Restore.</p></div></div></div>`;
  }

  // ================= render + events =================
  function render() {
    const left = Math.max(0, P.diffDays(TODAY, P.GOAL)); $('#daysLeft').textContent = left; $('#daysLeft2').textContent = left;
    $('#goalBar').style.width = Math.max(0, Math.min(100, 100 * P.diffDays(P.START, TODAY) / P.diffDays(P.START, P.GOAL))) + '%';
    $('#dateLabel').textContent = view === TODAY ? 'Today · ' + nice(view) : nice(view) + ' · back to today';
    $('#dateLabel').classList.toggle('away', view !== TODAY);
    const gp = (() => { const l = Stats.latest(D.weights); return l ? Math.max(0, Math.min(100, 100 * (89.9 - l[1]) / (89.9 - goalKg()))) : 0; })(); $('#goalW').style.width = gp + '%'; $('#goalPct').textContent = Math.round(gp) + '% to 70 kg';
    document.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    const y = window.scrollY;
    paintAvatar();
    $('#view').innerHTML = syncBanner() + (tab === 'today' ? (((D.settings && D.settings.hide) || {}).quote ? '' : MANTRA) + briefing() : '') + kpiStrip() + { today: renderToday, weight: renderWeight, food: renderFood, body: renderBody, insights: renderInsights, workout: renderWorkout, plan: renderPlan }[tab]() + (tab === 'insights' ? yearCard() + archiveCard() : '');
    window.scrollTo(0, y);
    const ym = $('#ymap'); if (ym) { const tw = ym.querySelector('.today'); if (tw) ym.scrollLeft = Math.max(0, tw.offsetLeft - 120); }
  }
  const rowSet = el => { const r = el.closest('.srow'); return { w: r.querySelector('[data-k=w]'), r: r.querySelector('[data-k=r]') }; };
  const num = v => { const x = parseFloat(v); return isNaN(x) ? null : x; };
  const act = {
    tick(el) { Store.toggle(view, el.dataset.id); render(); },
    'ex-toggle'(el) {
      const it = sessionItem(el.dataset.n); if (!it) return; const done = Stats.itemDone(D, view, it);
      if (done) { Store.clearSets(view, it.name); if (D.done[view]) { D.done[view]._all = false; Store.save(); } }
      else { const sg = Progression.suggest(D, it, view); if (it.type === 'w' && sg.w == null) return toast('Enter the weight in set 1 first, then tick the sets'); Store.fillSets(view, it.name, it.sets, sg.w ?? null, sg.r); toast('Logged as planned'); }
      render();
    },
    'set-ck'(el) {
      const it = sessionItem(el.dataset.n), i = +el.dataset.i, cur = ((D.sets[view] || {})[it.name] || [])[i] || {}, sg = Progression.suggest(D, it, view);
      if (cur.d) { Store.patchSet(view, it.name, i, { d: false }); return render(); }
      const f = rowSet(el), w = it.type === 'w' ? (num(f.w.value) ?? cur.w ?? sg.w) : null, r = num(f.r.value) ?? cur.r ?? sg.r;
      if (it.type === 'w' && w == null) return toast('Enter the weight you lifted');
      Store.patchSet(view, it.name, i, { w, r, d: true }); render();
    },
    'set-add'(el) { const it = sessionItem(el.dataset.n), arr = (D.sets[view] || {})[it.name] || [], n = Math.max(it.sets, arr.length); for (let i = 0; i < n; i++) if (!arr[i]) Store.patchSet(view, it.name, i, {}); Store.addSet(view, it.name); render(); },
    'set-rm'(el) { const it = sessionItem(el.dataset.n), arr = (D.sets[view] || {})[it.name] || []; if (arr.length) Store.removeSet(view, it.name); render(); },
    'session-done'() {
      const s = P.sessionFor(view), d = (D.done[view] = D.done[view] || {});
      if (Stats.sessionComplete(D, view)) { d._all = false; s.items.forEach(i => { d[i.id] = false; Store.clearSets(view, i.name); }); Store.save(); }
      else { s.items.forEach(i => { if (i.type === 'w' || i.type === 'bw' || i.type === 'time') { if (!Stats.itemDone(D, view, i)) { const sg = Progression.suggest(D, i, view); if (i.type === 'w' && sg.w == null) { d[i.id] = true; return; } Store.fillSets(view, i.name, i.sets, sg.w ?? null, sg.r); } } else d[i.id] = true; }); Store.save(); toast('Session complete'); }
      render();
    },
    'save-weight'() { const v = parseFloat($('#wIn').value); if (!v || v < 30 || v > 250) return toast('Enter a valid weight'); Store.setWeight(view, v); toast('Weight saved'); render(); },
    water(el) { Store.addWater(view, +el.dataset.ml); render(); },
    async 'del-weight'(el) { if (await ask('Delete the weight logged for ' + nice(el.dataset.d) + '?')) { Store.setWeight(el.dataset.d, null); render(); } },
    'add-food'() { addFood(false); }, 'add-food-save'() { addFood(true); },
    async 'del-food'(el) { if (await ask('Remove this food entry?', 'Remove')) { Store.removeFood(view, +el.dataset.i); render(); } },
    meal(el) { const m = D.meals[+el.dataset.i]; Store.addFood(view, { ...m }); toast('Added ' + m.name); render(); },
    pfood(el) { const f = PROTEIN_FOODS[+el.dataset.i]; Store.addFood(view, { name: f[0], kcal: f[2], protein: f[3] }); toast('Added ' + f[0] + ' · ' + f[3] + ' g protein'); render(); },
    range(el) { foodRange = +el.dataset.n; render(); },
    analyze() { analyzePhoto(); }, coach() { coach(); },
    'save-ai'(el) { Store.addFood(view, { name: $('#aName').value || 'Meal', kcal: +$('#aKcal').value || 0, protein: +$('#aPro').value || 0, g: el.dataset.g || '' }); photoData = null; toast('Saved'); render(); },
    goto(el) { view = el.dataset.d; planWeek = null; tab = 'today'; render(); },
    wk(el) { planWeek = P.addDays(planWeek || P.mondayOf(view), +el.dataset.n); render(); },
    'ws-start'() { D.sessions = D.sessions || {}; D.sessions[view] = { start: Date.now() }; Store.save(); render(); },
    'ws-end'() { const x = (D.sessions || {})[view]; if (x && x.start) { x.end = Date.now(); Store.save(); toast('Session time saved: ' + fmtDur(x.end - x.start)); render(); } },
    'goto-w'(el) { view = el.dataset.d; tab = 'workout'; window.scrollTo(0, 0); render(); },
    rest(el) { const n = +el.dataset.n; restLen = n; restEnd = n ? Date.now() + n * 1000 : 0; tickRest(); },
    'x-add'() {
      const name = $('#xName').value.trim(), w = parseFloat($('#xW').value), r = parseInt($('#xR').value, 10), n = parseInt($('#xS').value, 10);
      if (!name) return toast('Enter the exercise name'); if (!(r >= 1 && r <= 200)) return toast('Enter reps (1 to 200)'); if (!(n >= 1 && n <= 20)) return toast('Sets must be 1 to 20');
      if (!isNaN(w) && (w < 0 || w > 500)) return toast('Weight must be 0 to 500 kg');
      Store.fillSets(view, name.slice(0, 60), n, isNaN(w) || w === 0 ? null : w, r); toast('Added ' + name); render();
    },
    async 'x-del'(el) { if (await ask('Remove ' + el.dataset.n + ' from this day?', 'Remove')) { Store.clearSets(view, el.dataset.n); render(); } },
    qa(el) { tab = el.dataset.to; window.scrollTo(0, 0); render(); },
    'swap-reset'() {
      const mon = planWeek || P.mondayOf(view); D.moves = D.moves || {};
      for (let i = 0; i < 7; i++) { const d = P.addDays(mon, i); if (d >= TODAY && D.moves[d]) D.moves[d] = d; }
      Store.save(); render();
    },
    'photo-del'() { D.settings.photo = ''; Store.save(); toast('Photo removed'); render(); },
    'quote-hide'() { D.settings.hide = Object.assign({}, D.settings.hide, { quote: true }); Store.save(); toast('Quote hidden. Bring it back in Body > Dashboard metrics'); render(); },
    'tpl-save'() {
      const name = $('#tName').value.trim(), lines = $('#tLines').value.split('\n').map(x => x.trim()).filter(Boolean);
      if (!name) return toast('Name the workout'); if (!lines.length) return toast('Add at least one exercise');
      const exs = [];
      for (const ln of lines) {
        const m = /^(.+?)\s+(\d{1,2})\s*[x\u00d7]\s*(\d{1,3})(?:\s*@\s*(\d{1,3}(?:\.\d+)?))?\s*(?:kg)?$/i.exec(ln);
        if (!m) return toast('Use: Exercise 3x10 @20  (weight optional). Check: ' + ln.slice(0, 30));
        exs.push({ name: m[1].trim().slice(0, 60), sets: +m[2], reps: +m[3], w: m[4] ? +m[4] : null });
      }
      Store.putTemplate({ id: uid(), name: name.slice(0, 50), exs }); toast('Workout saved'); render();
    },
    'tpl-use'(el) {
      const t = (D.templates || {})[el.dataset.id]; if (!t || t.del) return;
      t.exs.forEach(x => Store.fillSets(view, x.name, x.sets, x.w || null, x.reps)); toast('Added ' + t.name + ' to ' + shortNice(view)); render();
    },
    async 'tpl-del'(el) { if (await ask('Delete this saved workout?')) { Store.delTemplate(el.dataset.id); render(); } },
    'save-person'() {
      const g = parseFloat($('#pGoal').value), st = parseInt($('#pSteps').value, 10);
      if (!(g >= 40 && g < 89)) return toast('Goal weight must be between 40 and 88 kg');
      if (!(st >= 1000 && st <= 50000)) return toast('Steps goal must be 1,000 to 50,000');
      D.settings.name = $('#pName').value.trim().slice(0, 40); D.settings.goalKg = g; D.settings.stepGoal = st; Store.save(); toast('Saved'); render();
    },
    't-open'(el) { tform = el.dataset.f; render(); },
    't-close'() { tform = null; render(); },
    't-save'() {
      const d = $('#tfDate').value; if (!d || d > TODAY || d < P.START) return toast('Pick a valid date');
      if (tform === 'run') {
        const t = $('#tfTime').value.trim(), sec = ttSec(t); if (sec == null) return toast('Use m:ss, e.g. 12:45');
        if (sec < 360 || sec > 2400) return toast('Time looks off, check it');
        Store.setResult(d, { tt: sec >= 600 ? t : t.replace(/^0?(\d):/, '$1:') });
      } else {
        const pu = +$('#tfPush').value || 0, su = +$('#tfSit').value || 0; if (!pu && !su) return toast('Enter push-ups or sit-ups');
        if (pu > 200 || su > 200) return toast('Reps look off, check them');
        const patch = {}; if (pu) patch.pushups = pu; if (su) patch.situps = su; Store.setResult(d, patch);
      }
      tform = null; toast('Saved'); render();
    },
    async 't-del'(el) {
      if (!(await ask('Delete this result? This cannot be undone.'))) return;
      Store.setResult(el.dataset.d, el.dataset.k === 'tt' ? { tt: null } : { pushups: null, situps: null }); render();
    },
    'm-add'() {
      const title = $('#mTitle').value.trim(), date = $('#mDate').value; if (!title) return toast('Give the milestone a name');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return toast('Pick a valid date');
      Store.putMilestone({ id: uid(), date, title: title.slice(0, 120), note: $('#mNote').value.trim().slice(0, 200) }); toast('Saved to archive'); render();
    },
    async 'm-del'(el) { if (await ask('Delete this milestone?')) { Store.delMilestone(el.dataset.id); render(); } },
    'save-settings'() { D.settings.geminiKey = $('#sKey').value.trim(); D.settings.csvUrl = $('#sCsv').value.trim(); Store.save(); toast('Settings saved'); },
    logout() { if (window.vmLogout) window.vmLogout(); },
    async notify() { if (!('Notification' in window)) return toast('Not supported here'); const p = await Notification.requestPermission(); D.settings.notify = p === 'granted'; Store.save(); toast(D.settings.notify ? 'Notifications on' : 'Permission denied'); render(); },
    export() { $('#bk').value = Store.exportJSON(); $('#bk').select(); try { navigator.clipboard.writeText($('#bk').value); toast('Copied'); } catch (e) { toast('Select and copy'); } },
    async import() { if (!(await ask('Replace everything on this device with the backup text? Current data will be overwritten.', 'Restore'))) return; try { Store.importJSON($('#bk').value); toast('Restored'); location.reload(); } catch (e) { toast('Invalid backup'); } },
    async 'sync-in'() { try { await Sync.signIn($('#cEmail').value.trim(), $('#cPass').value); await Sync.sync(); toast('Signed in'); } catch (e) { toast(e.message); } render(); },
    async 'sync-up'() { try { await Sync.signUp($('#cEmail').value.trim(), $('#cPass').value); await Sync.sync(); toast('Account created'); } catch (e) { toast(e.message); } render(); },
    async 'sync-now'() { await Sync.sync(); render(); },
    async 'sync-out'() { if (await ask('Turn off cloud sync on this device? Your data stays here.', 'Turn off')) { Sync.signOut(); render(); } },
    async 'sync-csv'() { await syncCsv(true); render(); }
  };
  function addFood(save) {
    const name = $('#fName').value.trim(), kcal = parseFloat($('#fKcal').value), protein = parseFloat($('#fPro').value) || 0;
    if (!name || isNaN(kcal)) return toast('Enter a name and calories');
    Store.addFood(view, { name, kcal, protein }); if (save) Store.saveMeal({ name, kcal, protein }); toast('Added'); render();
  }
  const change = {
    set(el) { const it = sessionItem(el.dataset.n); if (!it) return; Store.patchSet(view, it.name, +el.dataset.i, { [el.dataset.k]: num(el.value) }); const v = el.closest('.exc').querySelector('.vol'); if (v && it.type === 'w') v.textContent = 'Volume ' + r0(Progression.volume(((D.sets[view] || {})[it.name] || []).filter(s => s.d))) + ' kg'; },
    note(el) { Store.setNote(view, el.dataset.id, el.value); },
    res(el) { Store.setResult(view, { [el.dataset.k]: el.dataset.k === 'tt' ? el.value : +el.value || undefined }); toast('Saved'); },
    body(el) { Store.setBody(view, { [el.dataset.k]: el.value === '' ? null : +el.value }); toast('Saved'); render(); },
    photo(el) { loadPhoto(el.files[0]); },
    swap(el) { swapDays(el.dataset.d, el.value); },
    hidek(el) { D.settings.hide = Object.assign({}, D.settings.hide, { [el.dataset.k]: !el.checked }); Store.save(); render(); },
    photo(el) {
      const f = el.files && el.files[0]; if (!f) return; if (!/^image\//.test(f.type)) return toast('Pick an image');
      const img = new Image(), u = URL.createObjectURL(f);
      img.onload = () => { const c = document.createElement('canvas'), n = 160, sc = Math.max(n / img.width, n / img.height); c.width = c.height = n; const x = c.getContext('2d'); x.drawImage(img, (n - img.width * sc) / 2, (n - img.height * sc) / 2, img.width * sc, img.height * sc); URL.revokeObjectURL(u); D.settings.photo = c.toDataURL('image/jpeg', 0.8); Store.save(); toast('Photo saved'); render(); };
      img.onerror = () => toast('Could not read that image'); img.src = u;
    },
    libq(el) { libQ = el.value; render(); }, aq(el) { aq = el.value; render(); },
    liftsel(el) { liftSel = el.value; render(); },
    async csvfiles(el) {
      const files = [...el.files]; if (!files.length) return; let rows = [];
      for (const f of files) { try { rows = rows.concat(Watch.parse(f.name, await f.text())); } catch (e) { /* skip unreadable file */ } }
      const n = Watch.merge(Store, rows); toast(n ? `Imported ${n} days from ${files.length} file${files.length > 1 ? 's' : ''}` : 'No usable rows found in those files'); render();
    }
  };
  $('#view').addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (el && act[el.dataset.act]) act[el.dataset.act](el); });
  let dragD = null;
  $('#view').addEventListener('dragstart', e => { const c = e.target.closest && e.target.closest('.wb[draggable]'); if (c) { dragD = c.dataset.d; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', dragD); } catch (x) {} } });
  $('#view').addEventListener('dragover', e => { const c = e.target.closest && e.target.closest('.wb[draggable]'); if (c && dragD) e.preventDefault(); });
  $('#view').addEventListener('drop', e => { const c = e.target.closest && e.target.closest('.wb[draggable]'); if (c && dragD) { e.preventDefault(); const f = dragD; dragD = null; swapDays(f, c.dataset.d); } });
  $('#view').addEventListener('change', e => { const el = e.target.closest('[data-change]'); if (el && change[el.dataset.change]) change[el.dataset.change](el); });
  document.addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; window.scrollTo(0, 0); render(); } });
  $('#dateLabel').onclick = () => { view = TODAY; planWeek = null; render(); };

  // chart tooltips (hover on desktop, tap on iPad / phone)
  const tip = $('#tip');
  const placeTip = e => { tip.style.left = Math.min(e.clientX + 14, innerWidth - 250) + 'px'; tip.style.top = Math.max(8, e.clientY - 70) + 'px'; };
  document.addEventListener('pointerover', e => { const t = e.target.closest && e.target.closest('[data-tip]'); if (!t) { tip.hidden = true; return; } tip.textContent = t.dataset.tip; tip.hidden = false; placeTip(e); });
  document.addEventListener('pointermove', e => { if (!tip.hidden) placeTip(e); });
  document.addEventListener('pointerdown', e => { if (!(e.target.closest && e.target.closest('[data-tip]'))) tip.hidden = true; });

  // ---------- watch sheet sync ----------
  async function syncCsv(manual) {
    if (!D.settings.csvUrl) { if (manual) toast('Add the sheet link in Plan and settings'); return; }
    try {
      const r = await fetch(D.settings.csvUrl, { cache: 'no-store' }); if (!r.ok) throw new Error(r.status);
      const n = Watch.merge(Store, Watch.parse('sheet.csv', await r.text())); if (manual) toast(n ? `Synced ${n} days` : 'No usable rows found');
    } catch (e) { if (manual) toast('Sync failed: check the link is published as CSV'); }
  }

  // ---------- notifications ----------
  const REMINDERS = [
    { id: 'wake', h: 4, m: 45, text: 'Rise. Weigh in on an empty stomach, banana, water. Session at 5:00.', need: () => D.weights[TODAY] == null },
    { id: 'water1', h: 12, m: 0, text: 'Water check: you should be past 1.2 L.', need: () => (D.water[TODAY] || 0) < 1200 },
    { id: 'water2', h: 16, m: 0, text: 'Water check: aim for 2 L by now.', need: () => (D.water[TODAY] || 0) < 2000 },
    { id: 'water3', h: 20, m: 0, text: 'Finish your 3 L of water before bed.', need: () => (D.water[TODAY] || 0) < 2700 },
    { id: 'food', h: 20, m: 30, text: 'Log your food so the day counts.', need: () => (D.food[TODAY] || []).length < 2 },
    { id: 'sleep', h: 21, m: 15, text: 'Pack the gym bag. Sleep by 9:30 PM for the 5 AM session.', need: () => true }
  ];
  function notifyTick() {
    if (!D.settings.notify || !('Notification' in window) || Notification.permission !== 'granted') return;
    const { h, m } = sgNow(), fired = JSON.parse(localStorage.getItem('vm.fired') || '{}');
    REMINDERS.forEach(r => {
      const key = TODAY + r.id; if (fired[key] || h * 60 + m < r.h * 60 + r.m || h * 60 + m > r.h * 60 + r.m + 30) return;
      fired[key] = 1; if (!r.need()) return;
      navigator.serviceWorker?.ready.then(reg => reg.showNotification('Vidaamuyarchi', { body: r.text, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' })).catch(() => new Notification('Vidaamuyarchi', { body: r.text }));
    });
    localStorage.setItem('vm.fired', JSON.stringify(Object.fromEntries(Object.entries(fired).filter(([k]) => k.startsWith(TODAY)))));
  }

  function tickRest() {
    const c = document.getElementById('restClock'), l = document.getElementById('restLbl'); const left = Math.ceil((restEnd - Date.now()) / 1000);
    if (c) { c.textContent = left > 0 ? left + 's' : '--'; c.classList.toggle('low', left > 0 && left <= 10); }
    if (l) l.textContent = left > 0 ? 'counting down' : (restLen ? 'rest over' : 'tap to start');
    if (restEnd && left <= 0) { restEnd = 0; try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) { } toast('Rest over. Next set.'); }
  }
  setInterval(() => { if (restEnd) tickRest(); const sc = document.getElementById('sessClock'), x = (D.sessions || {})[view]; if (sc && x && x.start && !x.end) sc.textContent = fmtDur(Date.now() - x.start); }, 1000);

  // ---------- boot ----------
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
  setInterval(() => { const t = sgToday(); if (t !== TODAY) { if (view === TODAY) view = t; TODAY = t; render(); } notifyTick(); }, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncCsv(false).then(render); });
  window.vmRefresh = render;
  const chips = () => { const st = Sync.status, t = Sync.user ? (st.text || 'Cloud sync on') : 'Not signed in'; document.querySelectorAll('.syncchip').forEach(c => { c.textContent = (Sync.user ? (st.ok ? '\u25CF ' : '\u25CB ') : '\u25CB ') + t; c.className = 'syncchip ' + (!Sync.user ? 'off' : st.ok ? 'ok' : 'bad'); }); };
  Sync.onStatus(st => { const m = document.getElementById('syncMsg'); if (m) m.textContent = st.text; chips(); });
  document.addEventListener('click', async e => { const c = e.target.closest('.syncchip'); if (!c) return; if (!Sync.user) { tab = 'today'; window.scrollTo(0, 0); render(); return; } toast('Syncing...'); await Sync.sync(); render(); });
  chips(); setInterval(chips, 5000);
  Sync.start();
  syncCsv(false).then(render); render(); notifyTick();
})();
