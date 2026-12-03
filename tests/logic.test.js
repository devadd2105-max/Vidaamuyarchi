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
