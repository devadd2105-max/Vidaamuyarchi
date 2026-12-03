/* Pure helpers: averages, streaks, projection, weekly report, CSV parsing. */
const Stats = (() => {
  const P = typeof PLAN !== 'undefined' ? PLAN : require('./plan.js');
  const sortedWeights = w => Object.keys(w).sort().map(d => [d, w[d]]);

  function avgWeight(weights, endDate, days = 7) {
    const from = P.addDays(endDate, -(days - 1));
    const v = Object.keys(weights).filter(d => d >= from && d <= endDate).map(d => weights[d]);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  }
  function movingAvgSeries(weights, days = 7) {
    return sortedWeights(weights).map(([d]) => [d, avgWeight(weights, d, days)]);
  }
  function latest(weights) { const s = sortedWeights(weights); return s.length ? s[s.length - 1] : null; }

  // Linear regression over the last `days` days -> kg/day slope and projected date to reach goalKg
  function projection(weights, today, goalKg = 70, days = 21) {
    const from = P.addDays(today, -days);
    const pts = sortedWeights(weights).filter(([d]) => d >= from && d <= today).map(([d, k]) => [P.diffDays(from, d), k]);
    if (pts.length < 4) return null;
    const n = pts.length, sx = pts.reduce((a, p) => a + p[0], 0), sy = pts.reduce((a, p) => a + p[1], 0);
    const sxy = pts.reduce((a, p) => a + p[0] * p[1], 0), sxx = pts.reduce((a, p) => a + p[0] * p[0], 0);
    const den = n * sxx - sx * sx; if (!den) return null;
    const slope = (n * sxy - sx * sy) / den, icpt = (sy - slope * sx) / n;
    if (slope >= -0.005) return { slope, date: null };
    const dayToGoal = (goalKg - icpt) / slope;
    return { slope, perWeek: slope * 7, date: P.addDays(from, Math.ceil(dayToGoal)) };
  }

  // Streak = consecutive qualifying days ending today (or yesterday if today not done yet).
  // skip(date) => true means the day neither counts nor breaks the streak.
  function streak(today, ok, skip = () => false) {
    let n = 0, d = today, first = true;
    for (let i = 0; i < 400; i++) {
      if (skip(d)) { d = P.addDays(d, -1); first = false; continue; }
      if (ok(d)) n++; else if (!(first && d === today)) break;
      first = false; d = P.addDays(d, -1);
    }
    return n;
  }

  function itemDone(data, date, it) {
    const d = (data.done || {})[date] || {};
    if (d._all || d[it.id]) return true;
    if (it.type === 'w' || it.type === 'bw' || it.type === 'time') {
      const sets = (((data.sets || {})[date] || {})[it.name]) || [];
      return sets.filter(s => s.d).length >= it.sets;
    }
    return false;
  }
  function sessionComplete(data, date) {
    const s = P.sessionFor(date);
    return s.items.length > 0 && s.items.every(it => itemDone(data, date, it));
  }
  function sessionProgress(data, date) {
    const s = P.sessionFor(date); const n = s.items.length;
    return n ? s.items.filter(it => itemDone(data, date, it)).length / n : 0;
  }
  const foodTotals = (food, date) => (food[date] || []).reduce((a, f) => ({ kcal: a.kcal + (+f.kcal || 0), protein: a.protein + (+f.protein || 0) }), { kcal: 0, protein: 0 });

  function streaks(data, today) {
    return {
      workout: streak(today, d => sessionComplete(data, d), d => P.sessionFor(d).type === 'rest' || d < P.START),
      water: streak(today, d => (data.water[d] || 0) >= P.WATER),
      food: streak(today, d => (data.food[d] || []).length > 0),
      weigh: streak(today, d => data.weights[d] != null)
    };
  }

  function weeklyReport(data, endDate) {
    const start = P.addDays(endDate, -6), prevEnd = P.addDays(endDate, -7);
    const a = avgWeight(data.weights, endDate), b = avgWeight(data.weights, prevEnd);
    const c = avgWeight(data.weights, P.addDays(prevEnd, -7));
    let sessions = 0, planned = 0, waterDays = 0, kcalDays = [], proteinDays = [];
    for (let i = 0; i < 7; i++) {
      const d = P.addDays(start, i);
      if (d >= P.START && P.sessionFor(d).type !== 'rest') { planned++; if (sessionComplete(data, d)) sessions++; }
      if ((data.water[d] || 0) >= P.WATER) waterDays++;
      const t = foodTotals(data.food, d); if (t.kcal) { kcalDays.push(t.kcal); proteinDays.push(t.protein); }
    }
    const avg = arr => arr.length ? Math.round(arr.reduce((x, y) => x + y, 0) / arr.length) : null;
    const change = a != null && b != null ? a - b : null;
    const prevChange = b != null && c != null ? b - c : null;
    let hint = 'Log your weight daily so the weekly average is reliable.';
    if (change != null) {
      if (change > -0.5 && prevChange != null && prevChange > -0.5) hint = 'Average dropped less than 0.5 kg two weeks running. Cut about 150 kcal (one bowl of rice) or add one 30-min walk, not both.';
      else if (change <= -1.3) hint = 'Dropping faster than about 1.3 kg a week. Make sure you are eating at least 2,100 kcal and 160 g protein.';
      else hint = 'Pace looks fine. Keep calories and protein steady.';
    }
    return { avg: a, prevAvg: b, change, sessions, planned, waterDays, avgKcal: avg(kcalDays), avgProtein: avg(proteinDays), hint };
  }

  // CSV with header: date,steps,calories,body_fat (any order; also accepts weight, waist). Date as YYYY-MM-DD, D/M/YYYY or M/D/YYYY.
  function normDate(s) {
    s = (s || '').trim(); let m;
    if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
    if ((m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/))) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; // day first (SG)
    return null;
  }
  function parseCSV(text) {
    const lines = text.trim().split(/\r?\n/).filter(Boolean); if (lines.length < 2) return [];
    const head = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/[^a-z_]/g, ''));
    const idx = n => head.findIndex(h => n.includes(h));
    const iDate = idx(['date', 'day']), iSteps = idx(['steps', 'step_count', 'stepcount']), iCal = idx(['calories', 'activecalories', 'caloriesburned', 'kcal']),
      iBf = idx(['body_fat', 'bodyfat', 'bodyfatpercentage', 'fat']), iW = idx(['weight', 'weightkg']), iWaist = idx(['waist']);
    if (iDate < 0) return [];
    const num = v => { const x = parseFloat(v); return isNaN(x) ? undefined : x; };
    const out = [];
    for (const ln of lines.slice(1)) {
      const c = ln.split(','); const date = normDate(c[iDate]); if (!date) continue;
      const r = { date };
      if (iSteps >= 0) r.steps = num(c[iSteps]); if (iCal >= 0) r.kcal = num(c[iCal]);
      if (iBf >= 0) r.bf = num(c[iBf]); if (iW >= 0) r.weight = num(c[iW]); if (iWaist >= 0) r.waist = num(c[iWaist]);
      out.push(r);
    }
    return out;
  }
  return { avgWeight, movingAvgSeries, latest, projection, streak, streaks, sessionComplete, sessionProgress, itemDone, foodTotals, weeklyReport, parseCSV, normDate, sortedWeights };
})();
if (typeof module !== 'undefined') module.exports = Stats;
