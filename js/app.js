/* Vidaamuyarchi app UI */
(() => {
  'use strict';
  const D = Store.data;
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sgToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Singapore' }).format(new Date());
  const sgNow = () => { const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Singapore', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date()); return { h: +p.find(x => x.type === 'hour').value % 24, m: +p.find(x => x.type === 'minute').value }; };
  const nice = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const f1 = n => (n == null || isNaN(n) ? '--' : (Math.round(n * 10) / 10).toFixed(1));
  let TODAY = sgToday(), tab = 'today', view = TODAY, planWeek = null, photoData = null, report = false;

  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 1800); }

  // ---------- derived ----------
  const curAvg = () => Stats.avgWeight(D.weights, view) ?? Stats.avgWeight(D.weights, TODAY, 14) ?? (Stats.latest(D.weights) || [0, null])[1];
  const targetKcal = () => PLAN.calorieTarget(curAvg() ?? 89.9);

  function ring(pct, color, val, label) {
    const r = 30, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, pct));
    return `<div class="ring"><svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="${r}" fill="none" stroke="#2a2a37" stroke-width="8"/><circle cx="40" cy="40" r="${r}" fill="none" stroke="${color}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${c * p} ${c}" transform="rotate(-90 40 40)"/><text x="40" y="45" text-anchor="middle" fill="#f3f1ea" font-size="15" font-weight="800">${Math.round(p * 100)}%</text></svg><div class="v">${val}</div><div class="l">${label}</div></div>`;
  }

  // ---------- TODAY ----------
  function renderToday() {
    const s = PLAN.sessionFor(view), dn = D.done[view] || {}, wl = PLAN.weekLabel(view);
    const water = D.water[view] || 0, ft = Stats.foodTotals(D.food, view), body = D.body[view] || {};
    const kt = targetKcal(), st = Stats.streaks(D, TODAY), tgt = PLAN.targetFor(view);
    const lastLift = id => { for (let i = 1; i < 120; i++) { const d = PLAN.addDays(view, -i); const nm = s.items.find(x => x.id === id)?.name; if (!nm) return ''; const ld = D.lifts[d]; if (ld) { const prev = PLAN.sessionFor(d); const it = prev.items.find(x => x.name === nm); if (it && ld[it.id]) return ld[it.id]; } } return ''; };
    const showLift = s.type === 'gym';
    const items = s.items.map(it => `<div class="ex ${dn[it.id] ? 'done' : ''}"><input type="checkbox" data-act="tick" data-id="${it.id}" ${dn[it.id] ? 'checked' : ''}><div class="nm"><b>${esc(it.name)}</b><small>${it.sets > 1 || it.reps ? `${it.sets > 1 ? it.sets + ' x ' : ''}${esc(it.reps)}` : ''}</small></div>${showLift && it.sets >= 2 && !/plank|crunch|raise|abs/i.test(it.name) ? `<input class="lw" type="number" inputmode="decimal" step="0.5" placeholder="${lastLift(it.id) || 'kg'}" value="${(D.lifts[view] || {})[it.id] || ''}" data-change="lift" data-id="${it.id}">` : ''}</div>`).join('');
    const complete = Stats.sessionComplete(D, view);
    const results = D.results[view] || {};
    const resultBox = (s.trial || s.tests) ? `<div class="card"><h3>Record results</h3><div class="row">${s.trial ? `<input placeholder="2.4 km time (m:ss)" value="${esc(results.tt || '')}" data-change="res" data-k="tt">` : `<input type="number" inputmode="numeric" placeholder="Push-ups (1 min)" value="${results.pushups || ''}" data-change="res" data-k="pushups"><input type="number" inputmode="numeric" placeholder="Sit-ups (1 min)" value="${results.situps || ''}" data-change="res" data-k="situps">`}</div></div>` : '';
    const waistBox = (PLAN.dow(view) === 0 || view === PLAN.GOAL) ? `<div class="card"><h3>Weekly measurement</h3><input type="number" inputmode="decimal" step="0.5" placeholder="Waist at belly button (cm)" value="${body.waist || ''}" data-change="waist"></div>` : '';
    const wd = D.weights[view];
    return `
    <div class="card hero"><div><span class="tag ${s.type === 'test' ? 'red' : ''}">${esc(s.dayName)}</span>${wl ? `<span class="tag">${wl[0]}</span>` : ''}<span class="tag">${esc(s.time)}</span></div>
      <h2>${esc(s.title)}</h2><div class="sub">${s.note ? esc(s.note) : 'Show up. Log every set. Never miss twice.'}</div>
      <div class="row" style="margin-top:10px"><button class="btn ${complete ? 'alt' : 'gold'}" data-act="session-done">${complete ? 'Session complete. Undo' : 'Mark session complete'}</button></div></div>
    <div class="card"><h3>Session</h3>${items}</div>
    ${resultBox}
    <div class="card"><h3>Today</h3><div class="rings">${ring(water / PLAN.WATER, '#4aa3ff', (water / 1000).toFixed(2) + ' L', 'Water')}${ring(ft.kcal / kt, '#f4b942', Math.round(ft.kcal), 'of ' + kt + ' kcal')}${ring(ft.protein / PLAN.PROTEIN, '#3ddc97', Math.round(ft.protein) + ' g', 'Protein')}${ring((body.steps || 0) / 10000, '#e63946', (body.steps || 0).toLocaleString(), 'Steps')}</div></div>
    <div class="card"><h3>Quick log</h3>
      <div class="row"><input id="wIn" type="number" inputmode="decimal" step="0.1" placeholder="Weight kg (empty stomach)" value="${wd || ''}"><button class="btn fix" data-act="save-weight">Save</button></div>
      <div class="note" style="margin:4px 0 10px">Target for ${nice(view)}: ${f1(tgt)} kg${wd ? `, today ${f1(wd)} (${wd - tgt <= 0.6 ? 'on track' : 'above target'})` : ''}</div>
      <div class="chips"><button class="chip" data-act="water" data-ml="250">+250 ml</button><button class="chip" data-act="water" data-ml="500">+500 ml</button><button class="chip" data-act="water" data-ml="750">+750 ml</button><button class="chip" data-act="water" data-ml="-250">-250</button></div></div>
    ${waistBox}
    <div class="card"><h3>Streaks</h3><div class="streaks"><div class="streak"><b>${st.workout}</b><small>Workout</small></div><div class="streak"><b>${st.water}</b><small>Water 3 L</small></div><div class="streak"><b>${st.food}</b><small>Food logged</small></div><div class="streak"><b>${st.weigh}</b><small>Weigh-in</small></div></div></div>`;
  }

  // ---------- WEIGHT ----------
  function chartSVG() {
    const W = 640, H = 300, pl = 48, pr = 10, pt = 12, pb = 34;
    const x0 = PLAN.START, x1 = PLAN.GOAL, span = PLAN.diffDays(x0, x1);
    const pts = Stats.sortedWeights(D.weights).filter(([d]) => d >= x0);
    const ma = Stats.movingAvgSeries(D.weights).filter(([d]) => d >= x0);
    const tg = []; for (let i = 0; i <= span; i += 3) { const d = PLAN.addDays(x0, i); tg.push([d, PLAN.targetFor(d)]); }
    const all = [...pts.map(p => p[1]), ...tg.map(p => p[1])];
    const lo = Math.floor(Math.min(...all) - 1), hi = Math.ceil(Math.max(...all) + 1);
    const X = d => pl + (PLAN.diffDays(x0, d) / span) * (W - pl - pr), Y = v => pt + (1 - (v - lo) / (hi - lo)) * (H - pt - pb);
    const path = a => a.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('');
    let grid = ''; const stp = hi - lo > 14 ? 4 : 2; for (let v = lo; v <= hi; v += stp) grid += `<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="#2a2a37"/><text x="${pl - 6}" y="${Y(v) + 4}" text-anchor="end" fill="#9a98a6" font-size="19">${v}</text>`;
    const months = [['2026-12-03', 'Dec'], ['2027-01-01', 'Jan'], ['2027-02-01', 'Feb'], ['2027-03-01', 'Mar']];
    let xl = months.map(([d, l]) => `<text x="${X(d)}" y="${H - 8}" fill="#9a98a6" font-size="19" text-anchor="middle">${l}</text>`).join('');
    const tx = X(TODAY > x1 ? x1 : TODAY < x0 ? x0 : TODAY);
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Weight chart">${grid}${xl}<line x1="${tx}" x2="${tx}" y1="${pt}" y2="${H - pb}" stroke="#4a1a21" stroke-dasharray="3 3"/>
      <path d="${path(tg)}" fill="none" stroke="#f4b942" stroke-width="2" stroke-dasharray="6 5"/>
      ${ma.length > 1 ? `<path d="${path(ma)}" fill="none" stroke="#3ddc97" stroke-width="3" stroke-linejoin="round"/>` : ''}
      ${pts.map(p => `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="3.5" fill="#e63946"/>`).join('')}</svg>
      <div class="legend"><span><i style="background:#e63946"></i>Daily</span><span><i style="background:#3ddc97"></i>7-day average</span><span><i style="background:#f4b942"></i>Target</span></div>`;
  }
  function renderWeight() {
    const l = Stats.latest(D.weights), a7 = Stats.avgWeight(D.weights, TODAY), pr = Stats.projection(D.weights, TODAY, 70);
    const t = PLAN.targetFor(TODAY), lost = l ? 89.9 - l[1] : 0, wr = Stats.weeklyReport(D, view);
    const diff = a7 != null ? a7 - t : null;
    const rows = Stats.sortedWeights(D.weights).slice(-14).reverse().map(([d, k]) => `<div class="foodrow"><span>${nice(d)}</span><span><b>${f1(k)} kg</b> <button data-act="del-weight" data-d="${d}" aria-label="Delete">&times;</button></span></div>`).join('') || '<div class="note">No entries yet. Log your first weigh-in on Today.</div>';
    return `<div class="card"><h3>Weight vs target</h3>${chartSVG()}</div>
    <div class="card"><h3>Status</h3>
      <div class="kv"><span>Latest</span><b>${l ? f1(l[1]) + ' kg (' + l[0] + ')' : '--'}</b></div>
      <div class="kv"><span>7-day average</span><b>${f1(a7)} kg</b></div>
      <div class="kv"><span>Target today</span><b>${f1(t)} kg</b></div>
      <div class="kv"><span>Versus target</span><b class="${diff == null ? '' : diff <= 0.6 ? 'good' : diff <= 1.5 ? 'warn' : 'bad'}">${diff == null ? '--' : (diff > 0 ? '+' : '') + f1(diff) + ' kg ' + (diff <= 0.6 ? '(on track)' : '(behind)')}</b></div>
      <div class="kv"><span>Lost so far</span><b class="good">${f1(lost)} kg</b></div>
      <div class="kv"><span>Pace (last 3 weeks)</span><b>${pr && pr.perWeek ? f1(pr.perWeek) + ' kg/week' : 'need 4+ entries'}</b></div>
      <div class="kv"><span>Projected 70 kg</span><b>${pr && pr.date ? nice(pr.date) : '--'}</b></div></div>
    <div class="card"><h3>Weekly report (7 days to ${nice(view)})</h3>
      <div class="kv"><span>Average weight</span><b>${f1(wr.avg)} kg${wr.change != null ? ' (' + (wr.change > 0 ? '+' : '') + f1(wr.change) + ' vs last week)' : ''}</b></div>
      <div class="kv"><span>Sessions done</span><b>${wr.sessions} / ${wr.planned}</b></div>
      <div class="kv"><span>Water goal days</span><b>${wr.waterDays} / 7</b></div>
      <div class="kv"><span>Avg calories / protein</span><b>${wr.avgKcal ?? '--'} kcal / ${wr.avgProtein ?? '--'} g</b></div>
      <p class="note">${esc(wr.hint)}</p></div>
    <div class="card"><h3>Recent entries</h3>${rows}</div>`;
  }

  // ---------- FOOD ----------
  function renderFood() {
    const list = D.food[view] || [], t = Stats.foodTotals(D.food, view), kt = targetKcal();
    const rows = list.map((f, i) => `<div class="foodrow"><span><b>${esc(f.name)}</b><br><span class="note">${f.g ? esc(f.g) + ' g, ' : ''}${Math.round(f.protein || 0)} g protein</span></span><span><b>${Math.round(f.kcal)} kcal</b> <button data-act="del-food" data-i="${i}" aria-label="Delete">&times;</button></span></div>`).join('') || '<div class="note">Nothing logged for this day.</div>';
    const chips = D.meals.map((m, i) => `<button class="chip" data-act="meal" data-i="${i}">${esc(m.name)} ${Math.round(m.kcal)}</button>`).join('');
    const hasKey = !!D.settings.geminiKey;
    return `<div class="card hero"><h3>Today's intake</h3><h2>${Math.round(t.kcal)} <small style="font-size:14px;color:#9a98a6">of ${kt} kcal</small></h2><div class="sub">Protein ${Math.round(t.protein)} g of ${PLAN.PROTEIN} g. Remaining ${Math.max(0, kt - Math.round(t.kcal))} kcal (never go below 2,100).</div></div>
    <div class="card"><h3>Photo to calories</h3>
      ${hasKey ? '' : '<p class="note warn">Add your Gemini API key in Plan &gt; Settings to enable this.</p>'}
      <input id="photoIn" type="file" accept="image/*" capture="environment" data-change="photo">
      ${photoData ? `<img class="photo" src="${photoData.url}" alt="Food photo">` : ''}
      <div class="row" style="margin-top:8px"><input id="gIn" type="number" inputmode="decimal" placeholder="Total mass of food (g)"><button class="btn fix" data-act="analyze" ${hasKey && photoData ? '' : 'disabled'}>Estimate</button></div>
      <p class="note">Estimates are usually within 15-20%. Check and edit before saving. Weigh your rice, meat and oil for the first 2 weeks.</p><div id="aiOut"></div></div>
    <div class="card"><h3>Add manually</h3>
      <input id="fName" placeholder="Food (e.g. chicken rice, small)" style="margin-bottom:8px">
      <div class="row"><input id="fKcal" type="number" inputmode="decimal" placeholder="kcal"><input id="fPro" type="number" inputmode="decimal" placeholder="protein g"></div>
      <div class="row" style="margin-top:8px"><button class="btn" data-act="add-food">Add</button><button class="btn alt" data-act="add-food-save">Add + save as meal</button></div>
      ${chips ? `<h3 style="margin-top:14px">Saved meals</h3><div class="chips">${chips}</div>` : ''}</div>
    <div class="card"><h3>${nice(view)}</h3>${rows}</div>`;
  }

  async function analyzePhoto() {
    const out = $('#aiOut'); const g = parseFloat($('#gIn').value) || null;
    out.innerHTML = '<p class="note">Analysing...</p>';
    const prompt = `You are a nutrition estimator for Singapore food. Estimate the calories and protein in this meal photo.${g ? ` The total mass of the food is ${g} g; use it to scale portions.` : ''} Respond ONLY with JSON: {"name": short meal name, "kcal": number, "protein": number (grams), "notes": one short sentence on assumptions}.`;
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': D.settings.geminiKey },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: 'image/jpeg', data: photoData.b64 } }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.2 } })
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error?.message || 'Request failed (' + r.status + ')');
      const txt = j.candidates?.[0]?.content?.parts?.map(p => p.text).join('') || '';
      const o = JSON.parse(txt.replace(/^```json|```$/g, '').trim());
      out.innerHTML = `<div class="card" style="background:#1d1d27"><input id="aName" value="${esc(o.name)}"><div class="row" style="margin:8px 0"><input id="aKcal" type="number" value="${Math.round(o.kcal)}"><input id="aPro" type="number" value="${Math.round(o.protein)}"></div><div class="note">${esc(o.notes || '')} (kcal / protein g)</div><div class="row" style="margin-top:8px"><button class="btn" data-act="save-ai" data-g="${g || ''}">Save to log</button></div></div>`;
    } catch (e) { out.innerHTML = `<p class="bad">Could not estimate: ${esc(e.message)}</p>`; }
  }
  function loadPhoto(file) {
    if (!file) return;
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(1, 1024 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      const data = c.toDataURL('image/jpeg', 0.82); photoData = { url: data, b64: data.split(',')[1] }; URL.revokeObjectURL(url); render();
    };
    img.src = url;
  }

  // ---------- BODY ----------
  function renderBody() {
    const b = D.body[view] || {}, recent = Object.keys(D.body).sort().slice(-7).reverse();
    const res = Object.keys(D.results).sort();
    const tts = res.filter(d => D.results[d].tt), tests = res.filter(d => D.results[d].pushups || D.results[d].situps);
    const bfs = Object.keys(D.body).filter(d => D.body[d].bf).sort(); const lastBf = bfs.length ? D.body[bfs[bfs.length - 1]].bf : null;
    const waists = Object.keys(D.body).filter(d => D.body[d].waist).sort();
    return `<div class="card hero"><h3>${nice(view)}</h3><div class="rings">
      ${ring((b.steps || 0) / 10000, '#e63946', (b.steps || 0).toLocaleString(), 'Steps')}${ring((b.kcal || 0) / 800, '#f4b942', b.kcal || 0, 'Active kcal')}${ring(lastBf ? (45 - lastBf) / 33 : 0, '#3ddc97', lastBf ? lastBf + '%' : '--', 'Body fat')}${ring(waists.length ? (95 - D.body[waists[waists.length - 1]].waist) / 20 : 0, '#4aa3ff', waists.length ? D.body[waists[waists.length - 1]].waist + ' cm' : '--', 'Waist')}</div></div>
    <div class="card"><h3>Watch data</h3>
      <button class="btn gold" data-act="sync-csv">Sync from Google Sheet</button>
      <p class="note">Samsung Health has no web link, so the watch data comes through a Health Sync export to a Google Sheet. Set the sheet link in Plan &gt; Settings. Or type today's numbers below.</p>
      <div class="row"><input type="number" inputmode="numeric" placeholder="Steps" value="${b.steps || ''}" data-change="body" data-k="steps"><input type="number" inputmode="numeric" placeholder="Active kcal" value="${b.kcal || ''}" data-change="body" data-k="kcal"></div>
      <div class="row" style="margin-top:8px"><input type="number" inputmode="decimal" step="0.1" placeholder="Body fat % (watch)" value="${b.bf || ''}" data-change="body" data-k="bf"><input type="number" inputmode="decimal" step="0.5" placeholder="Waist cm" value="${b.waist || ''}" data-change="body" data-k="waist"></div>
      <p class="note">Watch body fat is a rough estimate. Compare weekly readings taken under the same conditions, and trust the waist and the mirror more.</p></div>
    <div class="card"><h3>2.4 km time trials</h3>${tts.map(d => `<div class="kv"><span>${nice(d)}</span><b>${esc(D.results[d].tt)}</b></div>`).join('') || '<div class="note">First trial: Thu 31 Dec. Enter it on that day in Today.</div>'}</div>
    <div class="card"><h3>Push-up / sit-up tests (1 min)</h3>${tests.map(d => `<div class="kv"><span>${nice(d)}</span><b>${D.results[d].pushups || '--'} / ${D.results[d].situps || '--'}</b></div>`).join('') || '<div class="note">First test: Sat 5 Dec.</div>'}</div>
    <div class="card"><h3>Recent watch entries</h3>${recent.map(d => { const x = D.body[d]; return `<div class="kv"><span>${nice(d)}</span><b>${x.steps ? x.steps.toLocaleString() + ' steps' : ''} ${x.kcal ? x.kcal + ' kcal' : ''} ${x.bf ? x.bf + '%' : ''}</b></div>`; }).join('') || '<div class="note">No entries yet.</div>'}</div>`;
  }

  // ---------- PLAN ----------
  function renderPlan() {
    const mon = planWeek || PLAN.mondayOf(view), days = [...Array(7)].map((_, i) => PLAN.addDays(mon, i));
    const strip = days.map(d => { const s = PLAN.sessionFor(d), ok = Stats.sessionComplete(D, d); return `<button data-act="goto" data-d="${d}" class="${d === view ? 'on' : ''}">${s.dayName.slice(0, 3)}<br>${+d.slice(8)}<span class="dot">${d < PLAN.START ? '' : ok ? '&#9989;' : s.type === 'rest' ? '&#128564;' : s.type === 'test' ? '&#127937;' : '&#9899;'}</span></button>`; }).join('');
    const list = days.filter(d => d >= PLAN.START).map(d => { const s = PLAN.sessionFor(d); return `<div class="kv"><span>${s.dayName.slice(0, 3)} ${+d.slice(8)}</span><b style="text-align:right">${esc(s.title)}</b></div>`; }).join('');
    const wrows = PLAN.WEEKS.map(w => `<tr><td>${w[0]}</td><td>${w[1].slice(5)}</td><td>${esc(w[2])}</td><td><b>${f1(w[3])}</b></td></tr>`).join('');
    const S = D.settings;
    return `<div class="card"><h3>Week of ${nice(mon)}</h3><div class="row" style="margin-bottom:8px"><button class="btn alt fix" data-act="wk" data-n="-7">&#8249;</button><div class="wk">${strip}</div><button class="btn alt fix" data-act="wk" data-n="7">&#8250;</button></div>${list}</div>
    <div class="card"><h3>15-week plan</h3><table><tr><th></th><th>Mon</th><th>Focus</th><th>kg</th></tr>${wrows}</table><p class="note">Phase 3 (16 Mar to 31 May): same split, about 0.9 kg a week to about 71-72 kg by 30 Apr and 70 kg by mid-May.</p></div>
    <div class="card"><h3>Settings</h3>
      <label class="note">Gemini API key (for photo calories, stored only on this device)</label><input id="sKey" type="password" placeholder="Paste key" value="${esc(S.geminiKey)}" style="margin:4px 0 10px">
      <label class="note">Published Google Sheet CSV link (watch data)</label><input id="sCsv" placeholder="https://docs.google.com/.../pub?output=csv" value="${esc(S.csvUrl)}" style="margin:4px 0 10px">
      <div class="row"><button class="btn" data-act="save-settings">Save settings</button><button class="btn alt" data-act="notify">${S.notify ? 'Notifications: ON' : 'Enable notifications'}</button></div>
      <p class="note">Notifications fire while the app is open or running in the background. Your Gym calendar reminders are the reliable wake-up alarm.</p></div>
    <div class="card"><h3>Backup and move between devices</h3>
      <div class="row"><button class="btn alt" data-act="export">Copy backup</button><button class="btn alt" data-act="import">Restore from box</button></div>
      <textarea id="bk" placeholder="Backup JSON appears here. Paste a backup here and tap Restore."></textarea>
      <p class="note">Data lives on each device. Use Copy backup, then paste it on another device and tap Restore to move it.</p></div>`;
  }

  // ---------- render + events ----------
  function render() {
    $('#daysLeft').textContent = Math.max(0, PLAN.diffDays(TODAY, PLAN.GOAL));
    $('#dateLabel').textContent = view === TODAY ? 'Today, ' + nice(view) : nice(view);
    document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    const y = window.scrollY;
    $('#view').innerHTML = { today: renderToday, weight: renderWeight, food: renderFood, body: renderBody, plan: renderPlan }[tab]();
    window.scrollTo(0, y);
  }

  const act = {
    tick(el) { Store.toggle(view, el.dataset.id); render(); },
    'session-done'() { const d = (D.done[view] = D.done[view] || {}); const s = PLAN.sessionFor(view); if (Stats.sessionComplete(D, view)) { delete d._all; s.items.forEach(i => delete d[i.id]); } else { d._all = true; s.items.forEach(i => d[i.id] = true); toast('Session complete. Streak +1'); } Store.save(); render(); },
    'save-weight'() { const v = parseFloat($('#wIn').value); if (!v || v < 30 || v > 250) return toast('Enter a valid weight'); Store.setWeight(view, v); toast('Weight saved'); render(); },
    water(el) { Store.addWater(view, +el.dataset.ml); render(); },
    'del-weight'(el) { Store.setWeight(el.dataset.d, null); render(); },
    'add-food'() { addFood(false); }, 'add-food-save'() { addFood(true); },
    'del-food'(el) { Store.removeFood(view, +el.dataset.i); render(); },
    meal(el) { const m = D.meals[+el.dataset.i]; Store.addFood(view, { ...m }); toast('Added ' + m.name); render(); },
    analyze() { analyzePhoto(); },
    'save-ai'(el) { Store.addFood(view, { name: $('#aName').value || 'Meal', kcal: +$('#aKcal').value || 0, protein: +$('#aPro').value || 0, g: el.dataset.g || '' }); photoData = null; toast('Saved'); render(); },
    goto(el) { view = el.dataset.d; planWeek = null; tab = 'today'; render(); },
    wk(el) { planWeek = PLAN.addDays(planWeek || PLAN.mondayOf(view), +el.dataset.n); render(); },
    'save-settings'() { D.settings.geminiKey = $('#sKey').value.trim(); D.settings.csvUrl = $('#sCsv').value.trim(); Store.save(); toast('Settings saved'); },
    async notify() { if (!('Notification' in window)) return toast('Not supported here'); const p = await Notification.requestPermission(); D.settings.notify = p === 'granted'; Store.save(); toast(D.settings.notify ? 'Notifications on' : 'Permission denied'); render(); },
    export() { $('#bk').value = Store.exportJSON(); $('#bk').select(); try { navigator.clipboard.writeText($('#bk').value); toast('Copied'); } catch (e) { toast('Select and copy'); } },
    import() { try { Store.importJSON($('#bk').value); toast('Restored'); location.reload(); } catch (e) { toast('Invalid backup'); } },
    async 'sync-csv'() { await syncCsv(true); render(); }
  };
  function addFood(save) {
    const name = $('#fName').value.trim(), kcal = parseFloat($('#fKcal').value), protein = parseFloat($('#fPro').value) || 0;
    if (!name || isNaN(kcal)) return toast('Enter a name and calories');
    Store.addFood(view, { name, kcal, protein }); if (save) Store.saveMeal({ name, kcal, protein }); toast('Added'); render();
  }
  const change = {
    lift(el) { Store.setLift(view, el.dataset.id, el.value); },
    res(el) { Store.setResult(view, { [el.dataset.k]: el.dataset.k === 'tt' ? el.value : +el.value || undefined }); toast('Saved'); },
    waist(el) { Store.setBody(view, { waist: +el.value || undefined }); toast('Saved'); },
    body(el) { Store.setBody(view, { [el.dataset.k]: +el.value || undefined }); toast('Saved'); render(); },
    photo(el) { loadPhoto(el.files[0]); }
  };
  $('#view').addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (el && act[el.dataset.act]) act[el.dataset.act](el); });
  $('#view').addEventListener('change', e => { const el = e.target.closest('[data-change]'); if (el && change[el.dataset.change]) change[el.dataset.change](el); });
  $('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { tab = b.dataset.tab; window.scrollTo(0, 0); render(); } });
  $('#prevDay').onclick = () => { view = PLAN.addDays(view, -1); planWeek = null; render(); };
  $('#nextDay').onclick = () => { view = PLAN.addDays(view, 1); planWeek = null; render(); };
  $('#dateLabel').onclick = () => { view = TODAY; planWeek = null; render(); };

  // ---------- watch CSV ----------
  async function syncCsv(manual) {
    if (!D.settings.csvUrl) { if (manual) toast('Add the sheet link in Plan > Settings'); return; }
    try {
      const r = await fetch(D.settings.csvUrl, { cache: 'no-store' }); if (!r.ok) throw new Error(r.status);
      const rows = Stats.parseCSV(await r.text()); let n = 0;
      rows.forEach(x => { const p = {}; if (x.steps != null) p.steps = x.steps; if (x.kcal != null) p.kcal = x.kcal; if (x.bf != null) p.bf = x.bf; if (x.waist != null) p.waist = x.waist; if (Object.keys(p).length) { Store.setBody(x.date, p); n++; } if (x.weight && !D.weights[x.date]) Store.setWeight(x.date, x.weight); });
      if (manual) toast(n ? `Synced ${n} days` : 'No usable rows found');
    } catch (e) { if (manual) toast('Sync failed: check the link is published as CSV'); }
  }

  // ---------- notifications ----------
  const REMINDERS = [
    { id: 'wake', h: 4, m: 45, text: 'Rise. Weigh in on an empty stomach, banana, water. Session at 5:00.', need: () => D.weights[TODAY] == null },
    { id: 'water1', h: 12, m: 0, text: 'Water check: you should be past 1.2 L.', need: () => (D.water[TODAY] || 0) < 1200 },
    { id: 'water2', h: 16, m: 0, text: 'Water check: aim for 2 L by now.', need: () => (D.water[TODAY] || 0) < 2000 },
    { id: 'food', h: 20, m: 30, text: 'Log your food so the day counts.', need: () => (D.food[TODAY] || []).length < 2 },
    { id: 'water3', h: 20, m: 0, text: 'Finish your 3 L of water before bed.', need: () => (D.water[TODAY] || 0) < 2700 },
    { id: 'sleep', h: 21, m: 15, text: 'Pack the gym bag. Sleep by 9:30 PM for the 5 AM session.', need: () => true }
  ];
  function notifyTick() {
    if (!D.settings.notify || !('Notification' in window) || Notification.permission !== 'granted') return;
    const { h, m } = sgNow(); const fired = JSON.parse(localStorage.getItem('vm.fired') || '{}');
    REMINDERS.forEach(r => {
      const key = TODAY + r.id; if (fired[key] || h * 60 + m < r.h * 60 + r.m || h * 60 + m > r.h * 60 + r.m + 30) return;
      fired[key] = 1; if (!r.need()) return;
      navigator.serviceWorker?.ready.then(reg => reg.showNotification('Vidaamuyarchi', { body: r.text, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' })).catch(() => new Notification('Vidaamuyarchi', { body: r.text }));
    });
    localStorage.setItem('vm.fired', JSON.stringify(Object.fromEntries(Object.entries(fired).filter(([k]) => k.startsWith(TODAY)))));
  }

  // ---------- boot ----------
  (function setupFromHash() {
    const m = location.hash.match(/key=([^&]+)/);
    if (m) { try { D.settings.geminiKey = decodeURIComponent(m[1]); Store.save(); history.replaceState(null, '', location.pathname + location.search); setTimeout(() => toast('API key saved on this device'), 400); } catch (e) { /* ignore */ } }
  })();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
  setInterval(() => { const t = sgToday(); if (t !== TODAY) { if (view === TODAY) view = t; TODAY = t; render(); } notifyTick(); }, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { syncCsv(false).then(render); } });
  syncCsv(false).then(render); render(); notifyTick();
})();
