/* Playback controls use the animation clips embedded in each model. */
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
// These high-detail models have large decoded textures. Bound the retained
// model cache without changing geometry, texture resolution or render settings.
customElements.whenDefined('model-viewer').then(() => {
  customElements.get('model-viewer').modelCacheSize = 3;
});
const groups = ['Idle', 'Shooting', 'Movement', 'Melee', 'Abilities', 'Other'];
// These loadouts share another variant's motion folder, including its default fire.
const primaryFire = {adm_skorpius: 'ferrucannon_shoot', spm_gladiator_valiant: 'valiant_shoot', spm_repulsor: 'plasmainci_shoot_F'};
const category = name => {
  const n = name.toLowerCase();
  if (n.includes('idle')) return 'Idle';
  if (n.includes('shoot')) return 'Shooting';
  if (n.includes('attack') || n.includes('combat')) return 'Melee';
  if (n.startsWith('sa_')) return 'Abilities';
  if (n.includes('move') || n.includes('charge')) return 'Movement';
  return 'Other';
};
const labels = {
  default_idle: 'Idle', hostile_idle: 'Combat idle', default_shoot: 'Fire',
  default_shoot_F: 'Fire forward', default_move_F: 'Move forward',
  default_combat_F: 'Combat movement', default_charge_F: 'Charge',
  default_attack_L: 'Attack left', default_attack_R: 'Attack right',
  SA_throwgrenade: 'Throw grenade', SA_deployment: 'Deploy',
};
const label = name => labels[name] || name.replace(/^default_|^SA_/, '').replaceAll('_', ' ').replace(/^./, c => c.toUpperCase());

class UnitModel extends HTMLElement {
  connectedCallback() {
    if (this.viewer) return;
    this.viewer = this.querySelector('model-viewer');
    if (!this.viewer) return;
    this.wantsPlay = !reducedMotion.matches;
    this.visible = false;
    this.loadState = 'waiting';
    this.readySource = null;
    this.abort = new AbortController();
    const on = (target, type, fn) => target.addEventListener(type, fn, {signal: this.abort.signal});
    on(this.viewer, 'load', () => this.ready());
    on(this.viewer, 'progress', e => {
      this.progress = e.detail.totalProgress;
      this.loadingProgress();
    });
    on(this.viewer, 'error', () => {
      this.loadState = 'error'; clearTimeout(this.loadTimer);
      this.loadingProgress();
    });
    on(this.viewer, 'finished', () => { this.wantsPlay = false; this.sync(); });
    on(reducedMotion, 'change', e => { if (e.matches) {
      this.wantsPlay = false; this.viewer.removeAttribute('auto-rotate');
      const spin = this.panel?.querySelector('[data-spin]'); if (spin) spin.checked = false;
      this.sync();
    } });
    on(document, 'visibilitychange', () => this.sync());
    this.observer = new IntersectionObserver(entries => {
      // A view switch can queue hidden and visible entries in the same batch.
      this.visible = entries[entries.length - 1].isIntersecting;
      this.sync();
    });
    this.observer.observe(this);
    const dialog = this.closest('dialog');
    if (dialog) on(dialog, 'close', () => { this.visible = false; this.sync(); });
    if (this.hasAttribute('controls')) {
      this.panel = document.createElement('div');
      this.panel.className = 'animation-panel';
      this.append(this.panel);
      this.loadingPanel();
    }
    if (this.viewer.loaded) this.ready();
  }

  disconnectedCallback() {
    this.viewer?.pause?.();
    this.abort?.abort();
    this.observer?.disconnect();
    cancelAnimationFrame(this.frame);
    clearTimeout(this.loadTimer);
    this.panel?.remove();
    this.viewer = null;
  }

  loadingPanel() {
    if (!this.panel) return;
    this.panel.innerHTML = `<div class="animation-loading"><p class="animation-status" role="status">Preparing 3D model…</p>
      <progress max="1" value="0" aria-label="3D model loading progress"></progress>
      <button type="button" data-retry hidden>Retry loading</button></div>`;
    this.panel.querySelector('[data-retry]').addEventListener('click', () => this.startLoad(true));
  }

