/* Field Manual V3: shared helpers, data preparation, loadout store, shared markup, search and routing.
   Plain scripts sharing one global scope: engine.js, ui.js, units.js, fight.js, tools.js, play.js (in that order). */
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = n => n == null || Number.isNaN(n) ? '?' : (Math.abs(n) >= 100 ? Math.round(n).toLocaleString('en-US') : (+n.toFixed(1)).toString());
const mmss = s => isFinite(s) ? (s >= 60 ? Math.floor(s / 60) + 'm ' + String(Math.round(s % 60)).padStart(2, '0') + 's' : Math.round(s) + 's') : 'never';
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const signed = (n, d = 1) => (n > 0 ? '+' : '−') + (Math.abs(n) >= 100 ? Math.round(Math.abs(n)).toLocaleString('en-US') : (+Math.abs(n).toFixed(d)).toString());

const F = {
  spm: { name: 'Space Marines', short: 'Marines', code: 'SPM', res: 'Requisition · Power · Command Points', line: 'Few squads, heavy armour, every shot counted.', fig: 'spm_terminator', wiki: 'space-marines' },
  ork: { name: 'Orks', short: 'Orks', code: 'ORK', res: 'Requisition · Power · Waaagh!', line: 'Cheap bodies, loud guns and a rising Waaagh!', fig: 'ork_warboss', wiki: 'orks' },
  nec: { name: 'Necrons', short: 'Necrons', code: 'NEC', res: 'Dominion · Command Points', line: 'One resource, a spreading Power Matrix and squads that get back up.', fig: 'nec_lychguard', wiki: 'necrons' },
  adm: { name: 'Adeptus Mechanicus', short: 'Mechanicus', code: 'ADM', res: 'Requisition · Power · Command Points', line: 'Cheap Skitarii at range, bound together by the Noosphere Network.', fig: 'adm_skimarshaluniq', wiki: 'adeptus-mechanicus' },
};
const FK = Object.keys(F);
const CLS = { LightInfantry: 'Light infantry', Infantry: 'Infantry', HeavyInfantry: 'Heavy infantry', LightVehicle: 'Light vehicle', Vehicle: 'Vehicle', HeavyVehicle: 'Heavy vehicle', Monster: 'Monster', Hero: 'Commander', Structure: 'Structure' };
const INC = Engine.INC;
const hud = n => `img/hud/Generic_Icon_${n}.png`, sq = u => `img/UnitCards/${u.sq}`, rd = u => `img/renders/${u.mdl}.webp`, sym = f => `img/faction/FACTIONSYMBOL_${F[f].code}_M.png`;
const upi = i => i ? `img/upg/${i}.png` : '';
const SLOT_NAME = { weapon: 'Weapon', equipment: 'Wargear', equipment1: 'Wargear', equipment2: 'Wargear', sergeant: 'Sergeant', trait: 'Trait', moremodels: 'Squad size', moremodels2: 'Squad size', nob: 'Squad leader',
  ability: 'Ability', ability1: 'Ability', ability2: 'Ability', ability3: 'Ability', improvement: 'Improvement', attach: 'When attached', attachment: 'When attached', protocol: 'Protocol', protocolswitch: 'Protocol', datasmith: 'Datasmith',
  defaultability: 'Built in', starterskill: 'Built in', teleport: 'Ability', battlecry: 'Ability', charge: 'Ability', constructionability: 'Construction', hiddenability: 'Built in', preinstall: 'Built in', specialtls: 'Special' };
const slotName = t => SLOT_NAME[(t || '').toLowerCase()] || (t || '').replace(/\d+$/, '').replace(/^./, c => c.toUpperCase());

