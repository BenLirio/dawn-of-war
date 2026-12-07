// Flat tactical map for planning: impassable terrain, points, starts, cover and garrisons drawn to scale,
// plus travel times from every start position worked out on a 2 m walkability grid.
// Data: site/maps/<id>.json (built by build_maps.py). x runs right, y runs down; the top edge is the minimum y, as on the game's minimap.

export const PLAYER_COLOURS = ['#9aa3ad', '#4f9bff', '#ff5a4f', '#58c46a', '#f2c14e', '#b98cff', '#ff9a4f'];
export const TAC_LAYERS = [
  { k: 'impass', label: 'Impassable terrain', on: true }, { k: 'radius', label: 'Capture radius', on: true },
  { k: 'turret', label: 'Turrets and forts', on: true }, { k: 'garrison', label: 'Garrisons', on: true },
  { k: 'cover', label: 'Cover', on: true }, { k: 'medium', label: 'Destructible obstacles', on: false },
  { k: 'grid', label: '100 m grid', on: false }];
// Start markers follow the in-game minimap: structures (the HQ included) are a square tinted with the side's colour [code].
// Colours are the game's default UI palette (UIColorConfig preset 0): own blue, enemy red, then the first ally and enemy alternates.
export const TEAM_COLOURS = ['#1976d2', '#c62828', '#fbc02d', '#26a69a'];
const CELL = 2;                       // metres per pathing cell
const POINT_KINDS = ['requisition', 'power', 'flag', 'drop'];
const NAME = { hq: 'HQ', requisition: 'Requisition point', power: 'Power node', flag: 'Domination flag', drop: 'Maelstrom drop site',
  turret: 'Turret', fort: 'Starting fortification', retreat: 'Retreat point', spawn: 'Enemy spawn building', garrison: 'Garrison', cover: 'Cover' };
const SVGNS = 'http://www.w3.org/2000/svg';
const img = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('missing ' + src)); i.src = src; });
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtT = s => s >= 60 ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : `${Math.round(s)}s`;

function dijkstra(pass, cols, rows, start, wantPrev) {
  const n = cols * rows, dist = new Float64Array(n).fill(Infinity), prev = wantPrev ? new Int32Array(n).fill(-1) : null;
  const heap = [], hd = [];           // binary heap of cell indices keyed by hd
  const push = (i, d) => { let k = heap.length; heap.push(i); hd.push(d); while (k) { const p = (k - 1) >> 1; if (hd[p] <= d) break; heap[k] = heap[p]; hd[k] = hd[p]; k = p; } heap[k] = i; hd[k] = d; };
  const pop = () => { const top = heap[0], li = heap.pop(), ld = hd.pop(); const m = heap.length; if (m) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= m) break; if (c + 1 < m && hd[c + 1] < hd[c]) c++; if (hd[c] >= ld) break; heap[k] = heap[c]; hd[k] = hd[c]; k = c; } heap[k] = li; hd[k] = ld; } return top; };
  dist[start] = 0; push(start, 0);
  const D = Math.SQRT2 * CELL;
  while (heap.length) {
    const d0 = hd[0], i = pop(); if (d0 > dist[i]) continue;
    const x = i % cols, y = (i / cols) | 0;
    const L = x > 0 && pass[i - 1], R = x < cols - 1 && pass[i + 1], U = y > 0 && pass[i - cols], B = y < rows - 1 && pass[i + cols];
    const go = (j, c) => { const nd = d0 + c; if (nd < dist[j]) { dist[j] = nd; if (prev) prev[j] = i; push(j, nd); } };
    if (L) go(i - 1, CELL); if (R) go(i + 1, CELL); if (U) go(i - cols, CELL); if (B) go(i + cols, CELL);
    if (L && U && pass[i - cols - 1]) go(i - cols - 1, D); if (R && U && pass[i - cols + 1]) go(i - cols + 1, D);
    if (L && B && pass[i + cols - 1]) go(i + cols - 1, D); if (R && B && pass[i + cols + 1]) go(i + cols + 1, D);
  }
  return { dist, prev };
}

