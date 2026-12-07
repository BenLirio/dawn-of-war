// 3D map explorer: terrain from the game's heightmap, the game's minimap draped over it, and markers for
// everything placed at match start. Data comes from site/maps/ (built by build_maps.py).
// Coordinates: game x -> three X, game y -> three Z, height -> three Y. The minimap's top edge is the minimum y.
import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';

export const SLOT_COLOURS = ['#9aa3ad', '#4f9bff', '#ff5a4f', '#58c46a', '#f2c14e', '#b98cff', '#ff9a4f'];
export const LAYERS = [
  { k: 'hq', label: 'HQs', on: true }, { k: 'requisition', label: 'Requisition points', on: true },
  { k: 'power', label: 'Power nodes', on: true }, { k: 'flag', label: 'Flags', on: true },
  { k: 'drop', label: 'Drop sites', on: true }, { k: 'turret', label: 'Turrets and forts', on: true },
  { k: 'garrison', label: 'Garrisons', on: true }, { k: 'cover', label: 'Cover', on: false },
  { k: 'radius', label: 'Capture and drop radius', on: true }, { k: 'blockers', label: 'Sight blockers', on: false },
  { k: 'area', label: 'Playable area', on: true }];
const KIND_LAYER = { hq: 'hq', commander: null, requisition: 'requisition', power: 'power', flag: 'flag', drop: 'drop',
  turret: 'turret', fort: 'turret', retreat: 'turret', spawn: 'turret', garrison: 'garrison', cover: 'cover' };
const KIND_NAME = { hq: 'HQ', requisition: 'Requisition point', power: 'Power node', flag: 'Domination flag', drop: 'Maelstrom drop site',
  turret: 'Turret', fort: 'Starting fortification', retreat: 'Retreat point', spawn: 'Enemy spawn building', garrison: 'Garrison', cover: 'Cover object' };
const KIND_COLOUR = { requisition: '#d2a24c', power: '#5b93d8', flag: '#e9e2cf', drop: '#3fd0a0', turret: '#c96a5a', fort: '#8f98a3',
  retreat: '#8f98a3', spawn: '#58c46a', garrison: '#c9b38a', cover: '#7d8794' };

const img = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('missing ' + src)); i.src = src; });
const icons = {};
async function icon(name) { if (!(name in icons)) icons[name] = await img(`maps/icons/${name}.png`).catch(() => null); return icons[name]; }

async function decodeHeight(rec) {
  const h = rec.height, im = await img(`maps/${rec.id}_h.png`);
  const c = document.createElement('canvas'); c.width = h.w; c.height = h.h;
  const g = c.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' }); g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, h.w, h.h).data, out = new Float32Array(h.w * h.h);
  let lo = Infinity;
  for (let i = 0; i < out.length; i++) { const raw = d[i * 4] * 256 + d[i * 4 + 1]; out[i] = raw ? h.min + raw / 65535 * (h.max - h.min) : NaN; if (raw && out[i] < lo) lo = out[i]; }
  for (let i = 0; i < out.length; i++) if (Number.isNaN(out[i])) out[i] = lo;   // no terrain data: draw flat at the lowest point
  return { w: h.w, h: h.h, data: out, lo };
}

