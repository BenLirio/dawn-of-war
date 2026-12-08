/* Home, squads list, faction overview, the squad page with its loadout builder, the upgrade browser and compare. */
'use strict';

/* ---------- home ---------- */
function recordList() {
  const vs = U.map(u => cur(u)), troops = vs.filter(v => !v.hero), top = (arr, k, dir = -1) => [...arr].sort((a, b) => dir * (a[k] - b[k]))[0];
  return [
    ['Most HP', top(vs, 'hp'), v => fmt(v.hp) + ' HP'],
    ['Most damage', top(vs, 'dps'), v => fmt(v.dps) + ' DPS'],
    ['Longest range', top(vs, 'range'), v => 'range ' + fmt(v.range)],
    ['Fastest', top(vs, 'speed'), v => 'speed ' + fmt(v.speed)],
    ['Most HP for the price', top(troops.filter(v => v.secs), 'hpsec'), v => fmt(v.hpsec) + ' HP per income-second'],
    ['Most damage per pop', top(troops, 'dpspop'), v => fmt(v.dpspop) + ' DPS per pop'],
  ];
}
VIEWS.home = () => {
  const nUp = Object.keys(upgOwners()).length, nRes = Object.keys(D.research).length, nMaps = MX ? MX.length : D.maps.length;
  const pages = [['roster', 'Squads', 'Stats, weapons and upgrades for every squad and commander'], ['upgrades', 'Upgrades', 'All wargear and research, with what each changes'],
    ['duel', 'Duel', 'Two squads with the kit you pick, and who wins'], ['matrix', 'Kill matrix', 'Time to kill for one army against another'],
    ['charts', 'Charts', 'Cost against HP, damage, range and speed'], ['economy', 'Economy', 'Income from what you hold, and the best next buy'],
    ['maps', 'Maps', `${nMaps} maps with points, cover and line of sight`], ['rules', 'Key numbers', 'Armour against AP, hit chances and other constants'],
    ['codex', 'Codex', 'Written notes on mechanics and factions, with sources'], ['play', 'Play', 'Build orders on a clock, and counters, for use during a match']];
  $('#v-home').innerHTML = `
  <div class="home-top"><h1>Dawn of War IV reference</h1>
    <p>${U.length} squads, ${nUp} upgrades and ${nRes} research items. Patch ${esc(D.patch)}, skirmish and multiplayer values.</p>
    <button class="home-find" data-pal><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5"/><path d="m13 13 5 5"/></svg><span>Search squads, upgrades, maps and rules</span></button></div>
  <h2>Factions</h2>
  <div class="gates">${FK.map(f => { const us = facUnits(f), h = us.filter(u => u.hero).length; return `
    <div class="gate" data-fc="${f}"><a class="gate-art" href="#roster/${f}" tabindex="-1" aria-hidden="true"><img src="img/renders/${F[f].fig}.webp" alt=""></a>
      <div><a class="gate-n" href="#roster/${f}"><img src="${sym(f)}" alt="">${F[f].name}</a><span>${plural(us.length - h, 'squad')}, ${plural(h, 'commander')}</span>
        <span class="gate-l"><a href="#faction/${f}">Overview</a><a href="#upgrades/wargear/${f}">Upgrades</a><a href="#upgrades/research/${f}">Research</a></span></div></div>`; }).join('')}</div>
  <h2>Records</h2>
  <div class="tools">${kitSeg()}</div>
  <div class="recs">${recordList().map(([t, x, f]) => `<div><small>${t}</small>${urow(x.u, f(x), 'flat', x.enc)}</div>`).join('')}</div>
  <h2>Pages</h2>
  <ul class="pagelist">${pages.map(([h, t, d]) => `<li><a href="#${h}">${t}</a><span>${d}</span></li>`).join('')}</ul>`;
};

/* ---------- squads ---------- */
const SORTS = [['tier', 'Tech order'], ['hp', 'HP'], ['dps', 'Damage per second'], ['secs', 'Cheapest first'], ['hpsec', 'HP per income-second'], ['dpspop', 'Damage per pop'], ['range', 'Range'], ['speed', 'Speed'], ['armour', 'Armour']];
const COLS = [['name', 'Squad'], ['cls', 'Class'], ['req', 'Req', 1], ['pow', 'Power', 1], ['dom', 'Dom', 1], ['pop', 'Pop', 1], ['hp', 'HP', 1], ['armour', 'Armour', 1], ['inv', 'Save %', 1], ['r', 'Ranged DPS', 1], ['m', 'Melee DPS', 1],
  ['range', 'Range', 1], ['speed', 'Speed', 1], ['secs', 'Income-s', 1], ['hpsec', 'HP / income-s', 1], ['dpspop', 'DPS / pop', 1]];
