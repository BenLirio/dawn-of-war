/* Field Manual V2: duel, kill matrix, charts, economy, maps, rules, codex, then events and start-up. */
'use strict';

/* ---------- duel ---------- */
const opts = sel => FK.map(k => `<optgroup label="${F[k].name}">${facUnits(k).map(u => `<option value="${u.id}"${u === sel ? ' selected' : ''}>${esc(u.name)}</option>`).join('')}</optgroup>`).join('');
VIEWS.duel = args => {
  if (byId[args[0]]) S.a = byId[args[0]]; if (byId[args[1]]) S.b = byId[args[1]];
  drawDuel();
};
function drawDuel() {
  const { a, b, mode, cond } = S, oa = { mov: cond.a.mov, cov: cond.b.cov }, ob = { mov: cond.b.mov, cov: cond.a.cov }, ea = bestEff(a, b, mode, oa), eb = bestEff(b, a, mode, ob), ta = ea.d ? b.hp / ea.d : Infinity, tb = eb.d ? a.hp / eb.d : Infinity;
  const mname = m => m === 'R' ? 'shooting' : 'in melee', win = ta < tb ? a : (tb < ta ? b : null), end = Math.min(ta, tb);
  history.replaceState(null, '', `#duel/${a.id}/${b.id}`); S.lastView = location.hash;
  const side = (u, e, t, tOther, key) => { const left = isFinite(tOther) ? Math.max(0, 1 - t / tOther) : 1, wins = t < tOther, paper = e.m === 'R' ? u.r : u.m;
    return `<div class="fighter plate ${key}${!wins && t !== tOther ? ' lost' : ''}" data-fc="${u.f}"><a class="fart" href="#unit/${u.id}" title="Open the datasheet"><img src="${rd(u)}" alt="${esc(u.name)}"></a><div class="finfo">
    <select id="sel-${key}" aria-label="${key === 'a' ? 'First' : 'Second'} squad">${opts(u)}</select>${costHtml(u)}
    <div class="cond"><label title="Most ranged weapons deal 30% less while the squad moves"><input type="checkbox" data-cond="${key}.mov"${cond[key].mov ? ' checked' : ''}> On the move</label><label title="Ranged damage is split with the cover piece, usually half each"><input type="checkbox" data-cond="${key}.cov"${cond[key].cov ? ' checked' : ''}> In cover</label></div>
    <dl class="kv"><dt>HP / armour / save</dt><dd>${fmt(u.hp)} / ${u.armour} / ${u.inv ? u.inv + '%' : 'none'}</dd>
    <dt>Damage on paper</dt><dd>${fmt(paper)} DPS ${mname(e.m)}</dd>
    <dt>After defences</dt><dd>${fmt(e.d)} DPS (${paper ? Math.round(100 * e.d / paper) : 0}%)</dd>
    <dt>Kills the other in</dt><dd>${mmss(t)}</dd></dl>
    <div class="hpbar" title="HP left when the fight ends"><u style="width:${wins ? 100 * left : 0}%"></u></div>
    <span class="note">${wins ? `Wins with about ${Math.round(100 * left)}% HP left` : (t === tOther ? 'Dead heat' : 'Destroyed')}</span></div></div>`; };
  const tapeRow = (u, t) => `<div data-fc="${u.f}" title="${esc(u.name)} needs ${mmss(t)} to finish the kill"><u style="width:${isFinite(t) && isFinite(end) ? Math.min(100, 100 * end / t) : 0}%"></u><span>${esc(u.name)} · ${isFinite(t) && isFinite(end) ? Math.round(Math.min(100, 100 * end / t)) : 0}% of the kill</span></div>`;
  $('#duel').innerHTML = side(a, ea, ta, tb, 'a') + `<div class="verdict"${win ? ` data-fc="${win.f}"` : ''}><span class="eyebrow">${win ? 'Victor' : 'Result'}</span><span class="big">${win ? esc(win.name) : (isFinite(end) ? 'Dead heat' : 'Stalemate')}</span>
    ${isFinite(end) ? `<span class="t">${mmss(end)}</span><span class="note">fight length</span>` : '<span class="note">neither can hurt the other this way</span>'}
    <div class="tape">${tapeRow(a, ta)}${tapeRow(b, tb)}</div><span class="note">How far each side got when the fight ended.</span></div>` + side(b, eb, tb, ta, 'b');
  const rank = (rows, headL) => `<table><tr><th>Squad</th><th class="n">${headL}</th><th class="n">Eff. DPS</th><th class="n">Income-s</th></tr>${rows.map(r => `<tr><td>${urow(r.u, null, 'flat')}</td><td class="n">${mmss(r.t)}</td><td class="n">${fmt(r.d)}</td><td class="n">${Math.round(r.u.secs)}</td></tr>`).join('')}</table>`;
  const pool = U.filter(u => !u.hero);
  $('#ansT').textContent = `Fastest killers of ${b.name}`;
  $('#answers').innerHTML = rank(pool.filter(u => u !== b).map(u => ({ u, d: bestEff(u, b, mode, { cov: cond.b.cov }).d, t: ttk(u, b, mode, { cov: cond.b.cov }) })).sort((x, y) => x.t - y.t).slice(0, 8), 'Time to kill');
  $('#preyT').textContent = `What ${a.name} kills fastest`;
  $('#prey').innerHTML = rank(pool.filter(u => u !== a).map(u => ({ u, d: bestEff(a, u, mode, { mov: cond.a.mov }).d, t: ttk(a, u, mode, { mov: cond.a.mov }) })).sort((x, y) => x.t - y.t).slice(0, 8), 'Time to kill');
  $$('#mode button').forEach(x => x.setAttribute('aria-pressed', x.dataset.m === mode));
  $('#duel-mx').href = `#matrix/${a.f}/${b.f}`;
}

