/* Field Manual V3: home, roster, faction dossier, the squad page with its loadout builder, the upgrade browser and compare. */
'use strict';

/* ---------- home ---------- */
function recordList() {
  const vs = U.map(u => cur(u)), troops = vs.filter(v => !v.hero), top = (arr, k, dir = -1) => [...arr].sort((a, b) => dir * (a[k] - b[k]))[0];
  return [
    ['Toughest', top(vs, 'hp'), v => fmt(v.hp) + ' HP'],
    ['Hits hardest', top(vs, 'dps'), v => fmt(v.dps) + ' damage a second'],
    ['Longest reach', top(vs, 'range'), v => 'range ' + fmt(v.range)],
    ['Fastest', top(vs, 'speed'), v => 'speed ' + fmt(v.speed)],
    ['Most HP for the price', top(troops.filter(v => v.secs), 'hpsec'), v => fmt(v.hpsec) + ' HP per income-second'],
    ['Most damage per pop', top(troops, 'dpspop'), v => fmt(v.dpspop) + ' DPS per pop'],
  ];
}
// The squad whose best kit changes it the most, for the front page example.
function showcase() {
  const u = byId.unit_ork_shootaboy_shoota_default || U[0];
  return [stock(u), view(u, bestLo(u))];
}
VIEWS.home = () => {
  const v = $('#v-home');
  const nUp = Object.keys(upgOwners()).length, nRes = Object.keys(D.research).length, nMaps = MX ? MX.length : D.maps.length;
  const [s0, s1] = showcase();
  const ins = [['duel', 'Duel', 'Two squads with the kit you choose, and who is left standing.'], ['matrix', 'Kill matrix', 'One whole army against another, stock or fully kitted.'],
    ['charts', 'Charts', 'Cost against toughness, damage, range and speed.'], ['economy', 'Economy', 'Click what you hold, read your income and the best next buy.'],
    ['maps', 'Maps', `${nMaps} battlefields from above.`], ['rules', 'Rules of thumb', 'Armour against AP, hit chances and the constants worth memorising.'],
    ['codex', 'Codex', 'The written reference on mechanics and factions.'], ['play', 'Play', 'Build orders and counters for the match you are in.']];
  v.innerHTML = `
  <div class="home-hero">
    <span class="eyebrow">Patch ${esc(D.patch)} · skirmish and multiplayer values</span>
    <h1>Dawn of War <em>IV</em><small>Field Manual</small></h1>
    <p>Every squad with every upgrade it can take. Pick wargear, squad size, veterancy and research and watch the real numbers change: ${U.length} squads, ${nUp} upgrades, ${nRes} research items.</p>
    <div class="cta"><a class="btn" href="#roster">Open the roster</a><a class="btn ghost" href="#upgrades">Browse upgrades</a><button class="btn ghost" data-pal>Search</button></div>
  </div>
  <a class="home-demo panel" data-fc="${s0.f}" href="#unit/${s0.id}/${s1.enc}">
    <img class="fig" src="${rd(s0.u)}" alt="">
    <div><span class="eyebrow">Why upgrades matter</span><b>${esc(s0.name)}, stock against fully kitted</b>
      <div class="demo-kit">${s1.lo.p.map(p => `<span title="${esc(D.upgrades[p].n)}">${icoHtml(D.upgrades[p].i, 'sm')}</span>`).join('')}</div>
      <div class="demo-rows">${[['Squad HP', 'hp'], ['Ranged DPS', 'r'], ['Melee DPS', 'm'], ['Models', 'models']].map(([l, k]) => `<span>${l}</span><i>${fmt(s0[k])}</i><em>→ ${fmt(s1[k])}</em>`).join('')}
        <span>Cost</span><i>${costHtml(s0.total)}</i><em>→ ${costHtml(s1.total)}</em></div>
      <small>Open it and try the upgrades yourself</small></div></a>
  <h3 class="lab">Choose an army</h3>
  <div class="gates">${FK.map(f => { const us = facUnits(f), h = us.filter(u => u.hero).length; return `
    <a class="gate" data-fc="${f}" href="#faction/${f}">
      <img class="fig" src="img/renders/${F[f].fig}.webp" alt=""><img class="sym" src="${sym(f)}" alt="">
      <span class="txt"><b>${F[f].name}</b><span>${plural(us.length - h, 'squad')} · ${plural(h, 'commander')}</span></span></a>`; }).join('')}</div>
  <h3 class="lab">Records <small>${S.kit === 'stock' ? 'stock squads' : S.kit === 'best' ? 'with best kit' : 'with your kits'}</small></h3>
  <div class="tools">${kitSeg()}</div>
  <div class="recs">${recordList().map(([t, x, f]) => `<a class="rec" data-fc="${x.f}" href="#unit/${x.id}${x.enc ? '/' + x.enc : ''}"><img src="${rd(x.u)}" alt=""><span><small>${t}</small><b>${esc(x.name)}</b><span>${f(x)}</span></span></a>`).join('')}</div>
  <h3 class="lab">Tools</h3>
  <div class="instr">${ins.map(([h, t, d]) => `<a class="ins" href="#${h}"><b>${t}</b><span>${d}</span></a>`).join('')}</div>
  <p class="note prov">Data read from the game files, build ${esc(D.version.split('.').slice(0, 2).join('.'))}, patch ${esc(D.patch)}. Skirmish and multiplayer values; campaign values differ. Unofficial fan reference, not affiliated with the game's makers.</p>`;
};

/* ---------- roster ---------- */
const SORTS = [['tier', 'Tech order'], ['hp', 'Squad HP'], ['dps', 'Damage per second'], ['secs', 'Cheapest first'], ['hpsec', 'HP per income-second'], ['dpspop', 'Damage per pop'], ['range', 'Range'], ['speed', 'Speed'], ['armour', 'Armour']];
const COLS = [['name', 'Squad'], ['cls', 'Class'], ['req', 'Req', 1], ['pow', 'Power', 1], ['dom', 'Dom', 1], ['pop', 'Pop', 1], ['hp', 'HP', 1], ['armour', 'Armour', 1], ['inv', 'Save %', 1], ['r', 'Ranged DPS', 1], ['m', 'Melee DPS', 1],
  ['range', 'Range', 1], ['speed', 'Speed', 1], ['secs', 'Income-s', 1], ['hpsec', 'HP / income-s', 1], ['dpspop', 'DPS / pop', 1]];
