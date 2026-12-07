/* Field Manual V3. Play: a companion tab to keep open during a match. Build order against a match clock, counters, key numbers.
   Build orders are copied from the wiki's faction pages (see each build's `src`); none is verified in replays. */
'use strict';
(() => {

const BUILDS = {
  spm: [
    { name: 'Standard: Intercessors into Assault Intercessors', src: 'Community planner (dow4guides). Timings assume no fighting.', page: 'game-meta-competitive/popular-strategies-by-faction-opinion', steps: [
      ['0:00', 'Chapel Barracks', '20 s next to the Keep, 40 s further out'], [null, 'Capture the nearest Requisition point'], ['0:35', 'Intercessor Squad', '400 Req'], [null, 'Capture a Power node'],
      ['1:55', 'Assault Intercessor Squad'], ['2:05', 'Auspex Shrine I on a point', '50 Req / 15 Power, +65 Req a minute'], [null, 'Intercessor auxiliary grenade launcher'], ['2:18', 'Assault Intercessor jump packs']] },
    { name: 'Chapel-Invictor macro', src: 'dow4stats, patch 1.0.3.', page: 'factions-space-marines-overview/build-orders', steps: [
      ['0:00', 'Chapel Barracks, and Infiltrator Squad from the Keep', 'Infiltrators 350 Req, 15 s'], ['0:45', 'Intercessor Squad', '400 Req'], ['0:55', 'Power Generators, or Auspex Shrines on your points', 'Generator 150 Req'],
      ['1:45', 'Vanguard Attachment, plus Captain or a second Intercessor Squad', 'Attachment 200 Req'], ['2:35', 'Invictor Tactical Warsuit', '470 Req / 40 Power'], ['3:30', 'Armoury against infantry, or Sanctum and Eradicator Squad against armour 7 to 9 walkers']] },
    { name: 'Sanctum Bladeguard push', src: 'dow4stats, patch 1.0.3.', page: 'factions-space-marines-overview/build-orders', steps: [
      ['0:00', 'Chapel Barracks and Assault Intercessor Squad'], ['0:30', 'Infiltrator Squad or Intercessor Squad'], ['1:10', 'Bank Power for the Company Master', '450 Req / 50 Power'],
      ['2:15', 'Sanctum, then Bladeguard Veteran Squad', 'Bladeguard 500 Req / 20 Power'], ['3:05', 'Eradicator Squad'], ['4:20', 'Heavy Elites, then Terminator Squad or Redemptor Dreadnought']] },
    { name: 'Fast bikes (Outrider harass)', src: 'Community planner (dow4guides). The author rates it strong against Necrons and Adeptus Mechanicus, weak to Ruststalkers.', page: 'game-meta-competitive/popular-strategies-by-faction-opinion', steps: [
      [null, 'Capture a Requisition point with the starting Infiltrator Squad'], [null, 'Capture a Power node'], [null, 'Capture a second Requisition point'], ['1:33', 'Armoury'], [null, 'Capture a second Power node'], ['2:11', 'Outrider Squad, then harass']] },
  ],
  ork: [
    { name: 'Beginner opener', src: 'aprasi guide, written from pre-launch data. Times are with base income only.', page: 'factions-orks-overview/build-orders', steps: [
      ['0:15', 'Shoota Boyz', '160 Req'], ['0:30', 'Slugga Boyz', '160 Req'], ['0:33', 'Boyz Fort', '150 Req'], ['0:48', 'Waaagh! Banner', '70 Req'], ['1:13', 'Shoota Boyz', '160 Req'],
      ['2:03', "Listenin' Shack I on a point", '100 Req / 10 Power'], ['3:00', 'Beastboss', '375 Req / 20 Power / 10 Waaagh!'], ['3:10', 'Beast Snagga Hut', '100 Req / 5 Power'], ['3:24', 'Generata on a Power node', '150 Req'],
      [null, "From 3 to 5 minutes: Scrap 'Eap or Mekboy Workshop, and a second Boyz Fort"]] },
    { name: 'Squighog rush', src: 'guides-factory, timestamps taken from a video.', page: 'factions-orks-overview/build-orders', steps: [
      ['0:29', 'One Slugga Boyz squad'], ['0:59', 'Beast Snagga Hut, after the first Power node'], ['1:29', "Listenin' Shack I on captured points"], ['2:26', 'Three Squighog Boyz squads before the hero'],
      ['3:22', 'Start Waaagh! Banners'], ['3:26', 'One Bomb Squig Horde'], ['5:42', 'Stop at about five Squighog squads and transition'], ['6:11', 'Beastboss on Squigosaur, attach to a squad'],
      ['9:01', 'Deff Dread with an anti-infantry weapon'], ['10:56', 'Two Gunwagons'], ['11:53', 'Generata on Power nodes'], ['13:22', 'Zzap Gun'], [null, 'Late: save 1,000 Req and 120 Power for the Gorkanaut']] },
    { name: 'Beast Snagga opener', src: 'aprasi guide, no timings given.', page: 'factions-orks-overview/build-orders', steps: [
      [null, 'Beast Snagga Hut first'], [null, 'Two Beast Snagga Boyz squads'], [null, 'Research Beast Snagga Teef'], [null, 'Squighog Boyz'], [null, 'Bomb Squig Horde'], [null, "Research Mobbin' Up"]] },
  ],
  nec: [
    { name: 'Fast Citadel II timeline', src: 'Measured on the pre-release demo (build 6939). Production time only, no travel. 170 Dominion spent by 2:00.', page: 'factions-necrons-overview/standard-build-order', steps: [
      ['0:00', 'Necron Warriors', 'done 0:15'], ['0:15', 'Canoptek Scarabs', 'done 0:25'], ['0:25', 'Tomb Citadel II', '15 Dominion, done 0:45'], ['0:25', 'Protocol Relay I on a point', '10 Dominion, done 0:55'],
      ['0:45', 'Immortals', 'done 1:00'], ['1:00', 'Skorpekh Lord', 'done 1:30'], ['1:00', 'Power Crucible on a Power node', '10 Dominion'], ['1:10', 'Resurrection Gallery', 'done 2:00'], ['1:30', 'Necron Warriors', 'done 1:45']] },
    { name: 'Economy first (Convergences)', src: 'aprasi guide, written before launch and not verified.', page: 'factions-necrons-overview/standard-build-order', steps: [
      [null, 'Queue both free Citadel researches, Engrammatic Imprinting first'], [null, 'Queue a second Canoptek Scarabs squad', '6 Dominion'], [null, 'Necron Warriors hold the matrix by the nearest point; Scarabs contest points'],
      [null, 'Build a Convergence every time you reach 7 Dominion', 'aim for 3 Convergences and 2 points'], [null, 'Protocol Relay I on the first point', '10 Dominion'], [null, 'Two more Convergences and more relays'],
      [null, 'At 50 to 60 Dominion a minute: Tomb Citadel II, or save about 60 for the Skorpekh Lord', 'Citadel II 15 Dominion, 20 s']] },
  ],
  adm: [
    { name: 'Killclade: Ruststalker rush', src: 'Community planner (dow4guides), by Hirmetrium, who calls it good against every faction.', page: 'game-meta-competitive/popular-strategies-by-faction-opinion', steps: [
      ['0:00', 'Research Battle Codifier I'], [null, 'Capture a Requisition point and a Power node'], [null, 'Two War Cohort Altars', '85 Req each'], ['0:20', 'Skitarii Rangers', '100 Req'], ['0:36', 'Sicarian Ruststalkers, and keep making them']] },
    { name: 'Skitarii (safe 1v1)', src: 'WikiTactics community build by Thulia Ghuld, 2026-12-04. Order only, no timings.', page: 'game-meta-competitive/popular-strategies-by-faction-opinion', steps: [
      [null, 'Research Scriptural Prognosis'], [null, 'War Cohort Altar', '85 Req'], [null, 'Two Cogitator Relays'], [null, 'Research Optimised Fabrication'], [null, 'Research Battle Codifier I'], [null, 'Research Inloaded Lethality'],
      [null, 'Research Battle Maniple Mobilisation'], [null, 'Three Skitarii Vanguards', '100 Req each'], [null, 'Thermic Plasma Regulator on a Power node', '150 Req'], [null, 'Two Sensorium I on points', '150 Req / 10 Power each'],
      [null, 'Skitarii Marshal'], [null, 'Two Sicarian Ruststalkers'], [null, 'Emanatus Field Generator'], [null, 'Skitarii Rangers', '100 Req']] },
    { name: 'Ruststalkers all-in', src: 'WikiTactics community build by Thulia Ghuld, 2026-12-05. Order only, no timings.', page: 'game-meta-competitive/popular-strategies-by-faction-opinion', steps: [
      [null, 'Research Scriptural Prognosis'], [null, 'Two War Cohort Altars', '85 Req each'], [null, 'Two Skitarii Vanguards', '100 Req each'], [null, 'Three Cogitator Relays'], [null, 'Research Inloaded Lethality'],
      [null, 'Research Battle Maniple Mobilisation'], [null, 'Thermic Plasma Regulator on a Power node', '150 Req'], [null, 'Two Sensorium I on points', '150 Req / 10 Power each'], [null, 'Six Sicarian Ruststalkers']] },
    { name: 'What the skirmish AI opens with', src: 'Fextralife. This is the AI\'s own opening, not a recommended build; it assumes no captured points.', page: 'factions-adeptus-mechanicus-overview/build-orders', steps: [
      ['0:10', 'Cybernetica Datasmith', '90 Req'], ['0:30', 'War Cohort Altar', '85 Req'], ['0:40', 'Skitarii Rangers', '100 Req'], ['0:50', 'Skitarii Rangers', '100 Req'], ['1:00', 'Skitarii Vanguards', '100 Req'], ['1:10', 'Skitarii Vanguards', '100 Req'],
      ['1:18', 'Omnissian Cult', '120 Req / 10 Power'], ['1:27', 'Skitarii Rangers', '100 Req'], ['1:46', 'Skitarii Rangers', '100 Req'], ['2:06', 'Skitarii Vanguards', '100 Req'], ['2:25', 'Skitarii Vanguards', '100 Req']] },
  ],
};

// Per-faction economy lines for the Numbers tab. Values from mechanics/economy.md (patch 1.0.5).
const PLAY_ECO = {
  spm: { start: '400 Req, 0 Power', hq: '310 Req + 15 Power', post: 'Auspex Shrine', posts: ['50 Req / 15 Power, 30 s', '70 / 30, 40 s', '100 / 40, 50 s'], gen: 'Power Generator: 150 Req, 10 s' },
  ork: { start: '400 Req, 0 Power, 0 Waaagh!', hq: '310 Req + 15 Power', post: "Listenin' Shack", posts: ['100 Req / 10 Power, 45 s', '200 / 10, needs 10 Waaagh!, 45 s', '300 / 30, needs 28 Waaagh!, 45 s'], gen: 'Generata: 150 Req, 5 s', extra: ['Waaagh! Banner', '70 Req. Each adds 0.66 Waaagh! a minute.'] },
  nec: { start: '20 Dominion', hq: '24.6 Dominion', post: 'Protocol Relay', posts: ['10 Dominion, 30 s', '15 Dominion, 40 s', '15 Dominion, 50 s'], gen: 'Power Crucible: 10 Dominion, 10 s', extra: ['Matrix cap', 'Dominion from the Power Matrix stops at 100 a minute.'] },
  adm: { start: '400 Req, 0 Power', hq: '310 Req + 15 Power', post: 'Sensorium', posts: ['150 Req / 10 Power, 30 s', '150 / 20, 40 s', '150 / 30, 50 s'], gen: 'Thermic Plasma Regulator: 150 Req, 10 s', extra: ['Noosphere', '+15% damage for squads inside your network.'] },
};

const P = Object.assign({ me: 'spm', foe: 'ork', tab: 'build', build: {}, done: {}, custom: {}, clock: { run: false, base: 0, at: 0 } }, store.get('play', {}));
const pSave = () => store.set('play', P);
const pSecs = t => { const m = /^(\d+):(\d\d)$/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : null; };
const pClock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const pNow = () => P.clock.base + (P.clock.run ? (Date.now() - P.clock.at) / 1000 : 0);
let pTimer = null, pLock = null, pLast = -1;

function pBuilds() {
  const mine = (P.custom[P.me] || '').split('\n').map(l => l.trim()).filter(Boolean).map(l => { const m = /^(\d+:\d\d)\s+(.*)$/.exec(l); return m ? [m[1], m[2]] : [null, l]; });
  return [...BUILDS[P.me], { name: 'My build', src: 'Your own steps, saved on this device.', steps: mine, custom: true }];
}
function pUnitFor(text) {
  const t = text.toLowerCase();
  return U.filter(u => u.f === P.me).map(u => [u.name.replace(/ Squad$/, '').toLowerCase(), u]).sort((a, b) => b[0].length - a[0].length).find(([n]) => t.includes(n))?.[1];
}
async function pWake(on) {
  try { if (on && 'wakeLock' in navigator && !pLock) { pLock = await navigator.wakeLock.request('screen'); pLock.addEventListener('release', () => { pLock = null; }); } else if (!on && pLock) { await pLock.release(); pLock = null; } } catch { pLock = null; }
}

VIEWS.play = () => {
  if (!F[P.me]) P.me = 'spm'; if (!F[P.foe]) P.foe = 'ork';
  if (!['build', 'counters', 'numbers'].includes(P.tab)) P.tab = 'build';
  setTheme(P.me);
  const side = (k, sel) => FK.map(f => `<button class="chip play-f" data-p${k}="${f}" aria-pressed="${f === sel}" data-fc="${f}" title="${F[f].name}"><img src="${sym(f)}" alt=""><span>${F[f].short}</span></button>`).join('');
  $('#v-play').innerHTML = `
  <div class="ph play-h"><span class="eyebrow">War room · keep this open while you play</span><h1>Play</h1></div>
  <div class="play-setup"><span class="play-l">You</span><div class="play-fs">${side('me', P.me)}</div><span class="play-l">Enemy</span><div class="play-fs">${side('foe', P.foe)}</div></div>
  <div class="play-dock">
    <div class="seg play-tabs">${[['build', 'Build order'], ['counters', 'Counters'], ['numbers', 'Numbers']].map(([k, l]) => `<button data-ptab="${k}" aria-pressed="${P.tab === k}">${l}</button>`).join('')}</div>
    <div class="play-clock"><b id="p-time">0:00</b><span id="p-next"></span><button class="btn" data-pclock="toggle" id="p-go">Start</button><button class="btn ghost" data-pclock="reset">Reset</button></div>
  </div>
  <div id="p-body"></div>`;
  pBody(); pTick(true);
  clearInterval(pTimer); pTimer = setInterval(() => { if (S.view !== 'play') { clearInterval(pTimer); pTimer = null; pWake(false); return; } pTick(); }, 500);
  if (P.clock.run) pWake(true);
};

function pBody() {
  const el = $('#p-body');
  if (P.tab === 'build') {
    const bs = pBuilds(), i = Math.min(P.build[P.me] || 0, bs.length - 1), b = bs[i], key = P.me + ':' + i, done = P.done[key] || [];
    el.innerHTML = `
    <div class="play-pick"><select id="p-build" aria-label="Build order">${bs.map((x, j) => `<option value="${j}"${j === i ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
    <p class="note play-src">${esc(b.src)} ${b.page ? `<a href="#codex/${b.page}">Source notes</a>` : ''}</p>
    ${b.steps.length ? `<ol class="play-steps">${b.steps.map(([t, a, c], n) => { const u = pUnitFor(a); return `<li class="play-step${done.includes(n) ? ' done' : ''}" data-pstep="${n}" data-t="${pSecs(t) ?? ''}" role="checkbox" aria-checked="${done.includes(n)}" tabindex="0">
      <span class="st">${t || '<i>then</i>'}</span>${u ? `<img src="${sq(u)}" alt="">` : '<span class="dot"></span>'}<span class="sa"><b>${esc(a)}</b>${c ? `<small>${esc(c)}</small>` : ''}</span><span class="sc" aria-hidden="true"></span></li>`; }).join('')}</ol>` : '<p class="note">No steps yet. Add your own below.</p>'}
    ${b.custom ? `<div class="play-edit"><h3 class="lab">Edit my build</h3><textarea id="p-custom" rows="8" placeholder="One step per line. Start a line with a time to put it on the clock:&#10;0:00 Chapel Barracks&#10;0:35 Intercessors&#10;Capture a Power node">${esc(P.custom[P.me] || '')}</textarea><button class="btn" data-psave>Save steps</button></div>` : ''}
    <p class="note">Tap a step to tick it off. With the clock running, the next timed step is marked and the phone buzzes when its time comes (where the browser allows it). Published timings assume nobody attacks you, and none of these builds has been checked against replays.</p>`;
    pLast = -1;
  } else if (P.tab === 'counters') {
    const mine = U.filter(u => u.f === P.me).map(u => cur(u)), foes = U.filter(u => u.f === P.foe).map(u => cur(u));
    const kitTxt = { stock: 'Both sides as built, with no upgrades.', best: 'Both sides with their strongest wargear and every squad-size upgrade; your costs include those upgrades.', mine: 'Both sides with the loadouts you saved on their pages; squads you have not saved are as built.' }[S.kit];
    el.innerHTML = `<div class="tools">${kitSeg()}</div><p class="note">For each ${esc(F[P.foe].name)} squad: your squads that trade best against it for their cost (the third is your best early squad), and your worst match-up. Estimates from the duel model with full squads and no abilities. ${kitTxt} Tap an answer to open the fight.</p>
    <div class="play-ctr">${foes.map(e => {
      // trade ratio: enemy value destroyed per second against your value lost per second. Above 1 you come out ahead.
      const rows = mine.map(m => { const k = Engine.ttk(m, e, 'best'), d = Engine.ttk(e, m, 'best'); return { m, k, d, r: isFinite(k) ? (Math.max(e.secs, 1) * (isFinite(d) ? d : 1e6)) / (Math.max(m.secs, 1) * k) : 0 }; }).filter(x => x.r > 0).sort((a, b) => b.r - a.r);
      const ans = rows.filter(x => !x.m.u.hero).slice(0, 2), early = rows.find(x => !x.m.u.hero && x.m.u.phase === 'Early' && !ans.includes(x)); if (early) ans.push(early);
      const bad = rows.filter(x => !x.m.u.hero && x.d < x.k).pop();
      return `<div class="play-c" data-fc="${P.foe}"><a class="play-e" href="#unit/${e.id}${e.enc ? '/' + e.enc : ''}"><img src="${sq(e.u)}" alt="" loading="lazy"><span><b>${esc(e.u.name)}</b><small>${fmt(e.hp)} HP · armour ${fmt(e.armour)}${e.inv ? ` · ${fmt(e.inv)}% save` : ''} · ${esc(CLS[e.cls] || e.cls)}</small></span></a>
      <div class="play-a" data-fc="${P.me}">${ans.length ? ans.map(({ m, k, d }) => `<a href="#duel/${m.id}/${e.id}"><img src="${sq(m.u)}" alt="" loading="lazy"><span><b>${esc(m.u.name)}${m.u.phase === 'Early' ? ' <i>early</i>' : ''}</b><small>kills it in ${mmss(k)} · ${k <= d ? 'wins the duel' : 'loses one on one, ' + mmss(d)}</small></span></a>`).join('') : '<span class="note">Nothing of yours can hurt it.</span>'}</div>
      ${bad ? `<p class="play-w">Do not send <b>${esc(bad.m.u.name)}</b>: dies in ${mmss(bad.d)}, needs ${mmss(bad.k)} to kill it</p>` : ''}</div>`; }).join('')}</div>`;
  } else {
    const e = PLAY_ECO[P.me], fact = (b, s) => `<div class="fact"><b>${b}</b><span>${s}</span></div>`;
    el.innerHTML = `
    <h3 class="lab">Your economy · ${esc(F[P.me].name)}</h3>
    <div class="facts play-n">${fact('Start', e.start)}${fact('HQ a minute', e.hq + '. Never taxed.')}${fact('Bare point', P.me === 'nec' ? '+4 Dominion a minute' : '+65 Req a minute')}${fact(e.post + ' I', e.posts[0] + '. Point pays ' + (P.me === 'nec' ? '6 Dominion' : '130 Req') + '.')}${fact(e.post + ' II', e.posts[1] + '. Pays ' + (P.me === 'nec' ? '8' : '195') + '.')}${fact(e.post + ' III', e.posts[2] + '. Pays ' + (P.me === 'nec' ? '10' : '260') + '.')}${fact('Power node', '+15 Power a minute, +10 for each generator, up to three.')}${fact('Generator', e.gen)}${e.extra ? fact(e.extra[0], e.extra[1]) : ''}</div>
    <h3 class="lab">Income tax on points</h3>
    <div class="facts play-n">${fact('First 300', 'Req a minute from points is kept in full.')}${fact('300 to 500', 'you keep 90%.')}${fact('500 to 800', 'you keep 67%.')}${fact('Over 800', 'you keep 34%.')}${fact('Power', 'Full up to 90 a minute, then 90%, 70% and 50% past 120.')}${fact('Upkeep', 'Every squad alive costs supply each minute. Income never drops below 50 Req.')}</div>
    <h3 class="lab">In a fight</h3>
    <div class="facts play-n">${fact('−8% a point', 'of armour above the weapon\'s AP. Every hit still does 10%.')}${fact('×0.7 moving', 'Most ranged weapons lose 30% on the move.')}${fact('×0.7 into melee', 'Shooting a squad that is locked in melee.')}${fact('−30% retreating', 'Damage taken while retreating.')}${fact('Cover 50 / 50', 'Ranged damage is split with the cover piece. Flamers and grenades mostly ignore it.')}${fact('15 s', 'to capture a point or node. Allies do not speed it up.')}${fact('25% or 50% back', 'of a wiped squad\'s cost, on the Medium or High Refund setting. Check the lobby.')}${fact('Veterancy', '10 levels, +10% max HP each.')}</div>
    <p class="note">Game data, patch ${esc(D.patch)}. Full working in <a href="#rules">Rules</a>, <a href="#economy">Economy</a> and the <a href="#codex/mechanics-economy">Codex</a>.</p>`;
  }
}

function pTick(force) {
  const t = pNow(), time = $('#p-time'); if (!time) return;
  time.textContent = pClock(t); $('#p-go').textContent = P.clock.run ? 'Pause' : t > 0 ? 'Resume' : 'Start';
  $('.play-clock').classList.toggle('run', P.clock.run);
  const steps = $$('#p-body .play-step'); let next = null, idx = -1;
  steps.forEach((li, n) => { const st = li.dataset.t === '' ? null : +li.dataset.t, due = st != null && st <= t; li.classList.toggle('due', due && !li.classList.contains('done')); li.classList.remove('next');
    if (st != null && st > t && !next && !li.classList.contains('done')) { next = li; idx = n; } });
  const nx = $('#p-next');
  if (P.tab !== 'build') nx.textContent = '';
  else if (next) { next.classList.add('next'); nx.innerHTML = `<small>Next in ${pClock(+next.dataset.t - t)}</small>${esc(next.querySelector('.sa b').textContent)}`; }
  else nx.innerHTML = steps.length && steps.some(li => li.dataset.t !== '') ? '<small>Clock</small>All timed steps reached' : '';
  if (P.clock.run && !force && pLast !== -1 && idx !== pLast) { try { navigator.vibrate && navigator.vibrate(180); } catch { } const due = steps.filter(li => li.classList.contains('due')).pop(); if (due) due.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  pLast = idx;
}

document.addEventListener('click', e => {
  const v = e.target.closest && e.target.closest('#v-play'); if (!v) return;
  const b = e.target.closest('[data-pme],[data-pfoe],[data-ptab],[data-pstep],[data-pclock],[data-psave]'); if (!b) return;
  if (b.dataset.pme) { P.me = b.dataset.pme; pSave(); VIEWS.play(); return; }
  if (b.dataset.pfoe) { P.foe = b.dataset.pfoe; pSave(); VIEWS.play(); return; }
  if (b.dataset.ptab) { P.tab = b.dataset.ptab; pSave(); $$('[data-ptab]').forEach(x => x.setAttribute('aria-pressed', x.dataset.ptab === P.tab)); pBody(); pTick(true); return; }
  if (b.dataset.pstep != null && b.matches('.play-step')) { const key = P.me + ':' + Math.min(P.build[P.me] || 0, pBuilds().length - 1), n = +b.dataset.pstep, d = new Set(P.done[key] || []); d.has(n) ? d.delete(n) : d.add(n); P.done[key] = [...d]; pSave(); b.classList.toggle('done', d.has(n)); b.setAttribute('aria-checked', d.has(n)); pTick(true); return; }
  if (b.dataset.pclock === 'toggle') { if (P.clock.run) { P.clock.base = pNow(); P.clock.run = false; pWake(false); } else { P.clock.at = Date.now(); P.clock.run = true; pWake(true); } pSave(); pTick(true); return; }
  if (b.dataset.pclock === 'reset') { P.clock = { run: false, base: 0, at: 0 }; P.done = {}; pWake(false); pSave(); pBody(); pTick(true); return; }
  if (b.dataset.psave != null) { P.custom[P.me] = $('#p-custom').value; pSave(); pBody(); pTick(true); }
});
document.addEventListener('change', e => { if (e.target.id === 'p-build') { P.build[P.me] = +e.target.value; pSave(); pBody(); pTick(true); } });
document.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && e.target.matches && e.target.matches('.play-step')) { e.preventDefault(); e.target.click(); } });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.view === 'play' && P.clock.run) pWake(true); });
})();