/* ---------- kill matrix ---------- */
const lerp = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t));
function heat(t) {          // t: 0 fast kill .. 1 slow
  const stops = [[255, 236, 176], [242, 164, 58], [178, 54, 31], [58, 26, 20]], x = Math.max(0, Math.min(1, t)) * 3, i = Math.min(2, Math.floor(x));
  return lerp(stops[i], stops[i + 1], x - i);
}
VIEWS.matrix = args => {
  if (F[args[0]] || args[0] === 'all') S.kma = args[0]; if (F[args[1]] || args[1] === 'all') S.kmb = args[1];
  const seg = (attr, cur, items) => `<span class="seg">${items.map(([k, l]) => `<button ${attr}="${k}" aria-pressed="${cur === k}">${l}</button>`).join('')}</span>`;
  const fsel = (id, cur) => `<select id="${id}"><option value="all"${cur === 'all' ? ' selected' : ''}>All factions</option>${FK.map(k => `<option value="${k}"${cur === k ? ' selected' : ''}>${F[k].name}</option>`).join('')}</select>`;
  $('#km-tools').innerHTML = `<label class="inl">Attackers ${fsel('kma', S.kma)}</label><label class="inl">Defenders ${fsel('kmb', S.kmb)}</label>
    ${seg('data-kmm', S.kmm, [['ttk', 'Time to kill'], ['duel', 'Duel result']])}${seg('data-kmode', S.mode, [['best', 'Best attack'], ['R', 'Shooting'], ['M', 'Melee']])}
    <label class="inl"><input type="checkbox" id="kmh"${S.kmh ? ' checked' : ''}> Commanders</label><span class="sp"></span>
    <span class="scale">${S.kmm === 'ttk' ? `5 s<i style="background:linear-gradient(90deg,rgb(${heat(0)}),rgb(${heat(.33)}),rgb(${heat(.66)}),rgb(${heat(1)}))"></i>5 min+` : `loses<i style="background:linear-gradient(90deg,#ee6b5c,#1d1914,#7fd69a)"></i>wins`}</span>`;
  const pick = f => U.filter(u => (f === 'all' || u.f === f) && (S.kmh || !u.hero));
  const rows = pick(S.kma), cols = pick(S.kmb), mode = S.mode;
  let h = `<thead><tr><th class="corner">Rows attack<br>Columns defend</th>${cols.map(c => `<th data-fc="${c.f}"><div><img src="${sq(c)}" alt="">${esc(c.name)}</div></th>`).join('')}</tr></thead><tbody>`;
  for (const r of rows) {
    h += `<tr><th data-fc="${r.f}"><img src="${sq(r)}" alt="">${esc(r.name)}</th>`;
    for (const c of cols) {
      if (r === c) { h += '<td class="self"></td>'; continue; }
      const t = ttk(r, c, mode), back = ttk(c, r, mode); let bg, txt, fg = '#0a0908';
      if (S.kmm === 'ttk') {
        if (!isFinite(t)) { bg = '#15120f'; txt = '–'; fg = '#746b5b'; }
        else { const x = Math.log(Math.max(5, t) / 5) / Math.log(60); bg = `rgb(${heat(x)})`; txt = t < 99.5 ? Math.round(t) : Math.round(t / 60) + 'm'; if (x > .6) fg = '#ece3cf'; }
      } else {
        if (!isFinite(t) && !isFinite(back)) { bg = '#15120f'; txt = '–'; fg = '#746b5b'; }
        else { const left = t < back ? (isFinite(back) ? 1 - t / back : 1) : -(isFinite(t) ? 1 - back / t : 1), a = .18 + .82 * Math.abs(left);
          bg = left >= 0 ? `rgba(127,214,154,${a})` : `rgba(238,107,92,${a})`; txt = (left > 0 ? '+' : left < 0 ? '−' : '') + Math.round(Math.abs(left) * 100); fg = Math.abs(left) > .55 ? '#0a0908' : '#ece3cf'; }
      }
      h += `<td data-r="${r.id}" data-c="${c.id}" style="background:${bg};color:${fg}">${txt}</td>`;
    }
    h += '</tr>';
  }
  $('#km').innerHTML = h + '</tbody>';
  $('#km-note').textContent = S.kmm === 'ttk' ? 'Seconds for the row squad to destroy the column squad at full strength, shown in minutes past 99 s. A dash means it cannot hurt the target this way.' :
    'The share of its HP the winner keeps when the two squads fight it out: plus when the row squad wins, minus when it loses. It ignores cost, so read it next to the prices.';
};
function kmTip(td, e) {
  const r = byId[td.dataset.r], c = byId[td.dataset.c]; if (!r || !c) return;
  const er = bestEff(r, c, S.mode), ec = bestEff(c, r, S.mode), t = er.d ? c.hp / er.d : Infinity, back = ec.d ? r.hp / ec.d : Infinity;
  tipShow(`<b>${esc(r.name)} → ${esc(c.name)}</b><span>Kills in <i>${mmss(t)}</i> at <i>${fmt(er.d)}</i> effective DPS ${er.m === 'R' ? 'shooting' : 'in melee'}</span><span>Is killed in <i>${mmss(back)}</i></span><span>${t < back ? `${esc(r.name)} wins the duel` : t > back ? `${esc(c.name)} wins the duel` : 'Dead heat'} · cost ${Math.round(r.secs)} vs ${Math.round(c.secs)} income-s</span>`, e);
}

/* ---------- charts ---------- */
const AX = { secs: 'Cost in income-seconds', pop: 'Population', speed: 'Speed', range: 'Range', hp: 'Squad HP', ehp: 'Toughness vs AP 1 (HP ÷ damage let through)', dps: 'Damage per second (best of ranged or melee)', armour: 'Armour' };
VIEWS.charts = () => {
  const t = $('#ch-tools');
  if (!t.dataset.done) { t.dataset.done = 1;
    t.innerHTML = `<label class="inl">Across <select id="cx"><option value="secs">Cost in income-seconds</option><option value="pop">Population</option><option value="speed">Speed</option><option value="range">Range</option><option value="armour">Armour</option></select></label>
    <label class="inl">Up <select id="cy"><option value="hp">Squad HP</option><option value="ehp">Toughness vs small arms (AP 1)</option><option value="dps">Damage per second</option><option value="range">Range</option><option value="speed">Speed</option></select></label>
    <label class="inl"><input type="checkbox" id="ch-heroes" checked> Commanders</label><label class="inl" title="Log scales spread out the cheap squads instead of squeezing them into a corner"><input type="checkbox" id="ch-log" checked> Log scales</label><span class="sp"></span>${FK.map(k => `<button class="chip" data-fc="${k}" data-cf="${k}" aria-pressed="true"><img src="${sym(k)}" alt="">${F[k].name}</button>`).join('')}`; }
  scatter();
};
function scatter() {
  const kx = $('#cx').value, ky = $('#cy').value, log = $('#ch-log').checked, pts = U.filter(u => ($('#ch-heroes').checked || !u.hero) && u[kx] > 0 && u[ky] > 0);
  const small = innerWidth < 760, Wd = small ? 460 : 1180, H = small ? 560 : 580, L = small ? 48 : 62, B = 46, T = 16, Rr = small ? 14 : 22, R = small ? 9 : 13;
  const axis = (k, lo, hi) => { const vs = pts.map(u => u[k]), mx = Math.max(...vs), mn = Math.min(...vs);
    if (!log) { const top = mx * 1.07; return { f: v => lo + (hi - lo) * v / top, min: 0, max: top, ticks: (() => { const st = Math.pow(10, Math.floor(Math.log10(top / 5))), s = [1, 2, 5, 10].map(q => q * st).find(s => top / s <= 7); const o = []; for (let v = 0; v <= top; v += s) o.push(v); return o; })() }; }
    const a = Math.log(mn / 1.25), b = Math.log(mx * 1.25), ticks = []; for (let e = Math.floor(Math.log10(mn)) - 1; e <= Math.ceil(Math.log10(mx)); e++) for (const q of [1, 2, 5]) { const v = q * Math.pow(10, e); if (Math.log(v) >= a && Math.log(v) <= b) ticks.push(v); }
    return { f: v => lo + (hi - lo) * (Math.log(v) - a) / (b - a), min: Math.exp(a), max: Math.exp(b), ticks }; };
  const X = axis(kx, L, Wd - Rr), Y = axis(ky, H - B, T), x = X.f, y = Y.f;
  let g = `<clipPath id="plot"><rect x="${L}" y="${T}" width="${Wd - L - Rr}" height="${H - B - T}"/></clipPath>`;
  X.ticks.forEach(v => g += `<line x1="${x(v)}" x2="${x(v)}" y1="${T}" y2="${H - B}" stroke="#262019"/><text x="${x(v)}" y="${H - B + 17}" text-anchor="middle">${fmt(v)}</text>`);
  Y.ticks.forEach(v => g += `<line x1="${L}" x2="${Wd - Rr}" y1="${y(v)}" y2="${y(v)}" stroke="#262019"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`);
  // the roster's average rate (total up / total across): a line through the origin, straight on log axes too
  const k = pts.reduce((s, u) => s + u[ky], 0) / pts.reduce((s, u) => s + u[kx], 0), x0 = Math.max(X.min, Y.min / k, 1e-9), x1 = Math.min(X.max, Y.max / k);
  g += `<line clip-path="url(#plot)" x1="${x(x0)}" y1="${y(k * x0)}" x2="${x(x1)}" y2="${y(k * x1)}" stroke="#c59b4f" stroke-dasharray="5 5" opacity=".6"/><text x="${x(x1) - 8}" y="${y(k * x1) + 18}" text-anchor="end" style="fill:#c59b4f">average</text>`;
  g += `<text x="${(L + Wd) / 2}" y="${H - 6}" text-anchor="middle" style="letter-spacing:.1em;text-transform:uppercase;font-weight:600">${AX[kx]}${log ? ' · log scale' : ''}</text><text transform="translate(15 ${(H - B) / 2}) rotate(-90)" text-anchor="middle" style="letter-spacing:.1em;text-transform:uppercase;font-weight:600">${AX[ky]}</text>`;
  [...pts].sort((a, b) => S.cf.has(a.f) - S.cf.has(b.f)).forEach(u => { g += `<g class="pt${S.cf.has(u.f) ? '' : ' dimmed'}" data-pt="${u.id}"><clipPath id="c${u.i}"><circle cx="${x(u[kx])}" cy="${y(u[ky])}" r="${R}"/></clipPath><image href="${sq(u)}" x="${x(u[kx]) - R}" y="${y(u[ky]) - R}" width="${2 * R}" height="${2 * R}" clip-path="url(#c${u.i})" preserveAspectRatio="xMidYMid slice"/><circle cx="${x(u[kx])}" cy="${y(u[ky])}" r="${R}" fill="none" stroke="var(--${u.f})" stroke-width="2.5"/></g>`; });
  $('#scatter').innerHTML = `<div class="tw"><svg viewBox="0 0 ${Wd} ${H}" style="min-width:${small ? 0 : 760}px;width:100%;display:block" role="img" aria-label="${AX[ky]} against ${AX[kx]} for every squad">${g}</svg></div>`;
  $$('#scatter .pt').forEach(p => { const u = byId[p.dataset.pt];
    p.addEventListener('mousemove', e => tipShow(`<b>${esc(u.name)}</b><span>${AX[kx].split(' (')[0]}: <i>${fmt(u[kx])}</i></span><span>${AX[ky].split(' (')[0]}: <i>${fmt(u[ky])}</i></span><span>Ratio <i>${fmt(u[ky] / u[kx])}</i>, roster average ${fmt(k)}</span>`, e));
    p.addEventListener('mouseleave', tipHide);
    p.addEventListener('click', () => { tipHide(); location.hash = '#unit/' + u.id; }); });
}

