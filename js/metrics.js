/* Calories in/out, deficit, and health insights. */
const Metrics = (() => {
  const P = typeof PLAN !== 'undefined' ? PLAN : require('./plan.js');
  const S = typeof Stats !== 'undefined' ? Stats : require('./stats.js');
  const HEIGHT = 169, AGE = 17, KCAL_PER_KG = 7700;
  const bmr = kg => 10 * kg + 6.25 * HEIGHT - 5 * AGE + 5; // Mifflin-St Jeor (male)
  const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;

  function weightOn(data, date) {
    const a = S.avgWeight(data.weights, date, 7); if (a != null) return a;
    const ks = Object.keys(data.weights).filter(d => d <= date).sort(); if (ks.length) return data.weights[ks[ks.length - 1]];
    const k2 = Object.keys(data.weights).sort(); return k2.length ? data.weights[k2[0]] : 89.9;
  }
  const SESSION_KCAL = { gym: 320, run: 420, test: 450, low: 250, recovery: 100, rest: 0 };

  // Energy out for a day: BMR + active. Uses watch total/active calories when present, otherwise estimates from steps and the session.
  function burn(data, date) {
    const b = data.body[date] || {}, w = weightOn(data, date), base = bmr(w);
    if (b.totalKcal > base * 0.8) return { total: b.totalKcal, bmr: base, active: Math.max(0, b.totalKcal - base), src: 'watch' };
    if (b.kcal != null && b.kcal >= 0) return { total: base + b.kcal, bmr: base, active: b.kcal, src: 'watch' };
    let active = 0, any = false;
    if (b.steps) { active += b.steps * w * 0.0005; any = true; }
    if (!b.exerciseMin && P.sessionFor(date).type !== 'rest' && S.sessionComplete(data, date)) { active += (SESSION_KCAL[P.sessionFor(date).type] || 0) * (w / 90); any = true; }
    else if (b.exerciseMin) { active += b.exerciseMin * 7 * (w / 90); any = true; }
    if (!any) return (data.food[date] || []).length ? { total: base * 1.2, bmr: base, active: base * 0.2, src: 'est' } : null;
    return { total: base + active, bmr: base, active, src: 'est' };
  }

  function daily(data, endDate, days) {
    const out = [];
    for (let i = days - 1; i >= 0; i--) {
      const date = P.addDays(endDate, -i); if (date < P.START) continue;
      const intake = S.foodTotals(data.food, date), has = (data.food[date] || []).length > 0, bu = burn(data, date);
      out.push({ date, intake: has ? intake.kcal : null, protein: has ? intake.protein : null, burn: bu ? bu.total : null, bmr: bu ? bu.bmr : null, active: bu ? bu.active : null, src: bu ? bu.src : null,
        deficit: has && bu ? bu.total - intake.kcal : null });
    }
    return out;
  }
  function movingAvg(vals, n = 7) { return vals.map((_, i) => avg(vals.slice(Math.max(0, i - n + 1), i + 1).filter(v => v != null))); }

  function deficitSummary(series) {
    const d = series.filter(x => x.deficit != null);
    const tot = d.reduce((a, x) => a + x.deficit, 0), ai = avg(series.filter(x => x.intake != null).map(x => x.intake)), ab = avg(series.filter(x => x.burn != null).map(x => x.burn));
    return { days: d.length, total: tot, avgDeficit: d.length ? tot / d.length : null, avgIntake: ai, avgBurn: ab, predictedKg: tot / KCAL_PER_KG, perWeekKg: d.length ? (tot / d.length) * 7 / KCAL_PER_KG : null, avgProtein: avg(series.filter(x => x.protein != null).map(x => x.protein)) };
  }

  const lastVal = (data, field) => { const ks = Object.keys(data.body).filter(d => data.body[d][field] != null).sort(); return ks.length ? { v: data.body[ks[ks.length - 1]][field], date: ks[ks.length - 1] } : null; };
  const avgField = (data, field, endDate, n) => avg([...Array(n)].map((_, i) => (data.body[P.addDays(endDate, -i)] || {})[field]).filter(v => v != null));

  function adherence(data, endDate, n = 14) {
    let planned = 0, done = 0, water = 0, food = 0, weigh = 0, days = 0;
    for (let i = 0; i < n; i++) {
      const d = P.addDays(endDate, -i); if (d < P.START || d > endDate) continue; days++;
      if (P.sessionFor(d).type !== 'rest') { planned++; if (S.sessionComplete(data, d)) done++; }
      if ((data.water[d] || 0) >= P.WATER) water++; if ((data.food[d] || []).length) food++; if (data.weights[d] != null) weigh++;
    }
    const pct = (a, b) => b ? Math.round(100 * a / b) : null;
    const parts = [pct(done, planned), pct(water, days), pct(food, days), pct(weigh, days)].filter(x => x != null);
    return { workout: pct(done, planned), water: pct(water, days), food: pct(food, days), weigh: pct(weigh, days), score: parts.length ? Math.round(avg(parts)) : null, days };
  }

  function insights(data, endDate) {
    const w = weightOn(data, endDate), l = S.latest(data.weights), wl = lastVal(data, 'waist'), bf = lastVal(data, 'bf'), mus = lastVal(data, 'muscle');
    const bmi = w / Math.pow(HEIGHT / 100, 2), ad = adherence(data, endDate), ser = daily(data, endDate, 14), ds = deficitSummary(ser);
    const proj = S.projection(data.weights, endDate, 70);
    return {
      weight: w, bmi, whtr: wl ? wl.v / HEIGHT : null, waist: wl ? wl.v : null, bf: bf ? bf.v : null, muscle: mus ? mus.v : null,
      fatMass: bf ? w * bf.v / 100 : null, leanMass: bf ? w * (1 - bf.v / 100) : null,
      bmr: bmr(w), steps7: avgField(data, 'steps', endDate, 7), exMin7: avgField(data, 'exerciseMin', endDate, 7), stress7: avgField(data, 'stress', endDate, 7),
      sleep7: avgField(data, 'sleepH', endDate, 7), sleepScore7: avgField(data, 'sleepScore', endDate, 7), rhr7: avgField(data, 'rhr', endDate, 7),
      adherence: ad, deficit: ds, projection: proj, toGoal: l ? l[1] - 70 : null, lost: l ? 89.9 - l[1] : 0
    };
  }
  return { bmr, weightOn, burn, daily, movingAvg, deficitSummary, adherence, insights, lastVal, HEIGHT, KCAL_PER_KG, avg };
})();
if (typeof module !== 'undefined') module.exports = Metrics;
