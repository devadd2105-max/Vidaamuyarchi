/* Local-first data store (localStorage). Export/import JSON to move between devices. */
const Store = (() => {
  const KEY = 'vidaamuyarchi.v1';
  const empty = () => ({ weights: {}, water: {}, food: {}, done: {}, lifts: {}, sets: {}, notes: {}, body: {}, results: {}, meals: [], journal: {}, sessions: {}, milestones: {}, templates: {}, moves: {}, wdel: {}, settings: { notify: false, csvUrl: '', geminiKey: '' } });
  let data;
  try { data = Object.assign(empty(), JSON.parse(localStorage.getItem(KEY) || '{}')); data.settings = Object.assign(empty().settings, data.settings); }
  catch (e) { data = empty(); }
  const hooks = [];
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* storage full or blocked */ } };
  const save = () => { data._t = Date.now(); persist(); hooks.forEach(h => { try { h(); } catch (e) { /* ignore */ } }); };
  return {
    onSave(fn) { hooks.push(fn); },
    /* replace contents in place (keeps references valid) without marking as a local edit */
    applyRemote(obj, t) { const keep = data.settings; Object.keys(data).forEach(k => delete data[k]); Object.assign(data, empty(), obj); data.settings = Object.assign(empty().settings, obj.settings || {}, { geminiKey: keep.geminiKey, csvUrl: keep.csvUrl || (obj.settings || {}).csvUrl || '', notify: keep.notify }); data._t = t; persist(); },
    get data() { return data; },
    save,
    setWeight(date, kg) { data.wdel = data.wdel || {}; if (kg) { data.weights[date] = kg; if (data.wdel[date]) data.wdel[date] = null; } else { delete data.weights[date]; data.wdel[date] = Date.now(); } save(); },
    putJournal(e) { data.journal = data.journal || {}; data.journal[e.id] = Object.assign(data.journal[e.id] || {}, e, { t: Date.now() }); save(); },
    delJournal(id) { if (data.journal && data.journal[id]) { data.journal[id] = { id, del: true, t: Date.now() }; save(); } },
    putMilestone(e) { data.milestones = data.milestones || {}; data.milestones[e.id] = Object.assign(data.milestones[e.id] || {}, e, { t: Date.now() }); save(); },
    putTemplate(e) { data.templates = data.templates || {}; data.templates[e.id] = Object.assign(data.templates[e.id] || {}, e, { t: Date.now() }); save(); },
    delTemplate(id) { if (data.templates && data.templates[id]) { data.templates[id] = { id, del: true, t: Date.now() }; save(); } },
    delMilestone(id) { if (data.milestones && data.milestones[id]) { data.milestones[id] = { id, del: true, t: Date.now() }; save(); } },
    addWater(date, ml) { data.water[date] = Math.max(0, (data.water[date] || 0) + ml); save(); },
    addFood(date, item) { (data.food[date] = data.food[date] || []).push({ ...item, ts: Date.now() }); save(); },
    removeFood(date, i) { (data.food[date] || []).splice(i, 1); save(); },
    toggle(date, id) { const d = (data.done[date] = data.done[date] || {}); d[id] = !d[id]; save(); },
    setLift(date, id, v) { (data.lifts[date] = data.lifts[date] || {})[id] = v; save(); },
    sets(date, name) { return ((data.sets[date] = data.sets[date] || {})[name] = (data.sets[date] || {})[name] || []); },
    patchSet(date, name, i, patch) { const a = this.sets(date, name); a[i] = Object.assign(a[i] || { w: null, r: null, d: false }, patch); save(); },
    addSet(date, name, init) { this.sets(date, name).push(Object.assign({ w: null, r: null, d: false }, init || {})); save(); },
    removeSet(date, name) { const a = this.sets(date, name); a.pop(); save(); },
    fillSets(date, name, n, w, r) { data.sets[date] = data.sets[date] || {}; data.sets[date][name] = [...Array(n)].map(() => ({ w, r, d: true })); save(); },
    clearSets(date, name) { if (data.sets[date] && data.sets[date][name]) { data.sets[date][name] = []; save(); } },
    setNote(date, id, v) { (data.notes[date] = data.notes[date] || {})[id] = v; save(); },
    setBody(date, patch) { data.body[date] = Object.assign(data.body[date] || {}, patch); save(); },
    setResult(date, patch) { data.results[date] = Object.assign(data.results[date] || {}, patch); save(); },
    saveMeal(m) { if (!data.meals.find(x => x.name.toLowerCase() === m.name.toLowerCase())) { data.meals.push(m); save(); } },
    exportJSON() { return JSON.stringify(data, null, 2); },
    importJSON(txt) { const o = JSON.parse(txt); data = Object.assign(empty(), o); data.settings = Object.assign(empty().settings, o.settings || {}); save(); }
  };
})();