/* ---------- economy ---------- */
const ECO = { base: { req: 310, pow: 15 }, domMin: 24.6, domMax: 100, point: { req: [65, 130, 195, 260], dom: [4, 6, 8, 10] }, node: 15, gen: 10,
  tax: { req: [[300, 0], [500, .10], [800, .33], [Infinity, .66]], pow: [[90, 0], [105, .10], [120, .30], [Infinity, .50]] }, floor: { req: 50, pow: 5, dom: 5 } };
function taxed(x, br) { let kept = 0, lo = 0; for (const [hi, r] of br) { if (x > lo) kept += (Math.min(x, hi) - lo) * (1 - r); lo = hi; } return kept; }
const LP_COST = { spm: [[50, 15], [70, 30], [100, 40]], ork: [[100, 10], [200, 10], [300, 30]], adm: [[150, 10], [150, 20], [150, 30]], nec: [[10], [15], [15]] };
const ecoState = { fac: 'spm', team: 1, pts: [1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0], nodes: [1, 0, 0, 0, 0, 0, 0, 0], squads: 4, map: 0, cover: 10 };
function ecoSupplyEach(f) { const k = f === 'nec' ? 'Dominion' : 'Requisition', v = U.filter(u => u.f === f && !u.hero && u.upkeep && u.upkeep[k]).map(u => u.upkeep[k]); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : 0; }
VIEWS.economy = () => { setTheme(ecoState.fac); ecoInputs(); ecoCalc(); if (!$('#taxt').innerHTML) ecoTables(); };
function ecoInputs() {
  const e = ecoState, chip = (k, v, l) => `<button class="chip" data-ecoset="${k}:${v}" aria-pressed="${e[k] == v}">${l}</button>`;
  $('#eco-top').innerHTML = FK.map(k => `<button class="chip" data-fc="${k}" data-ecoset="fac:${k}" aria-pressed="${e.fac === k}"><img src="${sym(k)}" alt="">${F[k].name}</button>`).join('') + '<span class="sp"></span>' + chip('team', 1, 'Solo') + chip('team', 2, 'Team of 2') + chip('team', 3, 'Team of 3');
  const who = e.team > 1 ? 'your team holds' : 'you hold', lp = ['', '', 'I', 'II', 'III'];
  const tile = (kind, i, v) => { const on = v > 0, txt = kind === 'pts' ? (v > 1 ? 'Post ' + lp[v] : on ? 'held' : '') : (v > 1 ? `${v - 1} gen` : on ? 'held' : '');
    return `<button class="eco-tile${on ? ' on' : ''}" data-ecotile="${kind}:${i}" title="Click: step up. Right click: clear."><img src="maps/icons/${kind === 'pts' ? 'requisition' : 'power'}.png" alt="${kind === 'pts' ? 'Requisition point' : 'Power node'} ${i + 1}"><span>${txt || '&nbsp;'}</span></button>`; };
  const each = ecoSupplyEach(e.fac), nec = e.fac === 'nec';
  $('#eco-board').innerHTML = `<h4>Requisition points ${who}</h4><div class="eco-tiles">${e.pts.map((v, i) => tile('pts', i, v)).join('')}</div>
   <h4>Power nodes ${who}</h4><div class="eco-tiles">${e.nodes.map((v, i) => tile('nodes', i, v)).join('')}</div>
   <p class="note" style="margin:6px 0 14px">A click steps a tile up: held, then Listening Post I, II, III (or 1 to 3 generators on a node). Right click clears it.</p>
   <h4>Squads in your army: <b id="eco-sqv" style="color:var(--bone)">${e.squads}</b></h4><input type="range" data-eco="squads" min="0" max="25" value="${e.squads}" style="width:100%" aria-label="Squads in your army">
   <p class="note" style="margin:4px 0 0">Each squad costs about ${each} ${nec ? 'Dominion' : 'Requisition'} a minute in supply. That is this faction's average; basic infantry cost less, vehicles more.</p>
   ${nec ? `<h4 style="margin-top:16px">Power Matrix</h4><select data-eco="map" aria-label="Map" style="width:100%">${D.maps.map((m, i) => `<option value="${i}"${e.map == i ? ' selected' : ''}>${esc(m.name)} (full income at ${Math.round(m.domcov * 100)}% covered)</option>`).join('')}</select>
     <div style="margin-top:8px">Map covered by your matrix: <b id="eco-cvv">${e.cover}%</b></div><input type="range" data-eco="cover" min="0" max="100" value="${e.cover}" style="width:100%" aria-label="Map covered by your matrix">` : ''}`;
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
  const card = (col, name, val, parts) => `<div class="eco-card" style="border-top-color:${col}"><span>${name} a minute</span><b>${fmt(val)}</b><small>${parts.filter(p => p[1] > 0.5 || p[2]).map(p => `${p[3] || ''}${fmt(p[1])} ${p[0]}`).join(' ')}</small></div>`;
  const cards = [];
  if (nec) cards.push(card('var(--dom)', 'Dominion', r.dom, [['Power Matrix', r.matrix, 1], ['from points', r.ptsDom, 0, '+ '], ['army supply', r.domGross - r.dom, 0, '− ']]));
  cards.push(card('var(--req)', 'Requisition', r.req, [['HQ', 310, 1], ['from points', r.myReq, 0, '+ '], ['diminishing returns', r.myReq - r.keptReq, 0, '− '], ['army supply', r.grossReq - r.req, 0, '− ']]));
  cards.push(card('var(--pow)', 'Power', r.pow, [['HQ', 15, 1], ['from nodes', r.myPow, 0, '+ '], ['diminishing returns', r.myPow - r.keptPow, 0, '− ']]));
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
  const g = o => [['Requisition', o.g.req], ['Power', o.g.pow], ['Dominion', o.g.dom]].filter(x => x[1] > 0.05).map(x => `+${fmt(x[1])} ${x[0]}`).join(', ') || 'nothing more';
  const cost = o => !o.cost ? 'Free' : [o.cost.req ? o.cost.req + ' Requisition' : '', o.cost.pow ? o.cost.pow + ' Power' : '', o.cost.dom ? o.cost.dom + ' Dominion' : ''].filter(Boolean).join(' + ');
  const pay = o => !o.cost ? '<b style="color:var(--good)">free</b>' : o.pay === Infinity ? '<span class="note">pays in a different resource</span>' : `pays for itself in <b>${o.pay >= 1 ? Math.floor(o.pay) + ' min ' + Math.round(o.pay % 1 * 60) + ' s' : Math.round(o.pay * 60) + ' s'}</b>`;
  $('#eco-next').innerHTML = `<div class="tw"><table><tr><th>Option</th><th>Costs</th><th>Adds a minute${T > 1 ? ' (your share)' : ''}</th><th>Worth it?</th></tr>${options.map(o => `<tr><td><b>${o.t}</b></td><td>${cost(o)}</td><td>${g(o)}</td><td>${pay(o)}</td></tr>`).join('')}</table></div>
    <p class="note" style="margin-top:8px">Sorted by how fast each one pays for itself, counting only the resource it costs most of.${T > 1 ? ' In a team, point and node income is split evenly, so each teammate gets the same amount.' : ''}</p>`;
  const next = fp >= 0 ? after(c => c.pts[fp] = 1).req - r.req : 0;
  $('#eco-facts').innerHTML = [['310 + 15', 'Your HQ pays 310 Requisition and 15 Power a minute for free. Nothing reduces it except army supply.'],
    ['+65 a point', 'A Requisition point pays 65 a minute. Each Listening Post level adds another 65, so a level III post pays 260.'],
    ['+15 a node', 'A Power node pays 15 a minute, plus 10 for each generator on it, up to three.'],
    ['After 300, less', 'The first 300 Requisition a minute from points is paid in full. Above that you keep 90%, then 67% above 500, then 34% above 800.' + (next ? ` Right now your next point is worth ${fmt(next)}.` : '')],
    ['Armies cost income', `Every squad alive charges supply each minute: ${ecoSupplyEach(e.fac)} ${nec ? 'Dominion' : 'Requisition'} on average for this faction, more for vehicles and elites. It can never take you below ${nec ? '5 Dominion' : '50 Requisition'} a minute.`],
    ['Teams split points', 'Income from points and nodes is shared equally between teammates. HQ income is not shared.'],
  ].map(f => `<div class="fact"><b>${f[0]}</b><span>${f[1]}</span></div>`).join('');
  $('#eco-facts').classList.add('three');
}
function ecoTables() {
  const band = br => { let lo = 0; return br.map(([hi, r]) => { const t = `<td>${lo}${isFinite(hi) ? '–' + hi : '+'}</td><td class="n">${Math.round(r * 100)}%</td>`; lo = hi; return t; }); };
  const a = band(ECO.tax.req), b = band(ECO.tax.pow);
  $('#taxt').innerHTML = `<table><tr><th>Requisition from points, a minute</th><th class="n">Lost</th><th>Power from nodes, a minute</th><th class="n">Lost</th></tr>${a.map((x, i) => `<tr>${x}${b[i]}</tr>`).join('')}</table>
   <table style="margin-top:12px"><tr><th>Points give</th><th class="n">You keep</th><th class="n">With HQ</th></tr>${[300, 500, 800, 1000, 1500, 2000].map(v => `<tr><td>${fmt(v)} Requisition</td><td class="n">${fmt(taxed(v, ECO.tax.req))}</td><td class="n">${fmt(310 + taxed(v, ECO.tax.req))}</td></tr>`).join('')}</table>`;
  $('#pointt').innerHTML = `<table><tr><th>Holding</th><th class="n">Requisition</th><th class="n">Dominion</th></tr>${['Requisition Point, bare', 'Listening Post I', 'Listening Post II', 'Listening Post III'].map((n, i) => `<tr><td>${n}</td><td class="n">+${ECO.point.req[i]}</td><td class="n">+${ECO.point.dom[i]}</td></tr>`).join('')}<tr><td>Power Node</td><td class="n" colspan="2">+15 Power, +10 per generator (up to 3)</td></tr></table>
   <table style="margin-top:12px"><tr><th>Listening Post cost</th><th class="n">I</th><th class="n">II</th><th class="n">III</th></tr><tr><td>Space Marines</td><td class="n">50 / 15</td><td class="n">70 / 30</td><td class="n">100 / 40</td></tr><tr><td>Orks</td><td class="n">100 / 10</td><td class="n">200 / 10</td><td class="n">300 / 30</td></tr><tr><td>Adeptus Mechanicus</td><td class="n">150 / 10</td><td class="n">150 / 20</td><td class="n">150 / 30</td></tr><tr><td>Necrons (Dominion)</td><td class="n">10</td><td class="n">15</td><td class="n">15</td></tr></table><p class="note">Costs are Requisition / Power. Ork tiers II and III also need Waaagh! 10 and 28. A generator costs 150 Requisition, or 10 Dominion for Necrons.</p>`;
  const cp = [['Every 1,000 damage dealt', .096, .096, .096], ['Capturing a point or node', .096, .096, .096], ['Holding a point, per minute', .0403, .0576, .0576], ['Producing a unit', .0768, .048, .048], ['Reinforcing', .0288, .00096, .0192], ['Unit gains a veterancy level', .048, .048, .048], ['Killing an enemy unit', .048, .0672, .0672], ['Building a structure', .048, .0768, .0672], ['Upgrading a structure', .048, .096, .0864], ['Destroying an enemy structure', .0864, .0864, .0864]];
  $('#cpt').innerHTML = `<table><tr><th>Source</th><th class="n">Marines</th><th class="n">Necrons</th><th class="n">AdMech</th></tr>${cp.map(r => `<tr><td>${r[0]}</td>${r.slice(1).map(v => `<td class="n">${v}</td>`).join('')}</tr>`).join('')}</table><p class="note">Skirmish and multiplayer pay 60% more than the campaign; these values include it. Orks have no Command Points: their stratagems unlock by Waaagh! level.</p>`;
  $('#wt').innerHTML = `<table><tr><th>Source</th><th class="n">Waaagh!</th></tr><tr><td>Total damage dealt reaches 200, 500, 800, 1,100, 1,400, 1,700</td><td class="n">+1 each, once</td></tr><tr><td>Every 600 damage dealt</td><td class="n">+0.3</td></tr><tr><td>Each Waaagh! Banner (70 Requisition)</td><td class="n">+0.656 a minute</td></tr><tr><td>Capturing a point or node</td><td class="n">+0.2</td></tr><tr><td>Veterancy level, infantry / vehicle</td><td class="n">+0.2 / +0.3</td></tr><tr><td>Reinforced model</td><td class="n">+0.05</td></tr></table><p class="note">Levels unlock at 5, 10, 18, 28, 40, 55 and 70.</p>`;
  $('#startt').innerHTML = `<table><tr><td>Default start</td><td class="n">400 Requisition, 0 Power, 20 Dominion, 0 Waaagh!</td></tr><tr><td>Squad wiped, lobby Refund on Medium / High / Full</td><td class="n">25% / 50% / 100% of its cost back</td></tr><tr><td>Building cancelled mid-construction</td><td class="n">50% back</td></tr><tr><td>Production cancelled</td><td class="n">100% back</td></tr><tr><td>Population cap</td><td class="n">200, or 180 in six-player games</td></tr></table>`;
}

