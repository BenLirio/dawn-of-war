/* The Fight pages (Duel, Kill matrix, Charts) were removed on 2026-12-07; their old links land on the squad list. Their code is still in fight.js and tools.js. */
for (const k of ['duel', 'matrix', 'charts']) VIEWS[k] = () => { location.replace('#roster'); };
/* Field Manual V3: global events and start-up. Page-specific events live with their pages. */
'use strict';
let lastArgs = [];
{ const show0 = show; show = (name, args) => { lastArgs = args || []; show0(name, args); }; }      // remember the arguments so a page can be redrawn in place
const redraw = () => { if (S.view) VIEWS[S.view](lastArgs); };

document.addEventListener('click', e => {
  const t = e.target;
  if (!t.closest) return;
  if (t.closest('#find') || t.closest('[data-pal]')) { palOpen(); return; }
  const pi = t.closest('[data-pi]'); if (pi) { palGo(+pi.dataset.pi); return; }
  if (t.id === 'pal') { $('#pal').close(); return; }                           // click on the backdrop
  const pin = t.closest('[data-pin]'); if (pin) { e.preventDefault(); e.stopPropagation(); togglePin(pin.dataset.pin); return; }
  const kit = t.closest('[data-kit]'); if (kit) { setKit(kit.dataset.kit); redraw(); return; }
  if (t.closest('#more-btn')) { const m = $('#more'); m.hidden = !m.hidden; return; }
  if (!t.closest('#more') || t.closest('#more a')) $('#more').hidden = true;
});
document.addEventListener('input', e => { if (e.target.id === 'pal-q') { palSel = 0; palDraw(); } });
document.addEventListener('keydown', e => {
  const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.target.tagName === 'MODEL-VIEWER';
  if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) { e.preventDefault(); palOpen(); return; }
  if ($('#pal').open) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); palSel = (palSel + (e.key === 'ArrowDown' ? 1 : -1) + palItems.length) % Math.max(1, palItems.length); palDraw(); $('.pal-i.sel')?.scrollIntoView({ block: 'nearest' }); }
    if (e.key === 'Enter') { e.preventDefault(); palGo(palSel); }
    return;
  }
    if (S.view === 'unit' && !typing && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && typeof unitStep === 'function') unitStep(e.key === 'ArrowRight' ? 1 : -1);
});
window.addEventListener('hashchange', route);

fetch('data.json', { cache: 'no-cache' }).then(r => r.json()).then(async d => {
  D = d; prep();
  const [ix, wk] = await Promise.allSettled([fetch('maps/index.json', { cache: 'no-cache' }).then(r => r.json()), fetch('wiki.json', { cache: 'no-cache' }).then(r => r.json())]);
  if (ix.status === 'fulfilled') MX = ix.value;
  if (wk.status === 'fulfilled') { W = wk.value; W.byId = Object.fromEntries(W.pages.map(p => [p.id, p])); }
  route();
}).catch(err => { $('#v-home').classList.add('on'); $('#v-home').innerHTML = `<div class="ph"><h1>Data not loaded</h1><p>Could not load the data (${esc(err.message)}). Reload the page to try again.</p></div>`; console.error(err); });
