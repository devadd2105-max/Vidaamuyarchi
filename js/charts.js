/* Tiny SVG chart helpers (no libraries, works offline). Hover or tap shows values via data-tip. */
const Charts = (() => {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const PL = 46, PR = 10, PT = 12, PB = 28;
  // Draw at roughly the real pixel width so text stays crisp on phone, iPad and Windows.
  const widthFor = o => { const main = (document.getElementById('view') || {}).clientWidth || window.innerWidth || 640, full = Math.max(300, main - 34); return Math.round(o && o.half && window.innerWidth >= 720 ? (full - 14 - 34) / 2 : full); };
  const niceStep = r => { const p = Math.pow(10, Math.floor(Math.log10(r / 4 || 1))); const m = (r / 4) / p; return (m > 5 ? 10 : m > 2 ? 5 : m > 1 ? 2 : 1) * p; };
  const shortDate = d => `${+d.slice(8)}/${+d.slice(5, 7)}`;
  const empty = (h, msg) => `<div class="empty" style="height:${h * 0.5}px">${esc(msg || 'No data yet')}</div>`;

  /* opts: labels[], bars:[{name,color,values}], stack, lines:[{name,color,values,dash,width}], hline:{y,color,name}, h, yMin, yMax, fmt, zero, barColors(fn idx->color) */
  function chart(o) {
    const W = widthFor(o), n = o.labels.length, H = o.h || 250; if (!n) return empty(H, o.emptyMsg);
    const fmt = o.fmt || (v => Math.round(v * 10) / 10);
    const vals = []; (o.bars || []).forEach(b => b.values.forEach(v => v != null && vals.push(v)));
    if (o.stack && o.bars) for (let i = 0; i < n; i++) vals.push(o.bars.reduce((a, b) => a + (b.values[i] || 0), 0));
    (o.lines || []).forEach(l => l.values.forEach(v => v != null && vals.push(v))); if (o.hline) vals.push(o.hline.y);
    if (!vals.length) return empty(H, o.emptyMsg);
    let lo = o.yMin != null ? o.yMin : Math.min(0, ...vals), hi = o.yMax != null ? o.yMax : Math.max(...vals);
    if (hi === lo) hi = lo + 1; const step = niceStep(hi - lo); lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
    const iw = W - PL - PR, ih = H - PT - PB, band = iw / n;
    const X = i => PL + band * (i + 0.5), Y = v => PT + (1 - (v - lo) / (hi - lo)) * ih;
    let g = '';
    for (let v = lo; v <= hi + 1e-9; v += step) g += `<line x1="${PL}" x2="${W - PR}" y1="${Y(v)}" y2="${Y(v)}" class="gl"/><text x="${PL - 8}" y="${Y(v) + 5}" text-anchor="end" class="ax">${fmt(v)}</text>`;
    if (lo < 0 && hi > 0) g += `<line x1="${PL}" x2="${W - PR}" y1="${Y(0)}" y2="${Y(0)}" class="zl"/>`;
    const every = Math.ceil(n / 7); let xl = ''; o.labels.forEach((l, i) => { if (i % every === 0 || i === n - 1) xl += `<text x="${X(i)}" y="${H - 8}" text-anchor="middle" class="ax">${esc(o.xfmt ? o.xfmt(l) : shortDate(l))}</text>`; });
    let bars = '';
    if (o.bars && o.bars.length) {
      const bw = Math.min(26, band * 0.68), per = o.stack ? bw : bw / o.bars.length;
      for (let i = 0; i < n; i++) {
        let acc = 0;
        o.bars.forEach((b, k) => {
          const v = b.values[i]; if (v == null) return;
          const color = (o.barColors && !o.stack && o.barColors(i, v, k)) || b.color;
          if (o.stack) { const y1 = Y(acc + v), y0 = Y(acc); bars += `<rect x="${X(i) - bw / 2}" y="${y1}" width="${bw}" height="${Math.max(0, y0 - y1)}" rx="2" fill="${color}"/>`; acc += v; }
          else { const y1 = Y(Math.max(v, 0)), y0 = Y(Math.min(v, 0) === v && v < 0 ? v : 0); const top = v >= 0 ? Y(v) : Y(0), h = Math.abs(Y(v) - Y(0)); bars += `<rect x="${X(i) - bw / 2 + k * per}" y="${top}" width="${Math.max(2, per - 1)}" height="${Math.max(1, h)}" rx="2" fill="${color}"/>`; }
        });
      }
    }
    let lines = '';
    (o.lines || []).forEach(l => {
      let d = '', pen = false; l.values.forEach((v, i) => { if (v == null) { pen = false; return; } d += (pen ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); pen = true; });
      if (d) lines += `<path d="${d}" fill="none" stroke="${l.color}" stroke-width="${l.width || 3}" stroke-linejoin="round" stroke-linecap="round" ${l.dash ? 'stroke-dasharray="7 6"' : ''}/>`;
      if (l.dots) l.values.forEach((v, i) => { if (v != null) lines += `<circle cx="${X(i)}" cy="${Y(v)}" r="3.5" fill="${l.color}"/>`; });
    });
    let hl = ''; if (o.hline) hl = `<line x1="${PL}" x2="${W - PR}" y1="${Y(o.hline.y)}" y2="${Y(o.hline.y)}" stroke="${o.hline.color}" stroke-width="2" stroke-dasharray="7 6"/>`;
    let hit = ''; for (let i = 0; i < n; i++) {
      const parts = [o.tipTitle ? o.tipTitle(o.labels[i]) : o.labels[i]];
      (o.bars || []).forEach(b => b.values[i] != null && parts.push(`${b.name}: ${fmt(b.values[i])}${o.unit || ''}`));
      (o.lines || []).forEach(l => l.values[i] != null && parts.push(`${l.name}: ${fmt(l.values[i])}${o.unit || ''}`));
      if (parts.length > 1) hit += `<rect x="${PL + band * i}" y="${PT}" width="${band}" height="${ih}" fill="transparent" data-tip="${esc(parts.join('\n'))}"/>`;
    }
    const legend = [...(o.bars || []).map(b => [b.name, b.color, 'bar']), ...(o.lines || []).map(l => [l.name, l.color, l.dash ? 'dash' : 'line']), ...(o.hline ? [[o.hline.name, o.hline.color, 'dash']] : [])]
      .map(([nm, c]) => `<span><i style="background:${c}"></i>${esc(nm)}</span>`).join('');
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || 'chart')}">${g}${xl}${bars}${hl}${lines}${hit}</svg><div class="legend">${legend}</div>`;
  }

  /* Weight vs target on a real date axis. pts: [[date,kg]], ma: [[date,kg]] */
  function weightChart(P, pts, ma, today) {
    const W = widthFor(), H = 280, x0 = P.START, x1 = P.GOAL, span = P.diffDays(x0, x1);
    const tg = []; for (let i = 0; i <= span; i += 3) { const d = P.addDays(x0, i); tg.push([d, P.targetFor(d)]); }
    const all = [...pts.map(p => p[1]), ...tg.map(p => p[1])];
    const lo = Math.floor(Math.min(...all) - 1), hi = Math.ceil(Math.max(...all) + 1);
    const X = d => PL + (P.diffDays(x0, d) / span) * (W - PL - PR), Y = v => PT + (1 - (v - lo) / (hi - lo)) * (H - PT - PB);
    const path = a => a.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('');
    let grid = ''; const st = hi - lo > 14 ? 4 : 2; for (let v = lo; v <= hi; v += st) grid += `<line x1="${PL}" x2="${W - PR}" y1="${Y(v)}" y2="${Y(v)}" class="gl"/><text x="${PL - 8}" y="${Y(v) + 5}" text-anchor="end" class="ax">${v}</text>`;
    const months = [['2026-12-03', 'Dec'], ['2027-01-01', 'Jan'], ['2027-02-01', 'Feb'], ['2027-03-01', 'Mar'], ['2027-03-15', '15 Mar']];
    const xl = months.map(([d, l]) => `<text x="${X(d)}" y="${H - 8}" text-anchor="middle" class="ax">${l}</text>`).join('');
    const tx = X(today > x1 ? x1 : today < x0 ? x0 : today);
    const hit = pts.map(p => `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="14" fill="transparent" data-tip="${esc(p[0] + '\n' + p[1].toFixed(1) + ' kg\nTarget ' + P.targetFor(p[0]).toFixed(1) + ' kg')}"/>`).join('');
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Weight chart">${grid}${xl}<line x1="${tx}" x2="${tx}" y1="${PT}" y2="${H - PB}" stroke="#e63946" stroke-opacity=".5" stroke-dasharray="3 4"/>
      <path d="${path(tg)}" fill="none" stroke="#f4b942" stroke-width="2.5" stroke-dasharray="7 6"/>
      ${ma.length > 1 ? `<path d="${path(ma)}" fill="none" stroke="#7FB58A" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>` : ''}
      ${pts.map(p => `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="4" fill="#ff5a67"/>`).join('')}${hit}</svg>
      <div class="legend"><span><i style="background:#ff5a67"></i>Daily</span><span><i style="background:#7FB58A"></i>7-day average</span><span><i style="background:#f4b942"></i>Target</span></div>`;
  }
  return { chart, weightChart };
})();
if (typeof module !== 'undefined') module.exports = Charts;
