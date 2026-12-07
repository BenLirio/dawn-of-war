/* Field Manual V2: shared helpers, data preparation, the damage rules, routing, search palette and compare tray.
   views.js and tools.js add the pages. Plain scripts sharing one global scope, loaded in that order. */
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = n => n == null || Number.isNaN(n) ? '?' : (Math.abs(n) >= 100 ? Math.round(n).toLocaleString('en-US') : (+n.toFixed(1)).toString());
const mmss = s => isFinite(s) ? (s >= 60 ? Math.floor(s / 60) + 'm ' + String(Math.round(s % 60)).padStart(2, '0') + 's' : Math.round(s) + 's') : 'never';
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

const F = {
  spm: { name: 'Space Marines', code: 'SPM', res: 'Requisition · Power · Command Points', line: 'Few squads, heavy armour, every shot counted.', fig: 'spm_terminator', wiki: 'space-marines' },
  ork: { name: 'Orks', code: 'ORK', res: 'Requisition · Power · Waaagh!', line: 'Cheap bodies, loud guns and a rising Waaagh!', fig: 'ork_warboss', wiki: 'orks' },
  nec: { name: 'Necrons', code: 'NEC', res: 'Dominion · Command Points', line: 'One resource, a spreading Power Matrix and squads that get back up.', fig: 'nec_lychguard', wiki: 'necrons' },
  adm: { name: 'Adeptus Mechanicus', code: 'ADM', res: 'Requisition · Power · Command Points', line: 'Cheap Skitarii at range, bound together by the Noosphere Network.', fig: 'adm_skimarshaluniq', wiki: 'adeptus-mechanicus' },
};
const FK = Object.keys(F);
const CLS = { Infantry: 'Infantry', HeavyInfantry: 'Heavy infantry', Vehicle: 'Vehicle', Monster: 'Monster' };
const INC = { req: 310 / 60, pow: 15 / 60, dom: 24.6 / 60 };
const hud = n => `img/hud/Generic_Icon_${n}.png`, sq = u => `img/UnitCards/${u.sq}`, rd = u => `img/renders/${u.mdl}.webp`, sym = f => `img/faction/FACTIONSYMBOL_${F[f].code}_M.png`;