function markerTexture(kind, slot, ic) {
  const S = 96, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  const col = kind === 'hq' ? SLOT_COLOURS[slot] || SLOT_COLOURS[0] : (slot && (kind === 'turret' || kind === 'fort') ? SLOT_COLOURS[slot] : KIND_COLOUR[kind]);
  const small = ['cover', 'fort', 'turret', 'garrison', 'spawn', 'retreat'].includes(kind);
  const r = small ? 24 : 38;
  g.beginPath(); g.arc(S / 2, S / 2, r, 0, 7); g.fillStyle = 'rgba(12,14,18,.88)'; g.fill(); g.lineWidth = small ? 6 : 8; g.strokeStyle = col; g.stroke();
  g.fillStyle = col; g.strokeStyle = col; g.lineJoin = 'round';
  const tint = (im, s) => { const t = document.createElement('canvas'); t.width = t.height = s; const x = t.getContext('2d'); const k = Math.min(s / im.width, s / im.height);
    x.drawImage(im, (s - im.width * k) / 2, (s - im.height * k) / 2, im.width * k, im.height * k); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, s, s); g.drawImage(t, (S - s) / 2, (S - s) / 2); };
  if (kind === 'hq') { g.font = '700 44px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(slot || '?'), S / 2, S / 2 + 3); }
  else if (kind === 'requisition' && ic.point) tint(ic.point, 60);
  else if (kind === 'flag' && ic.flag) tint(ic.flag, 44);
  else if (kind === 'drop' && ic.crate) tint(ic.crate, 50);
  else if (kind === 'power') { g.beginPath(); [[54, 20], [34, 52], [47, 52], [42, 76], [63, 43], [50, 43]].forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.fill(); }
  else if (kind === 'turret') { g.beginPath(); g.moveTo(48, 34); g.lineTo(61, 58); g.lineTo(35, 58); g.closePath(); g.fill(); }
  else if (kind === 'garrison') { g.beginPath(); g.moveTo(48, 33); g.lineTo(62, 46); g.lineTo(62, 61); g.lineTo(34, 61); g.lineTo(34, 46); g.closePath(); g.fill(); }
  else if (kind === 'cover') { g.fillRect(36, 44, 24, 8); }
  else { g.fillRect(38, 38, 20, 20); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export async function createMapView(el, id, { onHover, onScene } = {}) {
  const rec = await fetch(`maps/${id}.json`, { cache: 'no-cache' }).then(r => r.json());
  const ic = { point: await icon('point'), flag: await icon('flag'), crate: await icon('crate') };
  const [x0, y0, x1, y1] = rec.rect, W = x1 - x0, H = y1 - y0, cx = (x0 + x1) / 2, cz = (y0 + y1) / 2;
  const hm = rec.height ? await decodeHeight(rec).catch(() => null) : null;
  const base = hm ? hm.lo : 0;
  let exag = 1.5;
  const heightAt = (x, y) => {
    if (!hm) return 0;
    const u = Math.min(1, Math.max(0, (x - x0) / W)) * (hm.w - 1), v = Math.min(1, Math.max(0, (y - y0) / H)) * (hm.h - 1);
    const i = Math.min(hm.w - 2, Math.floor(u)), j = Math.min(hm.h - 2, Math.floor(v)), fu = u - i, fv = v - j, d = hm.data, w = hm.w;
    return (d[j * w + i] * (1 - fu) + d[j * w + i + 1] * fu) * (1 - fv) + (d[(j + 1) * w + i] * (1 - fu) + d[(j + 1) * w + i + 1] * fu) * fv - base;
  };

  let alive = true;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  el.replaceChildren(renderer.domElement); renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 1, 20000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(cx, 0, cz); controls.maxPolarAngle = Math.PI / 2 - 0.05; controls.enableDamping = true; controls.dampingFactor = 0.12;
  controls.minDistance = 40; controls.maxDistance = Math.max(W, H) * 4; controls.screenSpacePanning = false;
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8a8f99, rec.minimap ? 1.9 : 1.1); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2dd, 1.6); sun.position.set(-0.6, 1, -0.5); scene.add(sun);

  // terrain
  const gw = hm ? hm.w : 2, gh = hm ? hm.h : 2;
  const pos = new Float32Array(gw * gh * 3), uv = new Float32Array(gw * gh * 2), col = new Float32Array(gw * gh * 3);
  const idx = new Uint32Array((gw - 1) * (gh - 1) * 6);
  const ramp = [[0.07, 0.09, 0.11], [0.12, 0.16, 0.14], [0.22, 0.21, 0.16], [0.34, 0.31, 0.25], [0.5, 0.48, 0.43]];
  const span = hm ? Math.max(1, rec.height.max - base) : 1;
  for (let j = 0, n = 0; j < gh; j++) for (let i = 0; i < gw; i++, n++) {
    const u = i / (gw - 1), v = j / (gh - 1), hgt = hm ? hm.data[n] - base : 0;
    pos[n * 3] = x0 + u * W; pos[n * 3 + 1] = hgt; pos[n * 3 + 2] = y0 + v * H; uv[n * 2] = u; uv[n * 2 + 1] = 1 - v;
    const t = Math.min(0.999, hgt / span) * (ramp.length - 1), a = ramp[Math.floor(t)], b = ramp[Math.floor(t) + 1], f = t % 1;
    for (let k = 0; k < 3; k++) col[n * 3 + k] = a[k] + (b[k] - a[k]) * f;
  }
  for (let j = 0, n = 0; j < gh - 1; j++) for (let i = 0; i < gw - 1; i++) { const a = j * gw + i, b = a + 1, c = a + gw, d = c + 1; idx[n++] = a; idx[n++] = c; idx[n++] = b; idx[n++] = b; idx[n++] = c; idx[n++] = d; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const rest = pos.slice();
  let mat;
  if (rec.minimap) { const tex = await new THREE.TextureLoader().loadAsync(`maps/${rec.id}.jpg`); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 1, metalness: 0 }); }
  else { geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }); }
  const terrain = new THREE.Mesh(geo, mat); scene.add(terrain);
  const skirt = new THREE.Mesh(new THREE.PlaneGeometry(W * 6, H * 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0b0d10 })); skirt.position.set(cx, -0.5, cz); scene.add(skirt);

  let sceneRoot = null, sceneState = 'none';
  const setLight = k => { hemi.intensity = 1.9 * k; sun.intensity = 1.6 * k; };   // the game's albedos are dark; its own lighting is much brighter than ours
  const placeScene = () => { if (sceneRoot) { sceneRoot.scale.set(1, exag, -1); sceneRoot.position.y = -base * exag; } };
  // overlays
  const groups = {}; LAYERS.forEach(l => { groups[l.k] = new THREE.Group(); groups[l.k].visible = l.on; scene.add(groups[l.k]); });
  const sprites = [], lines = [];     // lines: {obj, pts:[[x,y]...]} re-draped when the exaggeration changes
  const drape = (pts, lift = 0.6) => { const a = new Float32Array(pts.length * 3); pts.forEach((p, i) => { a[i * 3] = p[0]; a[i * 3 + 1] = heightAt(p[0], p[1]) * exag + lift; a[i * 3 + 2] = p[1]; }); return a; };
  const addLine = (group, pts, colour, { loop = true, segments = false, opacity = 1 } = {}) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(drape(pts), 3));
    const m = new THREE.LineBasicMaterial({ color: colour, transparent: opacity < 1, opacity, depthTest: false });
    const o = segments ? new THREE.LineSegments(g, m) : (loop ? new THREE.LineLoop(g, m) : new THREE.Line(g, m)); o.renderOrder = 2; groups[group].add(o); lines.push({ obj: o, pts });
  };
  const circle = (p, r, n = 48) => Array.from({ length: n }, (_, i) => [p[0] + r * Math.cos(i / n * 6.2832), p[1] + r * Math.sin(i / n * 6.2832)]);
  const texCache = {};
  for (const m of rec.marks) {
    const layer = KIND_LAYER[m.k]; if (!layer) continue;
    const key = m.k + ':' + (m.k === 'hq' || m.k === 'turret' || m.k === 'fort' ? m.s : 0);
    const tex = texCache[key] || (texCache[key] = markerTexture(m.k, m.s, ic));
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, sizeAttenuation: false, transparent: true }));
    const big = m.k === 'hq' ? 0.062 : (['cover', 'fort', 'turret', 'garrison', 'spawn', 'retreat'].includes(m.k) ? 0.04 : 0.052);
    sp.scale.set(big, big, 1); sp.renderOrder = m.k === 'hq' ? 6 : 5; sp.userData = m; groups[layer].add(sp); sprites.push(sp);
    if (m.k === 'requisition' || m.k === 'power' || m.k === 'flag') addLine('radius', circle(m.p, 20), KIND_COLOUR[m.k], { opacity: 0.8 });
    if (m.k === 'drop') addLine('radius', circle(m.p, m.r), KIND_COLOUR.drop, { opacity: 0.9 });
  }
  if (rec.blockers.length) { const seg = []; const inside = p => p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1;
    for (const b of rec.blockers) if (b.p.every(inside)) b.p.forEach((p, i) => { seg.push(p, b.p[(i + 1) % b.p.length]); }); addLine('blockers', seg, 0xff7a59, { segments: true, opacity: 0.55 }); }
  { const a = rec.area, dense = []; a.forEach((p, i) => { const q = a[(i + 1) % a.length]; for (let k = 0; k < 40; k++) dense.push([p[0] + (q[0] - p[0]) * k / 40, p[1] + (q[1] - p[1]) * k / 40]); }); addLine('area', dense, 0xe8d9a8, { opacity: 0.7 }); }
  const place = () => { for (const s of sprites) { const m = s.userData; s.position.set(m.p[0], heightAt(m.p[0], m.p[1]) * exag + 2, m.p[1]); }
    for (const l of lines) { l.obj.geometry.attributes.position.array.set(drape(l.pts)); l.obj.geometry.attributes.position.needsUpdate = true; } };
  const applyExag = () => { const p = geo.attributes.position.array; for (let i = 1; i < p.length; i += 3) p[i] = rest[i] * exag; geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere(); place(); placeScene(); };
  applyExag();

  // The game's own scene (buildings, rocks, props, terrain), when it has been exported. Unity world space: game y = -Unity Z.
  const sceneUrl = `maps/scenes/${rec.id}.glb`;
  fetch(`maps/scenes/${rec.id}.json`, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(side => {
    if (!side || !alive) return;
    const flip = side.winding !== 'fixed in exporter';   // older exports have inverted winding once Unity Z is negated
    sceneState = 'loading'; onScene && onScene('loading', 0);
    new GLTFLoader().load(sceneUrl, g => {
      if (!alive) return;
      sceneRoot = g.scene; let tris = 0; const flipped = new Set();
      // Terrain tiles from the newer exporter are already wound correctly for our frame; everything else needs flipping.
      const tr = sceneRoot.getObjectByName('terrain'); if (tr && tr.children.length) tr.traverse(o => { if (o.isMesh) flipped.add(o.geometry); });
      sceneRoot.traverse(o => { if (o.isMesh) { const ix = o.geometry.index; if (flip && ix && !flipped.has(o.geometry)) { flipped.add(o.geometry); const a = ix.array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } }
        o.frustumCulled = !o.isInstancedMesh; if (o.material.map) o.material.map.anisotropy = 8;
        tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); } });
      placeScene(); scene.add(sceneRoot); setLight(3); terrain.visible = !!hm && !(tr && tr.children.length);
      const bg = sceneRoot.getObjectByName('background'); if (bg) bg.visible = false;
      sceneState = 'ready'; onScene && onScene('ready', tris, !!bg);
    }, e => onScene && onScene('loading', e.total ? e.loaded / e.total : 0), err => { sceneState = 'error'; onScene && onScene('error', 0, err); });
  }).catch(() => {});

  const view = name => { const d = Math.max(W, H) * (name === 'top' ? 1.9 : 1.75);
    if (name === 'top') camera.position.set(cx, d, cz + 0.01); else camera.position.set(cx, d * 0.62, cz + d * 0.78);
    controls.target.set(cx, 0, cz); controls.update(); };
  view('iso');

  // hover
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
  const describe = m => { const o = { title: m.l || KIND_NAME[m.k] || m.k, lines: [] };
    if (m.k === 'hq') { o.title = `Player ${m.s} HQ`; o.lines.push(`Team ${rec.teams[m.s] ?? '?'}`); }
    if (m.k === 'requisition') o.lines.push('+65 Requisition a minute', '15 s to capture, radius 20');
    if (m.k === 'power') o.lines.push('+15 Power a minute', '15 s to capture, radius 20');
    if (m.k === 'drop') o.lines.push(`Radius ${m.r}`, m.prob != null ? `Drop chance ${Math.round(m.prob * 100)}%` : '', m.vp != null ? `${m.vp} victory points` : '');
    if (m.k === 'garrison') { o.title = `Garrison: ${m.l}`; o.lines.push(`Radius ${m.r}`); }
    if (m.k === 'cover') o.lines.push(`Radius ${m.r}`);
    if ((m.k === 'turret' || m.k === 'fort') && m.s) o.lines.push(`Player ${m.s}`); else if (m.k === 'turret') o.lines.push('Neutral');
    o.lines.push(`x ${m.p[0]}, y ${m.p[1]}`); o.lines = o.lines.filter(Boolean); return o; };
  const move = e => { const r = renderer.domElement.getBoundingClientRect(); mouse.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(mouse, camera); const hit = ray.intersectObjects(sprites.filter(s => s.parent.visible), false)[0];
    renderer.domElement.style.cursor = hit ? 'pointer' : 'grab'; onHover && onHover(hit ? describe(hit.object.userData) : null, e.clientX - r.left, e.clientY - r.top); };
  renderer.domElement.addEventListener('pointermove', move);
  renderer.domElement.addEventListener('pointerleave', () => onHover && onHover(null));

  let ready = false;
  const resize = () => { const w = el.clientWidth || 800, h = el.clientHeight || 560; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  const ro = new ResizeObserver(resize); ro.observe(el); resize();
  const loop = () => { if (!alive) return; controls.update(); renderer.render(scene, camera); ready = true; requestAnimationFrame(loop); };
  loop();
  return {
    rec, hasTerrain: !!hm, get ready() { return ready; }, get sceneState() { return sceneState; },
    setScenePart(name, on) { const o = sceneRoot && sceneRoot.getObjectByName(name); if (o) o.visible = on; },
    setLayer(k, on) { if (groups[k]) groups[k].visible = on; },
    setExag(v) { exag = v; applyExag(); },
    view, setLight,
    cam(p, t) { camera.position.set(...p); controls.target.set(...t); controls.update(); },
    dispose() { alive = false; ro.disconnect(); controls.dispose(); renderer.dispose(); scene.traverse(o => { o.geometry && o.geometry.dispose(); if (o.material) { o.material.map && o.material.map.dispose(); o.material.dispose(); } }); el.replaceChildren(); },
  };
}