let D, U, W = null, MX = null, byId = {};
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('dow4.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('dow4.' + k, JSON.stringify(v)); } catch { } } };
const S = {
  kit: store.get('kit', 'stock'),          // which loadout the whole site shows: stock, best (strongest wargear) or mine (saved per squad)
  f: 'all', cls: 'all', heroes: true, sort: 'tier', q: '', layout: store.get('layout', 'cards'), tsort: { k: 'hp', dir: -1 },
  a: null, b: null, la: null, lb: null, mode: 'best', cond: { a: { mov: false, cov: false }, b: { mov: false, cov: false } },
  pins: [], kma: 'spm', kmb: 'ork', kmm: 'ttk', kmh: false, cf: new Set(FK), lastView: '#home', view: null,
  uf: 'all', uq: '', ukind: 'all', utab: 'wargear',
};

/* ---------- loadouts ---------- */
const mine = store.get('mine', {});          // squad id -> encoded loadout the player saved
const bestCache = {}, viewCache = new Map();
function tierLabel(u) {
  if (u.hero && u.f === 'spm') return 'Chapter Keep';
  if (u.f === 'ork') return u.tier.replace(/^W(\d+)$/, 'Waaagh! $1');
  if (u.f === 'adm' && /^\d+$/.test(u.tier)) return 'Noosphere ' + u.tier;
  return u.tier;
}
// A resolved squad with the roster fields the pages read (id, name, tier label, value measures).
function view(u, lo) {
  const key = u.id + '|' + Engine.encode(lo); let v = viewCache.get(key);
  if (!v) {
    v = Engine.resolve(lo);
    Object.assign(v, { id: u.id, u, tl: u.tl, sq: u.sq, mdl: u.mdl, hpsec: v.secs ? v.hp / v.secs : 0, dpspop: v.pop ? v.dps / v.pop : 0, enc: Engine.encode(v.lo) });
    if (viewCache.size > 4000) viewCache.clear();
    viewCache.set(key, v);
  }
  return v;
}
const stock = u => view(u, Engine.blank(u.id));
const bestLo = u => bestCache[u.id] || (bestCache[u.id] = Engine.strongest(u.id));
const mineLo = u => mine[u.id] ? Engine.decode(u.id, mine[u.id]) : Engine.blank(u.id);
const kitLo = (u, kit = S.kit) => kit === 'best' ? bestLo(u) : kit === 'mine' ? mineLo(u) : Engine.blank(u.id);
const cur = (u, kit) => view(u, kitLo(u, kit));            // the squad as the current kit setting shows it
function saveMine(u, lo) { const e = Engine.encode(lo); if (e) mine[u.id] = e; else delete mine[u.id]; store.set('mine', mine); }
function setKit(k) { S.kit = k; store.set('kit', k); rank(); }
const KITS = [['stock', 'Stock', 'As built, no upgrades'], ['best', 'Best kit', 'The wargear that adds the most damage, every squad-size upgrade taken'], ['mine', 'My kits', 'The loadouts you saved on each squad page']];
const kitSeg = () => `<span class="seg kitseg" role="group" aria-label="Loadout shown">${KITS.map(([k, t, d]) => `<button data-kit="${k}" aria-pressed="${S.kit === k}" title="${d}">${t}</button>`).join('')}</span>`;

/* ---------- data ---------- */
const RANKED = ['hp', 'armour', 'r', 'm', 'dps', 'range', 'speed', 'secs', 'ehp'];
let MAXV = {};
function rank() {
  const vs = U.map(u => cur(u));
  MAXV = {}; for (const k of [...RANKED, 'hpsec', 'dpspop', 'pop', 'inv']) MAXV[k] = Math.max(1e-9, ...vs.map(v => v[k] || 0));
}
function prep() {
  Engine.init(D);
  U = D.units; U.forEach((u, i) => { byId[u.id] = u; u.i = i; u.tl = tierLabel(u); u.search = (u.name + ' ' + u.alias + ' ' + F[u.f].name).toLowerCase(); });
  rank();
  S.a = byId.unit_nec_warrior_gaussflayer_default || U[0]; S.b = byId.unit_spm_intercessor_boltrifle_default || U[1];
  S.pins = store.get('pins', []).filter(id => byId[id]);
  $('#stamp').innerHTML = `Patch <b>${esc(D.patch)}</b> · build <b>${esc(D.version.split('.').slice(0, 2).join('.'))}</b>`;
}
const facUnits = f => U.filter(u => u.f === f);
// every squad that is offered an upgrade, for the upgrade browser and search
let UPG_OWNERS = null;
function upgOwners() {
  if (UPG_OWNERS) return UPG_OWNERS; UPG_OWNERS = {};
  const seen = new Set();
  const walk = (u, defId) => { if (seen.has(u.id + defId)) return; seen.add(u.id + defId); const def = D.defs[defId];
    for (const s of def.slots) { for (const o of [...s.opts, ...(s.pre ? [{ u: s.pre, pre: 1 }] : [])]) { (UPG_OWNERS[o.u] = UPG_OWNERS[o.u] || []).some(x => x.u === u) || UPG_OWNERS[o.u].push({ u, slot: s, opt: o, pre: !!o.pre && !s.opts.some(x => x.u === o.u) });
      if (Engine.isConvert(o.u)) walk(u, Engine.convertTarget(o.u)); } } };
  U.forEach(u => walk(u, u.id));
  return UPG_OWNERS;
}

/* ---------- shared markup ---------- */
const RES_ICON = { req: ['Requisition', 'Requisition'], pow: ['Power', 'Power'], dom: ['Dominion', 'Dominion'], pop: ['Population', 'Population'] };
const resIcon = k => `<img class="ri" src="${hud(RES_ICON[k][0])}" alt="${RES_ICON[k][1]}">`;
// c: {req,pow,dom,waaagh}; opts.pop adds population; opts.plus prefixes each amount with + (an upgrade's extra cost)
function costHtml(c, o = {}) {
  const p = [], pre = o.plus ? '+' : '';
  if (c.req) p.push(`<span class="c-req" title="Requisition">${resIcon('req')}${pre}${fmt(c.req)}</span>`);
  if (c.pow) p.push(`<span class="c-pow" title="Power">${resIcon('pow')}${pre}${fmt(c.pow)}</span>`);
  if (c.dom) p.push(`<span class="c-dom" title="Dominion">${resIcon('dom')}${pre}${fmt(c.dom)}</span>`);
  if (c.waaagh) p.push(`<span class="c-waaagh" title="Waaagh! level needed">W${fmt(c.waaagh)}</span>`);
  if (o.pop) p.push(`<span class="c-pop" title="Population">${resIcon('pop')}${fmt(o.pop)}</span>`);
  if (o.time) p.push(`<span class="c-time" title="Seconds to fit">${fmt(o.time)}s</span>`);
  return `<span class="cost">${p.join('') || '<span class="free">free</span>'}</span>`;
}
const icoHtml = (i, cls = '') => `<span class="ico ${cls}">${i ? `<img src="${upi(i)}" alt="" loading="lazy">` : '<i></i>'}</span>`;
function unitCard(u) {
  const v = cur(u), s = stock(u), pinned = S.pins.includes(u.id), up = v.upgraded;
  const bar = (label, k, max, val) => `<span>${label}</span><i><u style="width:${Math.min(100, 100 * (s[k] || 0) / max)}%"></u>${up && v[k] > s[k] ? `<u class="plus" style="left:${Math.min(100, 100 * s[k] / max)}%;width:${Math.min(100, 100 * v[k] / max) - Math.min(100, 100 * s[k] / max)}%"></u>` : ''}</i><em class="${up && v[k] !== s[k] ? 'chg' : ''}">${val}</em>`;
  return `<a class="ucard" data-fc="${u.f}" href="#unit/${u.id}${v.enc ? '/' + v.enc : ''}">
    <div class="art"><img src="${rd(u)}" alt="" loading="lazy"><span class="tier${u.hero ? ' cmd' : ''}">${u.hero ? 'Commander' : esc(u.tl)}</span>${u.roleIcon ? `<img class="role" src="img/hud/${u.roleIcon}" alt="">` : ''}
      <span class="pin" role="button" tabindex="0" data-pin="${u.id}" aria-pressed="${pinned}" aria-label="${pinned ? 'Remove from' : 'Add to'} comparison" title="${pinned ? 'Remove from' : 'Add to'} comparison">${pinned ? '✓' : '+'}</span></div>
    <div class="body"><b>${esc(u.name)}</b>${costHtml(v.total, { pop: v.pop })}
      <div class="mini">${bar('HP', 'hp', MAXV.hp, fmt(v.hp))}${bar('DPS', 'dps', MAXV.dps, fmt(v.dps))}${bar('ARM', 'armour', 10, v.armour)}</div>
      ${up ? `<div class="kitrow">${v.lo.p.slice(0, 5).map(p => icoHtml(D.upgrades[p].i, 'xs')).join('')}${v.lo.p.length > 5 ? `<small>+${v.lo.p.length - 5}</small>` : ''}</div>` : ''}</div></a>`;
}
const urow = (o, right, cls = '', enc = '') => `<a class="urow ${cls}" data-fc="${o.f}" href="#unit/${o.id}${enc ? '/' + enc : ''}"><img src="${sq(o)}" alt="" loading="lazy"><span>${esc(o.name)}</span>${right != null ? `<em>${right}</em>` : ''}</a>`;
const fchips = (attr, curv, all = true) => `<span class="chips">${all ? `<button class="chip" ${attr}="all" aria-pressed="${curv === 'all'}">All</button>` : ''}` +
  FK.map(k => `<button class="chip" data-fc="${k}" ${attr}="${k}" aria-pressed="${curv === k}"><img src="${sym(k)}" alt=""><span>${F[k].short}</span></button>`).join('') + '</span>';
const pageHead = (eyebrow, title, text = '') => `<div class="ph"><span class="eyebrow">${eyebrow}</span><h1>${title}</h1>${text ? `<p>${text}</p>` : ''}</div>`;
const unitOptions = sel => FK.map(k => `<optgroup label="${F[k].name}">${facUnits(k).map(u => `<option value="${u.id}"${u === sel ? ' selected' : ''}>${esc(u.name)}</option>`).join('')}</optgroup>`).join('');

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
  $$('[data-pin]').forEach(p => { const on = S.pins.includes(p.dataset.pin); p.setAttribute('aria-pressed', on); if (p.classList.contains('pin')) p.textContent = on ? '✓' : '+'; });
  if (S.view === 'compare') { history.replaceState(null, '', '#compare/' + S.pins.join(',')); VIEWS.compare([S.pins.join(',')]); }
}
function drawTray() {
  const t = $('#tray'); t.hidden = !S.pins.length || S.view === 'compare' || S.view === 'play';
  if (t.hidden) return;
  t.innerHTML = `<span class="lab">Compare</span><span class="slots">${S.pins.map(id => `<span class="slot" data-fc="${byId[id].f}"><img src="${sq(byId[id])}" alt=""><span>${esc(byId[id].name)}</span><button data-pin="${id}" aria-label="Remove ${esc(byId[id].name)}">×</button></span>`).join('')}</span>
    ${S.pins.length > 1 ? `<a class="btn sm" href="#compare/${S.pins.join(',')}">Compare ${S.pins.length}</a>` : '<span class="note">pin one more</span>'}`;
}