let D, U, W = null, MX = null, byId = {};
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('dow4.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('dow4.' + k, JSON.stringify(v)); } catch { } } };
const S = {
  f: 'all', cls: 'all', heroes: true, sort: 'tier', q: '', layout: store.get('layout', 'cards'), tsort: { k: 'hp', dir: -1 },
  a: null, b: null, mode: 'best', cond: { a: { mov: false, cov: false }, b: { mov: false, cov: false } },
  mp: 0, msort: 'name', pins: [], kma: 'spm', kmb: 'ork', kmm: 'ttk', kmh: false, cf: new Set(FK), lastView: '#home', view: null,
};

/* ---------- damage rules (order read from the game code) ---------- */
function armourMult(arm, ap) { return 1 - Math.min(1, Math.max(0, arm - ap) * 0.08); }
// Effective squad DPS of att against def in one mode ('R' or 'M').
// Attacker side first (class multiplier, hit chance, moving, cover split), then on the target the melee-specialist rule,
// the larger of armour and save, and a floor of 10% of the hit. o.mov: attacker moving. o.cov: target in cover.
function eff(att, def, mode, o = {}) {
  const head = mode === 'R' ? att.r : att.m; if (!head) return 0;
  if (mode === 'R' && !att.range) return 0;
  const all = att.weapons.filter(w => w.mode === mode), ws = all.filter(w => w.sus), sum = ws.reduce((s, w) => s + w.dps, 0);
  const parts = sum > 0 ? ws.map(w => ({ k: w.dps / sum, ap: w.ap, isp: w.isp, eff: w.eff, hit: (def.big ? w.hitB : w.hit) ?? 1, mov: w.mov ?? 1, cov: w.cov ?? .5 }))
    : [{ k: 1, ap: all.length ? Math.max(...all.map(w => w.ap)) : 0, isp: 0, eff: {}, hit: 1, mov: mode === 'R' ? .7 : 1, cov: .5 }];
  let t = 0;
  for (const p of parts) {
    const save = (def.inv / 100) * (1 - p.isp);
    let taken = Math.min(armourMult(def.armour, p.ap), 1 - save);
    if (mode === 'M' && def.meleeSpec) taken *= 0.7;
    taken = Math.max(0.1, taken);
    let out = (p.eff[def.cls] ?? 1) * p.hit;
    if (mode === 'R' && o.mov) out *= p.mov;
    if (mode === 'R' && o.cov) out *= p.cov;
    t += head * p.k * out * taken;
  }
  return t;
}
function bestEff(att, def, mode, o) {
  if (mode !== 'best') return { d: eff(att, def, mode, o), m: mode };
  const r = eff(att, def, 'R', o), m = eff(att, def, 'M', o); return r >= m ? { d: r, m: 'R' } : { d: m, m: 'M' };
}
const ttk = (att, def, mode, o) => { const e = bestEff(att, def, mode, o).d; return e > 0 ? def.hp / e : Infinity; };

/* ---------- data ---------- */
function tierLabel(u) {
  if (u.hero && u.f === 'spm') return 'Chapter Keep';
  if (u.f === 'ork') return u.tier.replace(/^W(\d+)$/, 'Waaagh! $1');
  if (u.f === 'adm' && /^\d+$/.test(u.tier)) return 'Noosphere ' + u.tier;
  return u.tier;
}
const RANKED = ['hp', 'armour', 'r', 'm', 'dps', 'range', 'speed', 'secs', 'ehp'];
function prep() {
  U = D.units; U.forEach((u, i) => {
    byId[u.id] = u; u.i = i;
    u.secs = Math.max(u.req / INC.req, u.pow / INC.pow, u.dom / INC.dom);
    u.dps = Math.max(u.r, u.m); u.ehp = u.hp / armourMult(u.armour, 1);
    u.hpsec = u.secs ? u.hp / u.secs : 0; u.dpspop = u.pop ? u.dps / u.pop : 0;
    u.tl = tierLabel(u); u.search = (u.name + ' ' + u.alias + ' ' + F[u.f].name).toLowerCase();
  });
  U.max = {}; for (const k of [...RANKED, 'hpsec', 'dpspop', 'req', 'pow', 'dom', 'pop', 'inv']) U.max[k] = Math.max(...U.map(u => u[k] || 0));
  U.forEach(u => { u.rank = {}; for (const k of RANKED) u.rank[k] = 1 + U.filter(o => (o[k] || 0) > (u[k] || 0)).length; });
  S.a = byId.unit_nec_warrior_gaussflayer_default || U[0]; S.b = byId.unit_spm_intercessor_boltrifle_default || U[1];
  S.pins = store.get('pins', []).filter(id => byId[id]);
  $('#stamp').innerHTML = `Patch <b>${esc(D.patch)}</b><br>Build <b>${esc(D.version.split('.').slice(0, 2).join('.'))}</b>`;
}
const facUnits = f => U.filter(u => u.f === f);

/* ---------- shared markup ---------- */
function costHtml(u, pop = true) {
  const p = [];
  if (u.req) p.push(`<span title="Requisition"><img src="${hud('Requisition')}" alt="Requisition">${fmt(u.req)}</span>`);
  if (u.pow) p.push(`<span title="Power"><img src="${hud('Power')}" alt="Power">${fmt(u.pow)}</span>`);
  if (u.dom) p.push(`<span title="Dominion"><i class="domi"></i>${fmt(u.dom)}</span>`);
  if (u.waaagh) p.push(`<span title="Waaagh! level needed" style="color:var(--ork)">W${fmt(u.waaagh)}</span>`);
  if (pop && u.pop) p.push(`<span title="Population"><img src="${hud('Population')}" alt="Population">${fmt(u.pop)}</span>`);
  return `<div class="cost">${p.join('') || '<span style="color:var(--dim)">no cost</span>'}</div>`;
}
function unitCard(u) {
  const pinned = S.pins.includes(u.id);
  return `<a class="unit plate" data-fc="${u.f}" href="#unit/${u.id}">
    <div class="art"><span class="tier${u.hero ? ' cmd' : ''}">${u.hero ? 'Commander' : esc(u.tl)}</span>${u.roleIcon ? `<img class="role" src="img/hud/${u.roleIcon}" alt="">` : ''}
      <img class="r" src="${rd(u)}" alt="" loading="lazy"><span class="pin" role="button" tabindex="0" data-pin="${u.id}" aria-pressed="${pinned}" aria-label="${pinned ? 'Remove from' : 'Add to'} comparison" title="${pinned ? 'Remove from' : 'Add to'} comparison">${pinned ? '✓' : '+'}</span></div>
    <div class="body"><b>${esc(u.name)}</b>${costHtml(u)}
    <div class="mini"><span>HP</span><i><u style="width:${100 * u.hp / U.max.hp}%"></u></i><em>${fmt(u.hp)}</em>
    <span>DPS</span><i><u style="width:${100 * u.dps / U.max.dps}%"></u></i><em>${fmt(u.dps)}</em>
    <span>ARM</span><i><u style="width:${10 * u.armour}%"></u></i><em>${u.armour}</em></div></div></a>`;
}
const urow = (o, right, cls = '') => `<a class="urow ${cls}" href="#unit/${o.id}" style="text-decoration:none"><img src="${sq(o)}" alt="" loading="lazy"><span>${esc(o.name)}</span>${right != null ? `<em>${right}</em>` : ''}</a>`;
const fchips = (attr, cur, all = true) => (all ? `<button class="chip" ${attr}="all" aria-pressed="${cur === 'all'}">All</button>` : '') +
  FK.map(k => `<button class="chip" data-fc="${k}" ${attr}="${k}" aria-pressed="${cur === k}"><img src="${sym(k)}" alt="">${F[k].name}</button>`).join('');

/* ---------- tooltip ---------- */
const tipEl = () => $('#tip');
function tipShow(html, e) {
  const t = tipEl(); t.innerHTML = html; t.hidden = false;
  const w = t.offsetWidth, h = t.offsetHeight;
  t.style.left = Math.max(8, Math.min(e.clientX + 16, innerWidth - w - 8)) + 'px';
  t.style.top = Math.max(8, e.clientY + 18 + h > innerHeight ? e.clientY - h - 12 : e.clientY + 18) + 'px';
}
const tipHide = () => { tipEl().hidden = true; };

/* ---------- compare tray ---------- */
function togglePin(id) {
  const i = S.pins.indexOf(id);
  if (i >= 0) S.pins.splice(i, 1); else { if (S.pins.length >= 4) S.pins.shift(); S.pins.push(id); }
  store.set('pins', S.pins); drawTray();
  $$(`[data-pin="${id}"]`).forEach(p => { const on = S.pins.includes(id); p.setAttribute('aria-pressed', on); if (p.classList.contains('pin')) p.textContent = on ? '✓' : '+'; });
  $$('[data-pin]').forEach(p => { if (!S.pins.includes(p.dataset.pin) && p.getAttribute('aria-pressed') === 'true') { p.setAttribute('aria-pressed', false); if (p.classList.contains('pin')) p.textContent = '+'; } });
  if (S.view === 'compare') { history.replaceState(null, '', '#compare/' + S.pins.join(',')); VIEWS.compare([S.pins.join(',')]); }
}
function drawTray() {
  const t = $('#tray'); t.hidden = !S.pins.length || S.view === 'compare';
  if (t.hidden) return;
  t.innerHTML = `<span class="lab">Compare</span>${S.pins.map(id => `<span class="slot" data-fc="${byId[id].f}"><img src="${sq(byId[id])}" alt="">${esc(byId[id].name)}<button data-pin="${id}" aria-label="Remove ${esc(byId[id].name)}">×</button></span>`).join('')}
    ${S.pins.length > 1 ? `<a class="btn" href="#compare/${S.pins.join(',')}">Compare ${S.pins.length}</a>` : '<span class="note">pin one more</span>'}`;
}

/* ---------- search palette ---------- */
const PAGES = [['roster', 'Roster', 'Every squad and commander'], ['duel', 'Duel', 'Two squads, who drops first'], ['matrix', 'Kill matrix', 'One army against another'], ['charts', 'Charts', 'Cost against value'],
  ['economy', 'Economy', 'Income calculator'], ['maps', 'Maps', 'Tactical maps of every battlefield'], ['rules', 'Rules of thumb', 'The numbers worth knowing'], ['codex', 'Codex', 'The full written reference']];
let palSel = 0, palItems = [];
function hl(text, q) { const i = text.toLowerCase().indexOf(q); return i < 0 || !q ? esc(text) : esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length)); }
function palSearch(q) {
  q = q.trim().toLowerCase(); const out = [];
  const score = (s, extra = '') => { s = s.toLowerCase(); return s === q ? 0 : s.startsWith(q) ? 1 : (' ' + s).includes(' ' + q) ? 2 : s.includes(q) ? 3 : extra.includes(q) ? 4 : 9; };
  const take = (arr, n) => arr.filter(x => x.s < 9).sort((a, b) => a.s - b.s).slice(0, n);
  if (!q) {
    out.push(['Go to', PAGES.map(p => ({ href: '#' + p[0], gl: p[1][0], t: p[1], d: p[2] }))]);
    FK.forEach(f => out[0][1].push({ href: '#faction/' + f, img: sym(f), t: F[f].name, d: 'Faction dossier' }));
    return out;
  }
  const us = take(U.map(u => ({ s: score(u.name, u.search), href: '#unit/' + u.id, img: sq(u), t: u.name, d: `${F[u.f].name} · ${u.hero ? 'Commander' : u.tl} · ${fmt(u.hp)} HP`, k: 'Squad' })), 8);
  if (us.length) out.push(['Squads', us]);
  const fs = take(FK.map(f => ({ s: score(F[f].name), href: '#faction/' + f, img: sym(f), t: F[f].name, d: 'Faction dossier', k: 'Faction' })), 4);
  if (fs.length) out.push(['Factions', fs]);
  if (MX) { const ms = take(MX.map(m => ({ s: score(m.title, (m.biome || '').toLowerCase()), href: '#map/' + m.id, img: m.minimap ? `maps/${m.id}_t.jpg` : null, gl: 'M', t: m.title, d: `${m.group === 'Multiplayer' ? m.mode : m.group} · ${m.players} players · ${m.size[0]} × ${m.size[1]} m`, k: 'Map' })), 5); if (ms.length) out.push(['Maps', ms]); }
  const ps = take(PAGES.map(p => ({ s: score(p[1], p[2].toLowerCase()), href: '#' + p[0], gl: p[1][0], t: p[1], d: p[2], k: 'Page' })), 4);
  if (ps.length) out.push(['Pages', ps]);
  if (W && q.length > 1) {
    const title = id => W.byId[id].title;
    const cs = take(W.sections.map(x => { const st = score(x.t); const inText = st === 9 ? x.x.toLowerCase().indexOf(q) : -1;
      return { s: st < 9 ? st : inText >= 0 ? 5 : 9, href: `#codex/${x.p}${x.h ? '/' + x.h : ''}`, gl: '§', t: x.t, tq: 1, d: st < 9 || inText < 0 ? title(x.p) : title(x.p) + ' · …' + x.x.slice(Math.max(0, inText - 30), inText + 70) + '…', k: 'Codex' }; }), 8);
    if (cs.length) out.push(['Codex', cs]);
  }
  return out;
}
function palDraw() {
  const q = $('#pal-q').value, groups = palSearch(q), ql = q.trim().toLowerCase(); palItems = groups.flatMap(g => g[1]);
  palSel = Math.min(palSel, Math.max(0, palItems.length - 1)); let n = 0;
  $('#pal-list').innerHTML = groups.map(([g, items]) => `<div class="pal-g">${g}</div>` + items.map(it => { const i = n++; return `<button class="pal-i${i === palSel ? ' sel' : ''}" data-pi="${i}">${it.img ? `<img src="${it.img}" alt="">` : `<span class="gl">${it.gl || '›'}</span>`}<span><b>${hl(it.t, ql)}</b><small>${hl(it.d || '', ql)}</small></span>${it.k ? `<em>${it.k}</em>` : ''}</button>`; }).join('')).join('')
    || `<div class="pal-g">Nothing matches “${esc(q)}”</div>`;
}
function palOpen(seed = '') { const d = $('#pal'); if (!d.open) d.showModal(); $('#pal-q').value = seed; palSel = 0; palDraw(); $('#pal-q').focus(); }
function palGo(i) { const it = palItems[i]; if (!it) return; $('#pal').close(); location.hash = it.href; }

