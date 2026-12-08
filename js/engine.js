/* Field Manual V3 engine: turns a squad plus a loadout (upgrades, veterancy, research, attached commander)
   into its real stats, and runs the game's damage order between two such squads.
   Pure functions over the data file; no DOM. Also loadable in Node for checks (module.exports at the end). */
'use strict';
const Engine = (() => {
  let D = null;
  const init = data => { D = data; };
  const INC = { req: 310 / 60, pow: 15 / 60, dom: 24.6 / 60 };
  const CAP = { single: 1, loadout: 1, double: 2, attach: 0, fixed: 0, managed: 0 };

  /* ---------- loadouts ---------- */
  // A loadout is { u: roster squad id, p: [upgrade ids in the order taken], v: veterancy level, r: [research ids], c: attached commander id or '' }
  const blank = u => ({ u, p: [], v: 0, r: [], c: '' });
  const isConvert = id => D.upgrades[id] && D.upgrades[id].fx.some(f => f.op === 'convert');
  const convertTarget = id => D.upgrades[id].fx.find(f => f.op === 'convert').u;
  const offers = (def, id) => def.slots.some(s => s.opts.some(o => o.u === id));

  // Find the upgrade a def offers that stands for `id` (same id, a declared transfer, or the same name in the same kind of slot).
  function mapPick(def, id) {
    if (offers(def, id)) return id;
    const src = D.upgrades[id]; if (!src) return null;
    for (const s of def.slots) for (const o of s.opts) {
      const up = D.upgrades[o.u];
      if (up.from.includes(id) || src.from.includes(o.u) || (up.n === src.n && up.slot === src.slot)) return o.u;
    }
    return null;
  }

  function addMember(members, m, n) {
    const e = members.find(x => x[0] === m);
    if (e) e[1] += n; else members.push([m, n]);
  }
  function takeMember(members, m, n) {
    const e = members.find(x => x[0] === m); if (!e) return 0;
    const k = Math.min(n, e[1]); e[1] -= k; return k;
  }

  // Resolve a loadout into the squad as it stands on the field.
  function resolve(lo) {
    const unit = D.units.find(x => x.id === lo.u);
    let defId = lo.u, def = D.defs[defId];
    const picks = [], converts = [];
    // 1. conversions first: they replace the whole squad definition
    for (const id of lo.p) {
      if (!isConvert(id)) continue;
      const m = mapPick(def, id); if (!m) continue;
      const t = convertTarget(m); if (!D.defs[t] || t === defId) continue;
      converts.push(m); defId = t; def = D.defs[t];
    }
    const members = def.m.map(x => [x[0], x[1]]);
    const baseModel = def.m.length ? def.m[0][0] : null;
    const slots = def.slots.map(s => ({ ...s, cap: CAP[s.ty] ?? 1, in: [] }));
    // a conversion sits in the slot whose pre-installed entry (or an option) converts to this def
    for (const c of converts.slice(-1)) {
      const s = slots.find(s => s.opts.some(o => o.u === c) || (s.pre && isConvert(s.pre) && convertTarget(s.pre) === defId));
      if (s) s.conv = c;
    }
    const wpn = {}, abil = [], noabil = new Set(), mods = [], notes = [];
    const cost = { req: 0, pow: 0, dom: 0, waaagh: 0 }; let time = 0, vetNeed = 0;
    const charge = id => { const up = D.upgrades[id]; for (const k in up.c) if (k in cost) { if (k === 'waaagh') cost.waaagh = Math.max(cost.waaagh, up.c[k]); else cost[k] += up.c[k]; } time += up.t || 0; };
    const grant = (id, src) => { const up = D.upgrades[id]; if (!up) return;
      for (const a of up.ab) if (!abil.some(x => x.a === a)) abil.push({ a, from: id, src });
      for (const m of up.mods) mods.push({ ...m, from: up.n });
    };
    const apply = id => {
      const up = D.upgrades[id];
      for (const f of up.fx) {
        if (f.op === 'repall') { let n = 0; for (const m of f.from) n += takeMember(members, m, 1e9); if (n) addMember(members, f.to, n); }
        else if (f.op === 'rep1') {
          let got = 0;
          if (f.from.length) { for (const m of f.from) { got = takeMember(members, m, 1); if (got) break; } }
          else got = takeMember(members, baseModel, 1);
          if (got) addMember(members, f.to, 1);
        }
        else if (f.op === 'repveh') { let n = 0; for (const e of members) if (D.models[e[0]].veh && e[0] !== f.to) { n += e[1]; e[1] = 0; } if (n) addMember(members, f.to, n); }
        else if (f.op === 'add') addMember(members, f.m || baseModel, f.n);
        else if (f.op === 'wpn') wpn[f.w] = f.on;
        else if (f.op === 'noabil') noabil.add(f.a);
        else if (f.op === 'grant') grant(f.u, 'upgrade');
      }
      grant(id, 'upgrade');
    };
    for (const c of converts) charge(c);
    // 2. what the squad starts with
    for (const s of slots) if (s.pre && !(isConvert(s.pre))) {
      const up = D.upgrades[s.pre];
      // a pre-installed weapon is the starting state; its swap effects only matter once something else has replaced it
      for (const a of up.ab) abil.push({ a, from: s.pre, src: s.ty === 'attach' ? 'attach' : 'built in' });
      for (const m of up.mods) mods.push({ ...m, from: up.n });
    }
    // 3. the other picks, in the order they were taken; each goes to the first matching slot with room
    for (const id0 of lo.p) {
      if (isConvert(id0)) continue;
      const id = mapPick(def, id0); if (!id) continue;
      const s = slots.find(s => s.in.length < s.cap && s.opts.some(o => o.u === id) && !s.in.includes(id) && s.pre !== id)
        || slots.find(s => s.in.length < s.cap && s.opts.some(o => o.u === id) && s.pre !== id && s.ty !== 'double');
      if (!s) continue;
      // an upgrade whose veterancy level or research is missing cannot be fitted
      { const o = s.opts.find(o => o.u === id); if (o && ((o.vet || 0) > (lo.v || 0) || (o.res || []).some(r => !(lo.r || []).includes(r)))) continue; }
      // a loadout slot's pre-installed ability goes away when another option is taken
      if (s.ty === 'loadout' && s.pre && !isConvert(s.pre)) { const pre = D.upgrades[s.pre]; for (const a of pre.ab) { const i = abil.findIndex(x => x.a === a && x.from === s.pre); if (i >= 0) abil.splice(i, 1); } }
      s.in.push(id); picks.push(id); charge(id); apply(id);
      const o = s.opts.find(o => o.u === id); if (o && o.vet) vetNeed = Math.max(vetNeed, o.vet);
    }
    const allPicks = [...converts, ...picks];

    // 4. modifiers: veterancy, research, attached commander, passive abilities on the squad itself
    const vet = Math.max(0, Math.min(lo.v || 0, 10));
    if (vet) for (const k in def.vet) { const rel = def.vet[k][vet - 1]; if (rel) mods.push({ s: k, rel, abs: 0, mul: 0, has: [], any: [], none: [], from: 'Veterancy ' + vet }); }
    for (const rid of lo.r || []) { const r = D.research[rid]; if (r && r.f === unit.f) for (const m of r.mods) if (m.s) mods.push({ ...m, from: r.n }); }
    for (const x of abil) { const a = D.abilities[x.a]; if (a.sc === 'self' && !noabil.has(x.a)) for (const m of a.mods) mods.push({ ...m, from: a.n }); }
    let attached = null;
    if (lo.c && canAttach(def, lo.c)) {
      attached = lo.c; const cd = D.defs[lo.c];
      for (const s of cd.slots) if (s.ty === 'attach' && s.pre) for (const a of D.upgrades[s.pre].ab) { const ab = D.abilities[a]; if (ab.sc === 'attached') for (const m of ab.mods) mods.push({ ...m, from: ab.n, ext: 1 }); }
    }

    // 5. stats
    const tags = new Set(def.tags);
    const tagOk = (m, wt) => {
      const has = t => t === 'TypeWeapon_Melee' ? wt === 'M' : t === 'TypeWeapon_Ranged' ? wt === 'R' : tags.has(t);
      if (m.none && m.none.some(has)) return false;
      const needsW = [...m.has, ...m.any].some(t => t.startsWith('TypeWeapon_'));
      if (needsW && !wt) return false;
      return m.has.every(has) && (!m.any.length || m.any.some(has));
    };
    const sum = (stat, wt) => { let rel = 0, abs = 0, mul = 1; for (const m of mods) if (m.s === stat && tagOk(m, wt)) { rel += m.rel || 0; abs += m.abs || 0; if (m.mul) mul *= 1 + m.mul; } return { rel, abs, mul }; };
    const applyStat = (base, stat, wt) => { const x = sum(stat, wt); return (base + x.abs) * (1 + x.rel) * x.mul; };

    const live = members.filter(e => e[1] > 0);
    let hp0 = 0, models = 0, speed = Infinity, aoc = 0;
    for (const [m, n] of live) { const md = D.models[m]; hp0 += md.hp * n; models += n; aoc += md.aoc * n; if (md.spd) speed = Math.min(speed, md.spd); }
    const hp = applyStat(hp0, 'hp');
    const armour = Math.max(0, Math.min(10, Math.round(applyStat(def.armour, 'armour'))));
    const inv = Math.max(0, Math.min(1, def.inv + sum('inv').abs + sum('inv').rel));
    const rangeAdd = sum('range');
    const weapons = []; const byW = {};
    for (const [m, n] of live) for (const [w, on0, k] of D.models[m].w) {
      const on = w in wpn ? wpn[w] : on0; if (!on) continue;
      if (!byW[w]) { byW[w] = { id: w, n: 0 }; weapons.push(byW[w]); }
      byW[w].n += n * (k || 1);
    }
    for (const x of weapons) {
      const w = D.weapons[x.id]; Object.assign(x, { w, name: w.n, t: w.t });
      const wt = w.t === 'R' || w.t === 'M' ? w.t : '';
      const dm = sum('dmg', wt || 'S'), rate = sum('rate', wt || 'S');
      x.mult = (1 + dm.rel) * dm.mul * (1 + rate.rel) * rate.mul;
      x.ap = Math.max(0, Math.min(10, w.ap + Math.round(sum('ap', wt || 'S').abs)));
      x.dps = w.dps * x.n * x.mult;
      x.sus = !!(wt && w.dps > 0 && w.k !== 'ability' && w.dps < 400 && !/Ability|Supercharged|Dispersed|Overcharge|Fragstorm/i.test(w.n));
      x.range = wt === 'R' ? ((w.rng || def.range) + rangeAdd.abs) * (1 + rangeAdd.rel) : def.mrange;
    }
    weapons.sort((a, b) => (b.sus - a.sus) || (b.dps - a.dps));
    const sus = t => weapons.filter(x => x.sus && x.t === t);
    const r = sus('R').reduce((s, x) => s + x.dps, 0), m = sus('M').reduce((s, x) => s + x.dps, 0);
    // headline range: the reach of the weapon group doing most of the shooting
    let range = 0; { const g = {}; for (const x of sus('R')) g[x.range] = (g[x.range] || 0) + x.dps; let best = -1; for (const k in g) if (g[k] > best) { best = g[k]; range = +k; } }
    if (!range && weapons.some(x => x.t === 'R')) range = (def.range + rangeAdd.abs) * (1 + rangeAdd.rel);
    const taken = { all: (1 + sum('taken').rel) * sum('taken').mul, R: 1 + sum('takenR').rel, M: 1 + sum('takenM').rel };
    const total = { req: unit.req + cost.req, pow: unit.pow + cost.pow, dom: unit.dom + cost.dom, waaagh: Math.max(unit.waaagh, cost.waaagh) };
    const secs = c => Math.max(c.req / INC.req, c.pow / INC.pow, c.dom / INC.dom);
    const st = {
      unit, def, defId, name: unit.name, f: unit.f, hero: unit.hero, lo: { u: lo.u, p: allPicks, v: vet, r: (lo.r || []).filter(x => D.research[x]), c: attached || '' },
      members: live, models, slots, converts, hp, hp0, armour, inv: Math.round(inv * 100), aoc,
      weapons, r, m, dps: Math.max(r, m), range, mrange: def.mrange, speed: applyStat(isFinite(speed) ? speed : 0, 'speed'), vision: applyStat(def.vision, 'vision'),
      pop: def.pop, upkeep: def.upkeep, cls: def.cls, big: def.big, mspec: def.mspec, stealth: def.stealth, fly: def.fly,
      abil: abil.filter(x => !noabil.has(x.a)), mods, taken, cost, total, time, secs: secs(total), baseSecs: secs(unit), vetNeed, attached,
    };
    st.ehp = st.hp / (armourMult(st.armour, 1) * st.taken.all);
    st.upgraded = allPicks.length > 0 || vet > 0 || st.lo.r.length > 0 || !!attached;
    return st;
  }

  // Which commanders can attach to this squad definition.
  function attachable(def) {
    const want = def.tags.filter(t => t.startsWith('Attach_')).map(t => t.slice(7).toLowerCase());
    if (!want.length) return [];
    return D.units.filter(u => u.hero && want.some(w => u.id.includes('_' + w)));
  }
  const canAttach = (def, cid) => attachable(def).some(u => u.id === cid);

  // Toggle an option in slot index si of the resolved state; returns the new loadout.
  function toggle(st, si, id) {
    const lo = { ...st.lo, p: [...st.lo.p] }, s = st.slots[si];
    const drop = x => { const i = lo.p.lastIndexOf(x); if (i >= 0) lo.p.splice(i, 1); };
    if (id == null && st.converts.length) { lo.p = lo.p.filter(x => !isConvert(x)); return resolve(lo).lo; }   // back to the squad as built
    if (isConvert(id)) {
      const t = convertTarget(id);
      lo.p = lo.p.filter(x => !isConvert(x));
      if (t !== lo.u) { if (!offers(D.defs[lo.u], id)) lo.p.unshift(...st.converts); lo.p.push(id); }
      else if (st.converts.length && !D.defs[lo.u].slots.some(sl => sl.pre && isConvert(sl.pre))) { /* back to the stock squad */ }
      return resolve(lo).lo;
    }
    if (s.conv === id) { lo.p = lo.p.filter(x => !isConvert(x)); return resolve(lo).lo; }
    if (s.in.includes(id)) { drop(id); return resolve(lo).lo; }
    if (s.pre === id || id == null) { for (const x of s.in) drop(x); return resolve(lo).lo; }
    if (s.in.length >= s.cap) { if (s.ty === 'double') return st.lo; drop(s.in[0]); }
    lo.p.push(id);
    // fitting an upgrade brings the veterancy level and research it needs
    const o = s.opts.find(o => o.u === id);
    if (o && o.vet) lo.v = Math.max(lo.v || 0, o.vet);
    if (o && o.res) lo.r = [...new Set([...(lo.r || []), ...o.res])];
    return resolve(lo).lo;
  }

  // One slot as the game presents it. kind: 'equip' (weapon loadout: one is always fitted, swap freely),
  // 'choose' (one of several, they exclude each other), 'multi' (several of a longer list), 'addon' (a single optional upgrade), 'fixed'.
  function slotView(st, si) {
    const s = st.slots[si], opts = s.opts.filter(o => !(o.u === s.pre && !isConvert(o.u) && s.ty !== 'loadout'));
    const convSlot = s.opts.some(o => isConvert(o.u)) || (s.pre && isConvert(s.pre));
    const isOn = id => s.in.includes(id) || s.conv === id || (isConvert(id) && !s.conv && !st.converts.length && s.pre === id) || (isConvert(id) && convertTarget(id) === st.defId && (s.conv === id || s.pre === id));
    if (!s.cap || !opts.length) return { kind: 'fixed', s, si, cap: 0, used: 0, items: s.pre ? [{ id: s.pre, on: true, def: true }] : [] };
    const kind = (s.ty === 'loadout' && s.pre) || convSlot ? 'equip' : s.ty === 'double' ? 'multi' : opts.length > 1 ? 'choose' : 'addon';
    const items = opts.map(o => ({ id: o.u, o, on: isOn(o.u), def: false, lock: '' }));
    const anyOn = items.some(i => i.on);
    if (kind === 'equip') {
      const swapped = st.converts.length && s.pre && isConvert(s.pre) && convertTarget(s.pre) === st.defId;   // this def is itself the result of a swap
      if (swapped) items.unshift({ id: null, o: null, on: false, def: true, lock: '' });
      else if (s.pre && !items.some(i => i.id === s.pre)) items.unshift({ id: s.pre, o: { u: s.pre }, on: !anyOn, def: true, lock: '' });
      else if (!s.pre) items.unshift({ id: null, o: null, on: !anyOn, def: true, lock: '' });
      else { const d = items.find(i => i.id === s.pre); d.def = true; if (!anyOn) d.on = true; }
    }
    if (kind === 'multi' && s.in.length >= s.cap) for (const i of items) if (!i.on) i.lock = 'full';
    return { kind, s, si, cap: s.cap, used: s.in.length, items, removable: opts.every(o => D.upgrades[o.u].rem) };
  }

  // Every non-exclusive upgrade taken, converting nothing: the squad with all it can carry at once.
  function maxed(u, pick) {
    let lo = blank(u), st = resolve(lo);
    for (let si = 0; si < st.slots.length; si++) {
      const s = st.slots[si]; if (!s.cap) continue;
      const opts = s.opts.filter(o => !isConvert(o.u) && o.u !== s.pre);
      const ranked = pick ? pick(st, s, opts) : opts;
      for (const o of ranked.slice(0, s.cap)) { lo = toggle(st, si, o.u); st = resolve(lo); }
    }
    return lo;
  }
  // Best-damage loadout: in each slot take the option that adds the most sustained damage (ties: toughness, then nothing).
  function strongest(u) {
    let lo = blank(u), st = resolve(lo);
    const score = s => s.dps * 1000 + s.hp;
    for (let pass = 0; pass < 2; pass++) for (let si = 0; si < st.slots.length; si++) {
      const s = st.slots[si]; if (!s.cap) continue;
      for (let k = 0; k < s.cap; k++) {
        let best = null, bs = score(st);
        for (const o of st.slots[si].opts) { if (st.slots[si].in.includes(o.u) || o.u === st.slots[si].pre || st.slots[si].conv === o.u) continue;
          if (isConvert(o.u) && pass) continue;
          const l2 = toggle(st, si, o.u), s2 = resolve(l2); if (score(s2) > bs + 1e-6) { bs = score(s2); best = l2; } }
        if (!best) break; lo = best; st = resolve(lo); if (si >= st.slots.length) break;
      }
    }
    return lo;
  }

  /* ---------- loadout <-> short text (for links) ---------- */
  let upIndex = null, resIndex = null;
  const index = () => { if (!upIndex) { upIndex = Object.keys(D.upgrades).sort(); resIndex = Object.keys(D.research).sort(); } };
  function encode(lo) {
    index(); const parts = [];
    if (lo.p.length) parts.push('u' + lo.p.map(x => upIndex.indexOf(x).toString(36)).join('.'));
    if (lo.v) parts.push('v' + lo.v);
    if (lo.r && lo.r.length) parts.push('r' + lo.r.map(x => resIndex.indexOf(x).toString(36)).join('.'));
    if (lo.c) parts.push('c' + D.units.findIndex(u => u.id === lo.c));
    return parts.join('~');
  }
  function decode(u, s) {
    index(); const lo = blank(u);
    for (const part of (s || '').split('~')) {
      const k = part[0], v = part.slice(1);
      if (k === 'u') lo.p = v.split('.').map(x => upIndex[parseInt(x, 36)]).filter(Boolean);
      else if (k === 'v') lo.v = +v || 0;
      else if (k === 'r') lo.r = v.split('.').map(x => resIndex[parseInt(x, 36)]).filter(Boolean);
      else if (k === 'c') lo.c = (D.units[+v] || {}).id || '';
    }
    return resolve(lo).lo;
  }

  /* ---------- damage rules ---------- */
  function armourMult(arm, ap) { return 1 - Math.min(1, Math.max(0, arm - ap) * 0.08); }
  // Damage per second one weapon group of att deals to def. o.mov: attacker moving. o.cov: target in cover.
  function weaponVs(x, def, o = {}) {
    const w = x.w, melee = x.t === 'M';
    const save = (def.inv / 100) * (1 - (w.isp || 0));
    let taken = Math.min(armourMult(def.armour, x.ap), 1 - save);
    if (melee && def.mspec) taken *= 0.7;
    taken = Math.max(0.1, taken) * def.taken.all * (melee ? def.taken.M : def.taken.R);
    let out = (w.eff[def.cls] ?? 1) * ((def.big ? w.hitB : w.hit) ?? 1);
    if (!melee && o.mov) out *= w.mov ?? 1;
    if (!melee && o.cov) out *= w.cov ?? .5;
    return x.dps * out * taken;
  }
  // Effective squad DPS of att against def in one mode ('R' or 'M').
  function eff(att, def, mode, o) { let t = 0; for (const x of att.weapons) if (x.sus && x.t === mode) t += weaponVs(x, def, o); return t; }
  function bestEff(att, def, mode, o) {
    if (mode !== 'best') return { d: eff(att, def, mode, o), m: mode };
    const r = eff(att, def, 'R', o), m = eff(att, def, 'M', o); return r >= m ? { d: r, m: 'R' } : { d: m, m: 'M' };
  }
  const ttk = (att, def, mode, o) => { const e = bestEff(att, def, mode, o).d; return e > 0 ? def.hp / e : Infinity; };

  return { init, blank, resolve, toggle, maxed, strongest, slotView, encode, decode, attachable, isConvert, convertTarget, armourMult, weaponVs, eff, bestEff, ttk, INC };
})();
if (typeof module !== 'undefined') module.exports = Engine;