/* ---------- maps ---------- */
let mxView = null, mxId = null, mxLayers = {}, mxBase = 'minimap';
VIEWS.maps = args => {
  drawMapTable(); mapCards();
  if (!MX) return;
  const want = (args[0] === 'map' && MX.find(m => m.id === args[1]) ? args[1] : null) || mxId || MX.find(m => m.title === 'Blighted Mire')?.id || MX[0].id;
  if (want !== mxId || !mxView) openMap(want);
};
function drawMapTable() {
  const ch = (k, l) => `<button class="chip" data-mp="${k}" aria-pressed="${S.mp == k}">${l}</button>`;
  $('#mchips').innerHTML = ch(0, 'All') + ch(2, '1v1') + ch(4, '2v2') + ch(6, '3v3') + ch(1, 'Co-op');
  const list = D.maps.filter(m => !S.mp || S.mp == 1 || m.players == S.mp).map(m => ({ ...m, area: m.w * m.h, perp: (m.req + m.pow) / m.players }));
  const k = S.msort; list.sort((a, b) => k === 'name' ? a.name.localeCompare(b.name) : (k === 'domcov' ? a[k] - b[k] : b[k] - a[k]));
  const mxA = Math.max(...D.maps.map(m => m.w * m.h)), pips = (n, c) => `<span class="pips" style="--pc:${c}">${'<i></i>'.repeat(n)}</span>${n}`;
  const mc = { Annihilation: 'var(--dim)', Domination: 'var(--bronze)', Maelstrom: 'var(--dom)' }, idOf = m => MX && MX.find(x => x.title === m.name && x.players === m.players)?.id;
  $('#mapt').innerHTML = `<table><tr><th>Map</th><th>Players</th><th>Mode</th><th>Size</th><th>Requisition points</th><th>Power nodes</th><th class="n">Per player</th><th class="n">Garrisons</th><th class="n">Necron cap at</th><th>Terrain</th></tr>${list.map(m => `<tr><td>${idOf(m) ? `<a href="#map/${idOf(m)}" style="color:var(--bone);font-weight:600">${esc(m.name)}</a>` : `<b>${esc(m.name)}</b>`}</td><td>${m.players}</td><td style="color:${mc[m.mode] || 'inherit'}">${esc(m.mode)}${m.strategic ? ` · ${m.strategic} flags` : ''}${m.drops ? ` · ${m.drops} drop sites` : ''}</td>
    <td style="white-space:nowrap"><span style="display:inline-block;width:70px;height:5px;background:var(--plate3);vertical-align:middle;margin-right:7px"><u style="display:block;height:100%;width:${100 * m.area / mxA}%;background:var(--dim)"></u></span>${m.w} × ${m.h}</td>
    <td>${pips(m.req, 'var(--req)')}</td><td>${pips(m.pow, 'var(--pow)')}</td><td class="n">${fmt(m.perp)}</td><td class="n">${m.garrisons || ''}</td><td class="n">${Math.round(m.domcov * 100)}%</td><td class="note">${esc(m.biome)}</td></tr>`).join('')}</table>
   <p class="note" style="margin-top:10px">Annihilation: destroy every enemy HQ. Domination: 4,000 victory points, earned at 3, 6 or 12 a second for leading by one, two or all three flags. Maelstrom: 250 points in 1v1 or 500 in 2v2, 10 per objective. Display names are matched to the game's internal map files by size and point counts.</p>`;
}
function mapCards() {
  if (!MX) { $('#mcards').innerHTML = ''; return; }
  const showM = m => !S.mp || (m.group === 'Multiplayer' && m.players == S.mp) || (S.mp == 1 && m.group !== 'Multiplayer');
  const groups = [['1v1 maps', m => m.group === 'Multiplayer' && m.players == 2], ['2v2 maps', m => m.group === 'Multiplayer' && m.players == 4], ['3v3 maps', m => m.group === 'Multiplayer' && m.players == 6], ['Co-op: Defence and The Last Stand', m => m.group !== 'Multiplayer']];
  $('#mcards').innerHTML = groups.map(([t, f]) => { const l = MX.filter(m => f(m) && showM(m)).sort((a, b) => a.title.localeCompare(b.title)); return l.length ? `<h3 class="lab mgroup">${t}</h3>` + l.map(m => `<button class="mcard" data-map="${m.id}" aria-pressed="${m.id === mxId}">${m.minimap ? `<img loading="lazy" src="maps/${m.id}_t.jpg" alt="">` : '<div class="noimg">no minimap in the files</div>'}<b>${esc(m.title)}</b><span>${m.group === 'Multiplayer' ? esc(m.mode) : m.group} · ${m.size[0]} × ${m.size[1]} m</span></button>`).join('') : ''; }).join('');
}
async function openMap(id, scroll) {
  const m = MX && MX.find(x => x.id === id); if (!m) return;
  mxId = id; mapCards(); $('#mx').hidden = false; $('#mx-load').hidden = false; $('#mx-load').textContent = 'Loading map';
  if (mxView) { mxView.dispose(); mxView = null; }
  const row = (k, v) => v === '' || v == null ? '' : `<dt>${k}</dt><dd>${v}</dd>`;
  $('#mx-info').innerHTML = `<span class="eyebrow">${m.group === 'Multiplayer' ? esc(m.mode) : esc(m.group)} · ${m.players} players</span><h2>${esc(m.title)}</h2><p class="note" style="margin:0" id="mx-desc"></p>
   <dl>${row('Playable area', `${m.size[0]} × ${m.size[1]} m`)}
   ${row('Requisition points', m.req ? `${m.req} · ${m.req * 65} a minute in total` : '')}${row('Power nodes', m.pow ? `${m.pow} · ${m.pow * 15} a minute in total` : '')}
   ${row('Domination flags', m.flags || '')}${row('Maelstrom drop sites', m.drops || '')}${row('Garrisons', m.garrisons || '')}${row('Cover objects', m.covers || '')}
   ${m.group === 'Multiplayer' ? row('Necron Dominion cap at', Math.round(m.domcov * 100) + '% of the map covered') : ''}<span id="mx-open"></span></dl>`;
  try {
    const { createTacMap, TAC_LAYERS } = await import('../tacmap.js?v=11');
    const tip = $('#mx-tip');
    const v = await createTacMap($('#mx-canvas'), id, { speed: 5.5,
      onHover: (d, x, y) => { if (!d) { tip.hidden = true; return; } tip.hidden = false; tip.innerHTML = `<b>${esc(d.title)}</b>` + d.lines.map(l => `<span>${esc(l)}</span>`).join(''); tip.style.left = Math.min(x + 14, $('#mx-canvas').clientWidth - 250) + 'px'; tip.style.top = (y + 14) + 'px'; } });
    if (mxId !== id) { v.dispose(); return; }
    mxView = v; $('#mx-load').hidden = true; $('#mx-desc').textContent = v.rec.desc || '';
    $('#mx-open').outerHTML = row('Open ground', Math.round(v.passableShare * 100) + '% of the map rectangle');
    const bases = [['minimap', 'Game minimap', v.hasMinimap], ['relief', 'Height relief', v.hasRelief], ['plain', 'Plain', true]].filter(b => b[2]);
    if (!bases.some(b => b[0] === mxBase)) mxBase = bases[0][0]; v.setBase(mxBase);
    $('#mx-base').innerHTML = bases.map(b => `<button class="chip" data-mxbase="${b[0]}" aria-pressed="${b[0] === mxBase}">${b[1]}</button>`).join(' ');
    const has = k => k === 'turret' ? v.rec.marks.some(x => ['turret', 'fort', 'retreat', 'spawn'].includes(x.k)) : k === 'garrison' || k === 'cover' ? v.rec.marks.some(x => x.k === k) : k === 'medium' ? v.rec.medium.length : true;
    $('#mx-layers').innerHTML = TAC_LAYERS.filter(l => has(l.k)).map(l => { const on = mxLayers[l.k] ?? l.on; v.setLayer(l.k, on); return `<button class="chip" data-mxl="${l.k}" aria-pressed="${on}">${l.label}</button>`; }).join('');
    const ic = (n, t) => `<span><img src="maps/icons/${n}.png" alt="">${t}</span>`, sw = (css, t) => `<span><i style="${css}"></i>${t}</span>`;
    $('#mx-legend').innerHTML = `<h3 class="lab" style="margin:16px 0 8px">Key</h3><div class="mx-key">${ic('requisition', 'Requisition point')}${ic('power', 'Power node')}${m.flags ? ic('flag', 'Domination flag') : ''}${m.drops ? ic('dropzone', 'Drop site') : ''}${v.rec.marks.some(x => x.k === 'turret') ? ic('turret', 'Turret') : ''}${v.rec.marks.some(x => x.k === 'cover') ? ic('cover', 'Cover') : ''}
      ${sw('background:#1976d2;border:1.5px solid #000;width:13px;height:13px', 'Start position (HQ), numbered by player, in its default team\'s colour')}${v.rec.marks.some(x => x.k === 'retreat') ? ic('retreat', 'Retreat point') : ''}${v.rec.marks.some(x => x.k === 'fort') ? sw('background:#f1ead8;transform:rotate(45deg);width:10px;height:10px;margin:0 4px', 'Starting fortification') : ''}${v.rec.marks.some(x => x.k === 'spawn') ? sw('background:#58c46a;width:10px;height:10px;margin:0 4px', 'Enemy spawn building') : ''}${v.rec.marks.some(x => x.k === 'garrison') ? sw('background:#0b0d10;border:1.5px solid #e3c58f;border-radius:50%;width:14px;height:14px', 'Garrison (our own symbol; the game has no icon for it)') : ''}${sw('background:rgba(6,8,11,.9);border:1.5px solid #e8825f', 'Impassable, blocks line of sight')}${sw('background:repeating-linear-gradient(45deg,#14283a 0 3px,#5fb0cc 3px 4px);border:1.5px solid #5fb0cc', 'Impassable, but you can see and shoot across')}
      ${v.rec.marks.some(x => x.k === 'garrison') ? sw('background:#e3c58f55;border:1.5px solid #e3c58f;border-radius:50%', 'Garrison, to scale') : ''}${v.rec.marks.some(x => x.k === 'cover') ? sw('background:#7fd0a033;border:1.5px dashed #7fd0a0;border-radius:50%', 'Cover area, to scale') : ''}</div>
      <p class="note" style="margin-top:10px">Hover or tap an icon for details. Flying units ignore the terrain.</p>`;
    if (scroll) $('#mx').scrollIntoView({ block: 'start', behavior: 'smooth' });
  } catch (err) { $('#mx-load').hidden = false; $('#mx-load').textContent = 'Could not load this map: ' + err.message; }
}

