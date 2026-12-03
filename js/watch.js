/* Watch / health data import. Handles:
   1) Samsung Health "Download personal data" CSV files (steps, calories, body composition, stress, sleep, exercise)
   2) Generic CSV from Health Sync / HealthExport / a Google Sheet (a date column + any of the fields below)
   Output rows: {date, steps, kcal (active), totalKcal, exerciseMin, bf, muscle, weight, stress, sleepH, sleepScore, rhr, waist}.
   Best effort: Samsung can change export columns, so unknown columns are ignored. */
const Watch = (() => {
  const SGT = 8 * 3600e3;
  function splitCSV(line) { const out = []; let cur = '', q = false; for (let i = 0; i < line.length; i++) { const c = line[i]; if (c === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; } else if (c === ',' && !q) { out.push(cur); cur = ''; } else cur += c; } out.push(cur); return out.map(x => x.trim()); }
  const clean = h => h.trim().toLowerCase().replace(/^.*\./, '').replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');
  function toDate(v) {
    if (v == null || v === '') return null; v = String(v).trim(); let m;
    if (/^\d{12,14}$/.test(v)) return new Date(+v + SGT).toISOString().slice(0, 10); // epoch ms -> Singapore date
    if (/^\d{9,11}$/.test(v)) return new Date(+v * 1000 + SGT).toISOString().slice(0, 10);
    if ((m = v.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/))) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
    if ((m = v.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/))) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    return null;
  }
  const num = v => { const x = parseFloat(String(v).replace(/,/g, '')); return isNaN(x) ? undefined : x; };

  function rowsOf(text) {
    let lines = text.replace(/^﻿/, '').split(/\r?\n/).filter(l => l.trim());
    // Samsung CSVs start with a metadata line like "com.samsung.shealth.step_daily_trend,6314011,3"
    let meta = ''; if (lines.length && /^com\.samsung/i.test(lines[0]) && !/day_time|start_time|create_time/.test(lines[0])) meta = lines.shift().split(',')[0];
    if (lines.length < 2) return { meta, head: [], rows: [] };
    const head = splitCSV(lines[0]).map(clean);
    return { meta, head, rows: lines.slice(1).map(splitCSV) };
  }
  const pick = (head, names) => { for (const n of names) { const i = head.indexOf(n); if (i >= 0) return i; } return -1; };

  function parse(name, text) {
    const { meta, head, rows } = rowsOf(text); if (!head.length) return [];
    const tag = (name + ' ' + meta).toLowerCase(), by = {};
    const add = (date, k, v, mode) => { if (!date || v === undefined) return; const o = (by[date] = by[date] || { date, _n: {} }); if (mode === 'sum') o[k] = (o[k] || 0) + v; else if (mode === 'avg') { o._n[k] = (o._n[k] || 0) + 1; o[k] = ((o[k] || 0) * (o._n[k] - 1) + v) / o._n[k]; } else if (mode === 'max') o[k] = Math.max(o[k] ?? -Infinity, v); else o[k] = v; };
    const iDate = pick(head, ['day_time', 'date', 'day', 'start_time', 'create_time', 'end_time', 'time']);
    if (iDate < 0) return [];
    const dateOf = r => toDate(r[iDate]);
    const kind = !/samsung/.test(tag) ? 'generic' : /body_composition/.test(tag) ? 'body' : /stress/.test(tag) ? 'stress' : /sleep/.test(tag) && !/stage|combined/.test(tag) ? 'sleep' : /exercise/.test(tag) && !/weather|routine/.test(tag) ? 'exercise' : /calories_burned/.test(tag) ? 'cal' : /step|pedometer/.test(tag) ? 'steps' : /heart_rate/.test(tag) ? 'hr' : 'generic';
    const col = n => pick(head, n);
    for (const r of rows) {
      const date = dateOf(r); if (!date) continue;
      if (kind === 'body') { add(date, 'weight', num(r[col(['weight'])]), 'last'); add(date, 'bf', num(r[col(['body_fat', 'bodyfat'])]), 'last'); add(date, 'muscle', num(r[col(['skeletal_muscle_mass', 'skeletal_muscle', 'muscle_mass'])]), 'last'); }
      else if (kind === 'stress') { const s = num(r[col(['score', 'stress_score'])]); if (s > 0) add(date, 'stress', s, 'avg'); }
      else if (kind === 'sleep') { const d = num(r[col(['sleep_duration', 'duration'])]); if (d) add(date, 'sleepH', d > 1000 ? d / 3600e3 : d / 60, 'max'); add(date, 'sleepScore', num(r[col(['sleep_score', 'score'])]), 'max'); }
      else if (kind === 'exercise') { const d = num(r[col(['duration'])]); if (d) add(date, 'exerciseMin', d > 100000 ? d / 60000 : d / 60, 'sum'); add(date, 'workoutKcal', num(r[col(['calorie', 'calories'])]), 'sum'); }
      else if (kind === 'cal') { const a = num(r[col(['active_calorie', 'tracked_active_calorie'])]), rest = num(r[col(['rest_calorie'])]), tot = num(r[col(['total_calorie', 'calories_burned'])]); add(date, 'kcal', a, 'max'); if (a !== undefined && rest !== undefined) add(date, 'totalKcal', a + rest, 'max'); else add(date, 'totalKcal', tot, 'max'); }
      else if (kind === 'steps') { add(date, 'steps', num(r[col(['count', 'step_count', 'steps'])]), 'max'); }
      else if (kind === 'hr') { const hr = num(r[col(['heart_rate', 'min'])]); if (hr > 30 && hr < 200) add(date, 'rhr', hr, 'min'); }
      else { // generic / Health Sync / Google Sheet
        const m = { steps: ['steps', 'step_count', 'stepcount', 'count'], kcal: ['active_calories', 'activecalories', 'active_kcal', 'calories', 'calories_burned', 'kcal'], totalKcal: ['total_calories', 'totalcalories', 'total_kcal', 'total_calories_burned'], exerciseMin: ['exercise_min', 'exercise_minutes', 'active_minutes', 'active_time'], bf: ['body_fat', 'bodyfat', 'body_fat_percentage', 'fat'], muscle: ['skeletal_muscle', 'skeletal_muscle_mass', 'muscle_mass', 'muscle'], weight: ['weight', 'weight_kg'], stress: ['stress', 'stress_level', 'stress_score'], sleepH: ['sleep_hours', 'sleep', 'sleep_h'], sleepScore: ['sleep_score'], rhr: ['resting_hr', 'resting_heart_rate', 'rhr', 'heart_rate'], waist: ['waist', 'waist_cm'] };
        for (const [k, names] of Object.entries(m)) { const i = pick(head, names); if (i >= 0) add(date, k, num(r[i]), 'last'); }
      }
    }
    return Object.values(by).map(o => { delete o._n; Object.keys(o).forEach(k => { if (typeof o[k] === 'number') { if (!isFinite(o[k])) delete o[k]; else o[k] = Math.round(o[k] * 100) / 100; } else if (o[k] === undefined) delete o[k]; }); return o; }).filter(o => Object.keys(o).length > 1);
  }

  const FIELDS = ['steps', 'kcal', 'totalKcal', 'exerciseMin', 'bf', 'muscle', 'stress', 'sleepH', 'sleepScore', 'rhr', 'waist', 'workoutKcal'];
  // Merge parsed rows into the store. Returns number of days touched.
  function merge(Store, rows) {
    let n = 0; const D = Store.data;
    rows.forEach(r => { const p = {}; FIELDS.forEach(k => { if (r[k] !== undefined) p[k] = r[k]; }); if (Object.keys(p).length) { Store.setBody(r.date, p); n++; } if (r.weight && !D.weights[r.date]) Store.setWeight(r.date, r.weight); });
    return n;
  }
  return { parse, merge, toDate, FIELDS };
})();
if (typeof module !== 'undefined') module.exports = Watch;