/* ---------- search palette ---------- */
const PAGES = [['roster', 'Roster', 'Every squad and commander'], ['upgrades', 'Upgrades', 'Every piece of wargear and research'], ['duel', 'Duel', 'Two squads with their loadouts, who drops first'], ['matrix', 'Kill matrix', 'One army against another'],
  ['charts', 'Charts', 'Cost against value'], ['economy', 'Economy', 'Income calculator'], ['maps', 'Maps', 'Tactical maps of every battlefield'], ['rules', 'Rules of thumb', 'The numbers worth knowing'], ['codex', 'Codex', 'The full written reference'], ['play', 'Play', 'Phone companion for a match']];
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
  const us = take(U.map(u => ({ s: score(u.name, u.search), href: '#unit/' + u.id, img: sq(u), t: u.name, d: `${F[u.f].name} · ${u.hero ? 'Commander' : u.tl} · ${fmt(stock(u).hp)} HP`, k: 'Squad' })), 8);
  if (us.length) out.push(['Squads', us]);
  const own = upgOwners();
  const ups = take(Object.entries(D.upgrades).filter(([id]) => own[id]).map(([id, up]) => ({ s: score(up.n), href: '#unit/' + own[id][0].u.id + '/~' + id, img: upi(up.i), t: up.n, d: `${own[id].map(x => x.u.name).slice(0, 3).join(', ')} · ${slotName(up.slot)}`, k: 'Upgrade' })), 8);
  if (ups.length) out.push(['Upgrades', ups]);
  const rs = take(Object.entries(D.research).map(([id, r]) => ({ s: score(r.n), href: '#upgrades/research/' + r.f, img: upi(r.i), t: r.n, d: `${F[r.f].name} research · ${r.d.split('\n')[0]}`, k: 'Research' })), 5);
  if (rs.length) out.push(['Research', rs]);
  const fs = take(FK.map(f => ({ s: score(F[f].name), href: '#faction/' + f, img: sym(f), t: F[f].name, d: 'Faction dossier', k: 'Faction' })), 4);
  if (fs.length) out.push(['Factions', fs]);
  if (MX) { const ms = take(MX.map(m => ({ s: score(m.title, (m.biome || '').toLowerCase()), href: '#map/' + m.id, img: m.minimap ? `maps/${m.id}_t.jpg` : null, gl: 'M', t: m.title, d: `${m.group === 'Multiplayer' ? m.mode : m.group} · ${m.players} players · ${m.size[0]} × ${m.size[1]} m`, k: 'Map' })), 5); if (ms.length) out.push(['Maps', ms]); }
  const ps = take(PAGES.map(p => ({ s: score(p[1], p[2].toLowerCase()), href: '#' + p[0], gl: p[1][0], t: p[1], d: p[2], k: 'Page' })), 4);
  if (ps.length) out.push(['Pages', ps]);
  if (W && q.length > 1) {
    const title = id => W.byId[id].title;
    const cs = take(W.sections.map(x => { const st = score(x.t); const inText = st === 9 ? x.x.toLowerCase().indexOf(q) : -1;
      return { s: st < 9 ? st : inText >= 0 ? 5 : 9, href: `#codex/${x.p}${x.h ? '/' + x.h : ''}`, gl: '§', t: x.t, d: st < 9 || inText < 0 ? title(x.p) : title(x.p) + ' · …' + x.x.slice(Math.max(0, inText - 30), inText + 70) + '…', k: 'Codex' }; }), 8);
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
const VIEWS = {};   // name -> render(args); filled in by the page scripts
const NAV_OF = { faction: 'roster', compare: 'roster', unit: 'roster', home: 'home', charts: 'more', economy: 'more', maps: 'more', rules: 'more', codex: 'more', play: 'more', more: 'more' };
function setTheme(f) { if (f && F[f]) document.body.dataset.theme = f; else delete document.body.dataset.theme; }
function show(name, args) {
  const changed = S.view !== name || name === 'unit'; const prev = S.view; S.view = name;
  document.body.dataset.view = name;
  $$('section.view').forEach(s => s.classList.toggle('on', s.id === 'v-' + name));
  $$('[data-nav]').forEach(a => { const on = a.dataset.nav === name || a.dataset.nav === NAV_OF[name]; on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  setTheme(null); const keep = VIEWS[name](args || []); drawTray();
  if (changed && keep !== 'keep') scrollTo(0, 0);
  if (prev !== name) $('#more').hidden = true;
}
function route() {
  let h = location.hash.slice(1); try { h = decodeURIComponent(h); } catch { }
  const [v, ...rest] = (h || 'home').split('/');
  const name = v === 'map' ? 'maps' : VIEWS[v] ? v : 'home';
  if (name !== 'unit') S.lastView = '#' + (h || 'home');
  show(name, v === 'map' ? ['map', rest.join('/')] : rest);
}