  async startLoad(retry = false) {
    if (!this.viewer || (!retry && this.loadState !== 'waiting')) return;
    this.loadState = 'loading'; this.progress = 0; this.loadStart = performance.now();
    this.readySource = null;
    clearTimeout(this.loadTimer);
    if (retry) this.loadingPanel();
    const signal = this.abort.signal;
    await customElements.whenDefined('model-viewer');
    if (signal.aborted) return;
    let src = this.dataset.src;
    if (retry) {
      const url = new URL(src, document.baseURI);
      url.searchParams.set('retry', Date.now()); src = url.href;
    }
    this.viewer.src = src;
    // Reconcile cached loads as well as load events. A disconnected/replaced
    // viewer must never leave a subsequent viewer waiting for a missed event.
    const poll = () => {
      if (signal.aborted || this.loadState !== 'loading') return;
      if (this.viewer.loaded) { this.ready(); return; }
      this.loadingProgress();
      this.loadTimer = setTimeout(poll, 250);
    };
    this.loadTimer = setTimeout(poll, 250);
    this.loadingProgress();
  }

  loadingProgress() {
    const ui = this.panel?.querySelector('.animation-loading');
    if (!ui) return;
    const elapsed = this.loadStart ? Math.floor((performance.now() - this.loadStart) / 1000) : 0;
    const percent = Math.min(100, Math.round((this.progress || 0) * 100));
    const error = this.loadState === 'error';
    const status = ui.querySelector('[role=status]');
    const text = error ? 'Could not load the model. Try again.' :
      `${percent < 100 ? `Loading 3D model… ${percent}%` : 'Preparing model and animations…'}${elapsed >= 3 ? ` · ${elapsed}s` : ''}`;
    if (status.textContent !== text) status.textContent = text;
    ui.querySelector('progress').value = this.progress || 0;
    ui.querySelector('progress').hidden = error;
    ui.querySelector('[data-retry]').hidden = !error && elapsed < 8;
  }

  message(text) {
    if (!this.panel) return;
    this.panel.replaceChildren();
    const p = document.createElement('p'); p.className = 'animation-status'; p.setAttribute('role', 'status');
    p.textContent = text; this.panel.append(p);
  }

  ready() {
    if (!this.viewer?.loaded || this.readySource === this.viewer.src) return;
    clearTimeout(this.loadTimer);
    this.readySource = this.viewer.src;
    this.loadState = 'ready';
    const names = this.viewer.availableAnimations;
    if (!names.length) {
      this.wantsPlay = false;
      this.message('This model has no exported animation clips.');
      return;
    }
    const idle = names.find(n => n === 'default_idle') || names.find(n => category(n) === 'Idle') || names[0];
    this.viewer.animationCrossfadeDuration = 150;
    this.viewer.animationName = idle;
    if (this.panel) this.controls(names);
    this.sync();
  }

