/* Field Manual V3: charts, economy, maps, rules of thumb and the codex. Each page builds its own markup on first
   visit and owns its events. Everything is inside one closure, so this file adds no global names beyond VIEWS.*. */
'use strict';
(() => {
const touch = () => matchMedia('(hover:none)').matches;
const built = (id, html) => { const v = $(id); if (v.dataset.built) return false; v.dataset.built = 1; v.innerHTML = html; return true; };

/* ---------- charts ---------- */
const AX = { secs: 'Cost in income-seconds', pop: 'Population', speed: 'Speed', range: 'Range', hp: 'Squad HP', ehp: 'Toughness vs AP 1 (HP ÷ damage let through)', dps: 'Damage per second (best of ranged or melee)', armour: 'Armour' };
const AXS = { secs: 'Cost', pop: 'Population', speed: 'Speed', range: 'Range', hp: 'Squad HP', ehp: 'Toughness vs AP 1', dps: 'Damage per second', armour: 'Armour' };
const KITNOTE = { stock: 'Squads as built, with no upgrades.', best: 'Squads with their strongest wargear and every squad-size upgrade, and the cost of those upgrades added.', mine: 'Squads with the loadouts you saved on their pages. Squads you have not saved are shown as built.' };
let chAvg = 0;
VIEWS.charts = () => {
  built('#v-charts', pageHead('Value charts', 'Charts', 'Every squad plotted on what it costs against what it gives. Squads above the dashed line are bargains on that measure. An income-second is one second of base income (310 Requisition, 15 Power or 24.6 Dominion a minute), which puts all four factions on one cost scale.') +
    `<div class="tools ch-tools"><label class="inl">Across <select id="ch-x"><option value="secs">Cost in income-seconds</option><option value="pop">Population</option><option value="speed">Speed</option><option value="range">Range</option><option value="armour">Armour</option></select></label>
     <label class="inl">Up <select id="ch-y"><option value="hp">Squad HP</option><option value="ehp">Toughness vs small arms (AP 1)</option><option value="dps">Damage per second</option><option value="range">Range</option><option value="speed">Speed</option></select></label>
     <label class="inl"><input type="checkbox" id="ch-heroes" checked> Commanders</label><label class="inl" title="Log scales spread out the cheap squads instead of squeezing them into a corner"><input type="checkbox" id="ch-log" checked> Log scales</label></div>
     <div class="tools"><span id="ch-kit"></span><span class="sp"></span><span class="chips" id="ch-fac"></span></div>
     <div class="panel ch-box"><div id="ch-plot"></div></div><div id="ch-read" class="ch-read" hidden></div><p class="note" id="ch-note"></p>`);
  $('#ch-kit').innerHTML = kitSeg();
  $('#ch-fac').innerHTML = FK.map(k => `<button class="chip" data-fc="${k}" data-chf="${k}" aria-pressed="${S.cf.has(k)}"><img src="${sym(k)}" alt=""><span>${F[k].short}</span></button>`).join('');
  $('#ch-note').textContent = KITNOTE[S.kit] + (touch() ? ' Tap a squad for its numbers.' : ' Hover a squad for its numbers, click to open it.');
  $('#ch-read').hidden = true;
  scatter();
};
function scatter() {
  const kx = $('#ch-x').value, ky = $('#ch-y').value, log = $('#ch-log').checked;
  const pts = U.map(u => cur(u)).filter(v => ($('#ch-heroes').checked || !v.u.hero) && v[kx] > 0 && v[ky] > 0);
  if (!pts.length) { $('#ch-plot').innerHTML = '<p class="note" style="padding:20px">No squads to plot.</p>'; return; }
  const small = innerWidth < 760, Wd = small ? 460 : 1180, H = small ? 560 : 580, L = small ? 50 : 62, B = 46, T = 16, Rr = small ? 14 : 22, R = small ? 10 : 13;
  const axis = (k, lo, hi) => { const vs = pts.map(v => v[k]), mx = Math.max(...vs), mn = Math.min(...vs);
    if (!log) { const top = mx * 1.07; return { f: v => lo + (hi - lo) * v / top, min: 0, max: top, ticks: (() => { const st = Math.pow(10, Math.floor(Math.log10(top / 5))), s = [1, 2, 5, 10].map(q => q * st).find(s => top / s <= 7); const o = []; for (let v = 0; v <= top; v += s) o.push(v); return o; })() }; }
    const a = Math.log(mn / 1.25), b = Math.log(mx * 1.25), ticks = []; for (let e = Math.floor(Math.log10(mn)) - 1; e <= Math.ceil(Math.log10(mx)); e++) for (const q of [1, 2, 5]) { const v = q * Math.pow(10, e); if (Math.log(v) >= a && Math.log(v) <= b) ticks.push(v); }
    return { f: v => lo + (hi - lo) * (Math.log(v) - a) / (b - a), min: Math.exp(a), max: Math.exp(b), ticks }; };
  const X = axis(kx, L, Wd - Rr), Y = axis(ky, H - B, T), x = X.f, y = Y.f;
  let g = `<clipPath id="ch-clip"><rect x="${L}" y="${T}" width="${Wd - L - Rr}" height="${H - B - T}"/></clipPath>`;
  X.ticks.forEach(v => g += `<line class="gr" x1="${x(v)}" x2="${x(v)}" y1="${T}" y2="${H - B}"/><text x="${x(v)}" y="${H - B + 17}" text-anchor="middle">${fmt(v)}</text>`);
  Y.ticks.forEach(v => g += `<line class="gr" x1="${L}" x2="${Wd - Rr}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`);
  // the roster's average rate (total up / total across): a line through the origin, straight on log axes too
  const k = chAvg = pts.reduce((s, v) => s + v[ky], 0) / pts.reduce((s, v) => s + v[kx], 0), x0 = Math.max(X.min, Y.min / k, 1e-9), x1 = Math.min(X.max, Y.max / k);
  g += `<line class="avg" clip-path="url(#ch-clip)" x1="${x(x0)}" y1="${y(k * x0)}" x2="${x(x1)}" y2="${y(k * x1)}"/><text class="avgt" x="${x(x1) - 8}" y="${y(k * x1) + 18}" text-anchor="end">average</text>`;
  g += `<text class="axl" x="${(L + Wd) / 2}" y="${H - 6}" text-anchor="middle">${(small ? AXS : AX)[kx]}${log ? ' · log scale' : ''}</text><text class="axl" transform="translate(13 ${(H - B) / 2}) rotate(-90)" text-anchor="middle">${(small ? AXS : AX)[ky]}</text>`;
  [...pts].sort((a, b) => S.cf.has(a.u.f) - S.cf.has(b.u.f)).forEach(v => { const u = v.u, cx = x(v[kx]), cy = y(v[ky]);
    g += `<g class="ch-pt${S.cf.has(u.f) ? '' : ' dimmed'}" data-chpt="${u.id}"><clipPath id="ch-c${u.i}"><circle cx="${cx}" cy="${cy}" r="${R}"/></clipPath><image href="${sq(u)}" x="${cx - R}" y="${cy - R}" width="${2 * R}" height="${2 * R}" clip-path="url(#ch-c${u.i})" preserveAspectRatio="xMidYMid slice"/><circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="var(--${u.f})" stroke-width="2.5"/></g>`; });
  $('#ch-plot').innerHTML = `<svg viewBox="0 0 ${Wd} ${H}" role="img" aria-label="${esc(AX[ky])} against ${esc(AX[kx])} for every squad">${g}</svg>`;
}
const chTip = v => { const kx = $('#ch-x').value, ky = $('#ch-y').value; return `<span>${AXS[kx]}: <i>${fmt(v[kx])}</i></span><span>${AXS[ky]}: <i>${fmt(v[ky])}</i></span><span>Ratio <i>${fmt(v[ky] / v[kx])}</i>, roster average ${fmt(chAvg)}</span>`; };

/* ---------- economy ---------- */
const ECO = { base: { req: 310, pow: 15 }, domMin: 24.6, domMax: 100, point: { req: [65, 130, 195, 260], dom: [4, 6, 8, 10] }, node: 15, gen: 10,
  tax: { req: [[300, 0], [500, .10], [800, .33], [Infinity, .66]], pow: [[90, 0], [105, .10], [120, .30], [Infinity, .50]] }, floor: { req: 50, pow: 5, dom: 5 } };
function taxed(x, br) { let kept = 0, lo = 0; for (const [hi, r] of br) { if (x > lo) kept += (Math.min(x, hi) - lo) * (1 - r); lo = hi; } return kept; }
const LP_COST = { spm: [[50, 15], [70, 30], [100, 40]], ork: [[100, 10], [200, 10], [300, 30]], adm: [[150, 10], [150, 20], [150, 30]], nec: [[10], [15], [15]] };
const ecoState = { fac: 'spm', team: 1, pts: [1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0], nodes: [1, 0, 0, 0, 0, 0, 0, 0], squads: 4, map: 0, cover: 10 };
// average supply a squad of this faction charges a minute, in the resource the faction pays it in
function ecoSupplyEach(f) { const k = f === 'nec' ? 'dom' : 'req', v = U.filter(u => u.f === f && !u.hero).map(u => (stock(u).upkeep || {})[k]).filter(x => x > 0); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : 0; }
VIEWS.economy = () => {
  if (built('#v-economy', pageHead('Income calculator', 'Economy', 'Tap the points and nodes you hold to see what you earn a minute and what is worth buying next.') +
    `<div class="tools" id="eco-top"></div>
     <div class="eco"><div class="panel eco-board" id="eco-board"></div><div><div class="eco-out" id="eco-out"></div><h3 class="lab">What to do next</h3><div id="eco-next"></div></div></div>
     <h3 class="lab">Worth remembering</h3><div class="facts three" id="eco-facts"></div>
     <details class="eco-ref"><summary>Reference tables</summary>
       <div class="two"><div><h3 class="lab">Diminishing returns</h3><div id="eco-tax"></div></div><div><h3 class="lab">What a point pays (whole team, a minute)</h3><div id="eco-point"></div></div></div>
       <div class="two"><div><h3 class="lab">Command Points in skirmish and multiplayer</h3><div id="eco-cp"></div></div><div><h3 class="lab">Ork Waaagh! meter</h3><div id="eco-w"></div><h3 class="lab">Start and refunds</h3><div id="eco-start"></div></div></div>
     </details>`)) ecoTables();
  setTheme(ecoState.fac); ecoInputs(); ecoCalc();
};
function ecoInputs() {
  const e = ecoState, chip = (k, v, l) => `<button class="chip" data-ecoset="${k}:${v}" aria-pressed="${e[k] == v}">${l}</button>`;
  $('#eco-top').innerHTML = `<span class="chips">${FK.map(k => `<button class="chip" data-fc="${k}" data-ecoset="fac:${k}" aria-pressed="${e.fac === k}"><img src="${sym(k)}" alt=""><span>${F[k].short}</span></button>`).join('')}</span><span class="sp"></span><span class="chips">${chip('team', 1, 'Solo') + chip('team', 2, 'Team of 2') + chip('team', 3, 'Team of 3')}</span>`;
  const who = e.team > 1 ? 'your team holds' : 'you hold', lp = ['', '', 'I', 'II', 'III'];
  const tile = (kind, i, v) => { const on = v > 0, txt = kind === 'pts' ? (v > 1 ? 'Post ' + lp[v] : on ? 'held' : '') : (v > 1 ? `${v - 1} gen` : on ? 'held' : '');
    return `<button class="eco-tile${on ? ' on' : ''}" data-ecotile="${kind}:${i}" aria-label="${kind === 'pts' ? 'Requisition point' : 'Power node'} ${i + 1}: ${txt || 'not held'}"><img src="maps/icons/${kind === 'pts' ? 'requisition' : 'power'}.png" alt=""><span>${txt || '&nbsp;'}</span></button>`; };
  const each = ecoSupplyEach(e.fac), nec = e.fac === 'nec';
  $('#eco-board').innerHTML = `<h4>Requisition points ${who}</h4><div class="eco-tiles">${e.pts.map((v, i) => tile('pts', i, v)).join('')}</div>
   <h4>Power nodes ${who}</h4><div class="eco-tiles">${e.nodes.map((v, i) => tile('nodes', i, v)).join('')}</div>
   <p class="note">Each tap steps a tile up: held, then Listening Post I, II, III (or 1 to 3 generators on a node), then back to empty.</p>
   <h4>Squads in your army <b id="eco-sqv">${e.squads}</b></h4><input type="range" data-eco="squads" min="0" max="25" value="${e.squads}" aria-label="Squads in your army">
   <p class="note">Each squad costs about ${each} ${nec ? 'Dominion' : 'Requisition'} a minute in supply. That is this faction's average; basic infantry cost less, vehicles more.</p>
   ${nec ? `<h4>Power Matrix</h4><select data-eco="map" aria-label="Map">${D.maps.map((m, i) => `<option value="${i}"${e.map == i ? ' selected' : ''}>${esc(m.name)} (full income at ${Math.round(m.domcov * 100)}% covered)</option>`).join('')}</select>
     <h4>Map covered by your matrix <b id="eco-cvv">${e.cover}%</b></h4><input type="range" data-eco="cover" min="0" max="100" value="${e.cover}" aria-label="Map covered by your matrix">` : ''}`;
}
function ecoIncome(e) {
  const T = +e.team, nec = e.fac === 'nec';
  const teamReq = e.pts.reduce((s, v) => s + (v ? ECO.point.req[v - 1] : 0), 0), teamPow = e.nodes.reduce((s, v) => s + (v ? ECO.node + (v - 1) * ECO.gen : 0), 0), teamDom = e.pts.reduce((s, v) => s + (v ? ECO.point.dom[v - 1] : 0), 0);
  const myReq = teamReq / T, myPow = teamPow / T, keptReq = taxed(myReq, ECO.tax.req), keptPow = taxed(myPow, ECO.tax.pow);
  const sup = e.squads * ecoSupplyEach(e.fac), grossReq = ECO.base.req + keptReq, req = nec ? grossReq : Math.max(Math.min(grossReq, ECO.floor.req), grossReq - sup), pow = ECO.base.pow + keptPow;
  let dom = 0, matrix = 0, domGross = 0;
  if (nec) { const m = D.maps[e.map], cov = (e.cover / 100) / T; matrix = cov >= m.domcov ? ECO.domMax : ECO.domMin + (ECO.domMax - ECO.domMin) * cov / m.domcov; domGross = matrix + teamDom / T; dom = Math.max(Math.min(domGross, ECO.floor.dom), domGross - sup); }
  return { req, pow, dom, myReq, myPow, keptReq, keptPow, sup, grossReq, matrix, domGross, ptsDom: teamDom / T };
}
function ecoCalc() {
  const e = ecoState, nec = e.fac === 'nec', T = +e.team, r = ecoIncome(e);
  const card = (k, name, val, parts) => `<div class="eco-card" style="--ec:var(--${k})"><span>${resIcon(k)}${name} a minute</span><b>${fmt(val)}</b><small>${parts.filter(p => p[1] > 0.5 || p[2]).map(p => `${p[3] || ''}${fmt(p[1])} ${p[0]}`).join(' ')}</small></div>`;
  const cards = [];
  if (nec) cards.push(card('dom', 'Dominion', r.dom, [['Power Matrix', r.matrix, 1], ['from points', r.ptsDom, 0, '+ '], ['army supply', r.domGross - r.dom, 0, '− ']]));
  cards.push(card('req', 'Requisition', r.req, [['HQ', 310, 1], ['from points', r.myReq, 0, '+ '], ['diminishing returns', r.myReq - r.keptReq, 0, '− '], ['army supply', r.grossReq - r.req, 0, '− ']]));
  cards.push(card('pow', 'Power', r.pow, [['HQ', 15, 1], ['from nodes', r.myPow, 0, '+ '], ['diminishing returns', r.myPow - r.keptPow, 0, '− ']]));
  $('#eco-out').innerHTML = cards.join('');
  const options = [], after = ch => { const c = { ...e, pts: [...e.pts], nodes: [...e.nodes] }; ch(c); return ecoIncome(c); }, lvl = ['', '', 'I', 'II', 'III'];
  const gain = a => ({ req: a.req - r.req, pow: a.pow - r.pow, dom: a.dom - r.dom });
  const fp = e.pts.indexOf(0); if (fp >= 0) options.push({ t: 'Capture another Requisition point', cost: null, g: gain(after(c => c.pts[fp] = 1)) });
  for (const from of [1, 2, 3]) { const i = e.pts.indexOf(from); if (i < 0) continue; const c = LP_COST[e.fac][from - 1];
    options.push({ t: from === 1 ? 'Build a Listening Post on a point' : `Upgrade a Listening Post to ${lvl[from + 1]}`, cost: nec ? { dom: c[0] } : { req: c[0], pow: c[1] }, g: gain(after(x => x.pts[i] = from + 1)) }); }
  const fn = e.nodes.indexOf(0); if (fn >= 0) options.push({ t: 'Capture another Power node', cost: null, g: gain(after(c => c.nodes[fn] = 1)) });
  const gi = e.nodes.findIndex(v => v > 0 && v < 4); if (gi >= 0) options.push({ t: 'Build a generator on a node', cost: nec ? { dom: 10 } : { req: 150 }, g: gain(after(c => c.nodes[gi]++)) });
  options.forEach(o => { o.pay = !o.cost ? 0 : o.cost.req && o.g.req > 0.5 ? o.cost.req / o.g.req : o.cost.dom && o.g.dom > 0.05 ? o.cost.dom / o.g.dom : Infinity; });
  options.sort((a, b) => a.pay - b.pay);
  const g = o => { const p = Object.fromEntries(Object.entries(o.g).filter(x => x[1] > 0.05).map(x => [x[0], +x[1].toFixed(1)])); return Object.keys(p).length ? costHtml(p, { plus: true }) : '<span class="note">nothing more</span>'; };
  const pay = o => !o.cost ? 'costs nothing but the walk' : o.pay === Infinity ? 'pays in a different resource' : `pays for itself in <b>${o.pay >= 1 ? Math.floor(o.pay) + ' min ' + Math.round(o.pay % 1 * 60) + ' s' : Math.round(o.pay * 60) + ' s'}</b>`;
  $('#eco-next').innerHTML = (options.length ? `<div class="eco-opts">${options.map(o => `<div class="eco-opt"><b>${o.t}</b><span class="eco-oc">${o.cost ? costHtml(o.cost) : '<span class="cost"><span class="free">free</span></span>'}<i>→</i>${g(o)}<small>a minute</small></span><span class="eco-op">${pay(o)}</span></div>`).join('')}</div>` : '<p class="note">Everything on the board is held and fully built.</p>') +
    `<p class="note">Cost, then what it adds a minute${T > 1 ? ' (your share)' : ''}. Sorted by how fast each one pays for itself, counting only the resource it costs most of.${T > 1 ? ' In a team, point and node income is split evenly, so each teammate gets the same amount.' : ''}</p>`;
  const next = fp >= 0 ? after(c => c.pts[fp] = 1).req - r.req : 0;
  $('#eco-facts').innerHTML = [['310 + 15', 'Your HQ pays 310 Requisition and 15 Power a minute for free. Nothing reduces it except army supply.'],
    ['+65 a point', 'A Requisition point pays 65 a minute. Each Listening Post level adds another 65, so a level III post pays 260.'],
    ['+15 a node', 'A Power node pays 15 a minute, plus 10 for each generator on it, up to three.'],
    ['After 300, less', 'The first 300 Requisition a minute from points is paid in full. Above that you keep 90%, then 67% above 500, then 34% above 800.' + (next ? ` Right now your next point is worth ${fmt(next)}.` : '')],
    ['Armies cost income', `Every squad alive charges supply each minute: ${ecoSupplyEach(e.fac)} ${nec ? 'Dominion' : 'Requisition'} on average for this faction, more for vehicles and elites. It can never take you below ${nec ? '5 Dominion' : '50 Requisition'} a minute.`],
    ['Teams split points', 'Income from points and nodes is shared equally between teammates. HQ income is not shared.'],
  ].map(f => `<div class="fact"><b>${f[0]}</b><span>${f[1]}</span></div>`).join('');
}
function ecoTables() {
  const band = br => { let lo = 0; return br.map(([hi, r]) => { const t = `<td>${lo}${isFinite(hi) ? '–' + hi : '+'}</td><td class="n">${Math.round(r * 100)}%</td>`; lo = hi; return t; }); };
  const a = band(ECO.tax.req), b = band(ECO.tax.pow), tw = t => `<div class="tw">${t}</div>`;
  $('#eco-tax').innerHTML = tw(`<table><tr><th>Requisition from points</th><th class="n">Lost</th><th>Power from nodes</th><th class="n">Lost</th></tr>${a.map((x, i) => `<tr>${x}${b[i]}</tr>`).join('')}</table>`) +
    tw(`<table><tr><th>Points give</th><th class="n">You keep</th><th class="n">With HQ</th></tr>${[300, 500, 800, 1000, 1500, 2000].map(v => `<tr><td>${fmt(v)} Requisition</td><td class="n">${fmt(taxed(v, ECO.tax.req))}</td><td class="n">${fmt(310 + taxed(v, ECO.tax.req))}</td></tr>`).join('')}</table>`) + '<p class="note">All amounts are a minute.</p>';
  $('#eco-point').innerHTML = tw(`<table><tr><th>Holding</th><th class="n">Requisition</th><th class="n">Dominion</th></tr>${['Requisition Point, bare', 'Listening Post I', 'Listening Post II', 'Listening Post III'].map((n, i) => `<tr><td>${n}</td><td class="n">+${ECO.point.req[i]}</td><td class="n">+${ECO.point.dom[i]}</td></tr>`).join('')}<tr><td>Power Node</td><td class="n" colspan="2">+15 Power, +10 per generator (up to 3)</td></tr></table>`) +
    tw(`<table><tr><th>Listening Post cost</th><th class="n">I</th><th class="n">II</th><th class="n">III</th></tr><tr><td>Space Marines</td><td class="n">50 / 15</td><td class="n">70 / 30</td><td class="n">100 / 40</td></tr><tr><td>Orks</td><td class="n">100 / 10</td><td class="n">200 / 10</td><td class="n">300 / 30</td></tr><tr><td>Adeptus Mechanicus</td><td class="n">150 / 10</td><td class="n">150 / 20</td><td class="n">150 / 30</td></tr><tr><td>Necrons (Dominion)</td><td class="n">10</td><td class="n">15</td><td class="n">15</td></tr></table>`) + '<p class="note">Costs are Requisition / Power. Ork tiers II and III also need Waaagh! 10 and 28. A generator costs 150 Requisition, or 10 Dominion for Necrons.</p>';
  const cp = [['Every 1,000 damage dealt', .096, .096, .096], ['Capturing a point or node', .096, .096, .096], ['Holding a point, per minute', .0403, .0576, .0576], ['Producing a unit', .0768, .048, .048], ['Reinforcing', .0288, .00096, .0192], ['Unit gains a veterancy level', .048, .048, .048], ['Killing an enemy unit', .048, .0672, .0672], ['Building a structure', .048, .0768, .0672], ['Upgrading a structure', .048, .096, .0864], ['Destroying an enemy structure', .0864, .0864, .0864]];
  $('#eco-cp').innerHTML = tw(`<table><tr><th>Source</th><th class="n">Marines</th><th class="n">Necrons</th><th class="n">AdMech</th></tr>${cp.map(r => `<tr><td>${r[0]}</td>${r.slice(1).map(v => `<td class="n">${v}</td>`).join('')}</tr>`).join('')}</table>`) + '<p class="note">Skirmish and multiplayer pay 60% more than the campaign; these values include it. Orks have no Command Points: their stratagems unlock by Waaagh! level.</p>';
  $('#eco-w').innerHTML = tw(`<table><tr><th>Source</th><th class="n">Waaagh!</th></tr><tr><td>Total damage dealt reaches 200, 500, 800, 1,100, 1,400, 1,700</td><td class="n">+1 each, once</td></tr><tr><td>Every 600 damage dealt</td><td class="n">+0.3</td></tr><tr><td>Each Waaagh! Banner (70 Requisition)</td><td class="n">+0.656 a minute</td></tr><tr><td>Capturing a point or node</td><td class="n">+0.2</td></tr><tr><td>Veterancy level, infantry / vehicle</td><td class="n">+0.2 / +0.3</td></tr><tr><td>Reinforced model</td><td class="n">+0.05</td></tr></table>`) + '<p class="note">Levels unlock at 5, 10, 18, 28, 40, 55 and 70.</p>';
  $('#eco-start').innerHTML = tw(`<table><tr><td>Default start</td><td class="n">400 Requisition, 0 Power, 20 Dominion, 0 Waaagh!</td></tr><tr><td>Squad wiped, lobby Refund on Medium / High / Full</td><td class="n">25% / 50% / 100% of its cost back</td></tr><tr><td>Building cancelled mid-construction</td><td class="n">50% back</td></tr><tr><td>Production cancelled</td><td class="n">100% back</td></tr><tr><td>Population cap</td><td class="n">200, or 180 in six-player games</td></tr></table>`);
}

/* ---------- maps ---------- */
let mxView = null, mxId = null, mxLayers = {}, mxBase = 'minimap';
const mapF = { mp: 0, sort: 'name' };
VIEWS.maps = args => {
  built('#v-maps', pageHead('Battlefields', 'Maps', 'Every battlefield from above: where you cannot walk, what blocks line of sight, and where the starts, points, cover and garrisons are. Drag to move, scroll or pinch to zoom.') +
    `<div class="tools"><span id="map-chips" class="chips"></span></div>
     <div id="mx" class="mx" hidden>
       <div class="mx-stage"><div id="mx-canvas"></div><div id="mx-tip" class="mx-tip" hidden></div><div id="mx-load" class="mx-load">Loading map</div>
         <div class="mx-ctl"><span id="mx-base" class="chips"></span><button class="chip" data-mxreset>Reset view</button></div></div>
       <aside class="mx-side"><div id="mx-info"></div><h3 class="lab">Show</h3><div id="mx-layers" class="mx-layers"></div><div id="mx-legend"></div></aside>
     </div>
     <div id="map-cards" class="map-cards"></div>
     <h3 class="lab">Multiplayer maps compared</h3>
     <p class="note">Each map plays one mode only. The Necron column is the share of the map your Power Matrix must cover to reach the 100 Dominion a minute cap.</p>
     <div class="tools"><label class="inl">Sort <select id="map-sort"><option value="name">Name</option><option value="area">Size</option><option value="req">Requisition points</option><option value="pow">Power nodes</option><option value="perp">Points per player</option><option value="domcov">Necron coverage needed</option></select></label></div>
     <div class="tw" id="map-table"></div><p class="note" id="map-foot"></p>`);
  drawMapTable(); mapCards();
  if (!MX) return;
  const want = (args[0] === 'map' && MX.find(m => m.id === args[1]) ? args[1] : null) || mxId || MX.find(m => m.title === 'Blighted Mire')?.id || MX[0].id;
  if (want !== mxId || !mxView) openMap(want);
};
function drawMapTable() {
  const ch = (k, l) => `<button class="chip" data-mapf="${k}" aria-pressed="${mapF.mp == k}">${l}</button>`;
  $('#map-chips').innerHTML = ch(0, 'All') + ch(2, '1v1') + ch(4, '2v2') + ch(6, '3v3') + ch(1, 'Co-op');
  const list = D.maps.filter(m => !mapF.mp || mapF.mp == 1 || m.players == mapF.mp).map(m => ({ ...m, area: m.w * m.h, perp: (m.req + m.pow) / m.players }));
  const k = mapF.sort; list.sort((a, b) => k === 'name' ? a.name.localeCompare(b.name) : (k === 'domcov' ? a[k] - b[k] : b[k] - a[k]));
  const mxA = Math.max(...D.maps.map(m => m.w * m.h)), pips = (n, c) => `<span class="map-pips" style="--pc:${c}">${'<i></i>'.repeat(n)}</span>${n}`;
  const mc = { Annihilation: 'var(--dim)', Domination: 'var(--gold)', Maelstrom: 'var(--dom)' }, idOf = m => MX && MX.find(x => x.title === m.name && x.players === m.players)?.id;
  $('#map-table').innerHTML = `<table class="map-t"><tr><th>Map</th><th>Players</th><th>Mode</th><th>Size</th><th>Requisition points</th><th>Power nodes</th><th class="n">Per player</th><th class="n">Garrisons</th><th class="n">Necron cap at</th><th>Terrain</th></tr>${list.map(m => `<tr><td>${idOf(m) ? `<a href="#map/${idOf(m)}"><b>${esc(m.name)}</b></a>` : `<b>${esc(m.name)}</b>`}</td><td>${m.players}</td><td style="color:${mc[m.mode] || 'inherit'}">${esc(m.mode)}${m.strategic ? ` · ${m.strategic} flags` : ''}${m.drops ? ` · ${m.drops} drop sites` : ''}</td>
    <td><span class="map-bar"><u style="width:${100 * m.area / mxA}%"></u></span>${m.w} × ${m.h}</td>
    <td>${pips(m.req, 'var(--req)')}</td><td>${pips(m.pow, 'var(--pow)')}</td><td class="n">${fmt(m.perp)}</td><td class="n">${m.garrisons || ''}</td><td class="n">${Math.round(m.domcov * 100)}%</td><td class="note">${esc(m.biome)}</td></tr>`).join('')}</table>`;
  $('#map-foot').textContent = 'Annihilation: destroy every enemy HQ. Domination: 4,000 victory points, earned at 3, 6 or 12 a second for leading by one, two or all three flags. Maelstrom: 250 points in 1v1 or 500 in 2v2, 10 per objective. Display names are matched to the game\'s internal map files by size and point counts.';
}
function mapCards() {
  if (!MX) { $('#map-cards').innerHTML = ''; return; }
  const showM = m => !mapF.mp || (m.group === 'Multiplayer' && m.players == mapF.mp) || (mapF.mp == 1 && m.group !== 'Multiplayer');
  const groups = [['1v1 maps', m => m.group === 'Multiplayer' && m.players == 2], ['2v2 maps', m => m.group === 'Multiplayer' && m.players == 4], ['3v3 maps', m => m.group === 'Multiplayer' && m.players == 6], ['Co-op: Defence and The Last Stand', m => m.group !== 'Multiplayer']];
  $('#map-cards').innerHTML = groups.map(([t, f]) => { const l = MX.filter(m => f(m) && showM(m)).sort((a, b) => a.title.localeCompare(b.title)); return l.length ? `<h3 class="lab">${t}</h3>` + l.map(m => `<button class="map-card" data-mapcard="${m.id}" aria-pressed="${m.id === mxId}">${m.minimap ? `<img loading="lazy" src="maps/${m.id}_t.jpg" alt="">` : '<div class="noimg">no minimap in the files</div>'}<b>${esc(m.title)}</b><span>${m.group === 'Multiplayer' ? esc(m.mode) : m.group} · ${m.size[0]} × ${m.size[1]} m</span></button>`).join('') : ''; }).join('');
}
async function openMap(id, scroll) {
  const m = MX && MX.find(x => x.id === id); if (!m) return;
  mxId = id; mapCards(); $('#mx').hidden = false; $('#mx-load').hidden = false; $('#mx-load').textContent = 'Loading map';
  if (mxView) { mxView.dispose(); mxView = null; }
  const row = (k, v) => v === '' || v == null ? '' : `<dt>${k}</dt><dd>${v}</dd>`;
  $('#mx-info').innerHTML = `<span class="eyebrow">${m.group === 'Multiplayer' ? esc(m.mode) : esc(m.group)} · ${m.players} players</span><h2>${esc(m.title)}</h2><p class="note" id="mx-desc"></p>
   <dl>${row('Playable area', `${m.size[0]} × ${m.size[1]} m`)}
   ${row('Requisition points', m.req ? `${m.req} · ${m.req * 65} a minute in total` : '')}${row('Power nodes', m.pow ? `${m.pow} · ${m.pow * 15} a minute in total` : '')}
   ${row('Domination flags', m.flags || '')}${row('Maelstrom drop sites', m.drops || '')}${row('Garrisons', m.garrisons || '')}${row('Cover objects', m.covers || '')}
   ${m.group === 'Multiplayer' ? row('Necron Dominion cap at', Math.round(m.domcov * 100) + '% of the map covered') : ''}<span id="mx-open"></span></dl>`;
  if (scroll) $('#mx').scrollIntoView({ block: 'start', behavior: 'smooth' });
  try {
    const { createTacMap, TAC_LAYERS } = await import('../tacmap.js?v=11');
    const tip = $('#mx-tip');
    const v = await createTacMap($('#mx-canvas'), id, { speed: 5.5,
      onHover: (d, x, y) => { if (!d) { tip.hidden = true; return; } tip.hidden = false; tip.innerHTML = `<b>${esc(d.title)}</b>` + d.lines.map(l => `<span>${esc(l)}</span>`).join(''); tip.style.left = Math.max(4, Math.min(x + 14, $('#mx-canvas').clientWidth - 250)) + 'px'; tip.style.top = (y + 14) + 'px'; } });
    if (mxId !== id) { v.dispose(); return; }
    mxView = v; $('#mx-load').hidden = true; $('#mx-desc').textContent = v.rec.desc || '';
    $('#mx-open').outerHTML = row('Open ground', Math.round(v.passableShare * 100) + '% of the map rectangle');
    const bases = [['minimap', 'Game minimap', v.hasMinimap], ['relief', 'Height relief', v.hasRelief], ['plain', 'Plain', true]].filter(b => b[2]);
    if (!bases.some(b => b[0] === mxBase)) mxBase = bases[0][0]; v.setBase(mxBase);
    $('#mx-base').innerHTML = bases.map(b => `<button class="chip" data-mxbase="${b[0]}" aria-pressed="${b[0] === mxBase}">${b[1]}</button>`).join('');
    const has = k => k === 'turret' ? v.rec.marks.some(x => ['turret', 'fort', 'retreat', 'spawn'].includes(x.k)) : k === 'garrison' || k === 'cover' ? v.rec.marks.some(x => x.k === k) : k === 'medium' ? v.rec.medium.length : true;
    $('#mx-layers').innerHTML = TAC_LAYERS.filter(l => has(l.k)).map(l => { const on = mxLayers[l.k] ?? l.on; v.setLayer(l.k, on); return `<button class="chip" data-mxl="${l.k}" aria-pressed="${on}">${l.label}</button>`; }).join('');
    const ic = (n, t) => `<span><img src="maps/icons/${n}.png" alt="">${t}</span>`, sw = (css, t) => `<span><i style="${css}"></i>${t}</span>`, mark = k => v.rec.marks.some(x => x.k === k);
    $('#mx-legend').innerHTML = `<h3 class="lab">Key</h3><div class="mx-key">${ic('requisition', 'Requisition point')}${ic('power', 'Power node')}${m.flags ? ic('flag', 'Domination flag') : ''}${m.drops ? ic('dropzone', 'Drop site') : ''}${mark('turret') ? ic('turret', 'Turret') : ''}${mark('cover') ? ic('cover', 'Cover') : ''}
      ${sw('background:#1976d2;border:1.5px solid #000;width:13px;height:13px', 'Start position (HQ), numbered by player, in its default team\'s colour')}${mark('retreat') ? ic('retreat', 'Retreat point') : ''}${mark('fort') ? sw('background:#f1ead8;transform:rotate(45deg);width:10px;height:10px;margin:0 4px', 'Starting fortification') : ''}${mark('spawn') ? sw('background:#58c46a;width:10px;height:10px;margin:0 4px', 'Enemy spawn building') : ''}${mark('garrison') ? sw('background:#0b0d10;border:1.5px solid #e3c58f;border-radius:50%;width:14px;height:14px', 'Garrison (our own symbol; the game has no icon for it)') : ''}${sw('background:rgba(6,8,11,.9);border:1.5px solid #e8825f', 'Impassable, blocks line of sight')}${sw('background:repeating-linear-gradient(45deg,#14283a 0 3px,#5fb0cc 3px 4px);border:1.5px solid #5fb0cc', 'Impassable, but you can see and shoot across')}
      ${mark('garrison') ? sw('background:#e3c58f55;border:1.5px solid #e3c58f;border-radius:50%', 'Garrison, to scale') : ''}${mark('cover') ? sw('background:#7fd0a033;border:1.5px dashed #7fd0a0;border-radius:50%', 'Cover area, to scale') : ''}</div>
      <p class="note">Hover or tap an icon for details. Flying units ignore the terrain.</p>`;
  } catch (err) { $('#mx-load').hidden = false; $('#mx-load').textContent = 'Could not load this map: ' + err.message; }
}

/* ---------- rules ---------- */
VIEWS.rules = () => {
  if (built('#v-rules', pageHead('Rules of engagement', 'Rules of thumb', 'The numbers worth knowing by heart. The Codex has the longer explanations.') +
    `<div class="facts" id="rule-facts"></div>
     <h3 class="lab">Damage that gets through, by armour and AP</h3>
     <p class="note">Each point of armour above the weapon's AP removes 8% of the damage. AP at or above the armour does full damage. Armour and AP both stop at 10, so armour alone never cuts more than 80%. Rows are armour, columns are AP.</p>
     <div class="rule-mx"><table class="rule-matrix" id="rule-matrix"></table><div class="rule-read" id="rule-read"></div></div>
     <h3 class="lab">Loadouts counted below</h3><div class="tools"><span id="rule-kit"></span></div>
     <h3 class="lab">Weapons that can miss</h3>
     <p class="note">Most weapons always hit. These roll to hit, with one chance against infantry and another against vehicles, walkers and bikes. A miss deals nothing to the target.</p>
     <div class="tw" id="rule-miss"></div><p class="note">Vehicles here means anything the game sizes as big: vehicles, walkers and bikes. Turrets that can miss are listed in the Codex combat page.</p>
     <h3 class="lab">Who has which armour</h3><div class="tw" id="rule-armour"></div>`)) {
    const facts = [['−8% per point', 'of armour above the weapon\'s AP. Every hit still deals at least 10%.'], ['Larger of the two', 'Armour and invulnerable save do not stack against sustained fire.'],
      ['×0.7 on the move', 'Most ranged weapons lose 30% while the squad moves. Melta rifles, flamers and a few others do not.'], ['×0.7 into melee', 'Shooting at a target that is locked in melee deals 30% less.'],
      ['×0.7 melee', 'taken by melee specialists, which includes most Space Marine infantry and Shoota Boyz.'], ['−30% damage', 'taken while retreating, and by a stealthed unit that has not been revealed.'],
      ['50 / 50', 'Ranged damage against a squad in cover is split between the squad and the cover piece. Flamers and grenades mostly ignore it.'], ['Most weapons never miss', 'Only a minority roll to hit, mostly snipers, rockets and cannons. Many are worse against infantry than against vehicles.'],
      ['10 levels', 'of veterancy, 1 XP per point of damage dealt, +10% max HP each. Space Marine squads also gain +5% damage a level.'], ['15 seconds', 'to capture a Requisition Point or Power Node. Capture does not pause in combat and allies cannot help.'],
      ['25% or 50% back', 'of a wiped squad\'s cost, on the lobby\'s Medium or High Refund setting. Which one is the default is unconfirmed, so check the lobby.'], ['310 / 15', 'Requisition and Power a minute from the HQ alone, never taxed. Necrons start at 24.6 Dominion a minute.'],
      ['Time only', 'Most research costs no resources, usually 60 to 180 seconds.'], ['No morale', 'There is no morale or suppression system in this game.']];
    $('#rule-facts').innerHTML = facts.map(f => `<div class="fact"><b>${f[0]}</b><span>${f[1]}</span></div>`).join('');
    let h = '<tr><th class="ax"></th>' + [...Array(11).keys()].map(a => `<th class="ax">${a}</th>`).join('') + '</tr>';
    for (let a = 0; a <= 10; a++) { h += `<tr><th class="ax">${a}</th>`; for (let p = 0; p <= 10; p++) { const m = Engine.armourMult(a, p); h += `<td data-a="${a}" data-p="${p}" style="background:rgba(240,112,94,${((1 - m) * .85).toFixed(3)})">${Math.round(m * 100)}</td>`; } h += '</tr>'; }
    $('#rule-matrix').innerHTML = h; matrixRead(4, 1);
  }
  $('#rule-kit').innerHTML = kitSeg();
  const vs = U.map(u => cur(u));
  let t = '<table><tr><th>Armour</th><th>Squads</th></tr>';
  for (let a = 10; a >= 0; a--) { const l = vs.filter(v => Math.round(v.armour) === a); if (l.length) t += `<tr><td class="n rule-arm">${a}</td><td><div class="rule-squads">${l.map(v => urow(v.u, null, 'flat', v.enc)).join('')}</div></td></tr>`; }
  $('#rule-armour').innerHTML = t + '</table>';
  const miss = []; vs.forEach(v => v.weapons.forEach(x => { const w = x.w || {}, hit = w.hit ?? 1, hitB = w.hitB ?? 1; if (Math.min(hit, hitB) < 1) miss.push({ v, x, hit, hitB }); })); miss.sort((a, b) => a.hit - b.hit);
  $('#rule-miss').innerHTML = `<table><tr><th>Squad</th><th>Weapon</th><th class="n">Hits infantry</th><th class="n">Hits vehicles</th></tr>${miss.map(({ v, x, hit, hitB }) => `<tr><td>${urow(v.u, null, 'flat', v.enc)}</td><td>${esc(x.name)}</td><td class="n">${Math.round(hit * 100)}%</td><td class="n">${Math.round(hitB * 100)}%</td></tr>`).join('')}</table>`;
};
function matrixRead(a, p) {
  const m = Engine.armourMult(a, p), who = U.filter(u => !u.hero && Math.round(stock(u).armour) === a).slice(0, 3).map(u => u.name);
  $$('#rule-matrix td.hl').forEach(x => x.classList.remove('hl')); $(`#rule-matrix td[data-a="${a}"][data-p="${p}"]`)?.classList.add('hl');
  $('#rule-read').innerHTML = `<span class="eyebrow">Armour ${a} · AP ${p}</span><b>${Math.round(m * 100)}% gets through</b><span class="note">${p >= a ? 'AP meets the armour, so the hit lands in full.' : `${a - p} point${a - p > 1 ? 's' : ''} of armour over the AP, 8% each.`} A 100-damage hit deals ${Math.round(100 * Math.max(.1, m))}.${who.length ? ' Armour ' + a + ' is worn by ' + who.map(esc).join(', ') + '.' : ''}</span>`;
}

/* ---------- codex ---------- */
let cxPage = null;
VIEWS.codex = args => {
  const v = $('#v-codex');
  if (!W) { v.innerHTML = pageHead('Codex', 'Codex', 'The written reference could not be loaded. Run <code>python3 -I site/build_wiki.py</code> to build it.'); return; }
  const page = W.byId[args[0]];
  if (page && page.f) setTheme(page.f);
  built('#v-codex', `<div class="cx"><nav class="cx-nav" aria-label="Codex pages"><input type="search" id="cx-q" placeholder="Search the codex" aria-label="Search the codex"><div id="cx-list"></div></nav><article class="cx-art" id="cx-art"></article><aside class="cx-toc" id="cx-toc"></aside></div>`);
  cxNav(page); $('.cx').classList.toggle('index', !page);
  if (!page) { cxPage = null; $('#cx-toc').innerHTML = '';
    const groups = [...new Set(W.pages.map(p => p.group))];
    $('#cx-art').innerHTML = `<span class="eyebrow">The written reference · ${W.pages.length} pages</span><h1>Codex</h1><p class="cx-stamp">The long read behind the tools: rules, economy and every faction, section by section.</p>
      ${groups.map(g => { const ps = W.pages.filter(p => p.group === g), f = ps[0].f; return `<div ${f ? `data-fc="${f}"` : ''}><h3 class="lab">${f ? `<img src="${sym(f)}" alt="">` : ''}${esc(g)}</h3><div class="cx-cards">${ps.map(p => `<a class="cx-card" href="#codex/${p.id}"><b>${esc(p.short)}</b><span>${esc(p.toc.filter(t => t.l === 2).slice(0, 4).map(t => t.t).join(' · '))}</span></a>`).join('')}</div></div>`; }).join('')}`;
    return; }
  if (cxPage !== page) { cxPage = page;
    $('#cx-art').innerHTML = `<a class="cx-back" href="#codex">‹ All codex pages</a><span class="eyebrow">${esc(page.group)}</span><h1>${esc(page.title)}</h1><p class="cx-stamp">${esc(page.stamp)} <button class="cx-all" data-cxall>Open all sections</button></p>` + page.html.replace(/<(h[234]) id="/g, '<$1 id="h-');
    $('#cx-toc').innerHTML = `<h3 class="lab">On this page</h3>` + page.toc.map(t => `<a class="l${t.l}" href="#codex/${page.id}/${t.id}">${esc(t.t)}</a>`).join(''); }
  const target = args[1] && document.getElementById('h-' + args[1]);
  if (target) { const d = target.closest('details'); if (d) d.open = true; requestAnimationFrame(() => requestAnimationFrame(() => target.scrollIntoView({ block: 'start' }))); return 'keep'; }
  scrollTo(0, 0);
};
function cxNav(page) {
  const q = ($('#cx-q').value || '').trim().toLowerCase(), list = $('#cx-list'); list.classList.toggle('hits', q.length > 1);
  if (q.length > 1) {
    const hits = []; for (const x of W.sections) { const inH = x.t.toLowerCase().includes(q), i = inH ? -1 : x.x.toLowerCase().indexOf(q); if (inH || i >= 0) hits.push({ x, inH, i }); if (hits.length > 400) break; }
    hits.sort((a, b) => b.inH - a.inH);
    list.innerHTML = `<h4>${hits.length > 400 ? 'Over 400' : hits.length} matching sections</h4>` + hits.slice(0, 60).map(({ x, i }) => `<a class="cx-hit" href="#codex/${x.p}${x.h ? '/' + x.h : ''}"><b>${hl(x.t, q)}</b><small>${esc(W.byId[x.p].title)}${i >= 0 ? '<br>…' + hl(x.x.slice(Math.max(0, i - 40), i + 90), q) + '…' : ''}</small></a>`).join('');
    return;
  }
  const groups = [...new Set(W.pages.map(p => p.group))];
  list.innerHTML = `<a href="#codex"${!page ? ' aria-current="page"' : ''}>Contents</a>` + groups.map(g => { const ps = W.pages.filter(p => p.group === g), f = ps[0].f; return `<h4>${f ? `<img src="${sym(f)}" alt="">` : ''}${esc(g)}</h4>` + ps.map(p => `<a href="#codex/${p.id}"${p === page ? ' aria-current="page"' : ''}>${esc(p.short)}</a>`).join(''); }).join('');
}

/* ---------- events (these five pages only) ---------- */
document.addEventListener('click', e => {
  const t = e.target; if (!t.closest) return;
  const pt = t.closest('[data-chpt]'); if (pt) { const u = byId[pt.dataset.chpt], v = cur(u); tipHide();
    if (!touch()) { location.hash = `#unit/${u.id}${v.enc ? '/' + v.enc : ''}`; return; }
    $$('.ch-pt.sel').forEach(x => x.classList.remove('sel')); pt.classList.add('sel');
    const r = $('#ch-read'); r.hidden = false; r.dataset.fc = u.f; r.innerHTML = urow(u, 'Open ›', 'flat', v.enc) + `<div class="ch-vals">${chTip(v)}</div>`; return; }
  const cf = t.closest('[data-chf]'); if (cf) { const k = cf.dataset.chf; S.cf.has(k) ? S.cf.delete(k) : S.cf.add(k); if (!S.cf.size) FK.forEach(x => S.cf.add(x)); $$('[data-chf]').forEach(b => b.setAttribute('aria-pressed', S.cf.has(b.dataset.chf))); scatter(); return; }
  const es = t.closest('[data-ecoset]'); if (es) { const [k, v] = es.dataset.ecoset.split(':'); ecoState[k] = k === 'team' ? +v : v; setTheme(ecoState.fac); ecoInputs(); ecoCalc(); return; }
  const et = t.closest('[data-ecotile]'); if (et) { const [k, i] = et.dataset.ecotile.split(':'); ecoState[k][+i] = (ecoState[k][+i] + 1) % 5; ecoInputs(); ecoCalc(); return; }
  const mp = t.closest('[data-mapf]'); if (mp) { mapF.mp = +mp.dataset.mapf; drawMapTable(); mapCards(); return; }
  const mc = t.closest('[data-mapcard]'); if (mc) { history.replaceState(null, '', '#map/' + mc.dataset.mapcard); S.lastView = location.hash; openMap(mc.dataset.mapcard, true); return; }
  const ml = t.closest('[data-mxl]'); if (ml && mxView) { const on = ml.getAttribute('aria-pressed') !== 'true'; ml.setAttribute('aria-pressed', on); mxLayers[ml.dataset.mxl] = on; mxView.setLayer(ml.dataset.mxl, on); return; }
  const mb = t.closest('[data-mxbase]'); if (mb && mxView) { mxBase = mb.dataset.mxbase; mxView.setBase(mxBase); $$('[data-mxbase]').forEach(b => b.setAttribute('aria-pressed', b === mb)); return; }
  if (t.closest('[data-mxreset]') && mxView) { mxView.reset(); return; }
  const cell = t.closest('#rule-matrix td[data-a]'); if (cell) { matrixRead(+cell.dataset.a, +cell.dataset.p); return; }
  if (t.closest('.cx-hit') && matchMedia('(max-width:1099px)').matches) { $('#cx-q').value = ''; return; }
  const ca = t.closest('[data-cxall]'); if (ca) { const ds = $$('#cx-art details.sec'), open = ds.some(d => !d.open); ds.forEach(d => { d.open = open; }); ca.textContent = open ? 'Close all sections' : 'Open all sections'; }
});
document.addEventListener('input', e => {
  const t = e.target, k = t.dataset && t.dataset.eco;
  if (k && t.type === 'range') { ecoState[k] = +t.value || 0; if (k === 'squads') $('#eco-sqv').textContent = t.value; if (k === 'cover') $('#eco-cvv').textContent = t.value + '%'; ecoCalc(); }
  if (t.id === 'cx-q') cxNav(cxPage);
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'map-sort') { mapF.sort = t.value; drawMapTable(); }
  if (t.dataset && t.dataset.eco === 'map') { ecoState.map = +t.value; ecoCalc(); }
  if (['ch-x', 'ch-y', 'ch-heroes', 'ch-log'].includes(t.id)) { $('#ch-read').hidden = true; scatter(); }
});
document.addEventListener('contextmenu', e => { const et = e.target.closest && e.target.closest('[data-ecotile]'); if (!et) return; e.preventDefault(); const [k, i] = et.dataset.ecotile.split(':'); ecoState[k][+i] = 0; ecoInputs(); ecoCalc(); });
document.addEventListener('mouseover', e => {
  const t = e.target; if (!t.closest) return;
  if (t.matches('sup.src') && !t.title && cxPage) { const k = t.textContent.split(',')[0].trim(); t.title = cxPage.keys[k] || 'Source key ' + k + ' (see the Sources section of this page)'; }
  const mt = t.closest('#rule-matrix td[data-a]'); if (mt) matrixRead(+mt.dataset.a, +mt.dataset.p);
});
document.addEventListener('mousemove', e => {
  if (S.view !== 'charts' || touch() || !e.target.closest) return;
  const pt = e.target.closest('[data-chpt]'); if (!pt) { if (e.target.closest('#ch-plot')) tipHide(); return; }
  const u = byId[pt.dataset.chpt]; tipShow(`<b>${esc(u.name)}</b>` + chTip(cur(u)), e);
});
document.addEventListener('mouseout', e => { if (S.view === 'charts' && e.target.closest && e.target.closest('#ch-plot') && !(e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('#ch-plot'))) tipHide(); });
{ let rz, wasSmall = innerWidth < 760; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { const s = innerWidth < 760; if (s !== wasSmall && S.view === 'charts') scatter(); wasSmall = s; }, 150); }); }
})();
