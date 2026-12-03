/* Vidaamuyarchi: training plan data and schedule logic (from the Notion plan). */
const PLAN = (() => {
  const START = '2026-12-03', GOAL = '2027-03-15';
  const WEIGHT_TARGETS = [
    ['2026-12-03', 89.9], ['2026-12-06', 89.3], ['2026-12-13', 88.3], ['2026-12-20', 87.4],
    ['2026-12-27', 86.5], ['2027-01-03', 85.6], ['2027-01-10', 85.0], ['2027-01-17', 84.1],
    ['2027-01-24', 83.2], ['2027-01-31', 82.3], ['2027-02-07', 81.7], ['2027-02-14', 80.8],
    ['2027-02-21', 79.9], ['2027-02-28', 79.0], ['2027-03-07', 78.4], ['2027-03-14', 77.5],
    ['2027-03-15', 77.0], ['2027-04-30', 71.5], ['2027-05-15', 70.0]
  ];
  const WEEKS = [
    ['W0', '2026-12-04', 'Start-up, baseline tests Sat', 89.3], ['W1', '2026-12-07', 'Phase 1, free weights start', 88.3],
    ['W2', '2026-12-14', 'Phase 1, add weight', 87.4], ['W3', '2026-12-21', 'Phase 1', 86.5],
    ['W4', '2026-12-28', 'Phase 1, 2.4 km time trial Thu 31 Dec', 85.6], ['W5', '2027-01-04', 'Exam week, light only', 85.0],
    ['W6', '2027-01-11', 'Phase 2, barbells start', 84.1], ['W7', '2027-01-18', 'Phase 2', 83.2],
    ['W8', '2027-01-25', 'Phase 2, time trial Thu 28 Jan', 82.3], ['W9', '2027-02-01', 'Deload', 81.7],
    ['W10', '2027-02-08', 'Heavier 4 x 6-8 (CNY week)', 80.8], ['W11', '2027-02-15', 'Phase 2', 79.9],
    ['W12', '2027-02-22', 'Phase 2, time trial Thu 25 Feb', 79.0], ['W13', '2027-03-01', 'Deload', 78.4],
    ['W14', '2027-03-08', 'Peak week, final time trial Thu 11 Mar', 77.5], ['W15', '2027-03-15', 'Checkpoint', 77.0]
  ];

  const TIME_TRIALS = ['2026-12-31', '2027-01-28', '2027-02-25', '2027-03-11'];
  const TEST_SATS = ['2026-12-05', '2027-01-02', '2027-01-30', '2027-02-27', '2027-03-13'];
  const PHOTO_SUNS = ['2027-01-03', '2027-01-31', '2027-02-28', '2027-03-14'];

  // Monday of the week -> [Tuesday easy run, Thursday session]
  const RUNS = {
    '2026-12-07': ['5.0 km at 8.0 km/h', '6 x 400 m at 10 km/h (200 m recovery at 6)'],
    '2026-12-14': ['5.0 km at 8.5 km/h', '7 x 400 m at 10 km/h (200 m recovery at 6)'],
    '2026-12-21': ['5.5 km at 8.5 km/h', '8 x 400 m at 10 km/h (200 m recovery at 6)'],
    '2026-12-28': ['6.0 km at 8.5 km/h', 'TT'],
    '2027-01-04': ['3 km easy walk-jog', '30 min easy walk-jog'],
    '2027-01-11': ['6.0 km at 9.0 km/h', '8 x 400 m at 10.5 km/h (200 m recovery at 6)'],
    '2027-01-18': ['6.0 km at 9.0 km/h', '6 x 600 m at 10.5 km/h (300 m recovery at 6)'],
    '2027-01-25': ['6.5 km at 9.0 km/h', 'TT'],
    '2027-02-01': ['4.0 km at 8.5 km/h', '5 x 400 m at 10 km/h (200 m recovery at 6)'],
    '2027-02-08': ['6.5 km at 9.0 km/h', '6 x 600 m at 11 km/h (300 m recovery at 6)'],
    '2027-02-15': ['7.0 km at 9.0 km/h', '4 x 800 m at 10.5 km/h (400 m recovery at 6)'],
    '2027-02-22': ['7.0 km at 9.0 km/h', 'TT'],
    '2027-03-01': ['4.5 km at 9.0 km/h', '4 x 400 m at 10 km/h (200 m recovery at 6)'],
    '2027-03-08': ['7.0 km at 9.5 km/h', 'TT']
  };

  const L = (name, sets, reps) => ({ name, sets, reps });
  const W = (name, sets, reps) => ({ name, sets, reps, type: 'w' });   // weight x reps
  const BW = (name, sets, reps) => ({ name, sets, reps, type: 'bw' }); // bodyweight reps
  const T = (name, sets, reps) => ({ name, sets, reps, type: 'time' }); // seconds
  const P1 = {
    A: [W('Goblet squat', 3, '10'), W('Machine chest press', 3, '12'), W('Lat pulldown', 3, '12'), W('Low row', 3, '12'), T('Plank', 3, '30-45')],
    B: [W('Dumbbell Romanian deadlift', 3, '10'), W('Seated dumbbell shoulder press', 3, '10'), W('Seated leg curl', 3, '12'), W('Low row', 3, '12'), W('Machine or cable crunch', 3, '15')],
    C: [W('Seated leg press', 3, '12'), W('Dumbbell bench press (or incline)', 3, '10'), W('One-arm dumbbell row', 3, '10'), W('Lateral raises', 3, '15'), BW('Reverse crunch or floor leg raise', 3, '12')]
  };
  const P2 = {
    A: [W('Barbell back squat', 4, '8'), W('Barbell bench press', 4, '8'), W('Lat pulldown', 3, '10'), W('Low row / chest-supported row', 3, '10'), T('Plank or ab wheel', 3, '45')],
    B: [W('Barbell Romanian deadlift', 3, '8'), W('Overhead press', 3, '8'), W('Assisted pull-up or lat pulldown', 3, '8-10'), W('Seated leg curl', 3, '12'), BW('Hanging or floor leg raises', 3, '12')],
    C: [W('Seated leg press', 4, '10'), W('Incline dumbbell press', 3, '10'), W('Barbell or one-arm dumbbell row', 3, '8-10'), W('Lateral raises', 3, '15'), W('Cable or machine crunch', 3, '15')]
  };

  const d = s => new Date(s + 'T00:00:00Z');
  const fmt = dt => dt.toISOString().slice(0, 10);
  const addDays = (s, n) => fmt(new Date(d(s).getTime() + n * 864e5));
  const diffDays = (a, b) => Math.round((d(b) - d(a)) / 864e5);
  const dow = s => d(s).getUTCDay(); // 0 Sun
  const mondayOf = s => addDays(s, -((dow(s) + 6) % 7));
  const inRange = (s, a, b) => s >= a && s <= b;

  function targetFor(date) {
    const T = WEIGHT_TARGETS;
    if (date <= T[0][0]) return T[0][1];
    if (date >= T[T.length - 1][0]) return T[T.length - 1][1];
    for (let i = 1; i < T.length; i++) {
      if (date <= T[i][0]) {
        const [a, wa] = T[i - 1], [b, wb] = T[i];
        return wa + (wb - wa) * diffDays(a, date) / diffDays(a, b);
      }
    }
  }

  const scale = (list, sets, note) => list.map(x => ({ ...x, sets: sets ?? x.sets, note }));

  function weekLabel(date) {
    let cur = null;
    for (const w of WEEKS) if (date >= w[1]) cur = w;
    return cur;
  }

  function sessionFor(date) {
    const w = dow(date), mon = mondayOf(date);
    const dayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][w];
    const out = (type, title, items, extra = {}) => ({ date, dayName, type, title, items, time: '5:00-6:30 AM', ...extra });
    const warm = ['5:00 warm-up: 5 min bike or brisk walk, bodyweight squats, light first set'];
    const finish = [L('Abs (3 exercises)', 1, 'as planned'), L('Push-ups + sit-ups to near failure (IPPT practice)', 1, '1 round'), L('Stretch', 1, '5 min')];
    const mk = arr => arr.map((x, i) => ({ id: 'x' + i, ...x }));

    if (date < '2026-12-04') return out('rest', 'Prep day', mk([L('Weigh in on an empty stomach', 1, ''), L('Pack gym bag, sleep by 9:30 PM', 1, '')]), { note: 'Plan starts Fri 4 Dec.' });
    if (date === '2026-12-04') return out('gym', 'Start-up session (machines)', mk([W('Seated leg curl', 3, '12'), W('Pectoral fly', 3, '12'), W('Lat pulldown', 3, '12'), W('Low row', 3, '12'), W('Seated leg press', 3, '12'), L('Practise goblet squat, DB RDL, DB bench (light)', 1, 'form only')]));
    if (date >= GOAL) {
      if (date === GOAL) return out('test', 'CHECKPOINT: 15 March', mk([L('Weight (empty stomach)', 1, ''), L('Waist at belly-button level', 1, ''), L('Photos: front, side, back', 1, ''), L('Review lifts, time trial, push-up/sit-up results', 1, ''), L('Easy walk', 1, '')]), { note: 'Then continue Phase 3 toward 70 kg by mid-May.' });
    }
    // Saturday and Sunday
    if (w === 6) {
      const isTest = TEST_SATS.includes(date);
      return out('low', isTest ? 'Low impact + push-up/sit-up TEST' : 'Low impact cardio + abs', mk([
        L('Stair climber, bike or rower, steady and easy', 1, '50 min'), L('Abs + push-up/sit-up practice', 1, '25 min'),
        ...(isTest ? [L('1-min push-up test (record)', 1, ''), L('1-min sit-up test (record)', 1, '')] : []), L('Stretch', 1, '15 min')]),
        { time: '5:00-6:30 AM', tests: isTest });
    }
    if (w === 0) {
      const photo = PHOTO_SUNS.includes(date);
      return out('recovery', photo ? 'Recovery + weigh-in + PHOTOS' : 'Recovery + weigh-in', mk([
        L('Easy walk', 1, '40 min'), L('Mobility and stretching', 1, '10 min'), L('Weigh in + waist measurement', 1, ''),
        ...(photo ? [L('Progress photos: front, side, back (same light)', 1, '')] : [])]), { time: '5:00-5:45 AM', photo });
    }
    const exam = inRange(date, '2027-01-04', '2027-01-08');
    const p1 = date < '2027-01-11';
    const prog = p1 ? P1 : P2;
    const dl = inRange(date, '2027-02-01', '2027-02-07') || inRange(date, '2027-03-01', '2027-03-07');
    const heavy = inRange(date, '2027-02-08', '2027-02-28');
    const peak = inRange(date, '2027-03-08', '2027-03-14');
    // Gym days
    if (w === 1 || w === 3 || w === 5) {
      const k = w === 1 ? 'A' : w === 3 ? 'B' : 'C';
      if (exam && w === 5) return out('rest', 'Exam week: rest or walk', mk([L('Rest or easy walk', 1, '30 min')]), { time: 'Optional' });
      let items = prog[k].map(x => ({ ...x }));
      let tag = p1 ? 'Phase 1' : 'Phase 2';
      let note = '';
      if (exam) { items = scale(items, 2, ''); tag = 'Exam week (light, 5:00-5:45)'; note = 'Normal weight, 2 sets each. Sleep comes first.'; }
      else if (dl) { items = items.map(x => ({ ...x, sets: 2 })); tag = 'DELOAD'; note = 'Same exercises, 2 sets, about 10% lighter.'; }
      else if (heavy) { const n = k === 'A' ? 2 : 1; items = items.map((x, i) => i < n ? { ...x, sets: 4, reps: '6-8' } : x); tag = 'Phase 2 heavy (4 x 6-8)'; note = 'Heavier main lifts.'; }
      else if (peak) { tag = 'PEAK WEEK'; note = 'Same loads, push for your best sets.'; }
      if (date === '2027-02-08') note += ' CNY week: Mon 8 Feb may be a gym holiday; do it Tue morning if closed.';
      const full = exam ? items : [...items, ...finish];
      return out('gym', `Gym ${k}: ${tag}`, mk(full), { note, time: exam ? '5:00-5:45 AM' : '5:00-6:30 AM' });
    }
    // Run days Tue, Thu
    const run = RUNS[mon] || (w === 2 ? ['7.0 km at 9.5 km/h', ''] : ['', '6 x 600 m at 11 km/h (300 m recovery at 6)']);
    const isTue = w === 2;
    let spec = isTue ? run[0] : run[1];
    if (spec === 'TT') {
      return out('test', '2.4 km TIME TRIAL', mk([L('Warm-up walk + dynamic', 1, '10 min'), L('2.4 km time trial (record time)', 1, 'max effort, pace evenly'), L('Cool down walk + stretch', 1, '15 min')]), { time: '5:00-6:30 AM', trial: true, note: 'Aim to beat last time by 30-60 s.' });
    }
    const light = exam;
    return out('run', isTue ? (light ? 'Easy walk-jog' : 'Easy run') : (light ? 'Easy walk-jog' : 'Intervals'), mk([
      L('Walk + dynamic warm-up', 1, '10 min'), L(spec, 1, ''), ...(light ? [] : [L('Core: planks, dead bugs, reverse crunches', 3, '')]), L('Easy walk cool-down + stretch', 1, '15 min')]), { time: light ? '5:00-5:45 AM' : '5:00-6:30 AM' });
  }

  function calorieTarget(avgKg) { return avgKg > 84 ? 2200 : avgKg >= 80 ? 2150 : 2100; }

  return { START, GOAL, WEIGHT_TARGETS, WEEKS, TIME_TRIALS, TEST_SATS, PHOTO_SUNS, targetFor, sessionFor, weekLabel, calorieTarget, addDays, diffDays, dow, mondayOf, PROTEIN: 160, WATER: 3000 };
})();
if (typeof module !== 'undefined') module.exports = PLAN;