VIEWS.roster = args => {
  if (args[0] && (F[args[0]] || args[0] === 'all')) S.f = args[0];
  setTheme(S.f);
  const clsUsed = [...new Set(U.map(u => stock(u).cls))];
  $('#v-roster').innerHTML = `${pageHead('<span id="ros-eye">Roster</span>', 'The Roster', 'Every squad and commander. Open one to fit its upgrades and see what they do. The switch below shows the whole roster stock, with its best kit, or with the kits you saved.')}
    <div class="tools">${fchips('data-f', S.f)}</div>
    <div class="tools">${kitSeg()}
      <label class="inl">Class <select id="cls"><option value="all">Any</option>${clsUsed.map(k => `<option value="${k}"${S.cls === k ? ' selected' : ''}>${CLS[k] || k}</option>`).join('')}</select></label>
      <label class="inl"><input type="checkbox" id="heroes"${S.heroes ? ' checked' : ''}> Commanders</label>
      <label class="inl" id="sortwrap">Sort <select id="sort">${SORTS.map(([k, v]) => `<option value="${k}"${S.sort === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
      <span class="sp"></span>
      <input type="search" id="q" placeholder="Filter by name" aria-label="Filter squads by name" value="${esc(S.q)}">
      <span class="seg" id="layout"><button data-layout="cards">Cards</button><button data-layout="table">Table</button></span></div>
    <div id="ros-out"></div>`;
  drawRoster();
};
function rosterList() {
  return U.filter(u => (S.f === 'all' || u.f === S.f) && (S.cls === 'all' || stock(u).cls === S.cls) && (S.heroes || !u.hero) && (!S.q || u.search.includes(S.q)));
}
function drawRoster() {
  const list = rosterList(), out = $('#ros-out'); if (!out) return;
  $('#ros-eye').textContent = `Roster · ${list.length} of ${U.length} squads`;
  $$('#layout button').forEach(b => b.setAttribute('aria-pressed', b.dataset.layout === S.layout));
  $('#sortwrap').hidden = S.layout === 'table';
  if (!list.length) { out.innerHTML = '<p class="note">No squad matches those filters.</p>'; return; }
  const val = (u, k) => k === 'name' ? u.name : ['req', 'pow', 'dom'].includes(k) ? cur(u).total[k] : cur(u)[k];
  if (S.layout === 'table') {
    const { k, dir } = S.tsort, mx = {}; COLS.forEach(c => { if (c[2]) mx[c[0]] = Math.max(1e-9, ...list.map(u => val(u, c[0]) || 0)); });
    list.sort((a, b) => typeof val(a, k) === 'string' ? dir * -val(a, k).localeCompare(val(b, k)) : dir * ((val(a, k) || 0) - (val(b, k) || 0)));
    out.innerHTML = `<div class="tw"><table class="data"><thead><tr>${COLS.map(c => `<th class="${c[2] ? 'n' : ''}" data-col="${c[0]}"${k === c[0] ? ` aria-sort="${dir < 0 ? 'descending' : 'ascending'}"` : ''}>${c[1]}</th>`).join('')}</tr></thead><tbody>${list.map(u => `<tr data-fc="${u.f}">${COLS.map(c =>
      c[0] === 'name' ? `<td class="name">${urow(u, null, 'flat', cur(u).enc)}</td>` : !c[2] ? `<td>${esc(CLS[val(u, c[0])] || val(u, c[0]))}</td>` : `<td class="n"><u style="width:${100 * (val(u, c[0]) || 0) / mx[c[0]]}%"></u><b>${val(u, c[0]) ? fmt(val(u, c[0])) : '<span class="nil">·</span>'}</b></td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <p class="note" style="margin-top:10px">Tap a column to sort; tap it again to flip the order. Income-s is the squad's cost in seconds of base income, upgrades included.</p>`;
    return;
  }
  const s = S.sort;
  if (s !== 'tier') { list.sort((a, b) => (s === 'secs' ? 1 : -1) * (cur(a)[s] - cur(b)[s])); out.innerHTML = `<div class="grid">${list.map(unitCard).join('')}</div>`; return; }
  out.innerHTML = FK.map(f => { const l = list.filter(u => u.f === f).sort((a, b) => (a.hero - b.hero) || (a.i - b.i)); if (!l.length) return '';
    return `<div data-fc="${f}"><div class="fhead"><img src="${sym(f)}" alt=""><div><h2>${F[f].name}</h2><span>${F[f].res}</span></div><a class="chip" href="#faction/${f}">Dossier</a></div><div class="grid">${l.map(unitCard).join('')}</div></div>`; }).join('');
}

/* ---------- faction dossier ---------- */
VIEWS.faction = args => {
  const f = F[args[0]] ? args[0] : 'spm', m = F[f], us = facUnits(f), troops = us.filter(u => !u.hero), heroes = us.filter(u => u.hero); setTheme(f);
  const vs = troops.map(u => cur(u)), avg = k => vs.reduce((s, v) => s + v[k], 0) / Math.max(1, vs.length), top = k => [...vs].sort((a, b) => b[k] - a[k])[0];
  const wf = W && W.factions[f], groups = [];
  troops.forEach(u => { let g = groups.find(x => x.t === u.tl); if (!g) groups.push(g = { t: u.tl, l: [] }); g.l.push(u); });
  if (f === 'ork' || f === 'adm') groups.sort((a, b) => (+a.t.replace(/\D+/g, '') || 0) - (+b.t.replace(/\D+/g, '') || 0));
  const others = FK.filter(k => k !== f), pages = W ? W.pages.filter(p => p.f === f) : [];
  const res = Object.entries(D.research).filter(([, r]) => r.f === f);
  const nUp = Object.entries(upgOwners()).filter(([, o]) => o[0].u.f === f && !o.every(x => x.pre)).length;
  $('#v-faction').innerHTML = `
  <div class="tools">${fchips('data-fac', f, false)}</div>
  <div class="fac-head" data-fc="${f}"><img class="fig" src="img/renders/${m.fig}.webp" alt=""><div><img class="sym" src="${sym(f)}" alt=""><span class="eyebrow">Faction dossier · ${m.res}</span><h1>${m.name}</h1>
    <p>${wf && wf.lede && wf.lede.length > 80 ? wf.lede : m.line}</p></div></div>
  <div class="tools" style="margin-top:14px"><a class="btn sm" href="#roster/${f}">Roster</a><a class="btn sm ghost" href="#upgrades/wargear/${f}">${nUp} upgrades</a><a class="btn sm ghost" href="#upgrades/research/${f}">${res.length} research</a></div>
  <div class="tools"><span class="chips">${others.map(o => `<a class="chip" data-fc="${o}" href="#matrix/${f}/${o}"><img src="${sym(o)}" alt=""><span>Matrix vs ${F[o].short}</span></a>`).join('')}</span></div>
  <div class="tools">${kitSeg()}</div>
  <div class="facts three">${[[troops.length, 'squads, plus ' + plural(heroes.length, 'commander')], [fmt(avg('hp')), 'average squad HP'], [avg('armour').toFixed(1), 'average armour, out of 10'],
    [mmss(avg('secs')), 'of base income buys the average squad'], [esc(top('hp').name), 'toughest squad, ' + fmt(top('hp').hp) + ' HP'], [esc(top('dps').name), 'hardest hitter, ' + fmt(top('dps').dps) + ' damage a second']]
    .map(x => `<div class="fact"><b>${x[0]}</b><span>${x[1]}</span></div>`).join('')}</div>
  ${wf && wf.points.length ? `<h3 class="lab">Doctrine</h3><ul class="doct">${wf.points.map(p => p.split(/<[uo]l/)[0].trim()).filter(Boolean).slice(0, 4).map(p => `<li>${p}</li>`).join('')}</ul>` : ''}
  <h3 class="lab">Order of battle</h3>
  <div class="ladder">${groups.map(g => `<div class="rung"><h4>${esc(g.t)}</h4><div class="grid">${g.l.map(unitCard).join('')}</div></div>`).join('')}
  <div class="rung"><h4>Commanders</h4><div class="grid">${heroes.map(unitCard).join('')}</div></div></div>
  <h3 class="lab">Research <small>${res.length} items · time only, no resource cost</small></h3>
  <div class="reslist">${res.slice(0, 8).map(([id, r]) => resCard(id, r)).join('')}</div>
  ${res.length > 8 ? `<p style="margin-top:10px"><a class="btn sm ghost" href="#upgrades/research/${f}">All ${res.length} research items</a></p>` : ''}
  ${pages.length ? `<h3 class="lab">In the Codex</h3><div class="instr">${pages.map(p => `<a class="ins" href="#codex/${p.id}"><b>${esc(p.short)}</b><span>${plural(p.toc.filter(t => t.l === 2).length, 'section')}: ${esc(p.toc.filter(t => t.l === 2).slice(0, 3).map(t => t.t).join(', '))}…</span></a>`).join('')}</div>` : ''}`;
};
const lines = s => esc(s || '').split('\n').map(l => l.replace(/^[•·]\s*/, '')).filter(Boolean);
function resCard(id, r, on, attr = '') {
  return `<div class="res${on ? ' on' : ''}" ${attr}>${icoHtml(r.i, 'sm')}<div><b>${esc(r.n)}</b><span class="meta">${fmt(r.t)}s${r.at.length ? ' · ' + esc(r.at[0]) : ''}${r.req.length ? ' · needs ' + esc(r.req.join(', ')) : ''}</span>
    ${r.lines.length ? `<span class="fxl">${r.lines.map(esc).join(' · ')}</span>` : `<span class="desc">${lines(r.d).join(' ')}</span>`}</div></div>`;
}

/* ---------- squad page ---------- */
let UP = { u: null, lo: null, focus: null };
const mv = u => `<unit-model model="${u.mdl}" data-src="models/${u.mdl}.glb?v=${D.mv}" controls><div class="stage"><model-viewer poster="${rd(u)}" alt="3D model of ${esc(u.name)}" rotation-per-second="24deg" camera-controls interaction-prompt="none" environment-image="vendor/studio.hdr" tone-mapping="neutral" shadow-intensity="1" shadow-softness="0.8" exposure="1.2" field-of-view="28deg" camera-orbit="30deg 78deg 110%" loading="eager"><img slot="poster" src="${rd(u)}" alt="" style="width:100%;height:100%;object-fit:contain;padding:8% 14%"></model-viewer></div></unit-model>`;
const sameLo = (a, b) => Engine.encode(a) === Engine.encode(b);
function unitStep(d) { const fl = facUnits(UP.u.f), n = fl[(fl.indexOf(UP.u) + d + fl.length) % fl.length]; location.hash = '#unit/' + n.id; }

VIEWS.unit = args => {
  const u = byId[args[0]]; if (!u) { location.hash = '#roster'; return; }
  let lo, focus = null;
  if (args[1] && args[1][0] === '~') { focus = args[1].slice(1); lo = loWith(u, focus); }
  else lo = args[1] ? Engine.decode(u.id, args[1]) : kitLo(u);
  const fresh = UP.u !== u || !$('#up-dyn');
  UP = { u, lo, focus }; setTheme(u.f);
  if (fresh) {
    const fl = facUnits(u.f), fi = fl.indexOf(u), prev = fl[(fi - 1 + fl.length) % fl.length], next = fl[(fi + 1) % fl.length];
    $('#v-unit').innerHTML = `<div class="up" data-fc="${u.f}">
      <div class="up-nav"><a class="chip" href="${S.lastView && !S.lastView.startsWith('#unit') ? S.lastView : '#roster'}">‹ Back</a><span class="sp"></span><a class="chip" href="#unit/${prev.id}" title="Previous: ${esc(prev.name)}">‹ <span>${esc(prev.name)}</span></a><a class="chip" href="#unit/${next.id}" title="Next: ${esc(next.name)}"><span>${esc(next.name)}</span> ›</a></div>
      <div class="up-grid"><div class="up-side">${u.mdl ? mv(u) : `<div class="stage"><img src="${sq(u)}" alt=""></div>`}</div><div class="up-main" id="up-dyn"></div></div></div>`;
  }
  drawUnit();
  if (focus) requestAnimationFrame(() => { const el = $(`[data-opt="${CSS.escape(focus)}"]`); if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('flash'); } });
  return fresh ? undefined : 'keep';
};
// stock plus one upgrade (following a conversion if another form of the squad offers it)
function loWith(u, id) {
  let st = stock(u);
  const find = s => { for (let si = 0; si < s.slots.length; si++) if (s.slots[si].opts.some(o => o.u === id)) return si; return -1; };
  let si = find(st);
  if (si < 0) for (let i = 0; i < st.slots.length && si < 0; i++) for (const o of st.slots[i].opts) if (Engine.isConvert(o.u)) { const s2 = view(u, Engine.toggle(st, i, o.u)); if (find(s2) >= 0) { st = s2; si = find(s2); break; } }
  if (si < 0) return st.lo;
  const lo = Engine.toggle(st, si, id), o = view(u, lo).slots[si] && view(u, lo).slots[si].opts.find(o => o.u === id);
  if (o && o.vet) lo.v = Math.max(lo.v, o.vet);
  return lo;
}
function setLo(lo, save) {
  UP.lo = lo; const v = view(UP.u, lo);
  if (save) saveMine(UP.u, v.lo);
  history.replaceState(null, '', `#unit/${UP.u.id}${v.enc ? '/' + v.enc : ''}`);
  drawUnit();
}
const DELTA = [['hp', 'HP', 0], ['r', 'ranged DPS', 1], ['m', 'melee DPS', 1], ['range', 'range', 0], ['armour', 'armour', 0], ['inv', '% save', 0], ['speed', 'speed', 1], ['models', 'models', 0]];
// What changes between two resolved squads, as chips.
function deltaChips(a, b, o = {}) {
  const out = [];
  for (const [k, label, d] of DELTA) { const x = (b[k] || 0) - (a[k] || 0); if (Math.abs(x) > (d ? .05 : .5)) out.push(`<span class="d ${x > 0 ? 'up' : 'down'}">${signed(x, d)} ${label}</span>`); }
  const ia = new Map(a.weapons.map(w => [w.id, w])), ib = new Map(b.weapons.map(w => [w.id, w]));
  if (!o.noWeapons) {
    for (const w of b.weapons) if (!ia.has(w.id) && (w.t === 'R' || w.t === 'M') && w.sus) out.push(`<span class="d new" title="Weapon added">+ ${esc(w.name)}${w.n > 1 ? ' ×' + w.n : ''} · AP ${w.ap}${w.t === 'R' && w.range ? ' · range ' + fmt(w.range) : ''}</span>`);
    for (const w of a.weapons) if (!ib.has(w.id) && (w.t === 'R' || w.t === 'M') && w.sus && (Math.abs(b.r - a.r) > .05 || Math.abs(b.m - a.m) > .05)) out.push(`<span class="d gone" title="Weapon removed">− ${esc(w.name)}${w.n > 1 ? ' ×' + w.n : ''}</span>`);
  }
  for (const k of ['all', 'R', 'M']) { const x = b.taken[k] - a.taken[k]; if (Math.abs(x) > .001) out.push(`<span class="d ${x < 0 ? 'up' : 'down'}">${signed(x * 100, 0)}% ${k === 'all' ? '' : k === 'R' ? 'ranged ' : 'melee '}damage taken</span>`); }
  return out;
}
const vetIcon = n => `<img class="vi" src="${hud('SimpleVeterancy_' + Math.max(1, Math.min(10, n)))}" alt="">`;
function abilMeta(a) {
  const p = [a.x === 'active' ? 'Active' : 'Passive'];
  if (a.cd) p.push(`${fmt(a.cd)}s cooldown`); if (a.dur) p.push(`lasts ${fmt(a.dur)}s`); if (a.rng) p.push(`range ${fmt(a.rng)}`); if (a.rad && a.rad < 400) p.push(`radius ${fmt(a.rad)}`);
  return p.join(' · ');
}
// ---- the wargear panel: slots as the game presents them ----
const KIND_LABEL = { equip: 'Equip', choose: 'Choose one', multi: 'Pick', addon: 'Add-on' };
const kindRule = v => v.kind === 'equip' ? 'one is always fitted · swap at any time by paying for the other'
  : v.kind === 'choose' ? (v.removable ? 'only one at a time · can be changed later' : 'only one · buying it locks the others out')
  : v.kind === 'multi' ? `any ${v.cap} of these ${v.items.length} · ${v.used} of ${v.cap} used`
  : v.removable ? 'optional · can be removed' : 'optional · one-time purchase';
const slotViews = st => st.slots.map((s, si) => Engine.slotView(st, si));
const stdName = st => { const w = [...stock(st.u).weapons].filter(x => x.sus).sort((a, b) => (b.t === 'R') - (a.t === 'R') || b.n - a.n)[0]; return w ? w.name : 'Standard issue'; };
// A loadout that already has the veterancy and research an option needs, so its chips show the upgrade alone.
const withNeeds = (st, o) => !o || (!o.vet && !o.res) ? st : view(st.u, { ...st.lo, v: Math.max(st.lo.v, o.vet || 0), r: [...new Set([...st.lo.r, ...(o.res || [])])] });
// The row of square buttons, grouped the way the in-game wargear bar groups them. attr(si, id) gives each button its data attribute.
function kitStrip(st, attr) {
  const vs = slotViews(st).filter(v => v.kind !== 'fixed'); if (!vs.length) return '';
  return `<div class="hud">${vs.map(v => `<div class="hud-g ${v.kind}"><small>${slotName(v.s.tag)}${v.kind === 'multi' ? ` ${v.used}/${v.cap}` : ''}</small><div class="hud-t">${v.items.map((it, i) => {
    const up = it.id && D.upgrades[it.id], nm = up ? up.n : stdName(st);
    return `${i && (v.kind === 'equip' || v.kind === 'choose') ? '<i class="or">or</i>' : ''}<button class="tile${it.def ? ' def' : ''}" ${attr(v.si, it.id || '')} aria-pressed="${it.on}"${it.lock ? ' disabled' : ''} title="${esc(nm)}${it.def ? ' (as built)' : ''}${it.o && it.o.vet ? ' · veterancy ' + it.o.vet : ''}${it.lock ? ' · both slots are used' : ''}">${up ? icoHtml(up.i, 'sm') : `<span class="ico sm"><img src="${sq(st.u)}" alt=""></span>`}${it.o && it.o.vet ? `<em>${it.o.vet}</em>` : ''}</button>`; }).join('')}</div></div>`).join('')}</div>`;
}
// One option as a card. v: its slot view; it: the item; mode 'pick' (button) or 'link'.
function optCard(u, st, v, it, mode = 'pick') {
  const id = it.id, up = id && D.upgrades[id], o = it.o || {}, radio = v.kind === 'equip' || v.kind === 'choose';
  if (!up) {      // the weapon the squad is built with
    return `<button class="opt def" data-opt="" data-si="${v.si}" aria-pressed="${it.on}"><span class="ico"><img src="${sq(u)}" alt=""></span><span class="o-main"><b>${esc(stdName(st))}</b>
      <span class="o-meta"><span class="tag f">As built</span><span class="cost"><span class="free">no cost</span></span></span><span class="o-desc">The weapons the squad arrives with.</span></span><span class="o-check r" aria-hidden="true"></span></button>`;
  }
  let chips = [];
  if (!(it.def && it.on)) {
    if (it.on) { const defIt = v.items.find(x => x.def), other = v.kind === 'equip' ? (defIt ? view(u, Engine.toggle(st, v.si, defIt.id)) : null) : view(u, Engine.toggle(st, v.si, id)); if (other) chips = deltaChips(other, st); }
    else if (!it.lock) chips = deltaChips(withNeeds(st, o), view(u, Engine.toggle(st, v.si, id)));
  }
  const abil = up.ab.map(a => D.abilities[a]);
  const vetShort = o.vet && st.lo.v < o.vet, resShort = (o.res || []).filter(r => !st.lo.r.includes(r));
  const body = `${icoHtml(up.i, 'md')}
    <span class="o-main"><b>${esc(up.n)}</b>
      <span class="o-meta">${it.def ? '<span class="tag f">As built</span>' : costHtml(up.c, { time: up.t, plus: 1 })}${o.vet ? `<span class="req${vetShort ? ' short' : ''}" title="Needs veterancy level ${o.vet}${vetShort ? '. Fitting this sets the squad to that level.' : ''}">${vetIcon(o.vet)}Vet ${o.vet}</span>` : ''}${(o.req || []).filter(r => !/^Veterancy/.test(r)).map(r => `<span class="req${/^Research/.test(r) && resShort.length ? ' short' : ''}" title="Requirement${/^Research/.test(r) ? '. Fitting this also switches the research on below.' : ''}">${esc(r)}</span>`).join('')}</span>
      ${it.lock ? `<span class="o-lock">Both slots are used. Remove one to fit this.</span>` : ''}
      ${chips.length ? `<span class="o-fx">${chips.join('')}</span>` : ''}
      ${up.lines.length ? `<span class="o-lines">${up.lines.map(l => `<span>${esc(l)}</span>`).join('')}</span>` : ''}
      ${abil.map(a => `<span class="o-abil"><i>Grants</i> <b>${esc(a.n)}</b> <small>${abilMeta(a)}</small>${a.lines.length ? `<span class="o-lines">${a.lines.map(l => `<span>${esc(l)}</span>`).join('')}</span>` : ''}</span>`).join('')}
      ${up.d ? `<span class="o-desc">${lines(up.d).join(' · ')}</span>` : ''}
    </span><span class="o-check${radio ? ' r' : ''}" aria-hidden="true"></span>`;
  return mode === 'link' ? `<a class="opt" data-opt="${id}" href="#unit/${u.id}/~${id}"><span class="o-kind">${KIND_LABEL[v.kind]}${v.kind === 'multi' ? ' ' + v.cap : ''}</span>${body}</a>`
    : `<button class="opt${it.lock ? ' locked' : ''}" data-opt="${id}" data-si="${v.si}" aria-pressed="${it.on}"${it.lock ? ' aria-disabled="true"' : ''}>${body}</button>`;
}
function slotBox(u, st, v) {
  return `<div class="slot ${v.kind}"><div class="slot-h"><span class="kind">${KIND_LABEL[v.kind]}${v.kind === 'multi' ? ' ' + v.cap : ''}</span><b>${slotName(v.s.tag)}</b>${v.kind === 'multi' ? `<em>${'●'.repeat(v.used)}${'○'.repeat(v.cap - v.used)}</em>` : ''}<span>${kindRule(v)}</span></div>
    <div class="opts">${v.items.map(it => optCard(u, st, v, it)).join('')}</div></div>`;
}
function penChart(st, base) {
  const dummy = a => ({ armour: a, inv: 0, cls: 'Infantry', big: false, mspec: false, hp: 1, taken: { all: 1, R: 1, M: 1 } });
  const rows = [...Array(11).keys()].map(a => [Engine.eff(st, dummy(a), 'R'), Engine.eff(st, dummy(a), 'M'), Math.max(Engine.eff(base, dummy(a), 'R'), Engine.eff(base, dummy(a), 'M'))]);
  const mx = Math.max(1e-9, ...rows.flat()), both = st.r > 0 && st.m > 0, up = st.upgraded;
  return `<div class="pen">${rows.map(([r, m, b0], a) => { const best = Math.max(r, m); return `<div title="Armour ${a}: ${st.r ? fmt(r) + ' ranged' : ''}${both ? ', ' : ''}${st.m ? fmt(m) + ' melee' : ''} DPS${up ? ' (stock ' + fmt(b0) + ')' : ''}"><em>${fmt(best)}</em><span>${st.r ? `<u class="r" style="height:${100 * r / mx}%"></u>` : ''}${st.m ? `<u class="m" style="height:${100 * m / mx}%"></u>` : ''}${up ? `<s style="bottom:${100 * b0 / mx}%"></s>` : ''}</span><small>${a}</small></div>`; }).join('')}</div>
    <div class="legend">${st.r ? '<span><i class="r"></i>Ranged</span>' : ''}${st.m ? '<span><i class="m"></i>Melee</span>' : ''}${up ? '<span><i class="s"></i>Stock, best attack</span>' : ''}<span>Squad damage a second against an infantry target of each armour value, no save.</span></div>`;
}
function weaponRow(x, base) {
  const w = x.w, b0 = base.weapons.find(y => y.id === x.id), isNew = !b0, chg = b0 && (Math.abs(b0.dps - x.dps) > .05 || b0.n !== x.n);
  const main = x.sus ? `<b>${fmt(x.dps)}</b><small>DPS</small>` : w.pm ? `<b>${fmt(w.dps * x.n * x.mult)}</b><small>DPS, not sustained</small>` : w.dmg ? `<b>${fmt(w.dmg)}</b><small>a shot${w.cd ? ', every ' + fmt(w.cd + w.sd) + 's' : ''}</small>` : w.blast ? `<b>${fmt(w.blast)}</b><small>area</small>` : '<small>ability</small>';
  const bits = [`AP ${x.ap}`];
  if (x.t === 'R') bits.push(`range ${fmt(x.range)}`);
  if (w.pm) bits.push(`${fmt(w.dmg * x.mult)} a minute each`); else if (w.k === 'area') bits.push(`${fmt(w.blast)} a minute to each model in the cone`);
  if (w.blast && w.k !== 'area') bits.push(`${fmt(w.blast)} blast${w.aoe ? ', radius ' + fmt(w.aoe) : ''}`);
  if (x.t === 'R' && (w.hit < 1 || w.hitB < 1)) bits.push(`hits ${Math.round(w.hit * 100)}% infantry, ${Math.round(w.hitB * 100)}% large`);
  if (w.isp) bits.push(`ignores ${Math.round(w.isp * 100)}% of saves`);
  if (x.t === 'R' && w.mov < 1) bits.push(`×${w.mov} moving`);
  const eff = Object.entries(w.eff).filter(([, v]) => Math.abs(v - 1) > .001).map(([k, v]) => `×${v} ${(CLS[k] || k).toLowerCase()}`);
  return `<div class="wrow${x.sus ? '' : ' off'}${isNew ? ' new' : chg ? ' chg' : ''}"><span class="w-t ${x.t}">${x.t === 'R' ? 'Ranged' : x.t === 'M' ? 'Melee' : x.t === 'C' ? 'Charge' : 'Special'}</span>
    <span class="w-n"><b>${esc(x.name)}${x.n > 1 ? ` <i>×${x.n}</i>` : ''}</b><small>${bits.join(' · ')}${eff.length ? ' · ' + eff.join(', ') : ''}</small></span><span class="w-d">${main}</span></div>`;
}
function drawUnit() {
  const u = UP.u, st = view(u, UP.lo), base = stock(u), def = st.def, el = $('#up-dyn'); if (!el) return;
  const svs = slotViews(st), groups = svs.filter(v => v.kind !== 'fixed'), built = svs.filter(v => v.kind === 'fixed' && v.items.length);
  const upk = Object.entries(st.upkeep).map(([k, v]) => `${fmt(v)} ${{ req: 'Requisition', pow: 'Power', dom: 'Dominion' }[k]}`).join(', ');
  const stat = (label, val, k, o = {}) => { const d = k && Math.abs((st[k] || 0) - (base[k] || 0)) > .05 ? (st[k] || 0) - (base[k] || 0) : 0, good = o.lowGood ? d < 0 : d > 0;
    return `<div class="stat${d ? ' chg' : ''}"><small>${label}</small><b>${val}</b>${d ? `<em class="${good ? 'up' : 'down'}">${signed(d, o.d ?? 1)}${o.unit || ''}</em>` : ''}${o.bar != null ? `<i><u style="width:${Math.min(100, 100 * o.bar)}%"></u></i>` : ''}</div>`; };
  const presets = [['stock', 'Stock', Engine.blank(u.id)], ['best', 'Best kit', bestLo(u)], ['mine', 'My kit', mineLo(u)]];
  const curPreset = presets.find(p => sameLo(p[2], st.lo));
  const others = U.filter(o => o.id !== u.id && !o.hero).map(o => cur(o));
  const kills = others.map(o => [o, Engine.ttk(st, o, 'best')]).sort((a, b) => a[1] - b[1]).slice(0, 6);
  const threats = others.map(o => [o, Engine.ttk(o, st, 'best') * Math.max(o.secs, 1)]).sort((a, b) => a[1] - b[1]).slice(0, 6).map(([o]) => [o, Engine.ttk(o, st, 'best')]);
  const att = u.hero ? [] : Engine.attachable(def);
  const res = Object.entries(D.research).filter(([, r]) => r.f === u.f).map(([id, r]) => { const on = st.lo.r.includes(id), lo2 = { ...st.lo, r: on ? st.lo.r.filter(x => x !== id) : [...st.lo.r, id] }, o = view(u, lo2); const ch = on ? deltaChips(o, st) : deltaChips(st, o); return { id, r, on, ch }; }).filter(x => x.ch.length || x.on);
  const vetMax = Math.max(0, ...Object.values(def.vet).map(a => a.length));
  const vetLine = n => n ? Object.entries(def.vet).map(([k, a]) => `+${Math.round(a[n - 1] * 100)}% ${{ hp: 'HP', dmg: 'damage' }[k] || k}`).join(', ') : 'no bonus';
  const foe = S.b !== u ? S.b : S.a;
  const totalUp = st.cost.req || st.cost.pow || st.cost.dom;
  el.innerHTML = `
    <div class="up-title"><img class="sym" src="${sym(u.f)}" alt=""><div><span class="eyebrow">${F[u.f].name} · ${esc(u.hero ? 'Commander' : u.tl)}</span><h1>${esc(u.name)}</h1>
      <p>${def.role ? esc(def.role) + ' · ' : ''}${u.buildNote ? 'build ' + esc(u.buildNote) + (/^[\d.]+$/.test(u.buildNote) ? ' s' : '') : ''}${upk ? ' · upkeep ' + upk + ' a minute' : ''}${u.costNote ? ' · ' + esc(u.costNote) : ''}</p>
      <div class="up-tags"><span class="tag f">${CLS[st.cls] || st.cls}</span>${u.role ? `<span class="tag">${esc(u.role.replace(/([a-z])([A-Z])/g, '$1 $2'))}</span>` : ''}${st.mspec ? '<span class="tag" title="Takes 30% less melee damage">Melee specialist</span>' : ''}${st.fly ? '<span class="tag">Flying</span>' : ''}${st.stealth ? '<span class="tag">Stealth</span>' : ''}${st.defId !== u.id ? `<span class="tag f">${esc(def.n)}</span>` : ''}</div></div></div>

    <div class="up-sum" id="up-sum"><div class="sum-cost"><small>${totalUp ? 'Squad + upgrades' : 'Cost'}</small>${costHtml(st.total, { pop: st.pop })}${totalUp ? `<em>${costHtml(st.cost, { plus: 1 })} in upgrades${st.time ? ' · ' + fmt(st.time) + 's to fit' : ''}</em>` : ''}</div>
      <div class="sum-stats">${[['HP', fmt(st.hp), 'hp', 0], ['Ranged', st.r ? fmt(st.r) : '–', 'r', 1], ['Melee', st.m ? fmt(st.m) : '–', 'm', 1], ['Armour', st.armour, 'armour', 0]].map(([l, v, k, d]) => { const x = st[k] - base[k]; return `<span><small>${l}</small><b>${v}</b>${Math.abs(x) > .05 ? `<em class="${x > 0 ? 'up' : 'down'}">${signed(x, d)}</em>` : ''}</span>`; }).join('')}</div></div>

    <div class="tools up-presets"><span class="seg">${presets.map(([k, t, lo]) => `<button data-preset="${k}" aria-pressed="${!!curPreset && curPreset[0] === k}"${k === 'mine' && !mine[u.id] ? ' disabled title="Fit any upgrade and it is saved here"' : ''}>${t}</button>`).join('')}</span>
      <span class="note">${curPreset ? { stock: 'As built, nothing fitted.', best: 'The wargear that adds the most damage, with every squad-size upgrade.', mine: 'Your saved kit for this squad.' }[curPreset[0]] : 'Custom kit.'}${st.vetNeed > st.lo.v ? ` <b class="warn">Needs veterancy ${st.vetNeed}.</b>` : ''}</span>
      <span class="sp"></span><button class="chip" data-share>Copy link</button></div>

    <div class="stats">${stat('Squad HP', fmt(st.hp), 'hp', { d: 0, bar: st.hp / MAXV.hp })}${stat('Armour', st.armour, 'armour', { d: 0, bar: st.armour / 10 })}${stat('Invuln save', st.inv ? st.inv + '%' : 'none', 'inv', { d: 0, unit: '%' })}${stat('Models', fmt(st.models), 'models', { d: 0 })}
      ${stat('Ranged DPS', st.r ? fmt(st.r) : 'none', 'r', { bar: st.r / MAXV.dps })}${stat('Melee DPS', st.m ? fmt(st.m) : 'none', 'm', { bar: st.m / MAXV.dps })}${stat('Range', st.range ? fmt(st.range) : 'melee', 'range', { d: 0, bar: st.range / MAXV.range })}${stat('Speed', fmt(st.speed), 'speed', { bar: st.speed / MAXV.speed })}
      ${stat('Toughness', fmt(st.ehp), 'ehp', { d: 0 })}${stat('Income-seconds', Math.round(st.secs) || '?', 'secs', { d: 0, lowGood: 1 })}${stat('Sight', fmt(st.vision), 'vision', { d: 0 })}${stat('Armour of Contempt', st.aoc ? fmt(st.aoc) : 'none', 'aoc', { d: 0 })}</div>
    <p class="note stat-note">Toughness is HP divided by the share of AP 1 damage that gets through. Income-seconds is the cost, upgrades included, in seconds of base income. Gold figures are the change from the stock squad.</p>

    <h3 class="lab">Wargear <small>${groups.length ? 'as in the squad\'s upgrade bar' : 'none to choose'}</small></h3>
    ${groups.length ? `<div class="hud-wrap">${kitStrip(st, (si, id) => `data-opt="${id}" data-si="${si}"`)}<p class="note">Buttons joined by "or" share one slot, so only one of them can be fitted. A small number is the veterancy level needed.</p></div>
      ${groups.map(v => slotBox(u, st, v)).join('')}` : '<p class="note">This squad has no upgrades to choose. Veterancy and research below still change it.</p>'}
    ${built.length ? `<div class="slot fixed"><div class="slot-h"><span class="kind">Built in</span><span>comes with the squad, cannot be changed</span></div><div class="opts">${built.map(v => builtCard(v.items[0].id, v.s)).join('')}</div></div>` : ''}

    ${vetMax ? `<h3 class="lab">Veterancy <small>${vetLine(st.lo.v)}</small></h3>
    <div class="vet"><div class="chips">${[...Array(vetMax + 1).keys()].map(n => `<button class="chip${n && st.vetNeed === n ? ' need' : ''}" data-vet="${n}" aria-pressed="${st.lo.v === n}">${n ? vetIcon(n) + n : 'None'}</button>`).join('')}</div>
      <p class="note">${st.lo.v ? `Level ${st.lo.v}: ${vetLine(st.lo.v)}${def.xp[st.lo.v - 1] ? `. Needs ${fmt(def.xp.slice(0, st.lo.v).reduce((a, b) => a + b, 0))} XP in total` : ''}.` : 'Squads earn veterancy from the damage they deal. Each level adds HP' + (def.vet.dmg ? ' and damage' : '') + ', and some upgrades need a level.'}</p></div>` : ''}

    ${att.length ? `<h3 class="lab">Attached commander</h3><div class="opts att">${att.map(c => { const a = attachInfo(c); return `<button class="opt" data-att="${c.id}" aria-pressed="${st.lo.c === c.id}"><span class="ico md"><img src="${sq(c)}" alt=""></span><span class="o-main"><b>${esc(c.name)}</b>${a ? `<span class="o-abil"><b>${esc(a.n)}</b></span><span class="o-lines">${a.lines.map(l => `<span>${esc(l)}</span>`).join('')}</span>` : ''}</span><span class="o-check"></span></button>`; }).join('')}</div>
      <p class="note" style="margin-top:6px">A commander who joins the squad gives it this bonus for as long as they stay attached. Only the commander's built-in bonus is counted here.</p>` : ''}

    ${res.length ? `<h3 class="lab">Research that changes this squad <small>time only, no resource cost</small></h3><div class="reslist">${res.map(x => `<button class="res${x.on ? ' on' : ''}" data-res="${x.id}" aria-pressed="${x.on}">${icoHtml(x.r.i, 'sm')}<span><b>${esc(x.r.n)}</b><span class="meta">${fmt(x.r.t)}s${x.r.at.length ? ' · ' + esc(x.r.at[0]) : ''}${x.r.req.length ? ' · needs ' + esc(x.r.req.join(', ')) : ''}</span><span class="o-fx">${x.ch.join('')}</span></span><span class="o-check"></span></button>`).join('')}</div>` : ''}

    <h3 class="lab">Weapons <small>with this kit</small></h3>
    <div class="wlist">${st.weapons.map(x => weaponRow(x, base)).join('')}</div>
    <p class="note" style="margin-top:6px">Squad figures, all models firing. Faded rows are abilities, charges or alternate fire modes and are left out of sustained damage.${st.weapons.some(x => x.w.k === 'estimate' && x.sus) ? ' Weapons that fire single shots are averaged over their cooldown.' : ''}${st.weapons.some(x => x.w.k === 'area') ? ' Flamer damage is per model caught in the cone.' : ''}</p>

    ${st.abil.length ? `<h3 class="lab">Abilities</h3><div class="alist">${st.abil.map(x => { const a = D.abilities[x.a], up = D.upgrades[x.from]; return `<div class="arow">${icoHtml(a.i || (up && up.i), 'sm')}<div><b>${esc(a.n)}</b><span class="meta">${abilMeta(a)} · ${x.src === 'upgrade' ? 'from ' + esc(up.n) : x.src === 'attach' ? 'when attached to a squad' : 'built in'}</span>${a.d ? `<span class="desc">${lines(a.d).join(' · ')}</span>` : ''}${a.lines.length ? `<span class="o-lines">${a.lines.map(l => `<span>${esc(l)}</span>`).join('')}</span>` : ''}</div></div>`; }).join('')}</div>` : ''}

    ${st.dps ? `<h3 class="lab">Damage against armour</h3>${penChart(st, base)}` : ''}

    <div class="two"><div><h3 class="lab">Kills these fastest</h3>${kills.map(([o, t]) => urow(o.u, mmss(t), '', o.enc)).join('')}</div><div><h3 class="lab">Cheap answers to it</h3>${threats.map(([o, t]) => urow(o.u, mmss(t), '', o.enc)).join('')}</div></div>
    <p class="note" style="margin-top:6px">Against the rest of the roster ${S.kit === 'stock' ? 'as built' : S.kit === 'best' ? 'with best kits' : 'with your saved kits'}; this squad with the kit above.</p>
    <div class="up-foot"><a class="btn" href="#duel/${u.id}/${foe.id}/${st.enc || '-'}">Open in the duel</a><button class="btn ghost" data-pin="${u.id}" aria-pressed="${S.pins.includes(u.id)}">Pin to compare</button><a class="btn ghost" href="#faction/${u.f}">${F[u.f].short} dossier</a>${W ? `<a class="btn ghost" href="#codex/factions-${F[u.f].wiki}-${u.hero ? 'commanders' : 'units'}">Codex entry</a>` : ''}</div>`;
}
function attachInfo(c) {
  const s = D.defs[c.id].slots.find(s => s.ty === 'attach' && s.pre); if (!s) return null;
  const up = D.upgrades[s.pre], a = up.ab.map(x => D.abilities[x]).find(a => a.sc === 'attached') || D.abilities[up.ab[0]];
  return a ? { n: up.n, lines: a.lines } : null;
}
function builtCard(id, s) {
  const up = D.upgrades[id], abil = up.ab.map(a => D.abilities[a]);
  return `<div class="opt built">${icoHtml(up.i || (abil[0] && abil[0].i), 'md')}<span class="o-main"><b>${esc(up.n)}</b><span class="o-meta"><span class="tag">${slotName(s.tag)}</span>${abil[0] ? `<small>${abilMeta(abil[0])}</small>` : ''}</span>
    ${up.lines.length || abil.some(a => a.lines.length) ? `<span class="o-lines">${[...up.lines, ...abil.flatMap(a => a.lines)].map(l => `<span>${esc(l)}</span>`).join('')}</span>` : ''}
    ${up.d || (abil[0] && abil[0].d) ? `<span class="o-desc">${lines(up.d || abil[0].d).join(' · ')}</span>` : ''}</span></div>`;
}
document.addEventListener('click', e => {
  const t = e.target; if (!t.closest) return;
  if (S.view === 'unit') {
    const st = view(UP.u, UP.lo);
    const o = t.closest('button[data-opt][data-si]'); if (o) { const id = o.dataset.opt || null, si = +o.dataset.si, v = Engine.slotView(st, si), it = v.items.find(x => x.id === id);
      if (!it || it.lock || (it.on && v.kind === 'equip')) return;          // locked out, or already the equipped weapon
      setLo(Engine.toggle(st, si, id), true); return; }
    const vb = t.closest('[data-vet]'); if (vb) { setLo({ ...st.lo, v: +vb.dataset.vet }, true); return; }
    const ab = t.closest('[data-att]'); if (ab) { setLo({ ...st.lo, c: st.lo.c === ab.dataset.att ? '' : ab.dataset.att }, true); return; }
    const rb = t.closest('button[data-res]'); if (rb) { const id = rb.dataset.res; setLo({ ...st.lo, r: st.lo.r.includes(id) ? st.lo.r.filter(x => x !== id) : [...st.lo.r, id] }, true); return; }
    const pb = t.closest('[data-preset]'); if (pb) { const k = pb.dataset.preset; setLo(k === 'stock' ? Engine.blank(UP.u.id) : k === 'best' ? bestLo(UP.u) : mineLo(UP.u), false); return; }
    const sh = t.closest('[data-share]'); if (sh) { navigator.clipboard?.writeText(location.href).then(() => { sh.textContent = 'Link copied'; setTimeout(() => { sh.textContent = 'Copy link'; }, 1600); }); return; }
  }
  const fb = t.closest('[data-f]'); if (fb && S.view === 'roster') { S.f = fb.dataset.f; history.replaceState(null, '', '#roster/' + S.f); S.lastView = location.hash; VIEWS.roster([S.f]); return; }
  const fc = t.closest('[data-fac]'); if (fc) { location.hash = '#faction/' + fc.dataset.fac; return; }
  const lb = t.closest('[data-layout]'); if (lb) { S.layout = lb.dataset.layout; store.set('layout', S.layout); drawRoster(); return; }
  const th = t.closest('th[data-col]'); if (th && S.view === 'roster') { const k = th.dataset.col; S.tsort = { k, dir: S.tsort.k === k ? -S.tsort.dir : (k === 'name' || k === 'cls' ? 1 : -1) }; drawRoster(); return; }
  const uf = t.closest('[data-uf]'); if (uf) { S.uf = uf.dataset.uf; history.replaceState(null, '', `#upgrades/${S.utab}/${S.uf}`); S.lastView = location.hash; VIEWS.upgrades([]); return; }
  const ut = t.closest('[data-utab]'); if (ut) { S.utab = ut.dataset.utab; history.replaceState(null, '', `#upgrades/${S.utab}/${S.uf}`); S.lastView = location.hash; VIEWS.upgrades([]); return; }
  const uk = t.closest('[data-ukind]'); if (uk) { S.ukind = uk.dataset.ukind; VIEWS.upgrades([]); return; }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'q') { S.q = t.value.trim().toLowerCase(); drawRoster(); }
  if (t.id === 'uq') { S.uq = t.value.trim().toLowerCase(); drawUpgrades(); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'sort') { S.sort = t.value; drawRoster(); } if (t.id === 'cls') { S.cls = t.value; drawRoster(); } if (t.id === 'heroes') { S.heroes = t.checked; drawRoster(); }
});

