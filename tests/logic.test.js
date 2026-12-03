const assert = require('assert');
global.PLAN = require('../js/plan.js');
const S = require('../js/stats.js');
const P = PLAN;
// targets
assert.strictEqual(P.targetFor('2026-12-03'), 89.9);
assert.ok(Math.abs(P.targetFor('2027-01-03') - 85.6) < 1e-9);
assert.ok(Math.abs(P.targetFor('2027-03-15') - 77) < 1e-9);
assert.ok(P.targetFor('2027-01-01') > 85.6 && P.targetFor('2027-01-01') < 86.5);
// every day of plan produces a session with items and unique ids
let d = '2026-12-03', n = 0;
while (d <= '2027-04-01') { const s = P.sessionFor(d); assert.ok(s.items.length > 0, d); assert.strictEqual(new Set(s.items.map(i => i.id)).size, s.items.length); assert.ok(s.title, d); d = P.addDays(d, 1); n++; }
// key sessions
assert.ok(P.sessionFor('2026-12-31').trial);
assert.ok(P.sessionFor('2027-03-11').trial);
assert.ok(P.sessionFor('2026-12-05').tests);
assert.ok(P.sessionFor('2027-01-03').photo);
assert.strictEqual(P.sessionFor('2026-12-07').title.startsWith('Gym A'), true);
assert.strictEqual(P.sessionFor('2027-01-04').title.includes('Exam'), true);
assert.strictEqual(P.sessionFor('2027-01-08').type, 'rest');
assert.ok(P.sessionFor('2027-01-11').items[0].name.includes('Barbell back squat'));
assert.ok(P.sessionFor('2027-02-01').title.includes('DELOAD'));
assert.strictEqual(P.sessionFor('2027-02-01').items[0].sets, 2);
assert.strictEqual(P.sessionFor('2027-02-08').items[0].reps, '6-8');
assert.strictEqual(P.sessionFor('2027-03-15').type, 'test');
assert.strictEqual(P.sessionFor('2027-02-09').title, 'Easy run');
assert.ok(P.sessionFor('2027-02-09').items.some(i => i.name.startsWith('6.5 km')));
assert.ok(P.sessionFor('2026-12-10').items.some(i => i.name.startsWith('6 x 400')));
// calories
assert.strictEqual(P.calorieTarget(89), 2200); assert.strictEqual(P.calorieTarget(82), 2150); assert.strictEqual(P.calorieTarget(78), 2100);
// averages, projection
const w = {}; for (let i = 0; i < 14; i++) w[P.addDays('2026-12-04', i)] = 90 - i * 0.12;
assert.ok(Math.abs(S.avgWeight(w, '2026-12-17') - (90 - 0.12 * 10)) < 1e-6);
const pr = S.projection(w, '2026-12-17', 70); assert.ok(pr.perWeek < -0.8 && pr.perWeek > -0.9, JSON.stringify(pr)); assert.ok(pr.date > '2027-04-01');
assert.strictEqual(S.projection({ '2026-12-04': 90 }, '2026-12-05'), null);
// streaks
const data = { weights: {}, water: {}, food: {}, done: {} };
for (const dd of ['2026-12-05', '2026-12-06', '2026-12-07']) { data.water[dd] = 3000; data.weights[dd] = 89; }
let st = S.streaks(data, '2026-12-08'); assert.strictEqual(st.water, 3); assert.strictEqual(st.weigh, 3); // today pending does not break
data.water['2026-12-06'] = 100; st = S.streaks(data, '2026-12-07'); assert.strictEqual(st.water, 1);
data.done['2026-12-07'] = { _all: true }; assert.strictEqual(S.streaks(data, '2026-12-07').workout, 1);
data.done['2026-12-05'] = { _all: true }; data.done['2026-12-06'] = { _all: true }; assert.strictEqual(S.streaks(data, '2026-12-07').workout, 3);
// weekly report
const rep = S.weeklyReport(data, '2026-12-07'); assert.ok(rep.planned >= 3 && rep.sessions >= 3);
// CSV
const rows = S.parseCSV('Date,Steps,Calories,Body Fat\n2026-12-05,10234,640,37.8\n06/12/2026,8000,500,\nbad,1,1,1');
assert.strictEqual(rows.length, 2); assert.strictEqual(rows[0].steps, 10234); assert.strictEqual(rows[0].bf, 37.8); assert.strictEqual(rows[1].date, '2026-12-06'); assert.strictEqual(rows[1].bf, undefined);
console.log('all tests passed, days checked:', n);
// vault round trip (uses the committed vault with a wrong password only)
(async () => {
  const Auth = require('../js/auth.js'), V = require('../js/vault.js');
  try { await Auth.decrypt('devadd2105', 'definitely-wrong', V); throw new Error('wrong password decrypted'); } catch (e) { if (e.message === 'wrong password decrypted') throw e; }
  const v = await Auth.encrypt('u', 'p', 'secret', 1000); assert.strictEqual(await Auth.decrypt('U', 'p', v), 'secret');
  console.log('vault tests passed');
})();