/* ---------- rules ---------- */
VIEWS.rules = () => {
  if ($('#facts').innerHTML) return;
  const facts = [['−8% per point', 'of armour above the weapon\'s AP. Every hit still deals at least 10%.'], ['Larger of the two', 'Armour and invulnerable save do not stack against sustained fire.'],
    ['×0.7 on the move', 'Most ranged weapons lose 30% while the squad moves. Melta rifles, flamers and a few others do not.'], ['×0.7 into melee', 'Shooting at a target that is locked in melee deals 30% less.'],
    ['×0.7 melee', 'taken by melee specialists, which includes most Space Marine infantry and Shoota Boyz.'], ['−30% damage', 'taken while retreating, and by a stealthed unit that has not been revealed.'],
    ['50 / 50', 'Ranged damage against a squad in cover is split between the squad and the cover piece. Flamers and grenades mostly ignore it.'], ['Most weapons never miss', 'Only a minority roll to hit, mostly snipers, rockets and cannons. Many are worse against infantry than against vehicles.'],
    ['10 levels', 'of veterancy, 1 XP per point of damage dealt, +10% max HP each. Space Marine squads also gain +5% damage a level.'], ['15 seconds', 'to capture a Requisition Point or Power Node. Capture does not pause in combat and allies cannot help.'],
    ['25% or 50% back', 'of a wiped squad\'s cost, on the lobby\'s Medium or High Refund setting. Which one is the default is unconfirmed, so check the lobby.'], ['310 / 15', 'Requisition and Power a minute from the HQ alone, never taxed. Necrons start at 24.6 Dominion a minute.'],
    ['Time only', 'Most research costs no resources, usually 60 to 180 seconds.'], ['No morale', 'There is no morale or suppression system in this game.']];
  $('#facts').innerHTML = facts.map(f => `<div class="fact"><b>${f[0]}</b><span>${f[1]}</span></div>`).join('');
  let h = '<tr><th>Armour ↓ AP →</th>' + [...Array(11).keys()].map(a => `<th class="ax" data-ap="${a}">${a}</th>`).join('') + '</tr>';
  for (let a = 0; a <= 10; a++) { h += `<tr><th class="ax" data-arm="${a}">${a}</th>`; for (let p = 0; p <= 10; p++) { const m = armourMult(a, p); h += `<td data-a="${a}" data-p="${p}" style="background:rgba(224,68,46,${(1 - m) * .9});color:${m < .6 ? '#fff' : 'var(--bone)'}">${Math.round(m * 100)}</td>`; } h += '</tr>'; }
  $('#matrix').innerHTML = h; matrixRead(4, 1);
  let t = '<table><tr><th>Armour</th><th>Squads</th></tr>';
  for (let a = 10; a >= 1; a--) { const l = U.filter(u => u.armour === a); if (l.length) t += `<tr><td class="n" style="font:700 22px var(--cond)">${a}</td><td>${l.map(u => `<span data-fc="${u.f}" style="display:inline-block;margin:0 14px 4px 0">${urow(u, null, 'flat')}</span>`).join('')}</td></tr>`; }
  $('#armourlist').innerHTML = t + '</table>';
  const miss = []; U.forEach(u => u.weapons.forEach(w => { if (Math.min(w.hit ?? 1, w.hitB ?? 1) < 1) miss.push([u, w]); })); miss.sort((x, y) => x[1].hit - y[1].hit);
  $('#misst').innerHTML = `<table><tr><th>Squad</th><th>Weapon</th><th class="n">Hits infantry</th><th class="n">Hits vehicles</th></tr>${miss.map(([u, w]) => `<tr><td>${urow(u, null, 'flat')}</td><td>${esc(w.name)}</td><td class="n">${Math.round(w.hit * 100)}%</td><td class="n">${Math.round(w.hitB * 100)}%</td></tr>`).join('')}</table><p class="note">Vehicles here means anything the game sizes as big: vehicles, walkers and bikes. Roster squads in their default loadout only. Turrets and upgrade weapons that can miss are listed in the Codex combat page.</p>`;
};
function matrixRead(a, p) {
  const m = armourMult(a, p), who = U.filter(u => u.armour === a && !u.hero).slice(0, 3).map(u => u.name);
  $$('#matrix td.hl').forEach(x => x.classList.remove('hl')); $(`#matrix td[data-a="${a}"][data-p="${p}"]`)?.classList.add('hl');
  $('#mread').innerHTML = `<span class="eyebrow">Armour ${a} · AP ${p}</span><b>${Math.round(m * 100)}% gets through</b><span class="note">${p >= a ? 'AP meets the armour, so the hit lands in full.' : `${a - p} point${a - p > 1 ? 's' : ''} of armour over the AP, 8% each.`} A 100-damage hit deals ${Math.round(100 * Math.max(.1, m))}.${who.length ? ' Armour ' + a + ' is worn by ' + who.join(', ') + '.' : ''}</span>`;
}