  controls(names) {
    this.panel.innerHTML = `
      <div class="animation-quick" role="group" aria-label="Animation shortcuts"></div>
      <label class="animation-choice">Animation <select aria-label="Animation"></select></label>
      <div class="animation-transport">
        <button type="button" data-play>Pause</button><button type="button" data-restart>Restart</button>
        <label>Speed <select data-speed aria-label="Animation speed"><option value="0.25">0.25×</option><option value="0.5">0.5×</option><option value="1" selected>1×</option><option value="1.5">1.5×</option><option value="2">2×</option></select></label>
        <label><input type="checkbox" data-loop checked> Loop</label>
        <label><input type="checkbox" data-spin> Turntable</label>
      </div>
      <div class="animation-timeline"><input type="range" min="0" max="1" step="0.001" value="0" aria-label="Animation position"><output>0.00 / 0.00 s</output></div>
      <p class="animation-status" role="status"></p>
      <p class="animation-note">Original game motion. Muzzle flashes, projectiles and sound are not included.</p>`;
    const select = this.panel.querySelector('.animation-choice select');
    for (const group of groups) {
      const clips = names.filter(n => category(n) === group);
      if (!clips.length) continue;
      const optgroup = document.createElement('optgroup'); optgroup.label = group;
      for (const name of clips) {
        const option = document.createElement('option'); option.value = name; option.textContent = label(name); option.title = name;
        optgroup.append(option);
      }
      select.append(optgroup);
    }
    select.value = this.viewer.animationName;
    select.addEventListener('change', () => this.choose(select.value));
    const quick = this.panel.querySelector('.animation-quick');
    for (const [group, title] of [['Idle', 'Idle'], ['Shooting', 'Fire'], ['Movement', 'Move'], ['Melee', 'Melee']]) {
      const preferred = group === 'Shooting' ? primaryFire[this.getAttribute('model')] : null;
      const name = names.includes(preferred) ? preferred : names.find(n => category(n) === group);
      if (!name) continue;
      const button = document.createElement('button'); button.type = 'button'; button.textContent = title; button.dataset.clip = name;
      button.addEventListener('click', () => this.choose(name)); quick.append(button);
    }
    this.panel.querySelector('[data-play]').addEventListener('click', () => {
      if (this.viewer.currentTime >= this.viewer.duration - 0.001) this.viewer.currentTime = 0;
      this.wantsPlay = !this.wantsPlay; this.sync();
    });
    this.panel.querySelector('[data-restart]').addEventListener('click', () => {this.viewer.currentTime = 0; this.wantsPlay = true; this.sync();});
    this.panel.querySelector('[data-speed]').addEventListener('change', e => {this.viewer.timeScale = +e.target.value;});
    this.panel.querySelector('[data-loop]').addEventListener('change', () => { this.viewer.pause(); this.sync(); });
    this.panel.querySelector('[data-spin]').addEventListener('change', e => {this.viewer.toggleAttribute('auto-rotate', e.target.checked);});
    this.panel.querySelector('input[type=range]').addEventListener('input', e => {
      this.wantsPlay = false; this.viewer.currentTime = +e.target.value * this.viewer.duration; this.sync(); this.timeline();
    });
    this.updateSelection();
    cancelAnimationFrame(this.frame);
    const tick = () => { if (this.visible && !document.hidden) this.timeline(); this.frame = requestAnimationFrame(tick); };
    this.frame = requestAnimationFrame(tick);
  }

  async choose(name) {
    this.viewer.pause();
    this.viewer.animationName = name;
    // model-viewer applies animation-name on its next Lit update. Starting
    // playback earlier would configure the old clip's repetition count.
    await this.viewer.updateComplete;
    if (!this.isConnected || this.viewer.animationName !== name) return;
    this.viewer.currentTime = 0;
    this.wantsPlay = true;
    this.updateSelection(); this.sync(); this.timeline();
  }

  updateSelection() {
    if (!this.panel) return;
    this.panel.querySelector('.animation-choice select').value = this.viewer.animationName;
    this.panel.querySelectorAll('[data-clip]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.clip === this.viewer.animationName)));
    const status = this.panel.querySelector('[role=status]');
    status.textContent = `${this.viewer.availableAnimations.length} clips · ${label(this.viewer.animationName)}`;
    status.title = this.viewer.animationName;
  }

  timeline() {
    const range = this.panel?.querySelector('input[type=range]');
    if (!range) return;
    const time = this.viewer.currentTime || 0, duration = this.viewer.duration || 0;
    range.value = duration ? time / duration : 0;
    range.setAttribute('aria-valuetext', `${time.toFixed(2)} of ${duration.toFixed(2)} seconds`);
    this.panel.querySelector('output').textContent = `${time.toFixed(2)} / ${duration.toFixed(2)} s`;
  }

  sync() {
    if (this.visible && this.loadState === 'waiting') this.startLoad();
    if (!this.viewer?.loaded || !this.viewer.availableAnimations.length) return;
    if (this.wantsPlay && this.visible && !document.hidden) {
      const loop = this.panel?.querySelector('[data-loop]')?.checked ?? true;
      this.viewer.play({repetitions: loop ? Infinity : 1});
    } else this.viewer.pause();
    const button = this.panel?.querySelector('[data-play]');
    if (button) button.textContent = this.wantsPlay ? 'Pause' : 'Play';
  }
}
customElements.define('unit-model', UnitModel);