// ---- v2: progression, watch import, calories ----
global.Stats = S;
const Pr = require('../js/progression.js'), Wt = require('../js/watch.js'), M = require('../js/metrics.js');
(() => {
  const lat = { name: 'Lat pulldown', sets: 3, reps: '12', type: 'w' };
  assert.strictEqual(Pr.suggest({ sets: {} }, lat, '2026-12-07').w, 27.5); // starts at your usual machine weight
  // planned 3 x 12 @ 25, you did 5 x 12 @ 30 -> next target goes UP from what you actually lifted
  const d = { sets: { '2026-12-07': { 'Lat pulldown': [1, 2, 3, 4, 5].map(() => ({ w: 30, r: 12, d: true })) } } };
  const s = Pr.suggest(d, lat, '2026-12-14'); assert.strictEqual(s.w, 32.5); assert.strictEqual(s.sets, 3);
  // partial reps -> hold weight
  const d2 = { sets: { '2026-12-07': { 'Lat pulldown': [{ w: 30, r: 12, d: true }, { w: 30, r: 10, d: true }, { w: 30, r: 9, d: true }] } } };
  assert.strictEqual(Pr.suggest(d2, lat, '2026-12-14').w, 30);
  // legs go up in 5 kg steps
  const sq = { name: 'Barbell back squat', sets: 4, reps: '8', type: 'w' };
  assert.strictEqual(Pr.suggest({ sets: { '2027-01-11': { 'Barbell back squat': [1, 2, 3, 4].map(() => ({ w: 60, r: 8, d: true })) } } }, sq, '2027-01-13').w, 65);
  // session completion counts logged sets
  const data = { done: {}, sets: { '2026-12-07': {} } }; P.sessionFor('2026-12-07').items.forEach(it => { if (it.type) data.sets['2026-12-07'][it.name] = [...Array(it.sets)].map(() => ({ w: 20, r: 10, d: true })); else data.done['2026-12-07'] = Object.assign(data.done['2026-12-07'] || {}, { [it.id]: true }); });
  assert.ok(S.sessionComplete(data, '2026-12-07'));
  // Samsung export + generic CSV
  assert.strictEqual(Wt.parse('steps.csv', 'Date,Steps,Calories,Body Fat,Stress\n2026-12-03,9500,640,38,42')[0].bf, 38);
  const ms = Date.UTC(2026, 11, 5) - 8 * 3600e3;
  assert.strictEqual(Wt.parse('com.samsung.shealth.step_daily_trend.csv', 'com.samsung.shealth.step_daily_trend,1,1\nday_time,count\n' + ms + ',9876')[0].date, '2026-12-05');
  assert.strictEqual(Wt.parse('com.samsung.shealth.stress.csv', 'com.samsung.shealth.stress,1,1\nstart_time,score\n2026-12-05 08:00:00,40\n2026-12-05 10:00:00,60')[0].stress, 50);
  // calories: watch total beats estimate; deficit = burn - intake
  const cd = { weights: { '2026-12-04': 89.5 }, water: {}, done: {}, sets: {}, food: { '2026-12-04': [{ kcal: 2200, protein: 150 }] }, body: { '2026-12-04': { totalKcal: 2800 } } };
  assert.strictEqual(M.burn(cd, '2026-12-04').total, 2800);
  assert.strictEqual(M.daily(cd, '2026-12-04', 1)[0].deficit, 600);
  console.log('v2 tests passed');
})();

// ---- sync merge ----
{
  const Sync = require('../js/sync.js');
  const a = { weights: { d1: 90, d2: 89.5 }, food: { d: [1] } }, b = { weights: { d2: 89, d3: 88.8 }, food: { d: [2] } };
  const r1 = Sync.merge(a, b, true), r2 = Sync.merge(a, b, false);
  console.assert(r1.weights.d1 === 90 && r1.weights.d2 === 89 && r1.weights.d3 === 88.8, 'merge remote wins');
  console.assert(r2.weights.d2 === 89.5 && r2.weights.d3 === 88.8, 'merge local wins');
  console.assert(!('geminiKey' in Sync.strip({ settings: { geminiKey: 'x', csvUrl: '' }, _t: 1 }).settings) && !('_t' in Sync.strip({ _t: 1 })), 'strip removes secrets');
  console.log('sync tests ok');
}

// tombstones: deleted weight must not be resurrected by merge
(() => {
  const Sync = require('../js/sync.js'); const assert = require('assert');
  const local = { weights: {}, wdel: { '2026-12-05': 100 } }, remote = { weights: { '2026-12-05': 88 } };
  const m = Sync.prune(Sync.merge(local, remote, true));
  assert.strictEqual(m.weights['2026-12-05'], undefined);
  const relog = Sync.prune(Sync.merge({ weights: { '2026-12-05': 87 }, wdel: { '2026-12-05': null } }, { weights: {}, wdel: { '2026-12-05': 100 } }, false));
  assert.strictEqual(relog.weights['2026-12-05'], 87);
  console.log('tombstone tests ok');
})();
