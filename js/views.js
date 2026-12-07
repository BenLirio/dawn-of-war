/* Field Manual V2: home, roster, faction dossier, comparison and the unit datasheet. */
'use strict';

/* ---------- home ---------- */
function recordList() {
  const troops = U.filter(u => !u.hero), top = (arr, k, dir = -1) => [...arr].sort((a, b) => dir * (a[k] - b[k]))[0];
  return [
    ['Toughest', top(U, 'hp'), u => fmt(u.hp) + ' HP'],
    ['Hits hardest', top(U, 'dps'), u => fmt(u.dps) + ' damage a second'],
    ['Longest reach', top(U, 'range'), u => 'range ' + fmt(u.range)],
    ['Fastest', top(U, 'speed'), u => 'speed ' + fmt(u.speed)],
    ['Most HP for the price', top(troops.filter(u => u.secs), 'hpsec'), u => fmt(u.hpsec) + ' HP per income-second'],
    ['Most damage per pop', top(troops, 'dpspop'), u => fmt(u.dpspop) + ' DPS per pop'],
    ['Longest to afford', top(U, 'secs'), u => mmss(u.secs) + ' of base income'],
    ['Cheapest', top(troops.filter(u => u.secs), 'secs', 1), u => mmss(u.secs) + ' of base income'],
  ];
}
VIEWS.home = () => {
  const v = $('#v-home'); if (v.dataset.done) return; v.dataset.done = 1;
  const weapons = U.reduce((s, u) => s + u.weapons.length, 0), nMaps = MX ? MX.length : D.maps.length;
  const ins = [['duel', 'Duel', 'Two squads, the game\'s damage order, and who is left standing.'], ['matrix', 'Kill matrix', 'One whole army against another, every pairing at a glance.'],
    ['charts', 'Charts', 'Cost against toughness, damage, range and speed for every squad.'], ['economy', 'Economy', 'Click what you hold, read your income and the best next buy.'],
    ['maps', 'Maps', `${nMaps} battlefields from above: terrain, sight lines, points and cover.`], ['rules', 'Rules of thumb', 'Armour against AP, hit chances and the constants worth memorising.'],
    ['codex', 'Codex', `The written reference${W ? `: ${W.pages.length} sourced pages on mechanics and factions` : ''}.`], ['roster', 'Roster', `All ${U.length} squads as cards or one sortable table.`]];
  v.innerHTML = `
  <div class="hero">
    <img class="seal" src="img/faction/FACTIONSYMBOL_IMP_M.png" alt="">
    <span class="eyebrow">Strategium data-slate · patch ${esc(D.patch)} · skirmish and multiplayer</span>
    <h1>Dawn of War <em>IV</em></h1>
    <span class="sub">Field Manual</span>
    <p>Every squad, weapon, map and rule, read from the game's own files rather than guessed. ${U.length} squads, ${weapons} weapon profiles, ${nMaps} battlefields.</p>
    <div class="cta"><a class="btn" href="#roster">Open the roster</a><button class="btn ghost" data-pal>Search everything <kbd>/</kbd></button></div>
  </div>
  <h3 class="lab">Choose an army</h3>
  <div class="gates">${FK.map((f, i) => { const us = facUnits(f), h = us.filter(u => u.hero).length; return `
    <a class="gate plate" data-fc="${f}" href="#faction/${f}">
      <span class="no">0${i + 1} / 04</span><img class="sym" src="${sym(f)}" alt="">
      <span class="floor"></span><img class="fig" src="img/renders/${F[f].fig}.webp" alt="">
      <span class="txt"><b>${F[f].name}</b><span>${plural(us.length - h, 'squad')} · ${plural(h, 'commander')}</span><i>${F[f].line}</i></span></a>`; }).join('')}</div>
  <h3 class="lab">Hall of records</h3>
  <div class="recs">${recordList().map(([t, u, f]) => `<a class="rec plate" data-fc="${u.f}" href="#unit/${u.id}" style="text-decoration:none"><img src="${rd(u)}" alt=""><span><small>${t}</small><b>${esc(u.name)}</b><span>${f(u)}</span></span></a>`).join('')}</div>
  <h3 class="lab">Instruments</h3>
  <div class="instr">${ins.map(([h, t, d], i) => `<a class="ins plate" href="#${h}"><small>${String(i + 1).padStart(2, '0')}</small><b>${t}</b><span>${d}</span><em>Open</em></a>`).join('')}</div>
  <div class="prov"><span><b>Data</b> game files, build ${esc(D.version.split('\n')[0].split('.').slice(0, 2).join('.'))}, patch ${esc(D.patch)}</span><span><b>Scope</b> skirmish and multiplayer values; campaign values differ</span><span><b>Status</b> unofficial fan reference, not affiliated with the game's makers</span></div>`;
};