/* ---------- upgrade browser ---------- */
const UKINDS = [['all', 'All'], ['weapon', 'Weapons'], ['size', 'Squad size'], ['gear', 'Wargear and abilities'], ['cmd', 'Commanders']];
function upKind(up, u) {
  if (u.hero) return 'cmd';
  if (up.fx.some(f => f.op === 'add')) return 'size';
  if (up.fx.some(f => ['repall', 'rep1', 'repveh', 'convert', 'wpn'].includes(f.op))) return 'weapon';
  return 'gear';
}
VIEWS.upgrades = args => {
  if (args[0] === 'research' || args[0] === 'wargear') S.utab = args[0];
  if (args[1] && (F[args[1]] || args[1] === 'all')) S.uf = args[1];
  setTheme(S.uf);
  $('#v-upgrades').innerHTML = `${pageHead('Wargear and research', 'Upgrades', 'Everything a squad can be fitted with after it is built, and every research item, with what each one does to the numbers. Tap an upgrade to open the squad with it fitted.')}
    <div class="tools"><span class="seg">${[['wargear', 'Squad upgrades'], ['research', 'Research']].map(([k, t]) => `<button data-utab="${k}" aria-pressed="${S.utab === k}">${t}</button>`).join('')}</span></div>
    <div class="tools">${fchips('data-uf', S.uf)}</div>
    <div class="tools">${S.utab === 'wargear' ? `<span class="chips">${UKINDS.map(([k, t]) => `<button class="chip" data-ukind="${k}" aria-pressed="${S.ukind === k}">${t}</button>`).join('')}</span>` : ''}<span class="sp"></span><input type="search" id="uq" placeholder="Filter by name or effect" aria-label="Filter upgrades" value="${esc(S.uq)}"></div>
    <div id="ug-out"></div>
    <details class="howto"><summary>How upgrades work</summary><div class="note">
      <p><b>Squad upgrades</b> are bought on a squad that is already on the field, in its Wargear menu. They cost resources and take a few seconds to fit. Each squad has slots: a slot marked "choose one, you can swap it later" lets you change your mind for the price of the other option; other slots are a one-time choice.</p>
      <p><b>Squad-size upgrades</b> add models, which raises HP and damage together. Most need a veterancy level, a higher base tier or a research item first.</p>
      <p><b>Veterancy</b> comes from dealing damage. Every level adds maximum HP (and damage for Space Marines), and unlocks some upgrades.</p>
      <p><b>Research</b> is bought at buildings, costs only time, and applies to every squad it names for the rest of the match.</p>
      <p><b>Commanders</b> choose wargear and traits the same way, and give a bonus to the squad they attach to.</p></div></details>`;
  drawUpgrades();
};
function drawUpgrades() {
  const out = $('#ug-out'); if (!out) return; const q = S.uq;
  if (S.utab === 'research') {
    const fs = S.uf === 'all' ? FK : [S.uf];
    out.innerHTML = fs.map(f => { const rs = Object.entries(D.research).filter(([, r]) => r.f === f && (!q || (r.n + ' ' + r.d + ' ' + r.lines.join(' ')).toLowerCase().includes(q))); if (!rs.length) return '';
      return `<div data-fc="${f}"><div class="fhead"><img src="${sym(f)}" alt=""><div><h2>${F[f].name}</h2><span>${plural(rs.length, 'research item')}</span></div></div><div class="reslist wide">${rs.map(([id, r]) => resCard(id, r)).join('')}</div></div>`; }).join('') || '<p class="note">No research matches.</p>';
    return;
  }
  let n = 0;
  const html = U.filter(u => S.uf === 'all' || u.f === S.uf).map(u => {
    const st = stock(u), rows = [], seen = new Set();
    const collect = s => slotViews(s).forEach(v => { if (v.kind === 'fixed') return; for (const it of v.items) { if (!it.id || it.def || seen.has(it.id)) continue; const up = D.upgrades[it.id];
      if (Engine.isConvert(it.id) && Engine.convertTarget(it.id) === u.id) continue;
      seen.add(it.id);
      if (S.ukind !== 'all' && upKind(up, u) !== S.ukind) continue;
      if (q && !(up.n + ' ' + up.d + ' ' + up.lines.join(' ') + ' ' + up.ab.map(a => D.abilities[a].n + ' ' + D.abilities[a].lines.join(' ')).join(' ') + ' ' + u.name).toLowerCase().includes(q)) continue;
      rows.push(optCard(u, s, v, { ...it, on: false, lock: '' }, 'link')); } });
    collect(st);
    // options that only appear once the squad has been converted to another pattern
    st.slots.forEach((sl, si) => sl.opts.forEach(o => { if (Engine.isConvert(o.u) && Engine.convertTarget(o.u) !== u.id) collect(view(u, Engine.toggle(st, si, o.u))); }));
    if (!rows.length) return ''; n += rows.length;
    return `<div class="ug-unit" data-fc="${u.f}"><a class="ug-h" href="#unit/${u.id}"><img src="${sq(u)}" alt="" loading="lazy"><span><b>${esc(u.name)}</b><small>${F[u.f].short} · ${esc(u.hero ? 'Commander' : u.tl)}</small></span>${costHtml(u)}</a><div class="opts">${rows.join('')}</div></div>`;
  }).join('');
  out.innerHTML = `<p class="note" style="margin:0 0 10px">${plural(n, 'upgrade')}. The chips show what each one changes on a stock squad.</p>` + (html || '<p class="note">No upgrade matches.</p>');
}