/* ---------- routing ---------- */
const VIEWS = {};   // name -> render(args); filled in by views.js and tools.js
const NAV_OF = { faction: 'roster', compare: 'roster' };
function setTheme(f) { if (f && F[f]) document.body.dataset.theme = f; else delete document.body.dataset.theme; }
function show(name, args) {
  const changed = S.view !== name; S.view = name;
  $$('section.view').forEach(s => s.classList.toggle('on', s.id === 'v-' + name));
  $$('.nav a').forEach(a => a.dataset.v === (NAV_OF[name] || name) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  { const cur = $('.nav a[aria-current]'), nav = $('.nav'); if (cur && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = cur.offsetLeft - nav.offsetLeft - (nav.clientWidth - cur.offsetWidth) / 2; }
  setTheme(null); VIEWS[name](args || []); drawTray();
  if (changed) scrollTo(0, 0);
}
function route() {
  let h = location.hash.slice(1); try { h = decodeURIComponent(h); } catch { }
  const [v, ...rest] = (h || 'home').split('/');
  if (v === 'unit' && byId[rest[0]]) { if (!S.view) show('roster', []); openUnit(byId[rest[0]]); return; }
  if ($('#sheet').open) $('#sheet').close();
  const name = v === 'map' ? 'maps' : VIEWS[v] ? v : 'home';
  S.lastView = '#' + (h || 'home');
  show(name, v === 'map' ? ['map', rest.join('/')] : rest);
}
