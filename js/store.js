/* Local-first data store (localStorage). Export/import JSON to move between devices. */
const Store = (() => {
  const KEY = 'vidaamuyarchi.v1';
  const empty = () => ({ weights: {}, water: {}, food: {}, done: {}, lifts: {}, body: {}, results: {}, meals: [], settings: { notify: false, csvUrl: '', geminiKey: '' } });
  let data;
  try { data = Object.assign(empty(), JSON.parse(localStorage.getItem(KEY) || '{}')); data.settings = Object.assign(empty().settings, data.settings); }
  catch (e) { data = empty(); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* storage full or blocked */ } };
  return {
    get data() { return data; },
    save,
    setWeight(date, kg) { if (kg) data.weights[date] = kg; else delete data.weights[date]; save(); },
    addWater(date, ml) { data.water[date] = Math.max(0, (data.water[date] || 0) + ml); save(); },
    addFood(date, item) { (data.food[date] = data.food[date] || []).push({ ...item, ts: Date.now() }); save(); },
    removeFood(date, i) { (data.food[date] || []).splice(i, 1); save(); },
    toggle(date, id) { const d = (data.done[date] = data.done[date] || {}); d[id] = !d[id]; if (!d[id]) delete d[id]; save(); },
    setLift(date, id, v) { (data.lifts[date] = data.lifts[date] || {})[id] = v; save(); },
    setBody(date, patch) { data.body[date] = Object.assign(data.body[date] || {}, patch); save(); },
    setResult(date, patch) { data.results[date] = Object.assign(data.results[date] || {}, patch); save(); },
    saveMeal(m) { if (!data.meals.find(x => x.name.toLowerCase() === m.name.toLowerCase())) { data.meals.push(m); save(); } },
    exportJSON() { return JSON.stringify(data, null, 2); },
    importJSON(txt) { const o = JSON.parse(txt); data = Object.assign(empty(), o); data.settings = Object.assign(empty().settings, o.settings || {}); save(); }
  };
})();