/* ---------- compare ---------- */
VIEWS.compare = args => {
  if (args[0]) { const ids = args[0].split(',').filter(id => byId[id]).slice(0, 4); if (ids.length) { S.pins = ids; store.set('pins', ids); } }
  const us = S.pins.map(id => cur(byId[id])), v = $('#v-compare');
  const head = pageHead('Side by side', 'Compare', 'Up to four squads on the same rows, each with the kit chosen by the switch below. The best value in each row is marked.');
  if (us.length < 2) { v.innerHTML = head + `<p class="note">Pin at least two squads with the + on a roster card, then come back.</p><p style="margin-top:12px"><a class="btn" href="#roster">Open the roster</a></p>`; return; }
  const rows = [['Squad HP', 'hp', 1], ['Models', 'models', 0], ['Armour', 'armour', 1], ['Invulnerable save', 'inv', 1, x => x ? x + '%' : 'none'], ['Toughness vs AP 1', 'ehp', 1], ['Ranged DPS', 'r', 1], ['Melee DPS', 'm', 1],
    ['Range', 'range', 1, x => x ? fmt(x) : 'melee'], ['Speed', 'speed', 1], ['Sight', 'vision', 1], ['Population', 'pop', -1], ['Cost, income-seconds', 'secs', -1, x => x ? Math.round(x) : '?'], ['HP per income-second', 'hpsec', 1], ['DPS per pop', 'dpspop', 1]];
  const row = ([label, k, better, f]) => { const vals = us.map(u => u[k] || 0), mx = Math.max(...vals), best = better > 0 ? mx : better < 0 ? Math.min(...vals.filter(x => x > 0)) : null, uniq = new Set(vals).size > 1;
    return `<tr><th>${label}</th>${us.map((u, i) => `<td data-fc="${u.f}" class="${uniq && best != null && vals[i] === best ? 'best' : ''}"><b>${f ? f(vals[i]) : fmt(vals[i])}</b><i><u style="width:${mx ? 100 * vals[i] / mx : 0}%"></u></i></td>`).join('')}</tr>`; };
  v.innerHTML = head + `<div class="tools">${kitSeg()}</div><div class="tw"><table class="cmp">
    <tr class="head"><th></th>${us.map(u => `<td data-fc="${u.f}"><a href="#unit/${u.id}${u.enc ? '/' + u.enc : ''}"><img src="${rd(u.u)}" alt=""><b>${esc(u.name)}</b></a>${costHtml(u.total, { pop: u.pop })}<div class="kitrow">${u.lo.p.map(p => `<span title="${esc(D.upgrades[p].n)}">${icoHtml(D.upgrades[p].i, 'xs')}</span>`).join('') || '<small>stock</small>'}</div><button class="chip" data-pin="${u.id}">Remove</button></td>`).join('')}</tr>
    ${rows.map(row).join('')}
    <tr><th>Class</th>${us.map(u => `<td>${CLS[u.cls] || u.cls}${u.mspec ? ' · melee specialist' : ''}${u.fly ? ' · flying' : ''}</td>`).join('')}</tr>
    <tr><th>Main weapons</th>${us.map(u => `<td class="wl">${u.weapons.filter(w => w.sus).map(w => `${esc(w.name)}${w.n > 1 ? ' ×' + w.n : ''} <span>AP ${w.ap}</span>`).join('<br>') || 'none'}</td>`).join('')}</tr>
  </table></div>
  <h3 class="lab">Head to head</h3>
  <div class="tw"><table><tr><th>Attacker ↓ kills →</th>${us.map(u => `<th class="n">${esc(u.name)}</th>`).join('')}</tr>${us.map(a => `<tr><td><b>${esc(a.name)}</b></td>${us.map(b => a === b ? '<td class="n nil">·</td>' : (() => { const t = Engine.ttk(a, b, 'best'), back = Engine.ttk(b, a, 'best'); return `<td class="n"><a href="#duel/${a.id}/${b.id}/${a.enc || '-'}/${b.enc || '-'}" style="color:var(--${t < back ? 'good' : t > back ? 'bad' : 'dim'});text-decoration:none">${mmss(t)}</a></td>`; })()).join('')}</tr>`).join('')}</table></div>
  <p class="note" style="margin-top:8px">Time for the row squad to kill the column squad, each using its better attack. Green means the row squad wins that duel. Tap a time to open the fight.</p>`;
};