/* ---------- codex ---------- */
let cxPage = null;
VIEWS.codex = args => {
  const v = $('#v-codex');
  if (!W) { v.innerHTML = '<div class="ph"><span class="eyebrow">Codex</span><h1>Codex</h1><p>The written reference could not be loaded. Run <code>python3 -I site/build_wiki.py</code> to build it.</p></div>'; return; }
  const page = W.byId[args[0]];
  if (page && page.f) setTheme(page.f);
  if (!v.dataset.shell) { v.dataset.shell = 1;
    v.innerHTML = `<div class="cx"><nav class="cx-nav" aria-label="Codex pages"><input type="search" id="cx-q" placeholder="Search the codex" aria-label="Search the codex"><div id="cx-list"></div></nav><article class="prose" id="cx-art"></article><aside class="cx-toc" id="cx-toc"></aside></div>`; }
  cxNav(page); $('.cx').classList.toggle('index', !page);
  if (!page) { cxPage = null; $('#cx-toc').innerHTML = '';
    const groups = [...new Set(W.pages.map(p => p.group))];
    $('#cx-art').innerHTML = `<span class="eyebrow">The written reference · ${W.pages.length} pages</span><h1>Codex</h1><p class="pstamp">The long read behind the tools: rules, economy and every faction, section by section.</p>
      ${groups.map(g => { const ps = W.pages.filter(p => p.group === g), f = ps[0].f; return `<div ${f ? `data-fc="${f}"` : ''}><h3 class="lab" style="margin-top:26px">${f ? `<img src="${sym(f)}" alt="" style="height:22px">` : ''}${g}</h3><div class="instr" style="grid-template-columns:repeat(auto-fill,minmax(230px,1fr))">${ps.map(p => `<a class="ins plate" href="#codex/${p.id}" style="min-height:118px"><b style="font-size:23px">${esc(p.short)}</b><span>${esc(p.toc.filter(t => t.l === 2).slice(0, 4).map(t => t.t).join(' · '))}</span></a>`).join('')}</div></div>`; }).join('')}`;
    return; }
  if (cxPage !== page) { cxPage = page;
    $('#cx-art').innerHTML = `<a class="cx-back" href="#codex">‹ All codex pages</a><span class="eyebrow">${esc(page.group)}</span><h1>${esc(page.title)}</h1><p class="pstamp">${esc(page.stamp)} <button class="cx-all" data-cxall>Open all sections</button></p>` + page.html.replace(/<(h[234]) id="/g, '<$1 id="h-');
    $('#cx-toc').innerHTML = `<h3 class="lab">On this page</h3>` + page.toc.map(t => `<a class="l${t.l}" href="#codex/${page.id}/${t.id}">${esc(t.t)}</a>`).join(''); }
  const target = args[1] && document.getElementById('h-' + args[1]);
  if (target) { const d = target.closest('details'); if (d) d.open = true; requestAnimationFrame(() => target.scrollIntoView({ block: 'start' })); } else scrollTo(0, 0);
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
  list.innerHTML = `<a href="#codex"${!page ? ' aria-current="page"' : ''}>Contents</a>` + groups.map(g => { const ps = W.pages.filter(p => p.group === g), f = ps[0].f; return `<h4>${f ? `<img src="${sym(f)}" alt="">` : ''}${g}</h4>` + ps.map(p => `<a href="#codex/${p.id}"${p === page ? ' aria-current="page"' : ''}>${esc(p.short)}</a>`).join(''); }).join('');
}

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const t = e.target;
  const pin = t.closest('[data-pin]'); if (pin) { e.preventDefault(); e.stopPropagation(); togglePin(pin.dataset.pin); if (pin.matches('.btn')) pin.textContent = S.pins.includes(pin.dataset.pin) ? 'Pinned for comparison' : 'Pin to compare'; return; }
  if (t.closest('[data-pal]') || t.closest('#find')) { palOpen(); return; }
  const pi = t.closest('[data-pi]'); if (pi) { palGo(+pi.dataset.pi); return; }
  if (t.id === 'pal') { $('#pal').close(); return; }
  if (t.closest('[data-close]') || t.id === 'sheet') { $('#sheet').close(); return; }
  const f = t.closest('[data-f]'); if (f) { history.replaceState(null, '', '#roster/' + f.dataset.f); S.lastView = location.hash; VIEWS.roster([f.dataset.f]); return; }
  const lay = t.closest('[data-layout]'); if (lay) { S.layout = lay.dataset.layout; store.set('layout', S.layout); drawRoster(); return; }
  const col = t.closest('table.data th[data-col]'); if (col) { const k = col.dataset.col; S.tsort = { k, dir: S.tsort.k === k ? -S.tsort.dir : (k === 'name' || k === 'cls' ? 1 : -1) }; drawRoster(); return; }
  const m = t.closest('#mode [data-m]'); if (m) { S.mode = m.dataset.m; drawDuel(); return; }
  if (t.closest('#swap')) { [S.a, S.b] = [S.b, S.a]; [S.cond.a, S.cond.b] = [S.cond.b, S.cond.a]; drawDuel(); return; }
  const kmm = t.closest('[data-kmm]'); if (kmm) { S.kmm = kmm.dataset.kmm; VIEWS.matrix([]); return; }
  const kmo = t.closest('[data-kmode]'); if (kmo) { S.mode = kmo.dataset.kmode; VIEWS.matrix([]); return; }
  const cell = t.closest('table.kill td[data-r]'); if (cell) { tipHide(); location.hash = `#duel/${cell.dataset.r}/${cell.dataset.c}`; return; }
  const cf = t.closest('[data-cf]'); if (cf) { const k = cf.dataset.cf; S.cf.has(k) ? S.cf.delete(k) : S.cf.add(k); if (!S.cf.size) FK.forEach(x => S.cf.add(x)); $$('[data-cf]').forEach(b => b.setAttribute('aria-pressed', S.cf.has(b.dataset.cf))); scatter(); return; }
  const es = t.closest('[data-ecoset]'); if (es) { const [k, v] = es.dataset.ecoset.split(':'); ecoState[k] = k === 'team' ? +v : v; VIEWS.economy(); return; }
  const et = t.closest('[data-ecotile]'); if (et) { const [k, i] = et.dataset.ecotile.split(':'); ecoState[k][+i] = Math.min(4, ecoState[k][+i] + 1); ecoInputs(); ecoCalc(); return; }
  const mp = t.closest('[data-mp]'); if (mp) { S.mp = +mp.dataset.mp; drawMapTable(); mapCards(); return; }
  const mc = t.closest('[data-map]'); if (mc) { history.replaceState(null, '', '#map/' + mc.dataset.map); S.lastView = location.hash; openMap(mc.dataset.map, true); return; }
  const ml = t.closest('[data-mxl]'); if (ml && mxView) { const on = ml.getAttribute('aria-pressed') !== 'true'; ml.setAttribute('aria-pressed', on); mxLayers[ml.dataset.mxl] = on; mxView.setLayer(ml.dataset.mxl, on); return; }
  const mb = t.closest('[data-mxbase]'); if (mb && mxView) { mxBase = mb.dataset.mxbase; mxView.setBase(mxBase); $$('[data-mxbase]').forEach(b => b.setAttribute('aria-pressed', b === mb)); return; }
  if (t.closest('[data-mxreset]') && mxView) { mxView.reset(); return; }
});
document.addEventListener('input', e => {
  const t = e.target, k = t.dataset.eco;
  if (k && t.type === 'range') { ecoState[k] = +t.value || 0; if (k === 'squads') $('#eco-sqv').textContent = t.value; if (k === 'cover') $('#eco-cvv').textContent = t.value + '%'; ecoCalc(); }
  if (t.id === 'q') { S.q = t.value.trim().toLowerCase(); drawRoster(); }
  if (t.id === 'pal-q') { palSel = 0; palDraw(); }
  if (t.id === 'cx-q') cxNav(cxPage);
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'sel-a') { S.a = byId[t.value]; drawDuel(); } if (t.id === 'sel-b') { S.b = byId[t.value]; drawDuel(); }
  if (t.id === 'sort') { S.sort = t.value; drawRoster(); } if (t.id === 'cls') { S.cls = t.value; drawRoster(); } if (t.id === 'heroes') { S.heroes = t.checked; drawRoster(); }
  if (t.id === 'kma' || t.id === 'kmb') { S[t.id] = t.value; history.replaceState(null, '', `#matrix/${S.kma}/${S.kmb}`); S.lastView = location.hash; VIEWS.matrix([]); }
  if (t.id === 'kmh') { S.kmh = t.checked; VIEWS.matrix([]); }
  if (t.id === 'msort') { S.msort = t.value; drawMapTable(); }
  if (t.dataset.cond) { const [k, c] = t.dataset.cond.split('.'); S.cond[k][c] = t.checked; drawDuel(); }
  if (t.dataset.eco === 'map') { ecoState.map = +t.value; ecoCalc(); }
  if (['cx', 'cy', 'ch-heroes', 'ch-log'].includes(t.id)) scatter();
});
document.addEventListener('contextmenu', e => { const et = e.target.closest('[data-ecotile]'); if (!et) return; e.preventDefault(); const [k, i] = et.dataset.ecotile.split(':'); ecoState[k][+i] = 0; ecoInputs(); ecoCalc(); });
document.addEventListener('mouseover', e => {
  const t = e.target;
  if (t.matches && t.matches('sup.src') && !t.title && cxPage) { const k = t.textContent.split(',')[0].trim(); t.title = cxPage.keys[k] || 'Source key ' + k + ' (see the Sources section of this page)'; }
  const mt = t.closest && t.closest('#matrix td[data-a]'); if (mt) matrixRead(+mt.dataset.a, +mt.dataset.p);
});
document.addEventListener('mousemove', e => { const td = e.target.closest && e.target.closest('table.kill td[data-r]'); if (td) kmTip(td, e); else if (e.target.closest && e.target.closest('table.kill')) tipHide(); });
$('#km').addEventListener('mouseleave', tipHide);
document.addEventListener('keydown', e => {
  const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.target.tagName === 'MODEL-VIEWER';
  if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) { e.preventDefault(); palOpen(); return; }
  if ($('#pal').open) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); palSel = (palSel + (e.key === 'ArrowDown' ? 1 : -1) + palItems.length) % Math.max(1, palItems.length); palDraw(); $('.pal-i.sel')?.scrollIntoView({ block: 'nearest' }); }
    if (e.key === 'Enter') { e.preventDefault(); palGo(palSel); }
    return;
  }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('span[data-pin]')) { e.preventDefault(); togglePin(e.target.dataset.pin); return; }
  if ($('#sheet').open && !typing && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { const u = byId[$('#sheet').dataset.unit], fl = facUnits(u.f), n = fl[(fl.indexOf(u) + (e.key === 'ArrowRight' ? 1 : -1) + fl.length) % fl.length]; location.hash = '#unit/' + n.id; }
});
$('#sheet').addEventListener('close', () => { $('#sheet').dataset.unit = ''; $('#sheet').innerHTML = ''; if (location.hash.startsWith('#unit/')) { history.replaceState(null, '', S.lastView); if (!S.view) route(); } });
window.addEventListener('hashchange', route);