/* ---------- roster ---------- */
const SORTS = [['tier', 'Tech order'], ['hp', 'Squad HP'], ['dps', 'Damage per second'], ['secs', 'Cheapest first'], ['hpsec', 'HP per income-second'], ['dpspop', 'Damage per pop'], ['range', 'Range'], ['speed', 'Speed'], ['armour', 'Armour']];
const COLS = [['name', 'Squad'], ['cls', 'Class'], ['req', 'Req', 1], ['pow', 'Power', 1], ['dom', 'Dom', 1], ['pop', 'Pop', 1], ['hp', 'HP', 1], ['armour', 'Armour', 1], ['inv', 'Save %', 1], ['r', 'Ranged DPS', 1], ['m', 'Melee DPS', 1],
  ['range', 'Range', 1], ['speed', 'Speed', 1], ['secs', 'Income-s', 1], ['hpsec', 'HP / income-s', 1], ['dpspop', 'DPS / pop', 1]];
VIEWS.roster = args => {
  if (args[0] && (F[args[0]] || args[0] === 'all')) S.f = args[0];
  setTheme(S.f);
  $('#ros-tools').innerHTML = `${fchips('data-f', S.f)}
    <label class="inl">Class <select id="cls"><option value="all">Any</option>${Object.entries(CLS).map(([k, v]) => `<option value="${k}"${S.cls === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
    <label class="inl"><input type="checkbox" id="heroes"${S.heroes ? ' checked' : ''}> Commanders</label>
    <label class="inl" id="sortwrap">Sort <select id="sort">${SORTS.map(([k, v]) => `<option value="${k}"${S.sort === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
    <span class="sp"></span>
    <input type="search" id="q" placeholder="Filter by name" aria-label="Filter squads by name" value="${esc(S.q)}">
    <span class="seg" id="layout"><button data-layout="cards">Cards</button><button data-layout="table">Table</button></span>`;
  drawRoster();
};
function rosterList() {
  return U.filter(u => (S.f === 'all' || u.f === S.f) && (S.cls === 'all' || u.cls === S.cls) && (S.heroes || !u.hero) && (!S.q || u.search.includes(S.q)));
}
function drawRoster() {
  const list = rosterList(), out = $('#ros-out');
  $('#ros-eye').textContent = `Roster · ${list.length} of ${U.length} squads`;
  $$('#layout button').forEach(b => b.setAttribute('aria-pressed', b.dataset.layout === S.layout));
  $('#sortwrap').hidden = S.layout === 'table';
  if (!list.length) { out.innerHTML = '<p class="note">No squad matches those filters.</p>'; return; }
  if (S.layout === 'table') {
    const { k, dir } = S.tsort, mx = {}; COLS.forEach(c => { if (c[2]) mx[c[0]] = Math.max(1e-9, ...list.map(u => u[c[0]] || 0)); });
    list.sort((a, b) => typeof a[k] === 'string' ? dir * -a[k].localeCompare(b[k]) : dir * ((a[k] || 0) - (b[k] || 0)));
    out.innerHTML = `<table class="data"><thead><tr>${COLS.map(c => `<th class="${c[2] ? 'n' : ''}" data-col="${c[0]}"${k === c[0] ? ` aria-sort="${dir < 0 ? 'descending' : 'ascending'}"` : ''}>${c[1]}</th>`).join('')}</tr></thead><tbody>${list.map(u => `<tr data-fc="${u.f}">${COLS.map(c =>
      c[0] === 'name' ? `<td class="name">${urow(u, null, 'flat')}</td>` : !c[2] ? `<td>${esc(CLS[u[c[0]]] || u[c[0]])}</td>` : `<td class="n"><u style="width:${100 * (u[c[0]] || 0) / mx[c[0]]}%"></u><b>${u[c[0]] ? fmt(u[c[0]]) : '<span style="color:var(--faint)">·</span>'}</b></td>`).join('')}</tr>`).join('')}</tbody></table>
      <p class="note" style="margin-top:10px">Click a column to sort; click it again to flip the order. Income-s is the squad's cost in seconds of base income.</p>`;
    return;
  }
  const s = S.sort;
  if (s !== 'tier') { list.sort((a, b) => (s === 'secs' ? 1 : -1) * (a[s] - b[s])); out.innerHTML = `<div class="grid">${list.map(unitCard).join('')}</div>`; return; }
  out.innerHTML = FK.map(f => { const l = list.filter(u => u.f === f).sort((a, b) => (a.hero - b.hero) || (a.i - b.i)); if (!l.length) return '';
    return `<div data-fc="${f}"><div class="fhead"><img src="${sym(f)}" alt=""><div><h2>${F[f].name}</h2><span>${F[f].res}</span></div><a class="chip" href="#faction/${f}">Faction dossier</a></div><div class="orn"></div><div class="grid">${l.map(unitCard).join('')}</div></div>`; }).join('');
}

/* ---------- faction dossier ---------- */
VIEWS.faction = args => {
  const f = F[args[0]] ? args[0] : 'spm', m = F[f], us = facUnits(f), troops = us.filter(u => !u.hero), heroes = us.filter(u => u.hero); setTheme(f);
  const avg = (arr, k) => arr.reduce((s, u) => s + u[k], 0) / Math.max(1, arr.length), top = (k) => [...troops].sort((a, b) => b[k] - a[k])[0];
  const wf = W && W.factions[f], groups = [];
  troops.forEach(u => { let g = groups.find(x => x.t === u.tl); if (!g) groups.push(g = { t: u.tl, l: [] }); g.l.push(u); });
  if (f === 'ork' || f === 'adm') groups.sort((a, b) => (+a.t.replace(/\D+/g, '') || 0) - (+b.t.replace(/\D+/g, '') || 0));
  const others = FK.filter(k => k !== f);
  const pages = W ? W.pages.filter(p => p.f === f) : [];
  $('#v-faction').innerHTML = `
  <div class="dossier"><div><img class="sym" src="${sym(f)}" alt=""><span class="eyebrow">Faction dossier · ${m.res}</span><h1>${m.name}</h1>
    <p>${wf && wf.lede ? wf.lede : m.line}</p>
    <div class="tools" style="margin:18px 0 0"><a class="btn" href="#roster/${f}">Open in the roster</a>${others.map(o => `<a class="chip" href="#matrix/${f}/${o}">Kill matrix vs ${F[o].name}</a>`).join('')}</div></div>
    <img class="fig" src="img/renders/${m.fig}.webp" alt=""></div>
  <div class="orn"></div>
  <div class="facts three" style="margin-bottom:28px">${[[troops.length, 'squads, plus ' + plural(heroes.length, 'commander')], [fmt(avg(troops, 'hp')), 'average squad HP'], [avg(troops, 'armour').toFixed(1), 'average armour, out of 10'],
    [mmss(avg(troops.filter(u => u.secs), 'secs')), 'of base income buys the average squad'], [esc(top('hp').name), 'toughest squad, ' + fmt(top('hp').hp) + ' HP'], [esc(top('dps').name), 'hardest hitter, ' + fmt(top('dps').dps) + ' damage a second']]
    .map(x => `<div class="fact"><b>${x[0]}</b><span>${x[1]}</span></div>`).join('')}</div>
  ${wf && wf.points.length ? `<h3 class="lab">Doctrine</h3><ul class="doct prose">${wf.points.map(p => `<li>${p}</li>`).join('')}</ul>` : ''}
  <h3 class="lab" style="margin-top:30px">Order of battle</h3>
  <div class="ladder">${groups.map((g, i) => `<div class="rung"><span><b>${String(i + 1).padStart(2, '0')}</b>${esc(g.t)}</span><div>${g.l.map(unitCard).join('')}</div></div>`).join('')}
  <div class="rung"><span><b>${String(groups.length + 1).padStart(2, '0')}</b>Commanders</span><div>${heroes.map(unitCard).join('')}</div></div></div>
  ${pages.length ? `<h3 class="lab" style="margin-top:30px">In the Codex</h3><div class="instr">${pages.map((p, i) => `<a class="ins plate" href="#codex/${p.id}"><small>${String(i + 1).padStart(2, '0')}</small><b>${esc(p.short)}</b><span>${plural(p.toc.filter(t => t.l === 2).length, 'section')}: ${esc(p.toc.filter(t => t.l === 2).slice(0, 3).map(t => t.t).join(', '))}…</span><em>Read</em></a>`).join('')}</div>` : ''}`;
};

/* ---------- compare ---------- */
VIEWS.compare = args => {
  if (args[0]) { const ids = args[0].split(',').filter(id => byId[id]).slice(0, 4); if (ids.length) { S.pins = ids; store.set('pins', ids); } }
  const us = S.pins.map(id => byId[id]), v = $('#v-compare');
  const head = `<div class="ph"><span class="eyebrow">Side by side</span><h1>Compare</h1><p>Up to four squads on the same rows. The diamond marks the best value in each row.</p></div>`;
  if (us.length < 2) { v.innerHTML = head + `<p class="note">Pin at least two squads with the + on a roster card, then come back.</p><p><a class="btn" href="#roster">Open the roster</a></p>`; return; }
  const up = u => Object.entries(u.upkeep).map(([k, x]) => fmt(x) + ' ' + k).join(', ') || 'none';
  const rows = [['Squad HP', 'hp', 1], ['Models', 'models', 0], ['Armour', 'armour', 1], ['Invulnerable save', 'inv', 1, x => x ? x + '%' : 'none'], ['Toughness vs AP 1', 'ehp', 1], ['Ranged DPS', 'r', 1], ['Melee DPS', 'm', 1],
    ['Range', 'range', 1, x => x ? fmt(x) : 'melee'], ['Speed', 'speed', 1], ['Sight', 'vision', 1], ['Population', 'pop', -1], ['Cost, income-seconds', 'secs', -1, x => x ? Math.round(x) : '?'], ['HP per income-second', 'hpsec', 1], ['DPS per pop', 'dpspop', 1], ['Build time', 'build', -1, x => x ? fmt(x) + ' s' : '?']];
  const row = ([label, k, better, f]) => { const vals = us.map(u => u[k] || 0), mx = Math.max(...vals), best = better > 0 ? mx : better < 0 ? Math.min(...vals.filter(x => x > 0)) : null, uniq = new Set(vals).size > 1;
    return `<div class="row"><span>${label}</span>${us.map((u, i) => `<b data-fc="${u.f}" class="${uniq && best != null && vals[i] === best ? 'best' : ''}"><i>${f ? f(vals[i]) : fmt(vals[i])}</i><small><u style="width:${mx ? 100 * vals[i] / mx : 0}%"></u></small></b>`).join('')}</div>`; };
  v.innerHTML = head + `<div class="cmp" style="--n:${us.length}">
    <div class="row head"><span></span>${us.map(u => `<div data-fc="${u.f}"><a href="#unit/${u.id}" style="align-self:center"><img src="${rd(u)}" alt=""></a><b>${esc(u.name)}</b>${costHtml(u)}<span class="note">${F[u.f].name} · ${esc(u.hero ? 'Commander' : u.tl)}</span><button class="chip" data-pin="${u.id}">Remove</button></div>`).join('')}</div>
    ${rows.map(row).join('')}
    <div class="row"><span>Class</span>${us.map(u => `<b style="font-size:15px">${CLS[u.cls] || u.cls}${u.meleeSpec ? ' · melee specialist' : ''}${u.flying ? ' · flying' : ''}</b>`).join('')}</div>
    <div class="row"><span>Upkeep a minute</span>${us.map(u => `<b style="font-size:15px">${up(u)}</b>`).join('')}</div>
    <div class="row"><span>Main weapons</span>${us.map(u => `<b style="font:400 13.5px var(--body)">${u.weapons.filter(w => w.sus).map(w => `${esc(w.name)}${w.n > 1 ? ' ×' + w.n : ''} <span style="color:var(--dim)">AP ${w.ap}</span>`).join('<br>') || 'none'}</b>`).join('')}</div>
  </div>
  <h3 class="lab" style="margin-top:30px">Head to head</h3>
  <div class="tw"><table style="width:auto"><tr><th>Attacker ↓ kills →</th>${us.map(u => `<th class="n">${esc(u.name)}</th>`).join('')}</tr>${us.map(a => `<tr><td><b>${esc(a.name)}</b></td>${us.map(b => a === b ? '<td class="n" style="color:var(--faint)">·</td>' : (() => { const t = ttk(a, b, 'best'), back = ttk(b, a, 'best'); return `<td class="n"><a href="#duel/${a.id}/${b.id}" style="color:var(--${t < back ? 'good' : t > back ? 'bad' : 'dim'});text-decoration:none">${mmss(t)}</a></td>`; })()).join('')}</tr>`).join('')}</table></div>
  <p class="note" style="margin-top:8px">Time for the row squad to kill the column squad, each using its better attack. Green means the row squad wins that duel. Click a time to open the fight.</p>`;
};

/* ---------- unit datasheet ---------- */
const mv = u => `<unit-model model="${u.mdl}" data-src="models/${u.mdl}.glb?v=${D.mv}" controls><div class="stage"><span class="ring"></span><span class="cap">Hololith · drag to turn · scroll to zoom</span><model-viewer poster="${rd(u)}" alt="3D model of ${esc(u.name)}" rotation-per-second="24deg" camera-controls interaction-prompt="none" environment-image="vendor/studio.hdr" tone-mapping="neutral" shadow-intensity="1" shadow-softness="0.8" exposure="1.2" field-of-view="28deg" camera-orbit="30deg 78deg 110%" loading="eager"><img slot="poster" src="${rd(u)}" alt="" style="width:100%;height:100%;object-fit:contain;padding:8% 14%"></model-viewer></div></unit-model>`;
function penChart(u) {
  const dummy = a => ({ armour: a, inv: 0, cls: 'Infantry', big: false, meleeSpec: false, hp: 1 });
  const rows = [...Array(11).keys()].map(a => [eff(u, dummy(a), 'R'), eff(u, dummy(a), 'M')]), mx = Math.max(1e-9, ...rows.flat()), both = u.r > 0 && u.m > 0;
  return `<div class="pen">${rows.map(([r, m], a) => { const best = Math.max(r, m); return `<div title="Armour ${a}: ${u.r ? fmt(r) + ' ranged' : ''}${both ? ', ' : ''}${u.m ? fmt(m) + ' melee' : ''} DPS"><em style="bottom:calc(${88 * best / mx}% + 22px)">${fmt(best)}</em><span>${u.r ? `<u style="height:${100 * r / mx}%"></u>` : ''}${u.m ? `<u style="height:${100 * m / mx}%;${u.r ? '' : 'background:var(--fc);opacity:1'}"></u>` : ''}</span><small>${a}</small></div>`; }).join('')}</div>
    <div class="legend" style="margin-top:6px">${both ? '<span><i></i>Ranged</span><span><i style="background:var(--bone);opacity:.55"></i>Melee</span>' : ''}<span>Squad damage a second against an infantry target of each armour value, no save.</span></div>`;
}
function openUnit(u) {
  const d = $('#sheet');
  if (d.open && d.dataset.unit === u.id) return;
  d.dataset.unit = u.id; d.dataset.fc = u.f;
  const others = U.filter(o => o.id !== u.id && !o.hero);
  const kills = others.map(o => [o, ttk(u, o, 'best')]).sort((a, b) => a[1] - b[1]).slice(0, 6);
  const threats = others.map(o => [o, ttk(o, u, 'best') * Math.max(o.secs, 1)]).sort((a, b) => a[1] - b[1]).slice(0, 6).map(([o]) => [o, ttk(o, u, 'best')]);
  const wrow = w => `<tr class="${w.sus ? '' : 'off'}"><td>${esc(w.name)}${w.n > 1 ? ' ×' + w.n : ''}</td><td>${w.mode === 'R' ? 'Ranged' : 'Melee'}</td><td class="n">${w.sus ? fmt(w.dps) : (w.unit === 'per shot' && w.dmg ? fmt(w.dmg) + ' a shot' : (w.aoe ? fmt(w.aoe) + ' area' : 'ability'))}</td><td class="n">${w.ap}</td><td class="n">${w.mode === 'R' ? ((w.hit ?? 1) === (w.hitB ?? 1) ? Math.round((w.hit ?? 1) * 100) + '%' : Math.round(w.hit * 100) + '% / ' + Math.round(w.hitB * 100) + '%') : ''}</td><td>${Object.entries(w.eff).filter(([, v]) => v !== 1).map(([k, v]) => '×' + v + ' ' + (CLS[k] || k).toLowerCase()).join(', ') || ''}</td></tr>`;
  const up = Object.entries(u.upkeep).map(([k, v]) => fmt(v) + ' ' + k).join(', ');
  const stat = (label, val, k, pct) => `<div class="stat"><small>${label}</small><b class="${String(val).length > 7 ? 'sm' : ''}">${val}</b>${k && u[k] ? `<em class="${u.rank[k] <= 3 ? 'top' : ''}" title="Rank among all ${U.length} squads">#${u.rank[k]}</em>` : ''}${pct != null ? `<i><u style="width:${Math.min(100, 100 * pct)}%"></u></i>` : ''}</div>`;
  const fl = facUnits(u.f), fi = fl.indexOf(u), prev = fl[(fi - 1 + fl.length) % fl.length], next = fl[(fi + 1) % fl.length], foe = S.b !== u ? S.b : S.a, pinned = S.pins.includes(u.id);
  d.innerHTML = `<div class="sh-x"><a href="#unit/${prev.id}" title="Previous: ${esc(prev.name)} (←)" aria-label="Previous squad">‹</a><a href="#unit/${next.id}" title="Next: ${esc(next.name)} (→)" aria-label="Next squad">›</a><button data-close aria-label="Close">×</button></div>
  <div class="sh">
   <div class="sh-side">${mv(u)}</div>
   <div class="sh-main">
    <div class="sh-title"><img src="${sym(u.f)}" alt=""><div><span class="eyebrow">${F[u.f].name} · ${esc(u.hero ? 'Commander' : u.tl)}</span><h2>${esc(u.name)}</h2>
      <p>${esc(u.alias ? u.alias + ' · ' : '')}${u.buildNote ? 'Build time ' + esc(u.buildNote) + (/^[\d.]+$/.test(u.buildNote) ? ' s' : '') : ''}${up ? ' · upkeep ' + up + ' a minute' : ''}${u.costNote ? ' · ' + esc(u.costNote) : ''}</p>
      <div style="display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;margin-top:8px">${costHtml(u)}<span><span class="tag f">${CLS[u.cls] || u.cls}</span>${u.role ? ` <span class="tag">${esc(u.role.replace(/([a-z])([A-Z])/g, '$1 $2'))}</span>` : ''}${u.meleeSpec ? ' <span class="tag" title="Takes 30% less melee damage">Melee specialist</span>' : ''}${u.flying ? ' <span class="tag">Flying</span>' : ''}${u.stealth ? ' <span class="tag">Stealth</span>' : ''}</span></div></div></div>
    <div class="stats">${stat('Squad HP', fmt(u.hp), 'hp', u.hp / U.max.hp)}${stat('Models', fmt(u.models))}${stat('Armour', u.armour, 'armour', u.armour / 10)}${stat('Invuln save', u.inv ? u.inv + '%' : 'none', null, u.inv / 100)}
      ${stat('Ranged DPS', u.r ? fmt(u.r) : 'none', 'r', u.r / U.max.dps)}${stat('Melee DPS', u.m ? fmt(u.m) : 'none', 'm', u.m / U.max.dps)}${stat('Range', u.range ? fmt(u.range) : 'melee', 'range', u.range / U.max.range)}${stat('Speed', fmt(u.speed), 'speed', u.speed / U.max.speed)}
      ${stat('Toughness', fmt(u.ehp), 'ehp', u.ehp / U.max.ehp)}${stat('Income-seconds', u.secs ? Math.round(u.secs) : '?', null, u.secs / U.max.secs)}${stat('Sight', fmt(u.vision))}${stat('Veterancy XP', u.vet.join(' / '))}</div>
    <div><h3 class="lab">Weapons</h3><div class="tw"><table><tr><th>Weapon</th><th>Type</th><th class="n">Squad DPS</th><th class="n">AP</th><th class="n" title="Chance to hit infantry / vehicles, walkers and bikes">Hits</th><th>Against classes</th></tr>${u.weapons.map(wrow).join('')}</table></div>
      <p class="note" style="margin:6px 0 0">Greyed rows are abilities, charges or alternate fire modes and are not counted in sustained damage.${u.dpsNote ? ' Wiki note on damage: ' + esc(u.dpsNote) : ''}</p></div>
    ${u.dps ? `<div><h3 class="lab">Damage against armour</h3>${penChart(u)}</div>` : ''}
    ${u.upgrades.length ? `<div><h3 class="lab">Upgrades</h3><div class="tw"><table><tr><th>Upgrade</th><th>Slot</th><th>Cost</th><th class="n">Time</th></tr>${u.upgrades.map(g => `<tr><td>${esc(g.name)}</td><td>${esc(g.slot)}</td><td>${Object.entries(g.cost).map(([k, v]) => fmt(v) + ' ' + k).join(', ') || 'free'}</td><td class="n">${fmt(g.time)} s</td></tr>`).join('')}</table></div></div>` : ''}
    <div class="two"><div><h3 class="lab">Kills these fastest</h3>${kills.map(([o, t]) => urow(o, mmss(t))).join('')}</div><div><h3 class="lab">Cheap answers to it</h3>${threats.map(([o, t]) => urow(o, mmss(t))).join('')}</div></div>
    <div class="sh-foot"><a class="btn" href="#duel/${u.id}/${foe.id}">Open in the duel</a><button class="btn ghost" data-pin="${u.id}" aria-pressed="${pinned}">${pinned ? 'Pinned for comparison' : 'Pin to compare'}</button><a class="btn ghost" href="#faction/${u.f}">${F[u.f].name} dossier</a>${W ? `<a class="btn ghost" href="#codex/factions-${F[u.f].wiki}-${u.hero ? 'commanders' : 'units'}">Codex entry</a>` : ''}</div>
   </div></div>`;
  if (!d.open) d.showModal(); d.scrollTop = 0;
}