export async function createTacMap(el, id, { onHover, onMeasure, speed = 5.5, planning = false } = {}) {
  // planning = true turns on the travel-time extras (territory tint, time labels, click-to-measure). Off since 2026-12-06: Ben wanted the map kept simple.
  const rec = await fetch(`maps/${id}.json`, { cache: 'no-cache' }).then(r => r.json());
  const [x0, y0, x1, y1] = rec.rect, W = x1 - x0, H = y1 - y0;
  const cols = Math.ceil(W / CELL), rows = Math.ceil(H / CELL);
  const poly = p => p.map(q => q.join(',')).join(' ');
  const inRect = p => p[0] >= x0 - 30 && p[0] <= x1 + 30 && p[1] >= y0 - 30 && p[1] <= y1 + 30;
  const blockers = rec.blockers.filter(b => b.p.some(inRect));
  const extra = (rec.extra || []).filter(p => p.some(inRect));

  // ---- walkability grid: inside the playable area and outside every obstacle polygon
  const gc = document.createElement('canvas'); gc.width = cols; gc.height = rows;
  const g = gc.getContext('2d', { willReadFrequently: true });
  const trace = p => { g.beginPath(); p.forEach((q, i) => { const X = (q[0] - x0) / CELL, Y = (q[1] - y0) / CELL; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.closePath(); };
  g.fillStyle = '#000'; g.fillRect(0, 0, cols, rows); g.fillStyle = '#fff'; trace(rec.area); g.fill();
  g.fillStyle = '#000'; g.strokeStyle = '#000'; g.lineWidth = 0.6;
  for (const b of blockers) { trace(b.p); g.fill(); g.stroke(); }
  for (const p of extra) { trace(p); g.fill(); }
  const px = g.getImageData(0, 0, cols, rows).data, pass = new Uint8Array(cols * rows);
  for (let i = 0; i < pass.length; i++) pass[i] = px[i * 4] > 127 ? 1 : 0;
  const cellOf = (x, y) => { let cx = Math.min(cols - 1, Math.max(0, Math.floor((x - x0) / CELL))), cy = Math.min(rows - 1, Math.max(0, Math.floor((y - y0) / CELL)));
    if (pass[cy * cols + cx]) return cy * cols + cx;
    for (let r = 1; r < 25; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const X = cx + dx, Y = cy + dy; if (X >= 0 && Y >= 0 && X < cols && Y < rows && pass[Y * cols + X]) return Y * cols + X; }
    return -1; };

  // ---- travel distance from every start
  const hqs = rec.marks.filter(m => m.k === 'hq' && m.s > 0).sort((a, b) => a.s - b.s);
  const hqFields = hqs.map(h => { const c = cellOf(h.p[0], h.p[1]); return c < 0 || !planning ? null : dijkstra(pass, cols, rows, c, false).dist; });
  // Sides: the default teams when the map groups players into teams, otherwise one side per player.
  const teamOf = s => rec.teams[s] ?? s, teamIds = [...new Set(hqs.map(h => teamOf(h.s)))].sort((a, b) => a - b);
  const byTeam = teamIds.length < hqs.length && teamIds.length > 1;
  const sides = (byTeam ? teamIds : hqs.map(h => h.s)).map(idv => { const mem = hqs.map((h, i) => i).filter(i => (byTeam ? teamOf(hqs[i].s) : hqs[i].s) === idv && hqFields[i]);
    let field = null; if (mem.length === 1) field = hqFields[mem[0]]; else if (mem.length) { field = new Float64Array(cols * rows); for (let c = 0; c < field.length; c++) { let v = Infinity; for (const i of mem) if (hqFields[i][c] < v) v = hqFields[i][c]; field[c] = v; } }
    return { id: idv, short: (byTeam ? 'T' : 'P') + idv, name: (byTeam ? 'Team ' : 'Player ') + idv, colour: PLAYER_COLOURS[idv] || PLAYER_COLOURS[0], field }; });
  const sideOfPlayer = s => sides.find(sd => sd.id === (byTeam ? teamOf(s) : s));
  const colourOf = idv => (sides.find(sd => sd.id === idv) || {}).colour || PLAYER_COLOURS[0];
  const fields = sides.map(sd => sd.field);
  const distTo = (hi, p) => { const f = fields[hi], c = cellOf(p[0], p[1]); return f && c >= 0 ? f[c] : Infinity; };
  const points = rec.marks.filter(m => POINT_KINDS.includes(m.k)).map((m, i) => {
    const d = sides.map((sd, hi) => ({ s: sd.id, d: distTo(hi, m.p) })).sort((a, b) => a.d - b.d);
    return { m, i, d, best: d[0], lead: d.length > 1 ? d[1].d - d[0].d : Infinity };
  });
  const counts = {}; for (const p of points) { counts[p.m.k] = (counts[p.m.k] || 0) + 1; p.label = ({ requisition: 'Req', power: 'Power', flag: 'Flag', drop: 'Drop' })[p.m.k] + ' ' + counts[p.m.k]; }
  const CONTEST = 40;                 // metres: a lead smaller than this is called contested

  // ---- svg
  el.replaceChildren();
  const svg = document.createElementNS(SVGNS, 'svg'); svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  svg.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;cursor:grab;user-select:none'; el.append(svg);
  const pad = Math.max(W, H) * 0.04; let vb = [x0 - pad, y0 - pad, W + 2 * pad, H + 2 * pad]; const home = vb.slice();
  // territory image
  const tc = document.createElement('canvas'); tc.width = cols; tc.height = rows;
  { const t = tc.getContext('2d'), im = t.createImageData(cols, rows), rgb = sides.map(sd => [1, 3, 5].map(k => parseInt(sd.colour.slice(k, k + 2), 16)));
    for (let i = 0; i < pass.length; i++) { if (!pass[i]) continue; let b = Infinity, s = Infinity, bi = -1; for (let h = 0; h < fields.length; h++) { const f = fields[h]; if (!f) continue; const v = f[i]; if (v < b) { s = b; b = v; bi = h; } else if (v < s) s = v; }
      if (bi < 0 || b === Infinity) continue; const c = rgb[bi], front = s - b < 5;
      im.data[i * 4] = front ? 255 : c[0]; im.data[i * 4 + 1] = front ? 255 : c[1]; im.data[i * 4 + 2] = front ? 255 : c[2]; im.data[i * 4 + 3] = front ? 170 : 46; }
    t.putImageData(im, 0, 0); }
  const low = blockers.filter(b => !b.h), high = blockers.filter(b => b.h).map(b => b.p).concat(extra);
  const big = `M${x0 - 4000},${y0 - 4000}h${W + 8000}v${H + 8000}h${-(W + 8000)}z`;
  const areaPath = 'M' + rec.area.map(p => p.join(',')).join('L') + 'z';
  let gridLines = ''; for (let x = Math.ceil(x0 / 100) * 100; x < x1; x += 100) gridLines += `M${x},${y0}V${y1}`; for (let y = Math.ceil(y0 / 100) * 100; y < y1; y += 100) gridLines += `M${x0},${y}H${x1}`;
  svg.innerHTML = `
    <defs><clipPath id="tm-clip"><rect x="${x0}" y="${y0}" width="${W}" height="${H}"/></clipPath>
      <pattern id="tm-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#132735"/><line x1="0" y1="0" x2="0" y2="6" stroke="#5fb0cc" stroke-width="1.2" opacity=".7"/></pattern></defs>
    <rect x="${x0}" y="${y0}" width="${W}" height="${H}" fill="#161a20"/>
    <image data-base="minimap" href="${rec.minimap ? `maps/${rec.id}.jpg` : ''}" x="${x0}" y="${y0}" width="${W}" height="${H}" preserveAspectRatio="none" opacity=".62"/>
    <image data-base="relief" x="${x0}" y="${y0}" width="${W}" height="${H}" preserveAspectRatio="none" style="display:none;image-rendering:auto"/>
    <image data-l="territory" href="${tc.toDataURL()}" x="${x0}" y="${y0}" width="${cols * CELL}" height="${rows * CELL}" preserveAspectRatio="none" style="image-rendering:pixelated"/>
    <path data-l="grid" d="${gridLines}" fill="none" stroke="#fff" stroke-opacity=".16" vector-effect="non-scaling-stroke" stroke-width="1"/>
    <g data-l="impass" clip-path="url(#tm-clip)">
      <g opacity=".9">${low.map(b => `<polygon points="${poly(b.p)}" fill="none" stroke="#5fb0cc" stroke-width="2.6" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`).join('')}
        ${low.map(b => `<polygon points="${poly(b.p)}" fill="url(#tm-hatch)"/>`).join('')}</g>
      <g opacity=".88">${high.map(p => `<polygon points="${poly(p)}" fill="none" stroke="#f08a62" stroke-width="2.8" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`).join('')}
        ${high.map(p => `<polygon points="${poly(p)}" fill="#07090c" stroke="#07090c" stroke-width=".4"/>`).join('')}</g>
    </g>
    <g data-l="medium">${(rec.medium || []).map(o => `<circle cx="${o[0]}" cy="${o[1]}" r="${o[2]}" fill="#c9a36a" fill-opacity=".8" stroke="#1a1208" stroke-width=".4"/>`).join('')}</g>
    <path d="${big}${areaPath}" fill="#0b0d10" fill-opacity=".86" fill-rule="evenodd"/>
    <path d="${areaPath}" fill="none" stroke="#e8d9a8" stroke-width="1.6" vector-effect="non-scaling-stroke"/>
    <g data-l="cover">${rec.marks.filter(m => m.k === 'cover').map(m => `<circle cx="${m.p[0]}" cy="${m.p[1]}" r="${m.r}" fill="#7fd0a0" fill-opacity=".16" stroke="#7fd0a0" stroke-width="1.2" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/>`).join('')}</g>
    <g data-l="garrison">${rec.marks.filter(m => m.k === 'garrison').map(m => `<circle cx="${m.p[0]}" cy="${m.p[1]}" r="${m.r}" fill="#e3c58f" fill-opacity=".2" stroke="#e3c58f" stroke-width="1.4" vector-effect="non-scaling-stroke"/>`).join('')}</g>
    <g data-l="radius">${rec.marks.filter(m => POINT_KINDS.includes(m.k)).map(m => `<circle cx="${m.p[0]}" cy="${m.p[1]}" r="${m.k === 'drop' ? m.r : 20}" fill="none" stroke="${({ requisition: '#f0a53a', power: '#4f8dff', flag: '#fff', drop: '#3fd0a0' })[m.k]}" stroke-opacity=".75" stroke-width="1.2" vector-effect="non-scaling-stroke"/>`).join('')}</g>
    <g id="tm-measure"></g><g id="tm-icons"></g>`;
  const q = s => svg.querySelector(s);
  const iconLayer = q('#tm-icons'), measureLayer = q('#tm-measure');

  // icons: drawn in screen pixels, repositioned on zoom
  const order = { cover: 0, garrison: 1, fort: 2, turret: 3, spawn: 3, retreat: 3, drop: 4, power: 5, requisition: 5, flag: 6, hq: 7 };
  const pointOf = new Map(points.map(p => [p.m, p]));
  const icons = [];
  for (const m of rec.marks.filter(m => m.k in order).sort((a, b) => order[a.k] - order[b.k])) {
    const col = '#f1ead8', gEl = document.createElementNS(SVGNS, 'g');
    const pic = (name, s) => `<image href="maps/icons/${name}.png" x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s}"/>`;
    let h = '';
    if (m.k === 'hq') h = `<rect x="-12" y="-12" width="24" height="24" fill="${TEAM_COLOURS[(teamIds.indexOf(teamOf(m.s)) + 4) % 4]}" stroke="#000" stroke-width="2.5"/><text y="6" text-anchor="middle" style="font:800 16px system-ui,sans-serif;fill:#fff;stroke:#000;stroke-width:2.5px;paint-order:stroke">${m.s || '?'}</text>`;
    else if (m.k === 'requisition') h = `<circle r="13" fill="#0b0d10" fill-opacity=".85"/>` + pic('requisition', 27);
    else if (m.k === 'power') h = `<circle r="13" fill="#0b0d10" fill-opacity=".85"/>` + pic('power', 27);
    else if (m.k === 'flag') h = `<circle r="13" fill="#0b0d10" fill-opacity=".9" stroke="#fff" stroke-width="1.5"/>` + pic('flag', 18);
    else if (m.k === 'drop') h = `<circle r="12" fill="#0b0d10" fill-opacity=".9" stroke="#3fd0a0" stroke-width="1.5"/>` + pic('dropzone', 20);
    else if (m.k === 'turret') h = `<clipPath id="tc${icons.length}"><circle r="9"/></clipPath><g clip-path="url(#tc${icons.length})">${pic('turret', 18)}</g><circle r="9" fill="none" stroke="#ddd" stroke-width="2"/>`;
    else if (m.k === 'fort') h = `<rect x="-5" y="-5" width="10" height="10" fill="${col}" stroke="#0b0d10" stroke-width="1.2" transform="rotate(45)"/>`;
    else if (m.k === 'retreat') h = `<circle r="10" fill="#0b0d10" fill-opacity=".9"/>` + pic('retreat', 18);
    else if (m.k === 'spawn') h = `<rect x="-5" y="-5" width="10" height="10" fill="#58c46a" stroke="#0b0d10"/>`;
    else if (m.k === 'garrison') h = `<circle r="9" fill="#0b0d10" fill-opacity=".9" stroke="#e3c58f" stroke-width="1.5"/><path d="M0,-5.5L5.5,-0.5V5H-5.5V-0.5Z" fill="#e3c58f"/>`;
    else if (m.k === 'cover') h = `<circle r="8" fill="#0b0d10" fill-opacity=".85"/>` + pic('cover', 13);
    const p = pointOf.get(m);
    if (p) h += `<g data-l="times"><rect x="-19" y="15" width="38" height="14" rx="3" fill="#0b0d10" fill-opacity=".88"/><text class="tm-t" y="26" text-anchor="middle" style="font:700 11px system-ui,sans-serif"></text></g>`;
    gEl.innerHTML = h; gEl.style.cursor = 'pointer'; gEl.dataset.kind = m.k;
    if (['turret', 'fort', 'retreat', 'spawn'].includes(m.k)) gEl.dataset.l = 'turret'; else if (m.k === 'garrison' || m.k === 'cover') gEl.dataset.l = m.k;
    iconLayer.append(gEl); icons.push({ m, g: gEl, p });
    gEl.addEventListener('pointerenter', e => hover(m, p, e)); gEl.addEventListener('pointermove', e => hover(m, p, e)); gEl.addEventListener('pointerleave', () => onHover && onHover(null));
  }
  const hover = (m, p, e) => { if (!onHover) return; const r = el.getBoundingClientRect(), o = { title: m.l && m.k !== 'garrison' ? m.l : NAME[m.k] || m.k, lines: [] };
    if (m.k === 'hq') { o.title = `Player ${m.s} start`; o.lines.push(`Team ${rec.teams[m.s] ?? '?'} by default`); if (rec.cams && rec.cams[m.s]) o.lines.push(''); }
    if (m.k === 'garrison') o.title = `Garrison (${m.l.toLowerCase()})`;
    if (p) o.title = `${p.label} · ${o.title}`;
    if (m.k === 'requisition') o.lines.push('+65 Requisition a minute'); if (m.k === 'power') o.lines.push('+15 Power a minute');
    if (m.k === 'drop') o.lines.push(m.prob != null ? `Drop chance ${Math.round(m.prob * 100)}%` : '', m.vp != null ? `${m.vp} victory points` : '');
    if (m.k === 'garrison' || m.k === 'cover') o.lines.push(`Radius ${m.r} m`);
    if ((m.k === 'turret' || m.k === 'fort')) o.lines.push(m.s ? `Belongs to player ${m.s}` : 'Neutral');
    if (p && planning) for (const d of p.d) { const nm = (sides.find(sd => sd.id === d.s) || {}).name; o.lines.push(d.d === Infinity ? `${nm}: no route` : `${nm}: ${fmtT(d.d / speed)} (${Math.round(d.d)} m)`); }
    o.lines = o.lines.filter(Boolean); onHover(o, e.clientX - r.left, e.clientY - r.top); };

  const labelTimes = () => { for (const ic of icons) { if (!ic.p) continue; const t = ic.g.querySelector('.tm-t'), p = ic.p;
    if (!p.best || p.best.d === Infinity) { t.textContent = ''; continue; }
    const contested = p.lead < CONTEST; t.textContent = (contested ? '≈ ' : '') + fmtT(p.best.d / speed); t.style.fill = contested ? '#fff' : colourOf(p.best.s); } };
  const layout = () => { svg.setAttribute('viewBox', vb.join(' ')); const r = svg.getBoundingClientRect(); if (!r.width) return;
    const k = Math.max(vb[2] / r.width, vb[3] / r.height), zoom = Math.max(W, H) / vb[2], s = k * Math.min(1.5, Math.max(0.8, 0.75 + zoom * 0.18));
    for (const ic of icons) ic.g.setAttribute('transform', `translate(${ic.m.p[0]},${ic.m.p[1]}) scale(${s})`);
    measureLayer.querySelectorAll('[data-px]').forEach(n => n.setAttribute('transform', `translate(${n.dataset.x},${n.dataset.y}) scale(${k})`)); };
  labelTimes();

  // relief background from the heightmap
  if (rec.height) img(`maps/${rec.id}_h.png`).then(im => { const h = rec.height, c = document.createElement('canvas'); c.width = h.w; c.height = h.h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, h.w, h.h), z = new Float32Array(h.w * h.h); let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < z.length; i++) { const raw = d.data[i * 4] * 256 + d.data[i * 4 + 1]; z[i] = raw ? h.min + raw / 65535 * (h.max - h.min) : NaN; if (raw) { lo = Math.min(lo, z[i]); hi = Math.max(hi, z[i]); } }
    const mpp = W / h.w;
    for (let yy = 0; yy < h.h; yy++) for (let xx = 0; xx < h.w; xx++) { const i = yy * h.w + xx, v = Number.isNaN(z[i]) ? lo : z[i], a = z[yy * h.w + Math.max(0, xx - 1)], b = z[yy * h.w + Math.min(h.w - 1, xx + 1)], cc = z[Math.max(0, yy - 1) * h.w + xx], e = z[Math.min(h.h - 1, yy + 1) * h.w + xx];
      const dx = ((Number.isNaN(b) ? v : b) - (Number.isNaN(a) ? v : a)) / (2 * mpp), dy = ((Number.isNaN(e) ? v : e) - (Number.isNaN(cc) ? v : cc)) / (2 * mpp);
      const sh = Math.max(0, Math.min(1, 0.62 - dx * 0.55 - dy * 0.55)), t = (v - lo) / Math.max(1, hi - lo), base = 40 + t * 120;
      d.data[i * 4] = base * (0.45 + sh) * 0.95; d.data[i * 4 + 1] = base * (0.45 + sh) * 0.97; d.data[i * 4 + 2] = base * (0.45 + sh) * 0.9; d.data[i * 4 + 3] = 255; }
    x.putImageData(d, 0, 0); q('[data-base=relief]').setAttribute('href', c.toDataURL()); }).catch(() => {});

  // ---- pan, zoom, measure
  const toMap = e => { const r = svg.getBoundingClientRect(), k = Math.max(vb[2] / r.width, vb[3] / r.height); return [vb[0] + vb[2] / 2 + (e.clientX - r.left - r.width / 2) * k, vb[1] + vb[3] / 2 + (e.clientY - r.top - r.height / 2) * k]; };
  svg.addEventListener('wheel', e => { e.preventDefault(); const p = toMap(e), f = Math.exp(e.deltaY * 0.0015), nw = Math.min(home[2] * 1.3, Math.max(60, vb[2] * f)), s = nw / vb[2];
    vb = [p[0] - (p[0] - vb[0]) * s, p[1] - (p[1] - vb[1]) * s, vb[2] * s, vb[3] * s]; layout(); }, { passive: false });
  let drag = null, A = null, B = null;
  svg.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, vb: vb.slice(), moved: false }; try { svg.setPointerCapture(e.pointerId); } catch {} });
  svg.addEventListener('pointermove', e => { if (!drag) return; const r = svg.getBoundingClientRect(), k = Math.max(vb[2] / r.width, vb[3] / r.height), dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 5) drag.moved = true; if (drag.moved) { vb[0] = drag.vb[0] - dx * k; vb[1] = drag.vb[1] - dy * k; layout(); svg.style.cursor = 'grabbing'; } });
  svg.addEventListener('pointerup', e => { const d = drag; drag = null; svg.style.cursor = 'grab'; if (!d || d.moved) return; const p = toMap(e);
    if (!planning) return; if (!A || B) { A = p; B = null; } else B = p; drawMeasure(); });
  // two-finger pinch to zoom
  const touches = new Map(); let pinch = 0;
  const span = () => { const [a, b] = [...touches.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; };
  svg.addEventListener('pointerdown', e => { touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size === 2) { pinch = span().d; drag = null; } });
  svg.addEventListener('pointermove', e => { if (!touches.has(e.pointerId)) return; touches.set(e.pointerId, [e.clientX, e.clientY]); if (!pinch || touches.size !== 2) return;
    const m = span(), p = toMap({ clientX: m.x, clientY: m.y }), nw = Math.min(home[2] * 1.3, Math.max(60, vb[2] * pinch / m.d)), s = nw / vb[2]; pinch = m.d;
    vb = [p[0] - (p[0] - vb[0]) * s, p[1] - (p[1] - vb[1]) * s, vb[2] * s, vb[3] * s]; layout(); });
  const lift = e => { touches.delete(e.pointerId); if (touches.size < 2) pinch = 0; };
  svg.addEventListener('pointerup', lift); svg.addEventListener('pointercancel', lift);
  const pin = (p, t) => `<g data-px data-x="${p[0]}" data-y="${p[1]}"><circle r="6" fill="#fff" stroke="#0b0d10" stroke-width="2"/><text y="-10" text-anchor="middle" style="font:800 12px system-ui,sans-serif;fill:#fff;stroke:#0b0d10;stroke-width:3px;paint-order:stroke">${t}</text></g>`;
  const drawMeasure = () => { let h = '', out = null;
    if (A) h += pin(A, 'A');
    if (A && B) { const a = cellOf(A[0], A[1]), b = cellOf(B[0], B[1]); let d = Infinity;
      if (a >= 0 && b >= 0) { const r = dijkstra(pass, cols, rows, a, true); d = r.dist[b];
        if (d < Infinity) { const pts = []; for (let c = b; c >= 0; c = r.prev[c]) pts.push([x0 + (c % cols + 0.5) * CELL, y0 + (((c / cols) | 0) + 0.5) * CELL]);
          h = `<polyline points="${poly(pts)}" fill="none" stroke="#0b0d10" stroke-width="5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><polyline points="${poly(pts)}" fill="none" stroke="#fff" stroke-width="2.2" stroke-dasharray="6 4" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>` + h; } }
      h += pin(B, d < Infinity ? `${Math.round(d)} m · ${fmtT(d / speed)}` : 'no route'); out = { metres: d, straight: Math.hypot(B[0] - A[0], B[1] - A[1]) }; }
    measureLayer.innerHTML = h; layout(); onMeasure && onMeasure(A ? { a: A, b: B, ...out } : null); };
  const ro = new ResizeObserver(layout); ro.observe(el); layout();

  const setLayer = (k, on) => svg.querySelectorAll(`[data-l="${k}"]`).forEach(n => { n.style.display = on ? '' : 'none'; });
  TAC_LAYERS.forEach(l => setLayer(l.k, l.on)); if (!planning) { setLayer('territory', false); setLayer('times', false); }
  return {
    rec, ready: true, hasRelief: !!rec.height, hasMinimap: !!rec.minimap, sides: sides.map(sd => ({ id: sd.id, short: sd.short, name: sd.name, colour: sd.colour })), byTeam,
    passableShare: pass.reduce((a, b) => a + b, 0) / pass.length,
    setLayer,
    setBase(mode) { q('[data-base=minimap]').style.display = mode === 'minimap' ? '' : 'none'; q('[data-base=relief]').style.display = mode === 'relief' ? '' : 'none'; },
    setSpeed(v) { speed = v; labelTimes(); if (A && B) drawMeasure(); },
    points() { return points.map(p => ({ i: p.i, label: p.label, kind: p.m.k, times: p.d.map(d => ({ s: d.s, d: d.d, t: d.d / speed })), contested: p.lead < CONTEST, owner: p.best ? p.best.s : 0, lead: p.lead / speed })); },
    clearMeasure() { A = B = null; drawMeasure(); },
    measure(a, b) { A = a; B = b; drawMeasure(); },
    highlight(i) { icons.forEach(ic => { const on = ic.p && ic.p.i === i; let r = ic.g.querySelector('.tm-hl'); if (on && !r) { r = document.createElementNS(SVGNS, 'circle'); r.setAttribute('class', 'tm-hl'); r.setAttribute('r', 19); r.setAttribute('fill', 'none'); r.setAttribute('stroke', '#fff'); r.setAttribute('stroke-width', 3); ic.g.prepend(r); } else if (!on && r) r.remove(); }); },
    zoomTo(x, y, w) { vb = [x - w / 2, y - w * vb[3] / vb[2] / 2, w, w * vb[3] / vb[2]]; layout(); },
    reset() { vb = home.slice(); layout(); },
    dispose() { ro.disconnect(); el.replaceChildren(); },
  };
}