/* ---------- start ---------- */
fetch('data.json', { cache: 'no-cache' }).then(r => r.json()).then(async d => {
  D = d; prep();
  const [ix, wk] = await Promise.allSettled([fetch('maps/index.json', { cache: 'no-cache' }).then(r => r.json()), fetch('wiki.json', { cache: 'no-cache' }).then(r => r.json())]);
  if (ix.status === 'fulfilled') MX = ix.value;
  if (wk.status === 'fulfilled') { W = wk.value; W.byId = Object.fromEntries(W.pages.map(p => [p.id, p])); }
  route();
}).catch(err => { $('#v-home').classList.add('on'); $('#v-home').innerHTML = `<div class="ph"><span class="eyebrow">No signal</span><h1>Data not loaded</h1><p>Could not load data.json (${esc(err.message)}). Serve this folder over HTTP rather than opening the file directly.</p></div>`; });

/* ---------- small screens ---------- */
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.cx-hit') && matchMedia('(max-width:760px)').matches) $('#cx-q').value = ''; });
{ let rz, wasSmall = innerWidth < 760; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { const s = innerWidth < 760; if (s !== wasSmall && S.view === 'charts') scatter(); wasSmall = s; }, 150); }); }
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-cxall]'); if (!b) return; const ds = $$('#cx-art details.sec'), open = ds.some(d => !d.open); ds.forEach(d => { d.open = open; }); b.textContent = open ? 'Close all sections' : 'Open all sections'; });
