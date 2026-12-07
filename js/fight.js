/* Field Manual V3: the duel (two squads, each with its own kit) and the kill matrix. */
'use strict';

/* ---------- duel ---------- */
const duelLo = k => S['l' + k] || kitLo(S[k]);
const duelSt = k => view(S[k], duelLo(k));
VIEWS.duel = args => {
  if (byId[args[0]]) { if (S.a !== byId[args[0]]) S.la = null; S.a = byId[args[0]]; }
  if (byId[args[1]]) { if (S.b !== byId[args[1]]) S.lb = null; S.b = byId[args[1]]; }
  if (args[2] != null && byId[args[0]]) S.la = args[2] === '-' ? Engine.blank(S.a.id) : Engine.decode(S.a.id, args[2]);
  if (args[3] != null && byId[args[1]]) S.lb = args[3] === '-' ? Engine.blank(S.b.id) : Engine.decode(S.b.id, args[3]);
  if (!$('#duel')) $('#v-duel').innerHTML = `${pageHead('Head to head', 'Duel', 'Two squads at full strength, each firing its sustained weapons at the other. Fit upgrades on either side and the result updates. It ignores abilities, reinforcement and micro, so read it as a baseline.')}
    <div class="tools"><span class="seg" id="mode">${[['best', 'Best attack'], ['R', 'Shooting'], ['M', 'Melee']].map(([k, l]) => `<button data-m="${k}">${l}</button>`).join('')}</span><button class="chip" data-swap>Swap sides</button><span class="sp"></span><a class="chip" id="duel-mx">Whole armies in the matrix</a></div>
    <div class="duel" id="duel"></div>
    <div class="two"><div><h3 class="lab" id="ansT"></h3><div class="tw" id="answers"></div></div><div><h3 class="lab" id="preyT"></h3><div class="tw" id="prey"></div></div></div>
    <p class="note" style="margin-top:8px">The two tables use the rest of the roster with the site-wide kit setting. ${kitSeg()}</p>`;
  else { const ks = $('#v-duel .kitseg'); if (ks) ks.outerHTML = kitSeg(); }
  drawDuel();
};
function duelKit(k, st) {
  const u = S[k], presets = [['stock', 'Stock', Engine.blank(u.id)], ['best', 'Best', bestLo(u)], ['mine', 'Mine', mineLo(u)]], e = Engine.encode(st.lo);
  const picks = [];
  st.slots.forEach((s, si) => { if (!s.cap) return; for (const o of s.opts) { const id = o.u, up = D.upgrades[id];
    const on = s.in.includes(id) || s.conv === id || (s.pre === id && !s.in.length && !s.conv && (!Engine.isConvert(id) || Engine.convertTarget(id) === st.defId));
    picks.push(`<button class="dk" data-dk="${k}:${si}:${id}" aria-pressed="${on}" title="${esc(up.n)}${o.vet ? ' (veterancy ' + o.vet + ')' : ''}">${icoHtml(up.i, 'sm')}</button>`); } });
  const vetMax = Math.max(0, ...Object.values(st.def.vet).map(a => a.length));
  return `<div class="duel-kit"><span class="seg">${presets.map(([p, t, lo], i) => `<button data-dp="${k}:${p}" aria-pressed="${i === presets.findIndex(x => Engine.encode(x[2]) === e)}">${t}</button>`).join('')}</span>
    ${vetMax ? `<label class="inl">Vet <select data-dv="${k}">${[...Array(vetMax + 1).keys()].map(n => `<option${st.lo.v === n ? ' selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}
    ${picks.length ? `<div class="dks">${picks.join('')}</div>` : '<span class="note">No upgrades to fit.</span>'}
    ${st.lo.p.length ? `<span class="note">${st.lo.p.map(p => esc(D.upgrades[p].n)).join(' · ')}</span>` : ''}</div>`;
}
function drawDuel() {
  const a = duelSt('a'), b = duelSt('b'), { mode, cond } = S, oa = { mov: cond.a.mov, cov: cond.b.cov }, ob = { mov: cond.b.mov, cov: cond.a.cov };
  const ea = Engine.bestEff(a, b, mode, oa), eb = Engine.bestEff(b, a, mode, ob), ta = ea.d ? b.hp / ea.d : Infinity, tb = eb.d ? a.hp / eb.d : Infinity;
  const mname = m => m === 'R' ? 'shooting' : 'in melee', win = ta < tb ? a : (tb < ta ? b : null), end = Math.min(ta, tb);
  history.replaceState(null, '', `#duel/${a.id}/${b.id}/${a.enc || '-'}/${b.enc || '-'}`); S.lastView = location.hash;
  const side = (u, e, t, tOther, key) => { const left = isFinite(tOther) ? Math.max(0, 1 - t / tOther) : 1, wins = t < tOther, paper = e.m === 'R' ? u.r : u.m;
    return `<div class="fighter panel ${key}${!wins && t !== tOther ? ' lost' : ''}" data-fc="${u.f}"><div class="f-top"><a class="fart" href="#unit/${u.id}${u.enc ? '/' + u.enc : ''}" title="Open the squad page"><img src="${rd(u.u)}" alt="${esc(u.name)}"></a><div class="f-id">
      <select id="sel-${key}" aria-label="${key === 'a' ? 'First' : 'Second'} squad">${unitOptions(u.u)}</select>${costHtml(u.total, { pop: u.pop })}</div></div>
    ${duelKit(key, u)}
    <div class="cond"><label class="inl" title="Most ranged weapons deal less while the squad moves"><input type="checkbox" data-cond="${key}.mov"${cond[key].mov ? ' checked' : ''}> On the move</label><label class="inl" title="Ranged damage is split with the cover piece, usually half each"><input type="checkbox" data-cond="${key}.cov"${cond[key].cov ? ' checked' : ''}> In cover</label></div>
    <dl class="kv"><dt>HP / armour / save</dt><dd>${fmt(u.hp)} / ${u.armour} / ${u.inv ? u.inv + '%' : 'none'}</dd>
    <dt>Damage on paper</dt><dd>${fmt(paper)} DPS ${mname(e.m)}</dd>
    <dt>After defences</dt><dd>${fmt(e.d)} DPS (${paper ? Math.round(100 * e.d / paper) : 0}%)</dd>
    <dt>Kills the other in</dt><dd>${mmss(t)}</dd></dl>
    <div class="hpbar" title="HP left when the fight ends"><u style="width:${wins ? 100 * left : 0}%"></u></div>
    <span class="note">${wins ? `Wins with about ${Math.round(100 * left)}% HP left` : (t === tOther ? 'Dead heat' : 'Destroyed')}</span></div>`; };
  const tapeRow = (u, t) => { const p = isFinite(t) && isFinite(end) ? Math.round(Math.min(100, 100 * end / t)) : 0; return `<div data-fc="${u.f}"><u style="width:${p}%"></u><span>${esc(u.name)} · ${p}% of the kill</span></div>`; };
  $('#duel').innerHTML = side(a, ea, ta, tb, 'a') + `<div class="verdict"${win ? ` data-fc="${win.f}"` : ''}><span class="eyebrow">${win ? 'Victor' : 'Result'}</span><span class="big">${win ? esc(win.name) : (isFinite(end) ? 'Dead heat' : 'Stalemate')}</span>
    ${isFinite(end) ? `<span class="t">${mmss(end)}</span><span class="note">fight length</span>` : '<span class="note">neither can hurt the other this way</span>'}
    <div class="tape">${tapeRow(a, ta)}${tapeRow(b, tb)}</div><span class="note">How far each side got when the fight ended.</span></div>` + side(b, eb, tb, ta, 'b');
  const table = (rows, headL) => `<table><tr><th>Squad</th><th class="n">${headL}</th><th class="n">Eff. DPS</th><th class="n">Income-s</th></tr>${rows.map(r => `<tr data-fc="${r.u.f}"><td>${urow(r.u.u, null, 'flat', r.u.enc)}</td><td class="n">${mmss(r.t)}</td><td class="n">${fmt(r.d)}</td><td class="n">${Math.round(r.u.secs)}</td></tr>`).join('')}</table>`;
  const pool = U.filter(u => !u.hero).map(u => cur(u));
  $('#ansT').textContent = `Fastest killers of ${b.name}`;
  $('#answers').innerHTML = table(pool.filter(u => u.id !== b.id).map(u => ({ u, d: Engine.bestEff(u, b, mode, { cov: cond.b.cov }).d, t: Engine.ttk(u, b, mode, { cov: cond.b.cov }) })).sort((x, y) => x.t - y.t).slice(0, 8), 'Time to kill');
  $('#preyT').textContent = `What ${a.name} kills fastest`;
  $('#prey').innerHTML = table(pool.filter(u => u.id !== a.id).map(u => ({ u, d: Engine.bestEff(a, u, mode, { mov: cond.a.mov }).d, t: Engine.ttk(a, u, mode, { mov: cond.a.mov }) })).sort((x, y) => x.t - y.t).slice(0, 8), 'Time to kill');
  $$('#mode button').forEach(x => x.setAttribute('aria-pressed', x.dataset.m === mode));
  $('#duel-mx').href = `#matrix/${a.f}/${b.f}`;
}

/* ---------- kill matrix ---------- */
const lerp = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t));
function heat(t) {          // 0 fast kill .. 1 slow
  const stops = [[255, 236, 176], [242, 164, 58], [178, 54, 31], [58, 26, 20]], x = Math.max(0, Math.min(1, t)) * 3, i = Math.min(2, Math.floor(x));
  return lerp(stops[i], stops[i + 1], x - i);
}
VIEWS.matrix = args => {
  if (F[args[0]] || args[0] === 'all') S.kma = args[0]; if (F[args[1]] || args[1] === 'all') S.kmb = args[1];
  const seg = (attr, c, items) => `<span class="seg">${items.map(([k, l]) => `<button ${attr}="${k}" aria-pressed="${c === k}">${l}</button>`).join('')}</span>`;
  const fsel = (id, c) => `<select id="${id}"><option value="all"${c === 'all' ? ' selected' : ''}>All factions</option>${FK.map(k => `<option value="${k}"${c === k ? ' selected' : ''}>${F[k].name}</option>`).join('')}</select>`;
  const pick = f => U.filter(u => (f === 'all' || u.f === f) && (S.kmh || !u.hero)).map(u => cur(u));
  const rows = pick(S.kma), cols = pick(S.kmb), mode = S.mode;
  let h = `<thead><tr><th class="corner">Rows attack<br>Columns defend</th>${cols.map(c => `<th data-fc="${c.f}"><div><img src="${sq(c.u)}" alt="">${esc(c.name)}</div></th>`).join('')}</tr></thead><tbody>`;
  for (const r of rows) {
    h += `<tr><th data-fc="${r.f}"><img src="${sq(r.u)}" alt=""><span>${esc(r.name)}</span></th>`;
    for (const c of cols) {
      if (r.id === c.id) { h += '<td class="self"></td>'; continue; }
      const t = Engine.ttk(r, c, mode), back = Engine.ttk(c, r, mode); let bg, txt, fg = '#0a0908';
      if (S.kmm === 'ttk') {
        if (!isFinite(t)) { bg = '#15171b'; txt = '–'; fg = '#716d64'; }
        else { const x = Math.log(Math.max(5, t) / 5) / Math.log(60); bg = `rgb(${heat(x)})`; txt = t < 99.5 ? Math.round(t) : Math.round(t / 60) + 'm'; if (x > .6) fg = '#ece3cf'; }
      } else {
        if (!isFinite(t) && !isFinite(back)) { bg = '#15171b'; txt = '–'; fg = '#716d64'; }
        else { const left = t < back ? (isFinite(back) ? 1 - t / back : 1) : -(isFinite(t) ? 1 - back / t : 1), al = .18 + .82 * Math.abs(left);
          bg = left >= 0 ? `rgba(111,208,140,${al})` : `rgba(240,112,94,${al})`; txt = (left > 0 ? '+' : left < 0 ? '−' : '') + Math.round(Math.abs(left) * 100); fg = Math.abs(left) > .55 ? '#0a0908' : '#ece3cf'; }
      }
      h += `<td data-r="${r.id}" data-c="${c.id}" style="background:${bg};color:${fg}">${txt}</td>`;
    }
    h += '</tr>';
  }
  $('#v-matrix').innerHTML = `${pageHead('Army against army', 'Kill matrix', 'Every squad of one army against every squad of another. Switch between stock squads and kitted ones to see how much the upgrades move each matchup.')}
    <div class="tools">${kitSeg()}<label class="inl">Attackers ${fsel('kma', S.kma)}</label><label class="inl">Defenders ${fsel('kmb', S.kmb)}</label></div>
    <div class="tools">${seg('data-kmm', S.kmm, [['ttk', 'Time to kill'], ['duel', 'Duel result']])}${seg('data-kmode', S.mode, [['best', 'Best attack'], ['R', 'Shooting'], ['M', 'Melee']])}
      <label class="inl"><input type="checkbox" id="kmh"${S.kmh ? ' checked' : ''}> Commanders</label><span class="sp"></span>
      <span class="km-scale">${S.kmm === 'ttk' ? `5 s<i style="background:linear-gradient(90deg,rgb(${heat(0)}),rgb(${heat(.33)}),rgb(${heat(.66)}),rgb(${heat(1)}))"></i>5 min+` : `loses<i style="background:linear-gradient(90deg,#f0705e,#1c1f24,#6fd08c)"></i>wins`}</span></div>
    <div class="km-read panel" id="km-read"><span class="note">Tap a cell to read the matchup.</span></div>
    <div class="tw km-wrap"><table class="kill" id="km">${h}</tbody></table></div>
    <p class="note" style="margin-top:8px">${S.kmm === 'ttk' ? 'Seconds for the row squad to destroy the column squad at full strength, shown in minutes past 99 s. A dash means it cannot hurt the target this way.' :
      'The share of its HP the winner keeps when the two squads fight it out: plus when the row squad wins, minus when it loses. It ignores cost, so read it next to the prices.'}
      ${S.kit === 'stock' ? 'Squads are stock.' : S.kit === 'best' ? 'Both armies have their best kit fitted.' : 'Both armies use the kits you saved.'}</p>`;
};
function kmInfo(td) {
  const r = cur(byId[td.dataset.r]), c = cur(byId[td.dataset.c]);
  const er = Engine.bestEff(r, c, S.mode), ec = Engine.bestEff(c, r, S.mode), t = er.d ? c.hp / er.d : Infinity, back = ec.d ? r.hp / ec.d : Infinity;
  return { r, c, html: `<b>${esc(r.name)} → ${esc(c.name)}</b><span>Kills in <i>${mmss(t)}</i> at <i>${fmt(er.d)}</i> effective DPS ${er.m === 'R' ? 'shooting' : 'in melee'}</span><span>Is killed in <i>${mmss(back)}</i></span><span>${t < back ? `${esc(r.name)} wins the duel` : t > back ? `${esc(c.name)} wins the duel` : 'Dead heat'} · cost ${Math.round(r.secs)} vs ${Math.round(c.secs)} income-s</span>` };
}

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const t = e.target; if (!t.closest) return;
  if (S.view === 'duel') {
    const m = t.closest('#mode [data-m]'); if (m) { S.mode = m.dataset.m; drawDuel(); return; }
    if (t.closest('[data-swap]')) { [S.a, S.b, S.la, S.lb] = [S.b, S.a, S.lb, S.la]; const c = S.cond; S.cond = { a: c.b, b: c.a }; drawDuel(); return; }
    const dk = t.closest('[data-dk]'); if (dk) { const [k, si, id] = dk.dataset.dk.split(':'), st = duelSt(k), was = dk.getAttribute('aria-pressed') === 'true', lo = Engine.toggle(st, +si, id);
      if (!was) { const op = st.slots[+si].opts.find(x => x.u === id); if (op && op.vet) lo.v = Math.max(lo.v, op.vet); }
      S['l' + k] = lo; drawDuel(); return; }
    const dp = t.closest('[data-dp]'); if (dp) { const [k, p] = dp.dataset.dp.split(':'), u = S[k]; S['l' + k] = p === 'stock' ? Engine.blank(u.id) : p === 'best' ? bestLo(u) : mineLo(u); drawDuel(); return; }
  }
  if (S.view === 'matrix') {
    const mm = t.closest('[data-kmm]'); if (mm) { S.kmm = mm.dataset.kmm; VIEWS.matrix([]); return; }
    const mo = t.closest('[data-kmode]'); if (mo) { S.mode = mo.dataset.kmode; VIEWS.matrix([]); return; }
    const td = t.closest('table.kill td[data-r]'); if (td) { const i = kmInfo(td); $$('table.kill td.sel').forEach(x => x.classList.remove('sel')); td.classList.add('sel');
      $('#km-read').innerHTML = `<div class="km-txt">${i.html}</div><a class="btn sm" href="#duel/${i.r.id}/${i.c.id}/${i.r.enc || '-'}/${i.c.enc || '-'}">Open duel</a>`; return; }
  }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'sel-a') { S.a = byId[t.value]; S.la = null; drawDuel(); } if (t.id === 'sel-b') { S.b = byId[t.value]; S.lb = null; drawDuel(); }
  if (t.dataset.dv) { const k = t.dataset.dv; S['l' + k] = { ...duelSt(k).lo, v: +t.value }; drawDuel(); }
  if (t.dataset.cond) { const [k, c] = t.dataset.cond.split('.'); S.cond[k][c] = t.checked; drawDuel(); }
  if (t.id === 'kma' || t.id === 'kmb') { S[t.id] = t.value; history.replaceState(null, '', `#matrix/${S.kma}/${S.kmb}`); S.lastView = location.hash; VIEWS.matrix([]); }
  if (t.id === 'kmh') { S.kmh = t.checked; VIEWS.matrix([]); }
});
document.addEventListener('mousemove', e => {
  if (S.view !== 'matrix' || !e.target.closest || matchMedia('(hover:none)').matches) return;
  const td = e.target.closest('table.kill td[data-r]'); if (td) tipShow(kmInfo(td).html, e); else tipHide();
});