VIEWS.roster = args => {
  if (args[0] && (F[args[0]] || args[0] === 'all')) S.f = args[0];
  $('#v-roster').innerHTML = `${pageHead('Squads', '', true)}
    <div class="tools">${fchips('data-f', S.f)}<span class="sp"></span><input type="search" id="q" placeholder="Filter by name" aria-label="Filter squads by name" value="${esc(S.q)}"></div>
    <div class="tools">${kitSeg()}
      <label class="inl" id="sortwrap">Sort <select id="sort">${SORTS.map(([k, v]) => `<option value="${k}"${S.sort === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
      <span class="sp"></span><span class="count" id="ros-n"></span>
      <span class="seg" id="layout"><button data-layout="cards">List</button><button data-layout="table">Table</button></span></div>
    <div id="ros-out"></div>`;
  drawRoster();
};
function rosterList() {
  return U.filter(u => (S.f === 'all' || u.f === S.f) && (!S.q || u.search.includes(S.q)));
}
function drawRoster() {
  const list = rosterList(), out = $('#ros-out'); if (!out) return;
  $('#ros-n').textContent = list.length === U.length ? plural(U.length, 'squad') : `${list.length} of ${U.length} squads`;
  $$('#layout button').forEach(b => b.setAttribute('aria-pressed', b.dataset.layout === S.layout));
  $('#sortwrap').hidden = S.layout === 'table';
  if (!list.length) { out.innerHTML = '<p class="note">No squad matches.</p>'; return; }
  const val = (u, k) => k === 'name' ? u.name : ['req', 'pow', 'dom'].includes(k) ? cur(u).total[k] : cur(u)[k];
  if (S.layout === 'table') {
    const { k, dir } = S.tsort;
    list.sort((a, b) => typeof val(a, k) === 'string' ? dir * -val(a, k).localeCompare(val(b, k)) : dir * ((val(a, k) || 0) - (val(b, k) || 0)));
    out.innerHTML = `<div class="tw"><table class="data"><thead><tr>${COLS.map(c => `<th class="${c[2] ? 'n' : ''}" data-col="${c[0]}"${k === c[0] ? ` aria-sort="${dir < 0 ? 'descending' : 'ascending'}"` : ''}>${c[1]}</th>`).join('')}</tr></thead><tbody>${list.map(u => `<tr data-fc="${u.f}">${COLS.map(c =>
      c[0] === 'name' ? `<td class="name">${urow(u, null, 'flat', cur(u).enc)}</td>` : !c[2] ? `<td>${esc(CLS[val(u, c[0])] || val(u, c[0]))}</td>` : `<td class="n">${val(u, c[0]) ? fmt(val(u, c[0])) : '<span class="nil">·</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <p class="note">Select a column heading to sort. Income-s is the cost in seconds of base income, upgrades included.</p>`;
    return;
  }
  const s = S.sort;
  if (s !== 'tier') { list.sort((a, b) => (s === 'secs' ? 1 : -1) * (cur(a)[s] - cur(b)[s])); out.innerHTML = `<div class="grid">${list.map(unitCard).join('')}</div>`; return; }
  out.innerHTML = FK.map(f => { const l = list.filter(u => u.f === f).sort((a, b) => (a.hero - b.hero) || (a.i - b.i)); if (!l.length) return '';
    return `<div data-fc="${f}"><div class="fhead"><img src="${sym(f)}" alt=""><h2>${F[f].name}</h2><span>${F[f].res}</span><a href="#faction/${f}">Overview</a></div><div class="grid">${l.map(unitCard).join('')}</div></div>`; }).join('');
}

/* ---------- faction overview ---------- */
VIEWS.faction = args => {
  const f = F[args[0]] ? args[0] : 'spm', m = F[f], us = facUnits(f), troops = us.filter(u => !u.hero), heroes = us.filter(u => u.hero);
  const vs = troops.map(u => cur(u)), avg = k => vs.reduce((s, v) => s + v[k], 0) / Math.max(1, vs.length), top = k => [...vs].sort((a, b) => b[k] - a[k])[0];
  const wf = W && W.factions[f], others = FK.filter(k => k !== f), pages = W ? W.pages.filter(p => p.f === f) : [];
  const res = Object.entries(D.research).filter(([, r]) => r.f === f);
  const nUp = Object.entries(upgOwners()).filter(([, o]) => o[0].u.f === f && !o.every(x => x.pre)).length;
  const row = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
  $('#v-faction').innerHTML = `
  <div class="tools">${fchips('data-fac', f, false)}</div>
  <div class="fac-head" data-fc="${f}"><img class="fig" src="img/renders/${m.fig}.webp" alt=""><div><h1>${m.name}</h1>
    <p>${wf && wf.lede && wf.lede.length > 80 ? wf.lede : m.line}</p>
    <p class="fac-links"><a class="btn sm" href="#roster/${f}">${plural(us.length, 'squad')}</a><a class="btn sm ghost" href="#upgrades/wargear/${f}">${nUp} upgrades</a><a class="btn sm ghost" href="#upgrades/research/${f}">${res.length} research</a>${others.map(o => `<a class="btn sm ghost" href="#matrix/${f}/${o}">vs ${F[o].short}</a>`).join('')}</p></div></div>
  <div class="tools">${kitSeg()}</div>
  <dl class="kv wide">${row('Resources', m.res)}${row('Squads', `${troops.length}, plus ${plural(heroes.length, 'commander')}`)}${row('Average squad HP', fmt(avg('hp')))}${row('Average armour', avg('armour').toFixed(1) + ' of 10')}
    ${row('Average squad cost', mmss(avg('secs')) + ' of base income')}${row('Most HP', `<a href="#unit/${top('hp').id}">${esc(top('hp').name)}</a>, ${fmt(top('hp').hp)}`)}${row('Most damage', `<a href="#unit/${top('dps').id}">${esc(top('dps').name)}</a>, ${fmt(top('dps').dps)} DPS`)}</dl>
  ${wf && wf.points.length ? `<h2>How it plays</h2><ul class="doct">${wf.points.map(p => p.split(/<[uo]l/)[0].trim()).filter(Boolean).slice(0, 4).map(p => `<li>${p}</li>`).join('')}</ul>` : ''}
  ${pages.length ? `<h2>In the Codex</h2><ul class="pagelist">${pages.map(p => `<li><a href="#codex/${p.id}">${esc(p.short)}</a><span>${esc(p.toc.filter(t => t.l === 2).slice(0, 4).map(t => t.t).join(', '))}</span></li>`).join('')}</ul>` : ''}`;
};
const lines = s => esc(s || '').split('\n').map(l => l.replace(/^[•·]\s*/, '')).filter(Boolean);
function resCard(id, r, on, attr = '') {
  return `<div class="res${on ? ' on' : ''}" ${attr}>${icoHtml(r.i, 'sm')}<div><b>${esc(r.n)}</b><span class="meta">${fmt(r.t)}s${r.at.length ? ' · ' + esc(r.at[0]) : ''}${r.req.length ? ' · needs ' + esc(r.req.join(', ')) : ''}</span>
    ${r.lines.length ? `<span class="fxl">${r.lines.map(esc).join(' · ')}</span>` : `<span class="desc">${lines(r.d).join(' ')}</span>`}</div></div>`;
}

/* ---------- squad page ---------- */
let UP = { u: null, lo: null, focus: null };
const mv = u => `<unit-model model="${u.mdl}" data-src="models/${u.mdl}.glb?v=${D.mv}"><div class="stage"><model-viewer poster="${rd(u)}" alt="3D model of ${esc(u.name)}" camera-controls interaction-prompt="none" environment-image="vendor/studio.hdr" tone-mapping="neutral" shadow-intensity="1" shadow-softness="0.8" exposure="1.2" field-of-view="28deg" camera-orbit="30deg 78deg 110%" loading="eager"><img slot="poster" src="${rd(u)}" alt="" style="width:100%;height:100%;object-fit:contain;padding:8% 14%"></model-viewer></div></unit-model>`;
const sameLo = (a, b) => Engine.encode(a) === Engine.encode(b);
function unitStep(d) { const fl = facUnits(UP.u.f), n = fl[(fl.indexOf(UP.u) + d + fl.length) % fl.length]; location.hash = '#unit/' + n.id; }

VIEWS.unit = args => {
  const u = byId[args[0]]; if (!u) { location.hash = '#roster'; return; }
  let lo, focus = null;
  if (args[1] && args[1][0] === '~') { focus = args[1].slice(1); lo = loWith(u, focus); }
  else lo = args[1] ? Engine.decode(u.id, args[1]) : kitLo(u);
  const fresh = UP.u !== u || !$('#up-dyn');
  UP = { u, lo, focus }; setTheme(u.f);
  if (focus) S.ut = 'kit';
  if (fresh) {
    const fl = facUnits(u.f), fi = fl.indexOf(u), prev = fl[(fi - 1 + fl.length) % fl.length], next = fl[(fi + 1) % fl.length];
    $('#v-unit').innerHTML = `<div class="up" data-fc="${u.f}">
      <div class="up-nav"><a href="${S.lastView && !S.lastView.startsWith('#unit') ? S.lastView : '#roster'}">‹ Back</a><span class="sp"></span><a href="#unit/${prev.id}">‹ ${esc(prev.name)}</a><a href="#unit/${next.id}">${esc(next.name)} ›</a></div>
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
  const ia = new Map(a.weapons.map(w => [w.id, w]));
  if (!o.noWeapons) {
    for (const w of b.weapons) if (!ia.has(w.id) && (w.t === 'R' || w.t === 'M') && w.sus) out.push(`<span class="d new">adds ${esc(w.name)}${w.n > 1 ? ' ×' + w.n : ''} · AP ${w.ap}${w.t === 'R' && w.range ? ' · range ' + fmt(w.range) : ''}</span>`);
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
const KIND_LABEL = { equip: 'swap', choose: 'pick one', multi: 'pick', addon: 'optional' };
const kindRule = v => v.kind === 'equip' ? 'one is always equipped; swapping costs the price of the one you swap to'
  : v.kind === 'choose' ? `one slot, ${v.items.length} options` + (v.removable ? '' : '; cannot be removed')
  : v.kind === 'multi' ? `${v.cap} slots, ${v.items.length} options`
  : v.removable ? 'one slot' : 'one slot; cannot be removed';
const needsMet = (st, o) => !o || ((!o.vet || st.lo.v >= o.vet) && !(o.res || []).some(r => !st.lo.r.includes(r)));
// The Wargear menu laid out as in the game: one column per slot, the options stacked above it, the slot itself at the bottom.
function wargearGrid(u, st, vs) {
  const cell = it => { const up = it.id && D.upgrades[it.id]; return up ? icoHtml(up.i, 'sm') : `<span class="ico sm"><img src="${sq(u)}" alt=""></span>`; };
  const col = v => {
    const on = v.items.filter(i => i.on), wide = v.kind === 'equip' || /^weapon/i.test(v.s.tag);
    const tiles = v.items.map(it => { const up = it.id && D.upgrades[it.id], nm = up ? up.n : stdName(st), locked = !it.on && (it.lock || !needsMet(st, it.o));
      return `<button class="wt${locked ? ' lk' : ''}" data-opt="${it.id || ''}" data-si="${v.si}" aria-pressed="${it.on}" aria-label="${esc(nm)}" title="${esc(nm)}">${cell(it)}${it.on ? '<i class="tick"></i>' : locked ? '<i class="pad"></i>' : ''}</button>`; }).join('');
    const slots = v.kind === 'multi' ? [...Array(v.cap).keys()].map(i => on[i]) : [on[0]];
    return `<div class="wg-col${wide ? ' wide' : ''}"><div class="wg-stack">${tiles}</div><i class="wg-arrow"></i><div class="wg-slots">${slots.map(it => `<span class="wg-slot${it ? ' full' : ''}">${it ? cell(it) : wide ? `<span class="ico sm"><img src="${sq(u)}" alt=""></span><i>+</i>` : '+'}</span>`).join('')}</div><small>${slotName(v.s.tag)}</small></div>`;
  };
  return `<div class="wg"><div class="wg-head"><kbd>U</kbd><b>Wargear</b></div><div class="wg-cols">${vs.map(col).join('')}</div></div>`;
}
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
// One option as a row. v: its slot view; it: the item; mode 'pick' (button) or 'link'.
function optCard(u, st, v, it, mode = 'pick') {
  const id = it.id, up = id && D.upgrades[id], o = it.o || {}, radio = v.kind === 'equip' || v.kind === 'choose';
  if (!up) {      // the weapon the squad is built with
    return `<button class="opt def" data-opt="" data-si="${v.si}" aria-pressed="${it.on}"><span class="ico sm"><img src="${sq(u)}" alt=""></span><span class="o-main"><span class="o-top"><b>${esc(stdName(st))}</b><span class="o-meta">${it.on ? 'Equipped · ' : ''}the squad as built</span></span></span><span class="o-check r" aria-hidden="true"></span></button>`;
  }
  let chips = [];
  if (!(it.def && it.on)) {
    if (it.on) { const defIt = v.items.find(x => x.def), other = v.kind === 'equip' ? (defIt ? view(u, Engine.toggle(st, v.si, defIt.id)) : null) : view(u, Engine.toggle(st, v.si, id)); if (other) chips = deltaChips(other, st); }
    else if (!it.lock) chips = deltaChips(withNeeds(st, o), view(u, Engine.toggle(st, v.si, id)));
  }
  const abil = up.ab.map(a => D.abilities[a]);
  const vetShort = o.vet && st.lo.v < o.vet, resShort = (o.res || []).filter(r => !st.lo.r.includes(r));
  const body = `${icoHtml(up.i, 'sm')}
    <span class="o-main"><span class="o-top"><b>${esc(up.n)}</b>
      <span class="o-meta">${it.def ? 'as built' : costHtml(up.c, { time: up.t, plus: 1 })}${it.count ? `<span class="req on">Equipped ×${it.count}</span>` : ''}${it.on && mode !== 'link' ? `<span class="req on">${it.def || v.kind === 'equip' ? 'Equipped' : up.rem ? 'Equipped · hold to remove' : 'Equipped · cannot be removed'}</span>` : ''}${o.vet ? `<span class="req${vetShort ? ' short' : ''}" title="${vetShort ? 'Equipping this here sets the squad to that level.' : ''}">${vetIcon(o.vet)}Requires Veterancy Level ${o.vet}</span>` : ''}${(o.req || []).filter(r => !/^Veterancy/.test(r)).map(r => `<span class="req${/^Research/.test(r) && resShort.length ? ' short' : ''}"${/^Research/.test(r) ? ' title="Fitting this also switches the research on."' : ''}>${esc(r)}</span>`).join('')}${mode === 'link' ? `<span class="req">${KIND_LABEL[v.kind]}${v.kind === 'multi' ? ' ' + v.cap : ''}</span>` : ''}</span></span>
      ${up.d ? `<span class="o-desc">${lines(up.d).filter(l => !/^Grants ability/.test(l)).join(' · ')}</span>` : ''}
      ${it.lock ? `<span class="o-lock">No wargear slot available</span>` : ''}
      ${chips.length ? `<span class="o-fx">${chips.join('')}</span>` : ''}
      ${up.lines.length ? `<span class="o-lines">${up.lines.map(l => `<span>${esc(l)}</span>`).join('')}</span>` : ''}
      ${abil.map(a => `<span class="o-abil">Grants <b>${esc(a.n)}</b> <small>${abilMeta(a)}</small>${a.lines.length ? `<span class="o-lines">${a.lines.map(l => `<span>${esc(l)}</span>`).join('')}</span>` : ''}</span>`).join('')}
    </span>${mode === 'link' ? '' : `<span class="o-check${radio ? ' r' : ''}" aria-hidden="true"></span>`}`;
  return mode === 'link' ? `<a class="opt" data-opt="${id}" href="#unit/${u.id}/~${id}">${body}</a>`
    : `<button class="opt${it.lock ? ' locked' : ''}" data-opt="${id}" data-si="${v.si}" aria-pressed="${it.on}"${it.lock ? ' aria-disabled="true"' : ''}>${body}</button>`;
}
function slotBox(u, st, v, n = 1) {
  return `<section class="slot"><h3>${slotName(v.s.tag)}${n > 1 ? ' ×' + n : ''} <small>${n > 1 ? `${n} slots with the same options, one each` : kindRule(v)}</small></h3><div class="opts">${v.items.map(it => optCard(u, st, v, it)).join('')}</div></section>`;
}
// Slots that offer the same options are listed once. Each row then acts on the first of those slots that is still empty.
function slotList(u, st, vs) {
  const key = v => v.kind + '|' + v.items.map(i => i.id).join(','), groups = [];
  for (const v of vs) { const g = groups.find(g => g.k === key(v)); if (g) g.vs.push(v); else groups.push({ k: key(v), vs: [v] }); }
  return groups.map(g => {
    if (g.vs.length === 1) return slotBox(u, st, g.vs[0]);
    const free = g.vs.find(v => !v.items.some(i => i.on)) || g.vs[0];
    const items = free.items.map(it => { const n = g.vs.filter(v => v.items.some(i => i.id === it.id && i.on)).length; return { ...it, on: false, count: n }; });
    return slotBox(u, st, { ...free, items }, g.vs.length);
  }).join('');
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
  const main = x.sus ? `<b>${fmt(x.dps)}</b> DPS` : w.pm ? `<b>${fmt(w.dps * x.n * x.mult)}</b> DPS, not sustained` : w.dmg ? `<b>${fmt(w.dmg)}</b> a shot${w.cd ? ', every ' + fmt(w.cd + w.sd) + 's' : ''}` : w.blast ? `<b>${fmt(w.blast)}</b> area` : 'ability';
  const bits = [x.t === 'R' ? 'Ranged' : x.t === 'M' ? 'Melee' : x.t === 'C' ? 'Charge' : 'Special', `AP ${x.ap}`];
  if (x.t === 'R') bits.push(`range ${fmt(x.range)}`);
  if (w.pm) bits.push(`${fmt(w.dmg * x.mult)} a minute each`); else if (w.k === 'area') bits.push(`${fmt(w.blast)} a minute to each model in the cone`);
  if (w.blast && w.k !== 'area') bits.push(`${fmt(w.blast)} blast${w.aoe ? ', radius ' + fmt(w.aoe) : ''}`);
  if (x.t === 'R' && (w.hit < 1 || w.hitB < 1)) bits.push(`hits ${Math.round(w.hit * 100)}% infantry, ${Math.round(w.hitB * 100)}% large`);
  if (w.isp) bits.push(`ignores ${Math.round(w.isp * 100)}% of saves`);
  if (x.t === 'R' && w.mov < 1) bits.push(`×${w.mov} moving`);
  const eff = Object.entries(w.eff).filter(([, v]) => Math.abs(v - 1) > .001).map(([k, v]) => `×${v} ${(CLS[k] || k).toLowerCase()}`);
  return `<div class="wrow${x.sus ? '' : ' off'}"><span class="w-n"><b>${esc(x.name)}${x.n > 1 ? ` ×${x.n}` : ''}</b>${isNew ? ' <em class="chg">added</em>' : chg ? ' <em class="chg">changed</em>' : ''}<small>${bits.join(' · ')}${eff.length ? ' · ' + eff.join(', ') : ''}</small></span><span class="w-d">${main}</span></div>`;
}
const UTABS = [['stats', 'Stats and weapons'], ['kit', 'Wargear'], ['vs', 'Matchups']];
function drawUnit() {
  const u = UP.u, st = view(u, UP.lo), base = stock(u), def = st.def, el = $('#up-dyn'); if (!el) return;
  const tab = UTABS.some(t => t[0] === S.ut) ? S.ut : 'stats';
  const upk = Object.entries(st.upkeep).map(([k, v]) => `${fmt(v)} ${{ req: 'Requisition', pow: 'Power', dom: 'Dominion' }[k]}`).join(', ');
  const delta = (k, o = {}) => { const d = Math.abs((st[k] || 0) - (base[k] || 0)) > .05 ? (st[k] || 0) - (base[k] || 0) : 0, good = o.lowGood ? d < 0 : d > 0; return d ? ` <em class="${good ? 'up' : 'down'}">${signed(d, o.d ?? 1)}${o.unit || ''}</em>` : ''; };
  const stat = (label, val, k, o = {}) => `<div><dt${o.tip ? ` title="${o.tip}"` : ''}>${label}</dt><dd>${val}${k ? delta(k, o) : ''}</dd></div>`;
  const presets = [['stock', 'Stock', Engine.blank(u.id)], ['best', 'Best kit', bestLo(u)], ['mine', 'My kit', mineLo(u)]];
  const curPreset = presets.find(p => sameLo(p[2], st.lo));
  const totalUp = st.cost.req || st.cost.pow || st.cost.dom;
  const foe = S.b !== u ? S.b : S.a, pinned = S.pins.includes(u.id);
  const facts = [F[u.f].name, u.hero ? 'Commander' : u.tl, CLS[st.cls] || st.cls, def.role, st.defId !== u.id ? def.n : '', st.mspec ? 'melee specialist (takes 30% less melee damage)' : '', st.fly ? 'flying' : '', st.stealth ? 'stealth' : ''].filter(Boolean).map(esc);
  const build = [u.buildNote ? 'Build ' + esc(u.buildNote) + (/^[\d.]+$/.test(u.buildNote) ? ' s' : '') : '', upk ? 'upkeep ' + upk + ' a minute' : '', esc(u.costNote || '')].filter(Boolean);
  let body = '';
  if (tab === 'stats') {
    body = `<dl class="kv wide">${stat('Invulnerable save', st.inv ? st.inv + '%' : 'none', 'inv', { d: 0, unit: '%' })}${stat('Models', fmt(st.models), 'models', { d: 0 })}${stat('Range', st.range ? fmt(st.range) : 'melee', 'range', { d: 0 })}${stat('Speed', fmt(st.speed), 'speed')}
      ${stat('Sight', fmt(st.vision), 'vision', { d: 0 })}${stat('Armour of Contempt', st.aoc ? fmt(st.aoc) : 'none', 'aoc', { d: 0 })}${stat('Toughness', fmt(st.ehp), 'ehp', { d: 0, tip: 'HP divided by the share of AP 1 damage that gets through' })}${stat('Income-seconds', Math.round(st.secs) || '?', 'secs', { d: 0, lowGood: 1, tip: 'The cost, upgrades included, in seconds of base income' })}</dl>
    <p class="note">Toughness is HP divided by the share of AP 1 damage that gets through. Income-seconds is the cost in seconds of base income.</p>
    <h2>Weapons</h2>
    <div class="wlist">${st.weapons.map(x => weaponRow(x, base)).join('')}</div>
    <p class="note">Whole-squad figures. Dimmed rows are abilities, charges or alternate fire modes and are not counted in DPS.${st.weapons.some(x => x.w.k === 'estimate' && x.sus) ? ' Single-shot weapons are averaged over their cooldown.' : ''}${st.weapons.some(x => x.w.k === 'area') ? ' Flamer damage is per model in the cone.' : ''}</p>
    ${st.abil.length ? `<h2>Abilities</h2><div class="alist">${st.abil.map(x => { const a = D.abilities[x.a], up = D.upgrades[x.from]; return `<div class="arow">${icoHtml(a.i || (up && up.i), 'sm')}<div><b>${esc(a.n)}</b><span class="meta">${abilMeta(a)} · ${x.src === 'upgrade' ? 'from ' + esc(up.n) : x.src === 'attach' ? 'when attached to a squad' : 'built in'}</span>${a.lines.length ? `<span class="o-lines">${a.lines.map(l => `<span>${esc(l)}</span>`).join('')}</span>` : a.d ? `<span class="desc">${lines(a.d).join(' · ')}</span>` : ''}</div></div>`; }).join('')}</div>` : ''}
    ${st.dps ? `<h2>Damage against armour</h2>${penChart(st, base)}` : ''}
    ${W ? `<p class="note"><a href="#codex/factions-${F[u.f].wiki}-${u.hero ? 'commanders' : 'units'}">Codex notes on ${F[u.f].name} ${u.hero ? 'commanders' : 'units'}</a></p>` : ''}`;
  } else if (tab === 'kit') {
    const svs = slotViews(st), groups = svs.filter(v => v.kind !== 'fixed'), built = svs.filter(v => v.kind === 'fixed' && v.items.length);
    const att = u.hero ? [] : Engine.attachable(def);
    const res = Object.entries(D.research).filter(([, r]) => r.f === u.f).map(([id, r]) => { const on = st.lo.r.includes(id), lo2 = { ...st.lo, r: on ? st.lo.r.filter(x => x !== id) : [...st.lo.r, id] }, o = view(u, lo2); const ch = on ? deltaChips(o, st) : deltaChips(st, o); return { id, r, on, ch }; }).filter(x => x.ch.length || x.on);
    const vetMax = Math.max(0, ...Object.values(def.vet).map(a => a.length));
    const vetLine = n => n ? Object.entries(def.vet).map(([k, a]) => `+${Math.round(a[n - 1] * 100)}% ${{ hp: 'HP', dmg: 'damage' }[k] || k}`).join(', ') : 'no bonus';
    body = `${groups.length ? wargearGrid(u, st, groups) + '<p class="note">Laid out as the in-game Wargear menu (U): each column is one slot, with its options stacked above it. Click an option to equip it, and again to take it off.</p>' + slotList(u, st, groups) : '<p class="note">No Wargear.</p>'}
    ${built.length ? `<section class="slot"><h3>Built in <small>comes with the squad</small></h3><div class="opts">${built.map(v => builtCard(v.items[0].id, v.s)).join('')}</div></section>` : ''}
    ${vetMax ? `<section class="slot"><h3>Veterancy <small>${st.lo.v ? `level ${st.lo.v}: ${vetLine(st.lo.v)}${def.xp[st.lo.v - 1] ? `, ${fmt(def.xp.slice(0, st.lo.v).reduce((a, b) => a + b, 0))} XP in total` : ''}` : 'earned from damage dealt'}</small></h3>
      <div class="chips vet">${[...Array(vetMax + 1).keys()].map(n => `<button class="chip${n && st.vetNeed === n ? ' need' : ''}" data-vet="${n}" aria-pressed="${st.lo.v === n}">${n}</button>`).join('')}</div></section>` : ''}
    ${att.length ? `<section class="slot"><h3>Attached commander <small>only the commander's built-in bonus is counted</small></h3><div class="opts">${att.map(c => { const a = attachInfo(c); return `<button class="opt" data-att="${c.id}" aria-pressed="${st.lo.c === c.id}"><span class="ico sm"><img src="${sq(c)}" alt=""></span><span class="o-main"><span class="o-top"><b>${esc(c.name)}</b>${a ? `<span class="o-meta">${esc(a.n)}</span>` : ''}</span>${a ? `<span class="o-lines">${a.lines.map(l => `<span>${esc(l)}</span>`).join('')}</span>` : ''}</span><span class="o-check"></span></button>`; }).join('')}</div></section>` : ''}
    ${res.length ? `<section class="slot"><h3>Research <small>costs time only</small></h3><div class="opts">${res.map(x => `<button class="opt" data-res="${x.id}" aria-pressed="${x.on}">${icoHtml(x.r.i, 'sm')}<span class="o-main"><span class="o-top"><b>${esc(x.r.n)}</b><span class="o-meta">${fmt(x.r.t)}s${x.r.at.length ? ' · ' + esc(x.r.at[0]) : ''}${x.r.req.length ? ' · needs ' + esc(x.r.req.join(', ')) : ''}</span></span><span class="o-fx">${x.ch.join('')}</span></span><span class="o-check"></span></button>`).join('')}</div></section>` : ''}`;
  } else {
    const others = U.filter(o => o.id !== u.id && !o.hero).map(o => cur(o));
    const kills = others.map(o => [o, Engine.ttk(st, o, 'best')]).sort((a, b) => a[1] - b[1]).slice(0, 8);
    const threats = others.map(o => [o, Engine.ttk(o, st, 'best') * Math.max(o.secs, 1)]).sort((a, b) => a[1] - b[1]).slice(0, 8).map(([o]) => [o, Engine.ttk(o, st, 'best')]);
    body = `<div class="two"><div><h2>Kills these fastest</h2>${kills.map(([o, t]) => urow(o.u, mmss(t), '', o.enc)).join('')}</div><div><h2>Cheap squads that kill it</h2>${threats.map(([o, t]) => urow(o.u, mmss(t), '', o.enc)).join('')}</div></div>
    <p class="note">Time to kill, one squad against one, using the better of ranged or melee. This squad has the kit above; the others are ${S.kit === 'stock' ? 'stock' : S.kit === 'best' ? 'on their best kits' : 'on your saved kits'}.</p>`;
  }
  el.innerHTML = `
    <div class="up-title"><img src="${sq(u)}" alt=""><div><h1>${esc(u.name)}</h1><p>${facts.join(' · ')}</p>${build.length ? `<p>${build.join(' · ')}</p>` : ''}</div></div>
    <div class="up-sum" id="up-sum"><span class="sum-cost"><small>${totalUp ? 'Cost with upgrades' : 'Cost'}</small>${costHtml(st.total, { pop: st.pop })}${totalUp ? `<em>${costHtml(st.cost, { plus: 1 })}${st.time ? `, ${fmt(st.time)}s to fit` : ''}</em>` : ''}</span>
      ${[['HP', fmt(st.hp), 'hp', 0], ['Armour', st.armour, 'armour', 0], ['Ranged DPS', st.r ? fmt(st.r) : '–', 'r', 1], ['Melee DPS', st.m ? fmt(st.m) : '–', 'm', 1]].map(([l, v, k, d]) => `<span><small>${l}</small><b>${v}</b>${delta(k, { d })}</span>`).join('')}</div>
    <div class="tools up-presets"><span class="kitseg"><small>Loadout</small><span class="seg">${presets.map(([k, t]) => `<button data-preset="${k}" aria-pressed="${!!curPreset && curPreset[0] === k}"${k === 'mine' && !mine[u.id] ? ' disabled title="Fit any upgrade and it is saved here"' : ''}>${t}</button>`).join('')}</span></span>
      ${curPreset ? '' : '<span class="note">Custom</span>'}${st.vetNeed > st.lo.v ? `<span class="note warn">Needs veterancy ${st.vetNeed}</span>` : ''}
      <span class="sp"></span><a class="btn sm ghost" href="#duel/${u.id}/${foe.id}/${st.enc || '-'}">Duel</a><button class="btn sm ghost" data-pin="${u.id}" data-pin-label aria-pressed="${pinned}">${pinned ? 'In compare' : 'Compare'}</button><button class="btn sm ghost" data-share>Copy link</button></div>
    <div class="utabs" role="tablist">${UTABS.map(([k, t]) => `<button role="tab" data-ut="${k}" aria-selected="${k === tab}">${t}${k === 'kit' && st.lo.p.length ? ` <small>${st.lo.p.length}</small>` : ''}</button>`).join('')}</div>
    ${body}`;
}
function attachInfo(c) {
  const s = D.defs[c.id].slots.find(s => s.ty === 'attach' && s.pre); if (!s) return null;
  const up = D.upgrades[s.pre], a = up.ab.map(x => D.abilities[x]).find(a => a.sc === 'attached') || D.abilities[up.ab[0]];
  return a ? { n: up.n, lines: a.lines } : null;
}
function builtCard(id, s) {
  const up = D.upgrades[id], abil = up.ab.map(a => D.abilities[a]), ls = [...up.lines, ...abil.flatMap(a => a.lines)];
  return `<div class="opt built">${icoHtml(up.i || (abil[0] && abil[0].i), 'sm')}<span class="o-main"><span class="o-top"><b>${esc(up.n)}</b><span class="o-meta">${slotName(s.tag)}${abil[0] ? ' · ' + abilMeta(abil[0]) : ''}</span></span>
    ${ls.length ? `<span class="o-lines">${ls.map(l => `<span>${esc(l)}</span>`).join('')}</span>` : up.d || (abil[0] && abil[0].d) ? `<span class="o-desc">${lines(up.d || abil[0].d).join(' · ')}</span>` : ''}</span></div>`;
}
document.addEventListener('click', e => {
  const t = e.target; if (!t.closest) return;
  if (S.view === 'unit') {
    const st = view(UP.u, UP.lo);
    const o = t.closest('button[data-opt][data-si]'); if (o) { const id = o.dataset.opt || null, si = +o.dataset.si, v = Engine.slotView(st, si), it = v.items.find(x => x.id === id);
      if (!it || it.lock || (it.on && it.def)) return;          // no free slot, or already the as-built weapon
      if (it.on && v.kind === 'equip') { const d = v.items.find(x => x.def); setLo(Engine.toggle(st, si, d ? d.id : null), true); return; }   // clicking the equipped weapon again goes back to the as-built one
      setLo(Engine.toggle(st, si, id), true); return; }
    const vb = t.closest('[data-vet]'); if (vb) { setLo({ ...st.lo, v: +vb.dataset.vet }, true); return; }
    const ab = t.closest('[data-att]'); if (ab) { setLo({ ...st.lo, c: st.lo.c === ab.dataset.att ? '' : ab.dataset.att }, true); return; }
    const rb = t.closest('button[data-res]'); if (rb) { const id = rb.dataset.res; setLo({ ...st.lo, r: st.lo.r.includes(id) ? st.lo.r.filter(x => x !== id) : [...st.lo.r, id] }, true); return; }
    const pb = t.closest('[data-preset]'); if (pb) { const k = pb.dataset.preset; setLo(k === 'stock' ? Engine.blank(UP.u.id) : k === 'best' ? bestLo(UP.u) : mineLo(UP.u), false); return; }
    const tb = t.closest('[data-ut]'); if (tb) { S.ut = tb.dataset.ut; drawUnit(); return; }
    const sh = t.closest('[data-share]'); if (sh) { navigator.clipboard?.writeText(location.href).then(() => { sh.textContent = 'Link copied'; setTimeout(() => { sh.textContent = 'Copy link'; }, 1600); }); return; }
  }
  const fb = t.closest('[data-f]'); if (fb && S.view === 'roster') { S.f = fb.dataset.f; history.replaceState(null, '', '#roster/' + S.f); S.lastView = location.hash; VIEWS.roster([S.f]); return; }
  const fc = t.closest('[data-fac]'); if (fc) { location.hash = '#faction/' + fc.dataset.fac; return; }
  const lb = t.closest('[data-layout]'); if (lb) { S.layout = lb.dataset.layout; store.set('layout', S.layout); drawRoster(); return; }
  const th = t.closest('th[data-col]'); if (th && S.view === 'roster') { const k = th.dataset.col; S.tsort = { k, dir: S.tsort.k === k ? -S.tsort.dir : (k === 'name' || k === 'cls' ? 1 : -1) }; drawRoster(); return; }
  const uf = t.closest('[data-uf]'); if (uf) { S.uf = uf.dataset.uf; history.replaceState(null, '', `#upgrades/${S.utab}/${S.uf}`); S.lastView = location.hash; VIEWS.upgrades([]); return; }
  const ut = t.closest('[data-utab]'); if (ut) { S.utab = ut.dataset.utab; history.replaceState(null, '', `#upgrades/${S.utab}/${S.uf}`); S.lastView = location.hash; VIEWS.upgrades([]); return; }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'q') { S.q = t.value.trim().toLowerCase(); drawRoster(); }
  if (t.id === 'uq') { S.uq = t.value.trim().toLowerCase(); drawUpgrades(); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'sort') { S.sort = t.value; drawRoster(); }
  if (t.id === 'ukind') { S.ukind = t.value; drawUpgrades(); }
  if (t.id === 'cmp-add' && byId[t.value]) togglePin(t.value);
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
  $('#v-upgrades').innerHTML = `${pageHead('Upgrades', '', true)}
    <div class="tools"><span class="seg">${[['wargear', 'Squad upgrades'], ['research', 'Research']].map(([k, t]) => `<button data-utab="${k}" aria-pressed="${S.utab === k}">${t}</button>`).join('')}</span>
      ${S.utab === 'wargear' ? `<label class="inl">Type <select id="ukind">${UKINDS.map(([k, t]) => `<option value="${k}"${S.ukind === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>` : ''}
      <span class="sp"></span><input type="search" id="uq" placeholder="Filter by name or effect" aria-label="Filter upgrades" value="${esc(S.uq)}"></div>
    <div class="tools">${fchips('data-uf', S.uf)}</div>
    <div id="ug-out"></div>
    <details class="howto"><summary>How upgrades work</summary>
      <p><b>Squad upgrades</b> are bought on a squad in the field, from its Wargear menu. They cost resources and take a few seconds to fit. Some slots let you swap later for the price of the other option; others are a one-time choice.</p>
      <p><b>Squad-size upgrades</b> add models, which raises HP and damage together. Most need a veterancy level, a higher base tier or research first.</p>
      <p><b>Veterancy</b> comes from dealing damage. Every level adds maximum HP (and damage for Space Marines), and unlocks some upgrades.</p>
      <p><b>Research</b> is bought at buildings, costs only time, and lasts the match.</p>
      <p><b>Commanders</b> choose wargear and traits the same way, and give a bonus to the squad they attach to.</p></details>`;
  drawUpgrades();
};
function drawUpgrades() {
  const out = $('#ug-out'); if (!out) return; const q = S.uq;
  if (S.utab === 'research') {
    const fs = S.uf === 'all' ? FK : [S.uf];
    out.innerHTML = fs.map(f => { const rs = Object.entries(D.research).filter(([, r]) => r.f === f && (!q || (r.n + ' ' + r.d + ' ' + r.lines.join(' ')).toLowerCase().includes(q))); if (!rs.length) return '';
      return `<div data-fc="${f}"><div class="fhead"><img src="${sym(f)}" alt=""><h2>${F[f].name}</h2><span>${plural(rs.length, 'research item')}, time only</span></div><div class="reslist wide">${rs.map(([id, r]) => resCard(id, r)).join('')}</div></div>`; }).join('') || '<p class="note">No research matches.</p>';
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
  out.innerHTML = html ? `<p class="note">${plural(n, 'upgrade')}. Changes are measured on the stock squad.</p>` + html : '<p class="note">No upgrade matches.</p>';
}

/* ---------- compare ---------- */
VIEWS.compare = args => {
  if (args[0]) { const ids = args[0].split(',').filter(id => byId[id]).slice(0, 4); if (ids.length) { S.pins = ids; store.set('pins', ids); drawSub(); } }
  const us = S.pins.map(id => cur(byId[id])), v = $('#v-compare');
  const add = us.length < 4 ? `<label class="inl">Add <select id="cmp-add"><option value="">Choose a squad</option>${FK.map(k => `<optgroup label="${F[k].name}">${facUnits(k).filter(u => !S.pins.includes(u.id)).map(u => `<option value="${u.id}">${esc(u.name)}</option>`).join('')}</optgroup>`).join('')}</select></label>` : '';
  const head = pageHead('Compare', '', true) + `<div class="tools">${kitSeg()}${add}</div>`;
  if (!us.length) { v.innerHTML = head + `<p class="note">Add up to four squads to see them side by side.</p>`; return; }
  const rows = [['HP', 'hp', 1], ['Models', 'models', 0], ['Armour', 'armour', 1], ['Invulnerable save', 'inv', 1, x => x ? x + '%' : 'none'], ['Toughness vs AP 1', 'ehp', 1], ['Ranged DPS', 'r', 1], ['Melee DPS', 'm', 1],
    ['Range', 'range', 1, x => x ? fmt(x) : 'melee'], ['Speed', 'speed', 1], ['Sight', 'vision', 1], ['Population', 'pop', -1], ['Cost, income-seconds', 'secs', -1, x => x ? Math.round(x) : '?'], ['HP per income-second', 'hpsec', 1], ['DPS per pop', 'dpspop', 1]];
  const row = ([label, k, better, f]) => { const vals = us.map(u => u[k] || 0), mx = Math.max(...vals), best = better > 0 ? mx : better < 0 ? Math.min(...vals.filter(x => x > 0)) : null, uniq = new Set(vals).size > 1;
    return `<tr><th>${label}</th>${us.map((u, i) => `<td class="n${uniq && best != null && vals[i] === best ? ' best' : ''}">${f ? f(vals[i]) : fmt(vals[i])}</td>`).join('')}</tr>`; };
  v.innerHTML = head + `<div class="tw"><table class="cmp">
    <tr class="head"><th></th>${us.map(u => `<td data-fc="${u.f}"><a href="#unit/${u.id}${u.enc ? '/' + u.enc : ''}"><img src="${sq(u.u)}" alt=""><b>${esc(u.name)}</b></a>${costHtml(u.total, { pop: u.pop })}<div class="kitrow">${u.lo.p.map(p => `<span title="${esc(D.upgrades[p].n)}">${icoHtml(D.upgrades[p].i, 'xs')}</span>`).join('') || '<small>stock</small>'}</div><button class="linkbtn" data-pin="${u.id}">Remove</button></td>`).join('')}</tr>
    ${rows.map(row).join('')}
    <tr><th>Class</th>${us.map(u => `<td>${CLS[u.cls] || u.cls}${u.mspec ? ', melee specialist' : ''}${u.fly ? ', flying' : ''}</td>`).join('')}</tr>
    <tr><th>Main weapons</th>${us.map(u => `<td class="wl">${u.weapons.filter(w => w.sus).map(w => `${esc(w.name)}${w.n > 1 ? ' ×' + w.n : ''} <span>AP ${w.ap}</span>`).join('<br>') || 'none'}</td>`).join('')}</tr>
  </table></div>
  <p class="note">The best value in each row is highlighted.</p>
  ${us.length > 1 ? `<h2>Time to kill each other</h2>
  <div class="tw"><table><tr><th>Attacker</th>${us.map(u => `<th class="n">kills ${esc(u.name)}</th>`).join('')}</tr>${us.map(a => `<tr><td>${esc(a.name)}</td>${us.map(b => a === b ? '<td class="n nil">·</td>' : (() => { const t = Engine.ttk(a, b, 'best'), back = Engine.ttk(b, a, 'best'); return `<td class="n"><a class="${t < back ? 'up' : t > back ? 'down' : ''}" href="#duel/${a.id}/${b.id}/${a.enc || '-'}/${b.enc || '-'}">${mmss(t)}</a></td>`; })()).join('')}</tr>`).join('')}</table></div>
  <p class="note">Each squad uses its better attack. Green means the attacker wins that duel. Select a time to open the duel.</p>` : ''}`;
};

// Pointing at a tile in the Wargear grid marks its row in the list below.
document.addEventListener('mouseover', e => { const t = e.target.closest && e.target.closest('.wt'); document.querySelectorAll('.opt.hl').forEach(x => x.classList.remove('hl'));
  if (t) { const r = document.querySelector(`.opt[data-opt="${CSS.escape(t.dataset.opt)}"][data-si="${t.dataset.si}"]`); if (r) r.classList.add('hl'); } });
