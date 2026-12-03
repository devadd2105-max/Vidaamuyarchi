/* Smart progression: reads what you actually logged and sets the next targets (double progression).
   Deterministic and explainable: every suggestion comes with a reason. */
const Progression = (() => {
  const P = typeof PLAN !== 'undefined' ? PLAN : require('./plan.js');
  // Your starting machine weights (usual circuit: 12 reps at 27.5 kg).
  const BASELINE = { 'seated leg curl': 27.5, 'pectoral fly': 27.5, 'lat pulldown': 27.5, 'low row': 27.5, 'seated leg press': 27.5 };
  const LOWER = /squat|deadlift|leg press|rdl|romanian|leg curl/i;

  function parseReps(s) {
    const m = String(s).match(/(\d+)(?:\s*-\s*(\d+))?/);
    if (!m) return { lo: 8, hi: 8 };
    return { lo: +m[1], hi: +(m[2] || m[1]) };
  }
  const step = name => (LOWER.test(name) ? 5 : 2.5);
  const r05 = x => Math.round(x * 2) / 2;
  const key = name => name.trim().toLowerCase();

  function setsFor(data, date, name) { return (((data.sets || {})[date] || {})[name]) || []; }
  function doneSets(data, date, name) { return setsFor(data, date, name).filter(s => s.d && (s.r > 0 || s.w > 0)); }

  // Past sessions (before `date`) with at least one completed set of this exercise, newest first.
  function history(data, name, date) {
    return Object.keys(data.sets || {}).filter(d => d < date && doneSets(data, d, name).length).sort().reverse()
      .map(d => ({ date: d, sets: doneSets(data, d, name) }));
  }

  function suggest(data, item, date) {
    const type = item.type, plannedSets = item.sets;
    if (type === 'time') {
      const h = history(data, item.name, date)[0]; const base = parseReps(item.reps).lo;
      if (!h) return { r: base, sets: plannedSets, reason: 'Hold as long as you can with good form.' };
      const best = Math.max(...h.sets.map(s => s.r || 0)), all = h.sets.length >= plannedSets;
      return { r: all ? best + 5 : best, sets: plannedSets, reason: all ? `Last time ${best}s on all sets. Add 5 seconds.` : `Last time ${best}s. Complete all sets first.` };
    }
    const { lo, hi } = parseReps(item.reps);
    const hist = history(data, item.name, date);
    if (type === 'bw') {
      if (!hist.length) return { r: lo, sets: plannedSets, reason: 'Bodyweight: aim for the target reps with clean form.' };
      const mn = Math.min(...hist[0].sets.map(s => s.r || 0));
      return mn >= hi && hist[0].sets.length >= plannedSets ? { r: hi + 2, sets: plannedSets, reason: `All sets hit ${hi}+ last time. Go for ${hi + 2}.` } : { r: Math.min(hi, Math.max(lo, mn + 1)), sets: plannedSets, reason: `Last time your lowest set was ${mn}. Add a rep.` };
    }
    if (!hist.length) {
      const b = BASELINE[key(item.name)];
      return b ? { w: b, r: lo, sets: plannedSets, reason: `Start at your usual ${b} kg and aim for ${lo} clean reps.` } : { w: null, r: lo, sets: plannedSets, reason: 'Pick a weight where the last 2 reps are hard (about 2 left in the tank). It becomes your base.' };
    }
    const last = hist[0].sets, ws = last.map(s => s.w || 0);
    const eligible = last.filter(s => (s.r || 0) >= lo);
    const W = eligible.length ? Math.max(...eligible.map(s => s.w || 0)) : Math.max(...ws);
    const atW = last.filter(s => (s.w || 0) >= W);
    const hitTop = atW.filter(s => (s.r || 0) >= hi).length >= plannedSets;
    const okSets = atW.filter(s => (s.r || 0) >= lo).length >= plannedSets;
    const sum = (n, tail) => `${n} sets at ${W} kg: ${atW.map(s => s.r).join('/')}. ${tail}`;
    if (hitTop) { const nw = r05(W + step(item.name)); return { w: nw, r: lo, sets: plannedSets, up: true, reason: sum(atW.length, `All hit ${hi}. Go up to ${nw} kg for ${lo}.`) }; }
    if (okSets) { const mn = Math.min(...atW.map(s => s.r)); return { w: W, r: Math.min(hi, mn + 1), sets: plannedSets, reason: sum(atW.length, `Same weight, aim for ${Math.min(hi, mn + 1)} reps on every set.`) }; }
    // not enough sets completed at W: after two weak sessions in a row, ease off ~5%
    const prev = hist[1];
    const weak = s => !!s && s.sets.filter(x => (x.r || 0) >= lo).length < plannedSets;
    if (prev && weak(hist[0]) && weak(prev) && Math.max(...prev.sets.map(s => s.w || 0)) >= W) { const nw = r05(W * 0.95); return { w: nw, r: lo, sets: plannedSets, down: true, reason: `Two tough sessions in a row at ${W} kg. Drop to ${nw} kg and rebuild.` }; }
    return { w: W, r: lo, sets: plannedSets, reason: sum(atW.length, `Not all sets reached ${lo} reps yet. Stay at ${W} kg.`) };
  }

  // volume (kg x reps) and estimated 1RM (Epley) helpers
  const volume = sets => sets.filter(s => s.d).reduce((a, s) => a + (s.w || 0) * (s.r || 0), 0);
  const e1rm = s => (s.w && s.r ? s.w * (1 + s.r / 30) : 0);
  function liftHistory(data, name) {
    return Object.keys(data.sets || {}).sort().map(d => { const ds = doneSets(data, d, name); if (!ds.length) return null; return { date: d, top: Math.max(...ds.map(s => s.w || 0)), e1rm: Math.max(...ds.map(e1rm)), volume: volume(ds), sets: ds }; }).filter(Boolean);
  }
  function loggedLifts(data) {
    const names = {}; Object.values(data.sets || {}).forEach(day => Object.keys(day).forEach(n => { if (day[n].some(s => s.d && s.w)) names[n] = (names[n] || 0) + 1; }));
    return Object.keys(names).sort((a, b) => names[b] - names[a]);
  }
  return { suggest, parseReps, history, doneSets, setsFor, volume, e1rm, liftHistory, loggedLifts, BASELINE };
})();
if (typeof module !== 'undefined') module.exports = Progression;
